-- Native 60 FPS Space Shooter Engine for Chapter 5: Starbreak Run on RG28XX (640x480).
-- Steer your Starbreak Ship, collect all Orbital Beacons & 3 Supply Crates for the 100% Starbreak Sweeper
-- achievement, blast enemy waves, and defeat the Void Pursuer!

local Sprites = require("src.sprites")
local Audio = require("src.audio")

local Flight = {}
Flight.__index = Flight

local function clamp(v, lo, hi)
  if v < lo then return lo end
  if v > hi then return hi end
  return v
end

local function aabb(ax, ay, aw, ah, bx, by, bw, bh)
  return ax < bx + bw and ax + aw > bx and ay < by + bh and ay + ah > by
end

function Flight.new(levelData, hero, difficulty, carry)
  local self = setmetatable({}, Flight)
  self.level = levelData
  self.hero = hero
  self.difficulty = difficulty or "EASY"
  self.time = 0
  self.distance = 0
  self.length = levelData.length or 14000
  self.done = false
  self.outcome = nil
  self.shake = 0

  self.player = {
    x = 120, y = 240, w = 66, h = 34,
    hp = 100, maxHp = 100,
    lives = (carry and carry.lives) or 3,
    shield = (carry and carry.shield) or false,
    weapon = "twin", -- twin | spread | homing
    shootCd = 0,
    specialCd = 0,
    invuln = 1.2,
  }

  self.beacons = {}
  for _, b in ipairs(levelData.beacons or {}) do
    table.insert(self.beacons, { id = b.id, dist = b.distance, y = clamp(b.y * 0.78, 72, 410), collected = false })
  end

  self.crates = {}
  for _, c in ipairs(levelData.supplyCrates or {}) do
    table.insert(self.crates, { id = c.id, dist = c.distance, y = 170 + (#self.crates * 75) % 190, hp = 3, broken = false, collected = false })
  end

  self.itemsTotal = #self.beacons + #self.crates
  self.itemsCollected = 0
  self.sweepChimed = false

  self.enemies = {}
  self.projectiles = {}
  self.particles = {}
  self.nextWaveDist = 1100

  self.boss = nil
  self.bossSpawned = false
  self.score = 0
  self.gems = 0
  self.kills = 0
  self.deaths = 0
  self.bannerText = "CHAPTER 5 · STARBREAK RUN"
  self.bannerTimer = 2.4

  Audio.playMusic(levelData.music)
  return self
end

function Flight:spawnSparks(x, y, color, count)
  for _ = 1, (count or 8) do
    local a = math.random() * math.pi * 2
    local s = 70 + math.random() * 170
    table.insert(self.particles, {
      x = x, y = y, vx = math.cos(a) * s, vy = math.sin(a) * s,
      r = 3 + math.random() * 3, color = color or {1, 0.85, 0.3}, life = 0.32, maxLife = 0.32,
    })
  end
end

function Flight:damageShip(amt)
  local p = self.player
  if p.invuln > 0 or self.hero.invincible then return end
  if p.shield then
    p.shield = false
    p.invuln = 1.0
    Audio.playSfx("powerup", 0.8)
    return
  end
  p.hp = math.max(0, p.hp - amt)
  p.invuln = 1.1
  self.shake = 0.25
  Audio.playSfx("player_hit")
  self:spawnSparks(p.x, p.y, {1, 0.35, 0.35}, 12)
  if p.hp <= 0 then
    self.deaths = self.deaths + 1
    p.lives = p.lives - 1
    Audio.playSfx("player_death")
    if p.lives <= 0 then
      self.done = true
      self.outcome = "defeat"
    else
      p.hp = p.maxHp
      p.invuln = 2.2
    end
  end
end

function Flight:checkSweepChime()
  if not self.sweepChimed and self.itemsTotal > 0 and self.itemsCollected >= self.itemsTotal then
    self.sweepChimed = true
    Audio.playSfx("powerup", 1.25, 0.9)
    self.bannerText = "★ 100% STARBREAK ITEMS COLLECTED!"
    self.bannerTimer = 2.2
  end
end

function Flight:update(dt, input)
  if self.done then return end
  dt = math.min(dt, 0.05)
  self.time = self.time + dt
  if self.bannerTimer > 0 then self.bannerTimer = math.max(0, self.bannerTimer - dt) end
  if self.shake > 0 then self.shake = math.max(0, self.shake - dt) end

  local p = self.player
  if p.invuln > 0 then p.invuln = math.max(0, p.invuln - dt) end
  if p.shootCd > 0 then p.shootCd = math.max(0, p.shootCd - dt) end
  if p.specialCd > 0 then p.specialCd = math.max(0, p.specialCd - dt) end

  -- Scroll flight forward until Void Pursuer arrives
  local scrollSpeed = self.bossSpawned and 140 or 440
  if not self.bossSpawned then
    self.distance = self.distance + scrollSpeed * dt
  end

  -- Ship steering (D-pad)
  local mx = (input.down.right and 1 or 0) - (input.down.left and 1 or 0)
  local my = (input.down.down and 1 or 0) - (input.down.up and 1 or 0)
  p.x = clamp(p.x + mx * 290 * dt, 48, 560)
  p.y = clamp(p.y + my * 280 * dt, 56, 444)

  -- Fire ship weapons (Attack or Shoot button)
  if (input.down.attack or input.down.shoot) and p.shootCd <= 0 then
    p.shootCd = p.weapon == "spread" and 0.19 or 0.15
    Audio.playSfx("blaster", 1.15, 0.45)
    if p.weapon == "spread" then
      for _, vy in ipairs({ -120, 0, 120 }) do
        table.insert(self.projectiles, { owner = "player", x = p.x + 36, y = p.y, vx = 620, vy = vy, r = 6, dmg = 2, color = {0.3, 0.95, 1}, life = 1.2 })
      end
    elseif p.weapon == "homing" then
      table.insert(self.projectiles, { owner = "player", x = p.x + 36, y = p.y - 10, vx = 520, vy = -40, r = 7, dmg = 3, homing = true, color = {1, 0.85, 0.25}, life = 1.6 })
      table.insert(self.projectiles, { owner = "player", x = p.x + 36, y = p.y + 10, vx = 520, vy = 40, r = 7, dmg = 3, homing = true, color = {1, 0.85, 0.25}, life = 1.6 })
    else
      table.insert(self.projectiles, { owner = "player", x = p.x + 36, y = p.y - 9, vx = 660, vy = 0, r = 5, dmg = 2, color = {0.55, 1, 0.35}, life = 1.1 })
      table.insert(self.projectiles, { owner = "player", x = p.x + 36, y = p.y + 9, vx = 660, vy = 0, r = 5, dmg = 2, color = {0.55, 1, 0.35}, life = 1.1 })
    end
  end

  -- Special Starburst (X)
  if input.pressed.special and p.specialCd <= 0 then
    p.specialCd = 4.0
    Audio.playSfx("explosion", 1.2)
    self.shake = 0.22
    for i = -3, 3 do
      table.insert(self.projectiles, { owner = "player", x = p.x + 30, y = p.y, vx = 600, vy = i * 70, r = 9, dmg = 4, color = {1, 0.65, 0.2}, life = 1.2 })
    end
  end

  -- Spawn enemy squadrons along route
  if not self.bossSpawned and self.distance >= self.nextWaveDist and self.distance < self.length - 1200 then
    self.nextWaveDist = self.nextWaveDist + 1150
    local kinds = { "scout", "interceptor", "gunship" }
    local kind = kinds[1 + (math.floor(self.distance / 1150) % 3)]
    local count = kind == "gunship" and 2 or 3
    for i = 1, count do
      table.insert(self.enemies, {
        kind = kind,
        x = 680 + (i - 1) * 75,
        y = 100 + ((i * 110 + math.floor(self.distance)) % 290),
        vx = -(kind == "interceptor" and 210 or 150),
        hp = kind == "gunship" and 6 or 3,
        maxHp = kind == "gunship" and 6 or 3,
        w = kind == "gunship" and 66 or 48,
        h = kind == "gunship" and 44 or 34,
        shootTimer = 1.0 + i * 0.45,
        dead = false,
      })
    end
  end

  -- Spawn Void Pursuer Boss!
  if not self.bossSpawned and self.distance >= self.length then
    self.bossSpawned = true
    local hp = self.difficulty == "X-GOD" and 75 or (self.difficulty == "HARD" and 60 or 48)
    self.boss = {
      x = 530, y = 240, w = 128, h = 92,
      hp = hp, maxHp = hp,
      shootTimer = 1.2, dead = false, flash = 0,
    }
    self.bannerText = "WARNING: VOID PURSUER DETECTED!"
    self.bannerTimer = 2.6
    Audio.playMusic(self.level.bossMusic or self.level.music)
  end

  -- Collect Beacons
  for _, b in ipairs(self.beacons) do
    if not b.collected then
      local bx = (b.dist - self.distance) * 0.55 + 140
      if bx > -30 and bx < 670 and aabb(p.x - 32, p.y - 18, 64, 36, bx - 18, b.y - 18, 36, 36) then
        b.collected = true
        self.gems = self.gems + 1
        self.score = self.score + 150
        self.itemsCollected = self.itemsCollected + 1
        Audio.playSfx("pickup", 1.15)
        self:checkSweepChime()
      end
    end
  end

  -- Flight Supply Crates
  for _, cr in ipairs(self.crates) do
    if not cr.collected then
      local cx = (cr.dist - self.distance) * 0.55 + 140
      if cx > -40 and cx < 680 then
        if cr.broken and aabb(p.x - 34, p.y - 20, 68, 40, cx - 22, cr.y - 22, 44, 44) then
          cr.collected = true
          self.itemsCollected = self.itemsCollected + 1
          self.score = self.score + 300
          if cr.reward == "spread" then p.weapon = "spread"
          elseif cr.reward == "homing" then p.weapon = "homing"
          else p.hp = p.maxHp end
          Audio.playSfx("powerup", 1.15)
          self:checkSweepChime()
        end
      end
    end
  end

  -- Update enemies
  for i = #self.enemies, 1, -1 do
    local en = self.enemies[i]
    en.x = en.x + en.vx * dt
    en.y = en.y + math.sin(self.time * 3 + i) * 45 * dt
    en.shootTimer = en.shootTimer - dt
    if en.shootTimer <= 0 and en.x > 80 and en.x < 620 then
      en.shootTimer = 1.9
      table.insert(self.projectiles, { owner = "enemy", x = en.x - 24, y = en.y, vx = -310, vy = 0, r = 6, dmg = 12, color = {1, 0.35, 0.55}, life = 2.4 })
    end
    if aabb(p.x - 28, p.y - 16, 56, 32, en.x - en.w * 0.5, en.y - en.h * 0.5, en.w, en.h) then
      self:damageShip(16)
      en.dead = true
    end
    if en.dead or en.x < -80 then table.remove(self.enemies, i) end
  end

  -- Update Boss (Void Pursuer)
  if self.boss and not self.boss.dead then
    local b = self.boss
    if b.flash > 0 then b.flash = math.max(0, b.flash - dt) end
    b.y = 240 + math.sin(self.time * 1.9) * 140
    b.shootTimer = b.shootTimer - dt
    if b.shootTimer <= 0 then
      b.shootTimer = self.difficulty == "X-GOD" and 0.95 or 1.35
      for _, vy in ipairs({ -110, 0, 110 }) do
        table.insert(self.projectiles, { owner = "enemy", x = b.x - 56, y = b.y, vx = -320, vy = vy, r = 9, dmg = 15, color = {0.85, 0.3, 1}, life = 2.5 })
      end
    end
  end

  -- Update projectiles
  for i = #self.projectiles, 1, -1 do
    local pr = self.projectiles[i]
    if pr.homing and pr.owner == "player" then
      local tx, ty = nil, nil
      if self.boss and not self.boss.dead then tx, ty = self.boss.x, self.boss.y
      elseif self.enemies[1] then tx, ty = self.enemies[1].x, self.enemies[1].y end
      if tx then
        local dx, dy = tx - pr.x, ty - pr.y
        local d = math.max(1, math.sqrt(dx * dx + dy * dy))
        pr.vx = pr.vx * 0.92 + (dx / d) * 560 * 0.08
        pr.vy = pr.vy * 0.92 + (dy / d) * 560 * 0.08
      end
    end
    pr.x = pr.x + pr.vx * dt
    pr.y = pr.y + pr.vy * dt
    pr.life = pr.life - dt
    local hit = false
    if pr.owner == "player" then
      for _, cr in ipairs(self.crates) do
        if not cr.broken then
          local cx = (cr.dist - self.distance) * 0.55 + 140
          if aabb(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, cx - 24, cr.y - 24, 48, 48) then
            cr.hp = cr.hp - 1
            hit = true
            if cr.hp <= 0 then cr.broken = true; Audio.playSfx("explosion", 1.2) end
            break
          end
        end
      end
      if not hit then
        for _, en in ipairs(self.enemies) do
          if not en.dead and aabb(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, en.x - en.w * 0.5, en.y - en.h * 0.5, en.w, en.h) then
            en.hp = en.hp - pr.dmg
            hit = true
            if en.hp <= 0 then
              en.dead = true
              self.kills = self.kills + 1
              self.score = self.score + 200
              Audio.playSfx("enemy_death")
              self:spawnSparks(en.x, en.y, {1, 0.75, 0.25}, 12)
            else
              Audio.playSfx("hit")
            end
            break
          end
        end
      end
      if not hit and self.boss and not self.boss.dead then
        local b = self.boss
        if aabb(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, b.x - b.w * 0.5, b.y - b.h * 0.5, b.w, b.h) then
          b.hp = b.hp - pr.dmg
          b.flash = 0.1
          hit = true
          if b.hp <= 0 then
            b.dead = true
            self.kills = self.kills + 1
            self.score = self.score + 1800
            Audio.playSfx("boss_death")
            self:spawnSparks(b.x, b.y, {1, 0.75, 0.2}, 28)
            self.done = true
            self.outcome = "cleared"
          else
            Audio.playSfx("hit")
          end
        end
      end
    else
      if aabb(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, p.x - 26, p.y - 14, 52, 28) then
        self:damageShip(pr.dmg)
        hit = true
      end
    end
    if hit or pr.life <= 0 or pr.x < -30 or pr.x > 680 then
      table.remove(self.projectiles, i)
    end
  end

  for i = #self.particles, 1, -1 do
    local pt = self.particles[i]
    pt.x = pt.x + pt.vx * dt
    pt.y = pt.y + pt.vy * dt
    pt.life = pt.life - dt
    if pt.life <= 0 then table.remove(self.particles, i) end
  end
end

function Flight:getResults()
  local fullSweep = self.itemsTotal > 0 and self.itemsCollected >= self.itemsTotal
  local rankScore = (self.score >= 2400 and 35 or 24) + (self.deaths == 0 and 25 or 10) + (fullSweep and 25 or 0) + 12
  local rank = rankScore >= 80 and "S" or rankScore >= 60 and "A" or rankScore >= 40 and "B" or "C"
  local pickupGold = self.gems * 5
  local clearGold = 100
  local perfGold = math.min(150, math.floor(self.score / 500) * 15)
  local sweepGold = fullSweep and 150 or 0
  return {
    level = 5,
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
    carry = { lives = self.player.lives, shield = self.player.shield, weapon = "blaster" },
  }
end

function Flight:draw()
  local bg = Sprites.loadImage(self.level.bg)
  love.graphics.setColor(1, 1, 1, 1)
  if bg then
    local bw, bh = bg:getDimensions()
    local scroll = -(self.time * 95) % bw
    love.graphics.draw(bg, scroll, 0, 0, 1, 480 / bh)
    if scroll + bw < 640 then
      love.graphics.draw(bg, scroll + bw, 0, 0, 1, 480 / bh)
    end
  else
    love.graphics.clear(0.05, 0.04, 0.14)
  end

  love.graphics.push()
  if self.shake > 0 then
    love.graphics.translate((math.random() - 0.5) * 8, (math.random() - 0.5) * 8)
  end

  -- Beacons
  for _, b in ipairs(self.beacons) do
    if not b.collected then
      local bx = (b.dist - self.distance) * 0.55 + 140
      if bx > -24 and bx < 664 then
        love.graphics.setColor(0.3, 0.95, 1, 0.95)
        love.graphics.circle("fill", bx, b.y, 10 + math.sin(self.time * 6) * 2)
        love.graphics.setColor(1, 1, 1, 1)
        love.graphics.circle("line", bx, b.y, 14)
      end
    end
  end

  -- Supply crates
  for _, cr in ipairs(self.crates) do
    if not cr.collected then
      local cx = (cr.dist - self.distance) * 0.55 + 140
      if cx > -36 and cx < 676 then
        if not cr.broken then
          love.graphics.setColor(0.85, 0.58, 0.25, 1)
          love.graphics.rectangle("fill", cx - 20, cr.y - 20, 40, 40, 5, 5)
          love.graphics.setColor(1, 0.9, 0.4, 1)
          love.graphics.rectangle("line", cx - 20, cr.y - 20, 40, 40, 5, 5)
        else
          love.graphics.setColor(0.3, 1, 0.7, 1)
          love.graphics.circle("fill", cx, cr.y, 14)
        end
      end
    end
  end

  -- Enemies
  for _, en in ipairs(self.enemies) do
    local img = Sprites.loadImage("assets/flight/" .. en.kind .. ".png")
    love.graphics.setColor(1, 1, 1, 1)
    if img then
      love.graphics.draw(img, en.x, en.y, 0, 1, 1, img:getWidth() * 0.5, img:getHeight() * 0.5)
    else
      love.graphics.setColor(1, 0.35, 0.45, 1)
      love.graphics.rectangle("fill", en.x - 20, en.y - 14, 40, 28)
    end
  end

  -- Void Pursuer Boss
  if self.boss and not self.boss.dead then
    local b = self.boss
    local bImg = Sprites.loadImage("assets/flight/pursuer.png")
    love.graphics.setColor(b.flash > 0 and {1, 0.5, 0.5, 1} or {1, 1, 1, 1})
    if bImg then
      love.graphics.draw(bImg, b.x, b.y, 0, 1, 1, bImg:getWidth() * 0.5, bImg:getHeight() * 0.5)
    end
  end

  -- Player Ship
  local p = self.player
  local blink = p.invuln > 0 and (math.floor(self.time * 18) % 2 == 0)
  if not blink then
    local shipImg = Sprites.loadImage("assets/flight/ship.png")
    love.graphics.setColor(1, 1, 1, 1)
    if shipImg then
      love.graphics.draw(shipImg, p.x, p.y, 0, 0.9, 0.9, shipImg:getWidth() * 0.5, shipImg:getHeight() * 0.5)
    else
      love.graphics.rectangle("fill", p.x - 26, p.y - 12, 52, 24)
    end
  end

  -- Projectiles & Particles
  for _, pr in ipairs(self.projectiles) do
    love.graphics.setColor(pr.color[1], pr.color[2], pr.color[3], 1)
    love.graphics.circle("fill", pr.x, pr.y, pr.r)
  end
  for _, pt in ipairs(self.particles) do
    love.graphics.setColor(pt.color[1], pt.color[2], pt.color[3], pt.life / pt.maxLife)
    love.graphics.circle("fill", pt.x, pt.y, pt.r)
  end

  love.graphics.pop()

  -- Boss bar & Banner
  if self.boss and not self.boss.dead then
    local bw = 340
    local bx = (640 - bw) * 0.5
    love.graphics.setColor(0.06, 0.06, 0.12, 0.88)
    love.graphics.rectangle("fill", bx - 6, 434, bw + 12, 34, 8, 8)
    love.graphics.setColor(0.75, 0.3, 1, 1)
    love.graphics.rectangle("fill", bx, 452, bw * clamp(self.boss.hp / self.boss.maxHp, 0, 1), 11, 4, 4)
    love.graphics.setColor(1, 0.88, 0.4, 1)
    love.graphics.printf("VOID PURSUER", bx, 436, bw, "center")
  end
  if self.bannerTimer > 0 then
    love.graphics.setColor(0.06, 0.06, 0.14, 0.85)
    love.graphics.rectangle("fill", 90, 68, 460, 34, 10, 10)
    love.graphics.setColor(1, 0.88, 0.35, 1)
    love.graphics.printf(self.bannerText, 90, 77, 460, "center")
  end
end

return Flight
