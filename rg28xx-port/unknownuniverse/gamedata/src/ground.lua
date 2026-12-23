-- Native 60 FPS Ground Campaign Engine for Chapters 1, 2, 3, 4 & 6 on RG28XX (640x480).
-- Plays exact exported layouts from gameplay/platformerLevels.ts with smooth 3-hit melee combos,
-- Ink Blaster / Rapid / Fan / Flame Sword, Double Jump + Midair Slam, Ink Dash, Signature Special,
-- Supply Crates, Checkpoints, Boss Fights, and 100% Level Item Sweep tracking!

local Sprites = require("src.sprites")
local Audio = require("src.audio")

local Ground = {}
Ground.__index = Ground

local GRAVITY = 1520
local MAX_FALL = 760
local CAM_SCALE = 0.78 -- Shows ~820x615 world units cleanly on 640x480!
local VIEW_W = 640 / CAM_SCALE
local VIEW_H = 480 / CAM_SCALE

local function clamp(v, lo, hi)
  if v < lo then return lo end
  if v > hi then return hi end
  return v
end

local function aabb(ax, ay, aw, ah, bx, by, bw, bh)
  return ax < bx + bw and ax + aw > bx and ay < by + bh and ay + ah > by
end

local function hexColor(hex)
  local r = math.floor(hex / 65536) % 256
  local g = math.floor(hex / 256) % 256
  local b = hex % 256
  return r / 255, g / 255, b / 255
end

local function diffMultipliers(diff)
  if diff == "X-GOD" then
    return { dmg = 1.45, hp = 1.35 }
  elseif diff == "HARD" then
    return { dmg = 1.2, hp = 1.15 }
  end
  return { dmg = 0.9, hp = 0.9 }
end

function Ground.new(levelData, hero, difficulty, carry)
  local self = setmetatable({}, Ground)
  self.level = levelData
  self.hero = hero
  self.difficulty = difficulty or "EASY"
  self.diff = diffMultipliers(self.difficulty)
  self.time = 0
  self.hitstop = 0
  self.shake = 0
  self.done = false
  self.outcome = nil -- "cleared" | "defeat"

  -- Player state
  self.player = {
    x = levelData.spawnX,
    y = levelData.spawnY,
    vx = 0,
    vy = 0,
    w = 38,
    h = 74,
    facing = 1,
    grounded = false,
    jumpsLeft = 2,
    crouching = false,
    slamming = false,
    hp = 100,
    maxHp = 100,
    lives = (carry and carry.lives) or 3,
    shield = (carry and carry.shield) or (levelData.level >= 3),
    weapon = (carry and carry.weapon) or (hero.startsWithBlaster and "blaster" or (levelData.level >= 2 and "sword" or "hands")),
    gunMode = "normal", -- normal | rapid | fan
    invuln = 1.0,
    dashTimer = 0,
    dashCd = 0,
    attackTimer = 0,
    attackKind = "jab",
    comboStep = 0,
    comboReset = 0,
    shootCd = 0,
    specialCd = 0,
    hurtTimer = 0,
    respawnTimer = 0,
  }

  self.checkpoint = { x = levelData.spawnX, y = levelData.spawnY }
  self.checkpoints = {}
  for _, cp in ipairs(levelData.checkpoints or {}) do
    table.insert(self.checkpoints, { id = cp.id, x = cp.x, y = cp.y, reached = false })
  end

  -- Moving platforms runtime
  self.moving = {}
  for _, mp in ipairs(levelData.movingPlatforms or {}) do
    table.insert(self.moving, {
      baseX = mp.x, baseY = mp.y,
      x = mp.x, y = mp.y,
      prevX = mp.x, prevY = mp.y,
      w = mp.w, h = mp.h,
      travel = mp.travel, period = math.max(1.5, mp.period or 4),
      phase = mp.phase or 0, axis = mp.axis or "x",
    })
  end

  -- Pickups (coins count toward 100% Level Sweep!)
  self.pickups = {}
  self.totalGems = 0
  for _, pk in ipairs(levelData.pickups or {}) do
    local isGem = (pk.kind == "coin")
    if isGem then self.totalGems = self.totalGems + 1 end
    table.insert(self.pickups, {
      kind = pk.kind, x = pk.x, y = pk.y, collected = false, isGem = isGem
    })
  end

  -- Supply crates (count toward 100% Level Sweep!)
  self.crates = {}
  for _, cr in ipairs(levelData.supplyCrates or {}) do
    table.insert(self.crates, {
      id = cr.id, x = cr.x, y = cr.y, reward = cr.reward,
      hp = 3, broken = false, collected = false, flash = 0,
      dropY = cr.y - 34,
    })
  end

  self.itemsTotal = self.totalGems + #self.crates
  self.itemsCollected = 0
  self.sweepChimed = false

  -- Enemies & Bosses
  self.enemies = {}
  self.boss = nil
  for _, en in ipairs(levelData.enemies or {}) do
    local isBoss = (en.kind == "boss")
    local maxHp = isBoss
      and math.max(24, math.floor((en.bossHp or 42) * self.diff.hp))
      or math.max(2, math.floor(((en.kind == "giant" and 6) or (en.kind == "dasher" and 3) or 3) * self.diff.hp))
    local obj = {
      kind = en.kind,
      bossId = en.bossId,
      bossName = en.bossName or "STAGE BOSS",
      isBoss = isBoss,
      x = en.x, y = en.y,
      vx = isBoss and -70 or -85, vy = 0,
      w = isBoss and 92 or (en.kind == "giant" and 62 or 44),
      h = isBoss and 112 or (en.kind == "giant" and 84 or 62),
      left = en.left or (en.x - 180),
      right = en.right or (en.x + 180),
      facing = -1,
      hp = maxHp, maxHp = maxHp,
      dead = false,
      flash = 0,
      shootTimer = isBoss and 1.8 or (2.2 + math.random() * 1.4),
      attackAnim = 0,
      grounded = false,
    }
    table.insert(self.enemies, obj)
    if isBoss then self.boss = obj end
  end

  self.projectiles = {}
  self.particles = {}
  self.popups = {}

  self.score = 0
  self.gems = 0
  self.kills = 0
  self.deaths = 0
  self.combo = 0
  self.comboTimer = 0
  self.maxCombo = 0
  self.bannerText = levelData.chapter .. " · " .. levelData.title
  self.bannerTimer = 2.4

  self.camX = math.max(0, self.player.x - VIEW_W * 0.35)
  self.camY = math.max(0, self.player.y - VIEW_H * 0.62)

  Audio.playMusic(levelData.music)
  return self
end

function Ground:spawnPopup(x, y, text, color)
  table.insert(self.popups, { x = x, y = y, text = text, color = color or {1, 0.92, 0.4}, life = 0.85, maxLife = 0.85 })
end

function Ground:spawnSparks(x, y, color, count)
  for i = 1, (count or 7) do
    local a = math.random() * math.pi * 2
    local spd = 80 + math.random() * 190
    table.insert(self.particles, {
      x = x, y = y,
      vx = math.cos(a) * spd, vy = math.sin(a) * spd - 60,
      r = 3 + math.random() * 4,
      color = color or {1, 0.85, 0.3},
      life = 0.25 + math.random() * 0.25,
      maxLife = 0.45,
    })
  end
end

function Ground:checkSweepChime()
  if not self.sweepChimed and self.itemsTotal > 0 and self.itemsCollected >= self.itemsTotal then
    self.sweepChimed = true
    Audio.playSfx("powerup", 1.25, 0.9)
    self:spawnPopup(self.player.x, self.player.y - 95, "★ 100% ITEMS!", {1, 0.88, 0.2})
    self.bannerText = "★ 100% ITEMS COLLECTED!"
    self.bannerTimer = 2.2
  end
end

function Ground:damagePlayer(amount, knockX)
  local p = self.player
  if p.invuln > 0 or p.respawnTimer > 0 or self.hero.invincible then return end
  if p.shield then
    p.shield = false
    p.invuln = 1.0
    Audio.playSfx("powerup", 0.75)
    self:spawnSparks(p.x, p.y - 40, {0.3, 0.8, 1}, 12)
    self:spawnPopup(p.x, p.y - 84, "SHIELD!", {0.4, 0.85, 1})
    return
  end
  local dmg = math.max(5, math.floor(amount * self.diff.dmg))
  p.hp = math.max(0, p.hp - dmg)
  p.invuln = 1.15
  p.hurtTimer = 0.28
  p.vx = (knockX or -p.facing) * 210
  p.vy = -260
  self.shake = 0.22
  self.combo = 0
  Audio.playSfx("player_hit")
  self:spawnSparks(p.x, p.y - 40, {1, 0.3, 0.3}, 10)

  if p.hp <= 0 then
    self:killPlayer()
  end
end

function Ground:killPlayer()
  local p = self.player
  if p.respawnTimer > 0 then return end
  self.deaths = self.deaths + 1
  p.lives = p.lives - 1
  Audio.playSfx("player_death")
  self.shake = 0.35
  self:spawnSparks(p.x, p.y - 36, {1, 0.4, 0.2}, 16)
  if p.lives <= 0 then
    self.done = true
    self.outcome = "defeat"
  else
    p.respawnTimer = 1.1
  end
end

function Ground:hitEnemy(en, dmg, knockDir)
  if en.dead then return end
  local scaled = self.hero.invincible and en.maxHp or math.max(1, math.floor(dmg * self.hero.power))
  en.hp = en.hp - scaled
  en.flash = 0.14
  en.vx = (knockDir or self.player.facing) * (en.isBoss and 80 or 170)
  self.hitstop = 0.032
  self.shake = math.max(self.shake, en.isBoss and 0.16 or 0.1)
  self.combo = self.combo + 1
  self.comboTimer = 2.4
  if self.combo > self.maxCombo then self.maxCombo = self.combo end
  self:spawnSparks(en.x, en.y - en.h * 0.5, self.hero.color and {self.hero.color[1]/255, self.hero.color[2]/255, self.hero.color[3]/255} or {1, 0.85, 0.2}, 8)

  if en.hp <= 0 then
    en.dead = true
    self.kills = self.kills + 1
    local pts = en.isBoss and 1500 or 200
    self.score = self.score + pts
    self:spawnPopup(en.x, en.y - en.h, "+" .. pts, en.isBoss and {1, 0.85, 0.2} or {0.8, 1, 0.5})
    self:spawnSparks(en.x, en.y - en.h * 0.5, {1, 0.75, 0.2}, en.isBoss and 28 or 14)
    Audio.playSfx(en.isBoss and "boss_death" or "enemy_death")
    if en.isBoss then
      self.shake = 0.45
      self.bannerText = en.bossName .. " DEFEATED! HEAD TO THE GATE →"
      self.bannerTimer = 3.0
    end
  else
    Audio.playSfx("hit", 0.92 + math.random() * 0.18)
  end
end

function Ground:firePlayerShot(dirX, dirY, speed, dmg, color, radius)
  local p = self.player
  table.insert(self.projectiles, {
    owner = "player",
    x = p.x + p.facing * 26,
    y = p.y - 44,
    vx = dirX * speed,
    vy = dirY * speed,
    r = radius or 8,
    dmg = dmg,
    color = color or {0.55, 0.98, 0.3},
    life = 1.15,
  })
end

function Ground:resolvePlatformCollision(ent, prevY, dt)
  ent.grounded = false
  -- Static platforms
  for _, plat in ipairs(self.level.platforms) do
    local ex1, ex2 = ent.x - ent.w * 0.5, ent.x + ent.w * 0.5
    if ex2 > plat.x and ex1 < plat.x + plat.w then
      if ent.vy >= 0 and prevY <= plat.y + 14 and ent.y >= plat.y then
        ent.y = plat.y
        ent.vy = 0
        ent.grounded = true
      elseif not plat.oneWay and ent.vy < 0 and prevY - ent.h >= plat.y + plat.h - 12 and ent.y - ent.h < plat.y + plat.h then
        ent.y = plat.y + plat.h + ent.h
        ent.vy = 0
      end
    end
  end
  -- Moving platforms
  for _, mp in ipairs(self.moving) do
    local ex1, ex2 = ent.x - ent.w * 0.5, ent.x + ent.w * 0.5
    if ex2 > mp.x and ex1 < mp.x + mp.w then
      if ent.vy >= 0 and prevY <= mp.prevY + 18 and ent.y >= mp.y - 6 then
        ent.y = mp.y
        ent.vy = 0
        ent.grounded = true
        ent.x = ent.x + (mp.x - mp.prevX)
      end
    end
  end
end

function Ground:update(dt, input)
  if self.done then return end
  dt = math.min(dt, 0.05)
  self.time = self.time + dt
  if self.bannerTimer > 0 then self.bannerTimer = math.max(0, self.bannerTimer - dt) end
  if self.shake > 0 then self.shake = math.max(0, self.shake - dt) end
  if self.comboTimer > 0 then
    self.comboTimer = self.comboTimer - dt
    if self.comboTimer <= 0 then self.combo = 0 end
  end

  if self.hitstop > 0 then
    self.hitstop = self.hitstop - dt
    return
  end

  -- Update moving platforms
  for _, mp in ipairs(self.moving) do
    mp.prevX, mp.prevY = mp.x, mp.y
    local wave = math.sin((self.time / mp.period) * math.pi * 2 + mp.phase) * 0.5 + 0.5
    if mp.axis == "y" then
      mp.y = mp.baseY - wave * mp.travel
    else
      mp.x = mp.baseX + wave * mp.travel
    end
  end

  local p = self.player
  if p.respawnTimer > 0 then
    p.respawnTimer = p.respawnTimer - dt
    if p.respawnTimer <= 0 then
      p.x, p.y = self.checkpoint.x, self.checkpoint.y - 10
      p.vx, p.vy = 0, 0
      p.hp = p.maxHp
      p.invuln = 2.0
      p.slamming = false
    end
    return
  end

  if p.invuln > 0 then p.invuln = math.max(0, p.invuln - dt) end
  if p.dashTimer > 0 then p.dashTimer = math.max(0, p.dashTimer - dt) end
  if p.dashCd > 0 then p.dashCd = math.max(0, p.dashCd - dt) end
  if p.attackTimer > 0 then p.attackTimer = math.max(0, p.attackTimer - dt) end
  if p.comboReset > 0 then
    p.comboReset = p.comboReset - dt
    if p.comboReset <= 0 then p.comboStep = 0 end
  end
  if p.shootCd > 0 then p.shootCd = math.max(0, p.shootCd - dt) end
  if p.specialCd > 0 then p.specialCd = math.max(0, p.specialCd - dt) end
  if p.hurtTimer > 0 then p.hurtTimer = math.max(0, p.hurtTimer - dt) end

  -- Player horizontal movement
  local moveSpeed = 305 * self.hero.speed
  p.crouching = p.grounded and input.down.down and p.dashTimer <= 0
  if p.dashTimer > 0 then
    p.vx = p.facing * 560
    p.vy = 0
  elseif p.hurtTimer <= 0 then
    local move = (input.down.right and 1 or 0) - (input.down.left and 1 or 0)
    if move ~= 0 then
      p.facing = move
      p.vx = move * (p.crouching and moveSpeed * 0.35 or moveSpeed)
    else
      p.vx = p.vx * math.pow(0.0005, dt)
    end
  end

  -- Ink Dash (L1)
  if input.pressed.dash and p.dashCd <= 0 then
    p.dashTimer = 0.2
    p.dashCd = 0.85
    p.invuln = math.max(p.invuln, 0.28)
    p.slamming = false
    Audio.playSfx("jump", 1.35)
    self:spawnSparks(p.x, p.y - 36, {0.4, 0.9, 1}, 8)
  end

  -- Jump / Double Jump / Midair Slam
  if input.pressed.jump then
    if not p.grounded and input.down.down then
      p.slamming = true
      p.vy = 760
      Audio.playSfx("jump", 0.65)
    elseif p.jumpsLeft > 0 then
      p.vy = -590 * self.hero.jump
      p.grounded = false
      p.jumpsLeft = p.jumpsLeft - 1
      p.slamming = false
      Audio.playSfx("jump", p.jumpsLeft == 1 and 1.0 or 1.2)
    end
  elseif not p.grounded and input.pressed.down and p.vy > -60 then
    p.slamming = true
    p.vy = 760
  end

  -- Swap weapon / Grenade (R1)
  if input.pressed.swap then
    if p.weapon == "blaster" then
      p.weapon = "sword"
    elseif p.weapon == "sword" then
      p.weapon = "blaster"
    else
      p.weapon = "blaster"
    end
    self:spawnPopup(p.x, p.y - 82, p.weapon == "sword" and "FLAME SWORD" or "INK BLASTER", {1, 0.85, 0.35})
    Audio.playSfx("pickup", 1.15)
  end

  -- Primary Attack (Y / Space): crisp 3-hit melee combo (Jab -> Heavy -> Kick)
  if input.pressed.attack and p.attackTimer <= 0.05 then
    p.comboStep = (p.comboStep % 3) + 1
    p.comboReset = 0.65
    p.attackTimer = p.comboStep == 3 and 0.28 or 0.19
    p.attackKind = p.comboStep == 1 and "jab" or (p.comboStep == 2 and "heavy" or "kick")
    local reach = p.weapon == "sword" and 94 or (p.comboStep == 3 and 86 or 72)
    local dmg = (p.weapon == "sword" and 3 or 2) + (p.comboStep == 3 and 2 or 0)
    local hx = p.facing == 1 and p.x or (p.x - reach)
    local hy = p.y - 76
    Audio.playSfx("blaster", p.comboStep == 3 and 0.78 or 1.05, 0.55)
    self:spawnSparks(p.x + p.facing * (reach * 0.65), p.y - 44, {1, 0.85, 0.35}, 4)

    for _, en in ipairs(self.enemies) do
      if not en.dead and aabb(hx, hy, reach, 76, en.x - en.w * 0.5, en.y - en.h, en.w, en.h) then
        self:hitEnemy(en, dmg, p.facing)
      end
    end
    for _, cr in ipairs(self.crates) do
      if not cr.broken and aabb(hx, hy, reach, 76, cr.x - 32, cr.y - 68, 64, 68) then
        self:damageCrate(cr, 1)
      end
    end
  end

  -- Ranged Blaster Shot (A / C)
  local shotInterval = p.gunMode == "rapid" and 0.13 or 0.24
  if input.down.shoot and p.shootCd <= 0 then
    p.shootCd = shotInterval
    p.attackTimer = 0.14
    p.attackKind = "hadouken_release"
    local c = self.hero.color and {self.hero.color[1]/255, self.hero.color[2]/255, self.hero.color[3]/255} or {0.55, 0.98, 0.3}
    local aimY = input.down.up and -0.45 or 0
    local mag = math.sqrt(1 + aimY * aimY)
    if p.gunMode == "fan" then
      for _, spread in ipairs({ -0.22, 0, 0.22 }) do
        self:firePlayerShot(p.facing / mag, (aimY + spread) / mag, 640, 2, c, 7)
      end
    else
      self:firePlayerShot(p.facing / mag, aimY / mag, 680, 2, c, 8)
    end
    Audio.playSfx("blaster", p.gunMode == "rapid" and 1.18 or 1.0, 0.55)
  end

  -- Signature Special Burst (X / R)
  if input.pressed.special and p.specialCd <= 0 then
    p.specialCd = 4.2
    p.attackTimer = 0.35
    p.attackKind = "shoryuken_apex"
    self.shake = 0.24
    Audio.playSfx("explosion", 1.15)
    local c = self.hero.color and {self.hero.color[1]/255, self.hero.color[2]/255, self.hero.color[3]/255} or {1, 0.6, 0.2}
    self:spawnPopup(p.x, p.y - 96, self.hero.specialName .. "!", c)
    for _, ang in ipairs({ -0.3, -0.1, 0.1, 0.3 }) do
      self:firePlayerShot(p.facing * math.cos(ang), math.sin(ang), 620, 4, c, 13)
    end
    for _, en in ipairs(self.enemies) do
      if not en.dead and math.abs(en.x - p.x) < 200 and math.abs(en.y - p.y) < 140 then
        self:hitEnemy(en, 5, en.x >= p.x and 1 or -1)
      end
    end
  end

  -- Integrate player physics
  local prevY = p.y
  if p.dashTimer <= 0 then
    p.vy = math.min(MAX_FALL, p.vy + GRAVITY * dt)
  end
  p.x = clamp(p.x + p.vx * dt, 24, self.level.endX + 180)
  p.y = p.y + p.vy * dt

  local wasAir = not p.grounded
  self:resolvePlatformCollision(p, prevY, dt)
  if p.grounded then
    p.jumpsLeft = 2
    if wasAir and p.slamming then
      p.slamming = false
      self.shake = 0.28
      Audio.playSfx("explosion", 0.9)
      self:spawnSparks(p.x, p.y - 6, {1, 0.85, 0.3}, 14)
      for _, en in ipairs(self.enemies) do
        if not en.dead and math.abs(en.x - p.x) < 150 and math.abs(en.y - p.y) < 90 then
          self:hitEnemy(en, 4, en.x >= p.x and 1 or -1)
        end
      end
      for _, cr in ipairs(self.crates) do
        if not cr.broken and math.abs(cr.x - p.x) < 130 and math.abs(cr.y - p.y) < 90 then
          self:damageCrate(cr, 3)
        end
      end
    end
  end

  -- Spring Pads
  for _, sp in ipairs(self.level.springPads or {}) do
    if aabb(p.x - p.w * 0.5, p.y - 14, p.w, 16, sp.x - sp.w * 0.5, sp.y - 24, sp.w, 28) and p.vy >= -20 then
      p.vy = -(sp.launch or 780)
      p.grounded = false
      p.jumpsLeft = 1
      Audio.playSfx("jump", 1.45)
    end
  end

  -- Pitfall / Hazards
  if p.y > 1180 then
    self:killPlayer()
  else
    for _, hz in ipairs(self.level.hazards or {}) do
      if aabb(p.x - p.w * 0.4, p.y - p.h * 0.7, p.w * 0.8, p.h * 0.7, hz.x, hz.y, hz.w, hz.h) then
        self:damagePlayer(22, -p.facing)
      end
    end
  end

  -- Checkpoints
  for _, cp in ipairs(self.checkpoints) do
    if not cp.reached and math.abs(p.x - cp.x) < 55 and math.abs(p.y - cp.y) < 95 then
      cp.reached = true
      self.checkpoint = { x = cp.x, y = cp.y }
      Audio.playSfx("powerup", 1.1)
      self:spawnPopup(cp.x, cp.y - 84, "CHECKPOINT!", {0.4, 1, 0.6})
    end
  end

  -- Pickups
  for _, pk in ipairs(self.pickups) do
    if not pk.collected and aabb(p.x - 24, p.y - 76, 48, 76, pk.x - 20, pk.y - 20, 40, 40) then
      pk.collected = true
      if pk.isGem then
        self.gems = self.gems + 1
        self.score = self.score + 100
        self.itemsCollected = self.itemsCollected + 1
        Audio.playSfx("pickup", 1.0 + math.min(0.4, self.gems * 0.015))
        self:checkSweepChime()
      elseif pk.kind == "heart" then
        p.hp = math.min(p.maxHp, p.hp + 30)
        self.score = self.score + 125
        Audio.playSfx("powerup")
        self:spawnPopup(pk.x, pk.y - 20, "+30 HP", {1, 0.45, 0.65})
      elseif pk.kind == "shield" then
        p.shield = true
        self.score = self.score + 250
        Audio.playSfx("powerup")
        self:spawnPopup(pk.x, pk.y - 20, "INK SHIELD!", {0.4, 0.85, 1})
      else
        self.score = self.score + 250
        Audio.playSfx("powerup")
        self:spawnPopup(pk.x, pk.y - 20, "POWER UP!", {1, 0.85, 0.3})
      end
    end
  end

  -- Supply crate drops collection
  for _, cr in ipairs(self.crates) do
    if cr.flash > 0 then cr.flash = math.max(0, cr.flash - dt) end
    if cr.broken and not cr.collected and aabb(p.x - 26, p.y - 76, 52, 76, cr.x - 24, cr.dropY - 24, 48, 48) then
      cr.collected = true
      self.itemsCollected = self.itemsCollected + 1
      self.score = self.score + 300
      if cr.reward == "rapid" then
        p.weapon = "blaster"; p.gunMode = "rapid"
        self:spawnPopup(cr.x, cr.dropY - 20, "RAPID FIRE!", {1, 0.9, 0.3})
      elseif cr.reward == "fan" then
        p.weapon = "blaster"; p.gunMode = "fan"
        self:spawnPopup(cr.x, cr.dropY - 20, "FAN SHOT!", {0.4, 0.95, 1})
      else
        p.hp = p.maxHp
        self:spawnPopup(cr.x, cr.dropY - 20, "FULL HEALTH!", {0.4, 1, 0.55})
      end
      Audio.playSfx("powerup", 1.12)
      self:checkSweepChime()
    end
  end

  -- Enemies & Boss AI
  for _, en in ipairs(self.enemies) do
    if not en.dead then
      if en.flash > 0 then en.flash = math.max(0, en.flash - dt) end
      if en.attackAnim > 0 then en.attackAnim = math.max(0, en.attackAnim - dt) end
      local dist = math.abs(p.x - en.x)
      if dist < 900 then
        local prevEy = en.y
        en.vy = math.min(MAX_FALL, en.vy + GRAVITY * dt)
        if en.isBoss then
          -- Boss tracks player cleanly within arena bounds
          local dir = p.x >= en.x and 1 or -1
          en.facing = dir
          if dist > 150 then en.vx = dir * 105 else en.vx = en.vx * 0.9 end
          en.shootTimer = en.shootTimer - dt
          if en.shootTimer <= 0 and dist < 560 then
            en.shootTimer = self.difficulty == "X-GOD" and 1.35 or 1.85
            en.attackAnim = 0.45
            local dx = p.x - en.x
            local dy = (p.y - 40) - (en.y - en.h * 0.55)
            local d = math.max(1, math.sqrt(dx * dx + dy * dy))
            local shots = en.hp < en.maxHp * 0.5 and { -0.18, 0, 0.18 } or { 0 }
            for _, a in ipairs(shots) do
              local ca, sa = math.cos(a), math.sin(a)
              local ux, uy = dx / d, dy / d
              table.insert(self.projectiles, {
                owner = "enemy",
                x = en.x + en.facing * 42,
                y = en.y - en.h * 0.55,
                vx = (ux * ca - uy * sa) * 320,
                vy = (ux * sa + uy * ca) * 320,
                r = 11, dmg = 16,
                color = {0.95, 0.35, 0.95},
                life = 2.6,
              })
            end
          end
        else
          -- Patrol enemy
          if en.x <= en.left then en.vx = math.abs(en.vx); en.facing = 1
          elseif en.x >= en.right then en.vx = -math.abs(en.vx); en.facing = -1 end
          if math.abs(en.vx) < 40 then en.vx = en.facing * 85 end
          if (en.kind == "alien" or en.kind == "tagger" or en.kind == "lockwing") then
            en.shootTimer = en.shootTimer - dt
            if en.shootTimer <= 0 and dist < 440 then
              en.shootTimer = 2.4
              local dir = p.x >= en.x and 1 or -1
              table.insert(self.projectiles, {
                owner = "enemy",
                x = en.x + dir * 24, y = en.y - 34,
                vx = dir * 260, vy = 0, r = 7, dmg = 12,
                color = {1, 0.35, 0.45}, life = 2.0,
              })
            end
          end
        end

        en.x = clamp(en.x + en.vx * dt, en.left, en.right)
        en.y = en.y + en.vy * dt
        self:resolvePlatformCollision(en, prevEy, dt)

        -- Stomp or contact damage
        if aabb(p.x - p.w * 0.45, p.y - p.h, p.w * 0.9, p.h, en.x - en.w * 0.45, en.y - en.h, en.w * 0.9, en.h) then
          if p.vy > 80 and prevY <= en.y - en.h * 0.55 then
            p.vy = -490
            p.jumpsLeft = 1
            p.slamming = false
            self:hitEnemy(en, 3, p.facing)
          else
            self:damagePlayer(en.isBoss and 18 or 14, p.x < en.x and -1 or 1)
          end
        end
      end
    end
  end

  -- Projectiles
  for i = #self.projectiles, 1, -1 do
    local pr = self.projectiles[i]
    pr.x = pr.x + pr.vx * dt
    pr.y = pr.y + pr.vy * dt
    pr.life = pr.life - dt
    local hit = false
    if pr.owner == "player" then
      for _, en in ipairs(self.enemies) do
        if not en.dead and aabb(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, en.x - en.w * 0.5, en.y - en.h, en.w, en.h) then
          self:hitEnemy(en, pr.dmg, pr.vx >= 0 and 1 or -1)
          hit = true
          break
        end
      end
      if not hit then
        for _, cr in ipairs(self.crates) do
          if not cr.broken and aabb(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, cr.x - 32, cr.y - 68, 64, 68) then
            self:damageCrate(cr, 1)
            hit = true
            break
          end
        end
      end
    else
      if aabb(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, p.x - p.w * 0.45, p.y - p.h, p.w * 0.9, p.h) then
        self:damagePlayer(pr.dmg, pr.vx >= 0 and 1 or -1)
        hit = true
      end
    end
    if hit or pr.life <= 0 then
      table.remove(self.projectiles, i)
    end
  end

  -- Particles & Popups
  for i = #self.particles, 1, -1 do
    local pt = self.particles[i]
    pt.x = pt.x + pt.vx * dt
    pt.y = pt.y + pt.vy * dt
    pt.vy = pt.vy + 480 * dt
    pt.life = pt.life - dt
    if pt.life <= 0 then table.remove(self.particles, i) end
  end
  for i = #self.popups, 1, -1 do
    local pp = self.popups[i]
    pp.y = pp.y - 36 * dt
    pp.life = pp.life - dt
    if pp.life <= 0 then table.remove(self.popups, i) end
  end

  -- Check End Gate Victory (requires Boss defeated if stage has one!)
  local bossAlive = self.boss and not self.boss.dead
  if not bossAlive and p.x >= self.level.endX - 40 then
    self.done = true
    self.outcome = "cleared"
    Audio.playSfx("powerup", 1.2)
  end

  -- Smooth camera follow
  local targetCamX = clamp(p.x - VIEW_W * 0.38, 0, math.max(0, self.level.endX + 200 - VIEW_W))
  local targetCamY = clamp(p.y - VIEW_H * 0.66, -40, 560)
  self.camX = self.camX + (targetCamX - self.camX) * math.min(1, dt * 8)
  self.camY = self.camY + (targetCamY - self.camY) * math.min(1, dt * 6)
end

function Ground:damageCrate(cr, amount)
  cr.hp = cr.hp - amount
  cr.flash = 0.14
  Audio.playSfx("hit", 1.1)
  self:spawnSparks(cr.x, cr.y - 34, {0.95, 0.8, 0.4}, 6)
  if cr.hp <= 0 then
    cr.broken = true
    Audio.playSfx("explosion", 1.2)
    self:spawnSparks(cr.x, cr.y - 34, {1, 0.88, 0.35}, 12)
  end
end

function Ground:getResults()
  local fullSweep = self.itemsTotal > 0 and self.itemsCollected >= self.itemsTotal
  local rankScore = (self.score >= 3000 and 35 or self.score >= 1800 and 26 or 18)
    + (self.deaths == 0 and 25 or self.deaths == 1 and 12 or 0)
    + (self.maxCombo >= 5 and 15 or self.maxCombo >= 2 and 8 or 0)
    + (fullSweep and 25 or 0)
  local rank = rankScore >= 80 and "S" or rankScore >= 60 and "A" or rankScore >= 40 and "B" or "C"
  local pickupGold = self.gems * 5
  local clearGold = 100
  local perfGold = math.min(150, math.floor(self.score / 500) * 15)
  local sweepGold = fullSweep and 150 or 0
  return {
    level = self.level.level,
    title = self.level.title,
    sweepTitle = self.level.sweepTitle,
    score = self.score,
    gems = self.gems,
    kills = self.kills,
    deaths = self.deaths,
    itemsCollected = self.itemsCollected,
    itemsTotal = self.itemsTotal,
    fullSweep = fullSweep,
    rank = rank,
    pickupGold = pickupGold,
    clearGold = clearGold,
    perfGold = perfGold,
    sweepGold = sweepGold,
    earnedGold = pickupGold + clearGold + perfGold + sweepGold,
    carry = { lives = self.player.lives, shield = self.player.shield, weapon = self.player.weapon },
  }
end

function Ground:draw()
  -- 1. Parallax Background
  local bg = Sprites.loadImage(self.level.bg)
  love.graphics.setColor(1, 1, 1, 1)
  if bg then
    local bw, bh = bg:getDimensions()
    local scroll = -(self.camX * 0.25) % bw
    love.graphics.draw(bg, scroll, 0, 0, 1, 480 / bh)
    if scroll + bw < 640 then
      love.graphics.draw(bg, scroll + bw, 0, 0, 1, 480 / bh)
    end
  else
    love.graphics.clear(0.08, 0.09, 0.16)
  end

  -- 2. World space (scaled cleanly for 640x480)
  love.graphics.push()
  local sx = self.shake > 0 and (math.random() - 0.5) * 10 or 0
  local sy = self.shake > 0 and (math.random() - 0.5) * 10 or 0
  love.graphics.scale(CAM_SCALE, CAM_SCALE)
  love.graphics.translate(-self.camX + sx, -self.camY + sy)

  local tr, tg, tb = hexColor(self.level.tint or 0x6366f1)

  -- Platforms
  for _, plat in ipairs(self.level.platforms) do
    if plat.x + plat.w > self.camX - 60 and plat.x < self.camX + VIEW_W + 60 then
      love.graphics.setColor(tr * 0.45, tg * 0.45, tb * 0.52, 0.96)
      love.graphics.rectangle("fill", plat.x, plat.y, plat.w, plat.h, 6, 6)
      love.graphics.setColor(math.min(1, tr * 1.15), math.min(1, tg * 1.15), math.min(1, tb * 1.15), 1)
      love.graphics.rectangle("fill", plat.x, plat.y, plat.w, math.min(10, plat.h), 4, 4)
      love.graphics.setColor(0.08, 0.06, 0.14, 1)
      love.graphics.setLineWidth(2.5)
      love.graphics.rectangle("line", plat.x, plat.y, plat.w, plat.h, 6, 6)
    end
  end

  -- Moving Platforms
  for _, mp in ipairs(self.moving) do
    love.graphics.setColor(0.95, 0.72, 0.25, 1)
    love.graphics.rectangle("fill", mp.x, mp.y, mp.w, mp.h, 6, 6)
    love.graphics.setColor(0.1, 0.08, 0.16, 1)
    love.graphics.rectangle("line", mp.x, mp.y, mp.w, mp.h, 6, 6)
  end

  -- Spring Pads
  local springImg = Sprites.loadImage("assets/pickups/spring.png")
  for _, sp in ipairs(self.level.springPads or {}) do
    love.graphics.setColor(1, 1, 1, 1)
    if springImg then
      love.graphics.draw(springImg, sp.x, sp.y, 0, 1, 1, springImg:getWidth() * 0.5, springImg:getHeight())
    else
      love.graphics.setColor(1, 0.85, 0.2, 1)
      love.graphics.rectangle("fill", sp.x - sp.w * 0.5, sp.y - 14, sp.w, 14)
    end
  end

  -- Hazards
  for _, hz in ipairs(self.level.hazards or {}) do
    love.graphics.setColor(0.95, 0.25, 0.15, 0.88)
    love.graphics.rectangle("fill", hz.x, hz.y, hz.w, hz.h, 4, 4)
    love.graphics.setColor(1, 0.82, 0.25, 0.85)
    love.graphics.rectangle("fill", hz.x, hz.y, hz.w, 6)
  end

  -- Checkpoints
  local cpImg = Sprites.loadImage("assets/pickups/checkpoint.png")
  for _, cp in ipairs(self.checkpoints) do
    love.graphics.setColor(cp.reached and {0.4, 1, 0.6, 1} or {1, 1, 1, 0.88})
    if cpImg then
      love.graphics.draw(cpImg, cp.x, cp.y, 0, 1.15, 1.15, cpImg:getWidth() * 0.5, cpImg:getHeight())
    end
  end

  -- End Gate
  local gateImg = Sprites.loadImage("assets/pickups/endgate.png")
  love.graphics.setColor(1, 1, 1, 1)
  if gateImg then
    love.graphics.draw(gateImg, self.level.endX, 480, 0, 1.4, 1.4, gateImg:getWidth() * 0.5, gateImg:getHeight())
  else
    love.graphics.setColor(0.3, 1, 0.7, 1)
    love.graphics.rectangle("fill", self.level.endX - 24, 340, 48, 140)
  end

  -- Pickups
  local gemImg = Sprites.loadImage("assets/pickups/gem.png")
  local heartImg = Sprites.loadImage("assets/pickups/heart.png")
  local shieldImg = Sprites.loadImage("assets/pickups/shield.png")
  for _, pk in ipairs(self.pickups) do
    if not pk.collected and pk.x > self.camX - 40 and pk.x < self.camX + VIEW_W + 40 then
      local bob = math.sin(self.time * 4.5 + pk.x * 0.02) * 5
      love.graphics.setColor(1, 1, 1, 1)
      local img = pk.isGem and gemImg or (pk.kind == "heart" and heartImg or shieldImg)
      if img then
        love.graphics.draw(img, pk.x, pk.y + bob, 0, 1, 1, img:getWidth() * 0.5, img:getHeight() * 0.5)
      else
        love.graphics.setColor(1, 0.85, 0.2, 1)
        love.graphics.circle("fill", pk.x, pk.y + bob, 11)
      end
    end
  end

  -- Supply Crates
  for _, cr in ipairs(self.crates) do
    if not cr.broken then
      love.graphics.setColor(cr.flash > 0 and {1, 1, 1, 1} or {0.72, 0.48, 0.22, 1})
      love.graphics.rectangle("fill", cr.x - 28, cr.y - 56, 56, 56, 6, 6)
      love.graphics.setColor(0.98, 0.84, 0.32, 1)
      love.graphics.rectangle("line", cr.x - 28, cr.y - 56, 56, 56, 6, 6)
      love.graphics.print("SUPPLY", cr.x - 24, cr.y - 36, 0, 0.85, 0.85)
    elseif not cr.collected then
      local bob = math.sin(self.time * 5) * 6
      love.graphics.setColor(0.3, 0.95, 1, 1)
      love.graphics.circle("fill", cr.x, cr.dropY + bob, 16)
      love.graphics.setColor(0.08, 0.08, 0.14, 1)
      love.graphics.print(cr.reward == "rapid" and "R" or (cr.reward == "fan" and "F" or "+"), cr.x - 5, cr.dropY + bob - 8)
    end
  end

  -- Enemies & Bosses
  local bossQuads = Sprites.getBossQuads()
  for _, en in ipairs(self.enemies) do
    if not en.dead and en.x > self.camX - 160 and en.x < self.camX + VIEW_W + 160 then
      love.graphics.setColor(en.flash > 0 and {1, 0.55, 0.55, 1} or {1, 1, 1, 1})
      if en.isBoss then
        local bImg = Sprites.loadImage("assets/bosses/" .. (en.bossId or "dark_dragon") .. ".png")
        if bImg then
          local q = en.attackAnim > 0 and bossQuads.attack or bossQuads.walk
          -- Boss sprites face left natively; flip when facing right
          love.graphics.draw(bImg, q, en.x, en.y, 0, -en.facing * 1.05, 1.05, 80, 152)
        else
          love.graphics.rectangle("fill", en.x - en.w * 0.5, en.y - en.h, en.w, en.h)
        end
      else
        local eImg = Sprites.loadImage("assets/enemies/" .. en.kind .. ".png") or Sprites.loadImage("assets/enemies/walker.png")
        if eImg then
          local s = en.kind == "giant" and 1.05 or 0.78
          love.graphics.draw(eImg, en.x, en.y, 0, en.facing * s, s, eImg:getWidth() * 0.5, eImg:getHeight() - 4)
        else
          love.graphics.setColor(0.9, 0.3, 0.4, 1)
          love.graphics.rectangle("fill", en.x - en.w * 0.5, en.y - en.h, en.w, en.h)
        end
      end
    end
  end

  -- Player Hero Sprite
  local p = self.player
  if p.respawnTimer <= 0 then
    local blink = p.invuln > 0 and (math.floor(self.time * 18) % 2 == 0)
    if not blink then
      local frame = "idle_1"
      if p.hurtTimer > 0 then frame = "hitstun"
      elseif p.attackTimer > 0 then frame = p.attackKind
      elseif p.slamming then frame = "air_kick"
      elseif not p.grounded then frame = "jump"
      elseif p.crouching then frame = "crouch"
      elseif math.abs(p.vx) > 35 then frame = (math.floor(self.time * 10) % 2 == 0) and "walk_1" or "walk_2"
      else frame = (math.floor(self.time * 4) % 2 == 0) and "idle_1" or "idle_2" end

      if p.shield then
        love.graphics.setColor(0.35, 0.85, 1, 0.32)
        love.graphics.circle("fill", p.x, p.y - 42, 42)
        love.graphics.setColor(0.75, 0.95, 1, 0.85)
        love.graphics.circle("line", p.x, p.y - 42, 42)
      end
      love.graphics.setColor(1, 1, 1, 1)
      Sprites.drawHero(self.hero.id, frame, p.x, p.y, p.facing, self.hero.id == "zgod" and 0.56 or 0.68)
    end
  end

  -- Projectiles
  for _, pr in ipairs(self.projectiles) do
    love.graphics.setColor(pr.color[1], pr.color[2], pr.color[3], 1)
    love.graphics.circle("fill", pr.x, pr.y, pr.r)
    love.graphics.setColor(1, 1, 1, 0.9)
    love.graphics.circle("fill", pr.x, pr.y, pr.r * 0.45)
  end

  -- Particles & Floating Popups
  for _, pt in ipairs(self.particles) do
    love.graphics.setColor(pt.color[1], pt.color[2], pt.color[3], pt.life / pt.maxLife)
    love.graphics.circle("fill", pt.x, pt.y, pt.r)
  end
  for _, pp in ipairs(self.popups) do
    love.graphics.setColor(0, 0, 0, pp.life / pp.maxLife)
    love.graphics.print(pp.text, pp.x - 28 + 1, pp.y + 1)
    love.graphics.setColor(pp.color[1], pp.color[2], pp.color[3], pp.life / pp.maxLife)
    love.graphics.print(pp.text, pp.x - 28, pp.y)
  end

  love.graphics.pop()

  -- 3. Screen-Space 640x480 Boss HP Bar + Banner
  if self.boss and not self.boss.dead and math.abs(self.player.x - self.boss.x) < 760 then
    local bw = 340
    local bx = (640 - bw) * 0.5
    love.graphics.setColor(0.06, 0.06, 0.12, 0.88)
    love.graphics.rectangle("fill", bx - 6, 434, bw + 12, 34, 8, 8)
    love.graphics.setColor(0.95, 0.25, 0.35, 1)
    love.graphics.rectangle("fill", bx, 452, bw * clamp(self.boss.hp / self.boss.maxHp, 0, 1), 11, 4, 4)
    love.graphics.setColor(1, 0.88, 0.4, 1)
    love.graphics.printf(self.boss.bossName, bx, 436, bw, "center")
  end

  if self.bannerTimer > 0 then
    love.graphics.setColor(0.06, 0.06, 0.14, 0.85)
    love.graphics.rectangle("fill", 90, 68, 460, 34, 10, 10)
    love.graphics.setColor(1, 0.88, 0.35, 1)
    love.graphics.printf(self.bannerText, 90, 77, 460, "center")
  end
end

return Ground
