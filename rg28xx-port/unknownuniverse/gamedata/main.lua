-- The Unknown Universe — Native RG28XX (Knulli / PortMaster / LÖVE 11.5) Port
-- 640x480 60 FPS Campaign Edition: All 6 Chapters (Ground + Starbreak Flight),
-- 11 Playable Heroes, Boss Battles, Persistent S/A/B/C Ranks & 100% Level Sweep Achievements!

local Input = require("src.input")
local Audio = require("src.audio")
local Save = require("src.save")
local Sprites = require("src.sprites")
local Ground = require("src.ground")
local Flight = require("src.flight")
local LevelPack = require("data.levels")
local Heroes = require("data.heroes")

local W, H = 640, 480
local DIFFS = { "EASY", "HARD", "X-GOD" }

local state = {
  screen = "title", -- title | select | game | pause | results | gameover | victory
  save = nil,
  heroIdx = 1,
  chapterIdx = 1,
  titleCursor = 1,
  pauseCursor = 1,
  session = nil,
  lastResult = nil,
  isNewBest = false,
  isNewSweep = false,
  allSixSwept = false,
  fonts = {},
}

local function findHeroIndex(id)
  for i, h in ipairs(Heroes) do
    if h.id == id then return i end
  end
  return 1
end

local function startChapter(chapterNum, carry)
  local chData = LevelPack.chapters[chapterNum]
  local hero = Heroes[state.heroIdx] or Heroes[1]
  state.chapterIdx = chapterNum
  state.save.selectedHero = hero.id
  Save.write(state.save)
  if chData.mode == "flight" then
    state.session = Flight.new(chData, hero, state.save.difficulty, carry)
  else
    state.session = Ground.new(chData, hero, state.save.difficulty, carry)
  end
  state.screen = "game"
end

function love.load()
  math.randomseed(os.time())
  state.save = Save.load()
  state.heroIdx = findHeroIndex(state.save.selectedHero)
  state.fonts.sm = love.graphics.newFont(13)
  state.fonts.md = love.graphics.newFont(17)
  state.fonts.lg = love.graphics.newFont(24)
  state.fonts.xl = love.graphics.newFont(32)
  Audio.init(state.save)
  Audio.playMusic("assets/audio/music/unknown-universe-intro-new.mp3")
end

local function updateTitle()
  local items = 4 -- Play Campaign, Difficulty, Music/SFX, Quit to Knulli
  if Input.pressed.up then
    state.titleCursor = ((state.titleCursor - 2) % items) + 1
    Audio.playSfx("pickup", 0.9, 0.4)
  elseif Input.pressed.down then
    state.titleCursor = (state.titleCursor % items) + 1
    Audio.playSfx("pickup", 0.9, 0.4)
  elseif Input.pressed.confirm or Input.pressed.jump then
    if state.titleCursor == 1 then
      Audio.playSfx("powerup", 1.1)
      state.screen = "select"
    elseif state.titleCursor == 2 then
      local idx = 1
      for i, d in ipairs(DIFFS) do if d == state.save.difficulty then idx = i end end
      state.save.difficulty = DIFFS[(idx % #DIFFS) + 1]
      Save.write(state.save)
      Audio.playSfx("pickup", 1.1)
    elseif state.titleCursor == 3 then
      local muted = not Audio.musicMuted
      Audio.setMusicMuted(muted)
      Audio.setSfxMuted(muted)
      state.save.musicMuted = muted
      state.save.sfxMuted = muted
      Save.write(state.save)
    elseif state.titleCursor == 4 then
      love.event.quit()
    end
  end
end

local function updateSelect()
  if Input.pressed.left then
    state.heroIdx = ((state.heroIdx - 2) % #Heroes) + 1
    Audio.playSfx("pickup", 0.95, 0.45)
  elseif Input.pressed.right then
    state.heroIdx = (state.heroIdx % #Heroes) + 1
    Audio.playSfx("pickup", 0.95, 0.45)
  elseif Input.pressed.up or Input.pressed.dash then
    local maxCh = math.max(1, state.save.unlockedChapter or 1)
    state.chapterIdx = ((state.chapterIdx - 2) % maxCh) + 1
    Audio.playSfx("pickup", 1.15, 0.45)
  elseif Input.pressed.down or Input.pressed.swap then
    local maxCh = math.max(1, state.save.unlockedChapter or 1)
    state.chapterIdx = (state.chapterIdx % maxCh) + 1
    Audio.playSfx("pickup", 1.15, 0.45)
  elseif Input.pressed.cancel then
    state.screen = "title"
    Audio.playSfx("pickup", 0.75, 0.45)
  elseif Input.pressed.confirm or Input.pressed.jump then
    Audio.playSfx("powerup", 1.1)
    startChapter(state.chapterIdx, nil)
  end
end

local function updateGame(dt)
  if Input.pressed.pause then
    state.pauseCursor = 1
    state.screen = "pause"
    return
  end
  if not state.session then return end
  state.session:update(dt, Input)
  if state.session.done then
    if state.session.outcome == "cleared" then
      local res = state.session:getResults()
      local hero = Heroes[state.heroIdx]
      local isNewBest, isNewSweep, allSix = Save.recordChapterClear(state.save, res.level, hero.id, res.rank, res.fullSweep)
      local bonusGold = allSix and 500 or 0
      local bonusGems = isNewSweep and (2 + (allSix and 5 or 0)) or 0
      res.earnedGold = res.earnedGold + bonusGold
      res.sweepGold = res.sweepGold + bonusGold
      res.bonusGems = bonusGems
      state.save.gold = (state.save.gold or 0) + res.earnedGold
      state.save.gems = (state.save.gems or 0) + bonusGems
      Save.write(state.save)

      state.lastResult = res
      state.isNewBest = isNewBest
      state.isNewSweep = isNewSweep
      state.allSixSwept = allSix
      state.screen = "results"
    else
      state.screen = "gameover"
    end
  end
end

local function updatePause()
  if Input.pressed.cancel or Input.pressed.pause then
    state.screen = "game"
    return
  end
  if Input.pressed.up then
    state.pauseCursor = ((state.pauseCursor - 2) % 4) + 1
  elseif Input.pressed.down then
    state.pauseCursor = (state.pauseCursor % 4) + 1
  elseif Input.pressed.confirm or Input.pressed.jump then
    if state.pauseCursor == 1 then
      state.screen = "game"
    elseif state.pauseCursor == 2 then
      startChapter(state.chapterIdx, nil)
    elseif state.pauseCursor == 3 then
      local muted = not Audio.musicMuted
      Audio.setMusicMuted(muted)
      state.save.musicMuted = muted
      Save.write(state.save)
    elseif state.pauseCursor == 4 then
      state.screen = "title"
      Audio.playMusic("assets/audio/music/unknown-universe-intro-new.mp3")
    end
  end
end

local function updateResults()
  if Input.pressed.confirm or Input.pressed.jump then
    local r = state.lastResult
    if r and r.level < 6 then
      startChapter(r.level + 1, r.carry)
    else
      state.screen = "victory"
      Audio.playMusic("assets/audio/music/unknown-universe-intro-new.mp3")
    end
  elseif Input.pressed.cancel then
    state.screen = "title"
    Audio.playMusic("assets/audio/music/unknown-universe-intro-new.mp3")
  end
end

function love.update(dt)
  Input.update()
  if state.screen == "title" then updateTitle()
  elseif state.screen == "select" then updateSelect()
  elseif state.screen == "game" then updateGame(dt)
  elseif state.screen == "pause" then updatePause()
  elseif state.screen == "results" then updateResults()
  elseif state.screen == "gameover" then
    if Input.pressed.confirm or Input.pressed.jump then startChapter(state.chapterIdx, nil)
    elseif Input.pressed.cancel then state.screen = "title"; Audio.playMusic("assets/audio/music/unknown-universe-intro-new.mp3") end
  elseif state.screen == "victory" then
    if Input.pressed.confirm or Input.pressed.jump or Input.pressed.cancel then
      state.screen = "title"
    end
  end
end

local function drawHud()
  local s = state.session
  if not s then return end
  local p = s.player
  love.graphics.setColor(0.05, 0.06, 0.13, 0.84)
  love.graphics.rectangle("fill", 0, 0, W, 42)

  -- Hero & Chapter
  love.graphics.setFont(state.fonts.sm)
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.print(s.hero.name, 10, 4)
  love.graphics.setColor(0.76, 0.72, 1, 1)
  love.graphics.print("L" .. s.level.level .. " · " .. s.level.title, 10, 21)

  -- HP Bar + Lives
  local bx, by, bw = 175, 21, 150
  love.graphics.setColor(0.95, 0.45, 0.55, 1)
  love.graphics.print(string.rep("♥", math.max(0, math.min(5, p.lives))), bx, 4)
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.printf(s.hero.invincible and "INVINCIBLE" or (math.ceil(p.hp) .. "/" .. p.maxHp), bx, 4, bw, "right")
  love.graphics.setColor(0.14, 0.14, 0.22, 1)
  love.graphics.rectangle("fill", bx, by, bw, 13, 5, 5)
  local pct = math.max(0, math.min(1, p.hp / p.maxHp))
  love.graphics.setColor(pct > 0.5 and {0.35, 0.92, 0.45} or pct > 0.22 and {1, 0.85, 0.25} or {0.95, 0.25, 0.3})
  love.graphics.rectangle("fill", bx, by, bw * pct, 13, 5, 5)

  -- Active Weapon / Shield pill
  local wx = 340
  love.graphics.setColor(1, 0.85, 0.35, 1)
  local wLabel = s.level.mode == "flight" and ("SHIP: " .. string.upper(p.weapon))
    or (p.weapon == "sword" and "FLAME SWORD" or (p.gunMode ~= "normal" and ("BLASTER·" .. string.upper(p.gunMode)) or "INK BLASTER"))
  love.graphics.print(wLabel, wx, 4)
  if p.shield then
    love.graphics.setColor(0.4, 0.88, 1, 1)
    love.graphics.print("SHIELD READY", wx, 21)
  elseif (p.specialCd or 0) <= 0 then
    love.graphics.setColor(0.65, 1, 0.55, 1)
    love.graphics.print("X: SPECIAL READY", wx, 21)
  else
    love.graphics.setColor(0.6, 0.65, 0.78, 1)
    love.graphics.print(string.format("SP: %.1fs", p.specialCd), wx, 21)
  end

  -- Score + Live 100% Items Counter
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.printf(s.score .. " pts", 460, 4, 170, "right")
  local swept = s.itemsTotal > 0 and s.itemsCollected >= s.itemsTotal
  love.graphics.setColor(swept and {1, 0.88, 0.25} or {0.6, 0.92, 1})
  local itemTxt = swept and "★ 100% ITEMS!" or ("✦ " .. s.itemsCollected .. "/" .. s.itemsTotal .. " ITEMS")
  love.graphics.printf(itemTxt, 460, 21, 170, "right")
end

local function drawTitle()
  love.graphics.clear(0.06, 0.05, 0.14)
  local img = Sprites.loadImage("assets/bg/title.jpg")
  if img then
    love.graphics.setColor(1, 1, 1, 1)
    local iw, ih = img:getDimensions()
    love.graphics.draw(img, (W - iw) * 0.5, 42)
  end

  -- Universe Progress Bar at top
  local cleared, sRanks = Save.countRanks(state.save)
  local sweeps = Save.countSweeps(state.save)
  love.graphics.setColor(0.05, 0.06, 0.14, 0.92)
  love.graphics.rectangle("fill", 12, 8, W - 24, 26, 10, 10)
  love.graphics.setFont(state.fonts.sm)
  love.graphics.setColor(0.92, 0.88, 1, 1)
  local summary = string.format("Chapters: %d/6 (%d S)  ·  100%% Sweeps: %d/6 ★  ·  Gold: %d  ·  Gems: %d",
    cleared, sRanks, sweeps, state.save.gold or 0, state.save.gems or 0)
  love.graphics.printf(summary, 16, 13, W - 32, "center")

  -- Clean bottom handheld menu
  local menu = {
    "PLAY CAMPAIGN (6 CHAPTERS)",
    "DIFFICULTY: " .. state.save.difficulty,
    "AUDIO: " .. (Audio.musicMuted and "OFF" or "ON"),
    "EXIT TO KNULLI",
  }
  love.graphics.setColor(0.05, 0.06, 0.14, 0.92)
  love.graphics.rectangle("fill", 120, 316, 400, 146, 14, 14)
  love.graphics.setColor(0.55, 0.45, 0.95, 0.8)
  love.graphics.rectangle("line", 120, 316, 400, 146, 14, 14)

  love.graphics.setFont(state.fonts.md)
  for i, label in ipairs(menu) do
    local y = 328 + (i - 1) * 32
    if i == state.titleCursor then
      love.graphics.setColor(1, 0.82, 0.25, 1)
      love.graphics.rectangle("fill", 136, y - 3, 368, 27, 8, 8)
      love.graphics.setColor(0.08, 0.06, 0.14, 1)
    else
      love.graphics.setColor(0.9, 0.92, 0.98, 1)
    end
    love.graphics.printf(label, 140, y, 360, "center")
  end

  love.graphics.setFont(state.fonts.sm)
  love.graphics.setColor(0.7, 0.75, 0.88, 1)
  love.graphics.printf("D-Pad Move · B/A Confirm · Select+Start Exit", 0, 463, W, "center")
end

local function drawSelect()
  love.graphics.clear(0.07, 0.06, 0.16)
  love.graphics.setFont(state.fonts.lg)
  love.graphics.setColor(1, 0.88, 0.35, 1)
  love.graphics.printf("PICK YOUR HERO & CHAPTER", 0, 10, W, "center")

  -- Chapter Replay Strip (L1..L6)
  local maxCh = math.max(1, state.save.unlockedChapter or 1)
  love.graphics.setFont(state.fonts.sm)
  for lv = 1, 6 do
    local x = 14 + (lv - 1) * 103
    local unlocked = lv <= maxCh
    local active = lv == state.chapterIdx
    local rank = state.save.bestRanks[lv]
    local swept = state.save.levelSweeps[lv]
    love.graphics.setColor(active and {0.98, 0.78, 0.22, 0.28} or unlocked and {0.12, 0.14, 0.26, 0.95} or {0.08, 0.08, 0.14, 0.6})
    love.graphics.rectangle("fill", x, 46, 98, 46, 8, 8)
    love.graphics.setColor(active and {1, 0.85, 0.25, 1} or unlocked and {0.45, 0.5, 0.75, 0.8} or {0.25, 0.25, 0.35, 0.7})
    love.graphics.rectangle("line", x, 46, 98, 46, 8, 8)

    love.graphics.setColor(unlocked and {1, 1, 1, 1} or {0.45, 0.48, 0.58, 1})
    love.graphics.print("L" .. lv .. (swept and " ★" or ""), x + 6, 50)
    if rank then
      love.graphics.setColor(rank == "S" and {1, 0.85, 0.2} or {0.4, 0.95, 0.65})
      love.graphics.printf(rank, x, 50, 92, "right")
    elseif not unlocked then
      love.graphics.printf("LOCK", x, 50, 92, "right")
    end
    love.graphics.setColor(0.8, 0.84, 0.95, 1)
    local title = LevelPack.chapters[lv].title
    love.graphics.print(#title > 13 and title:sub(1, 12) .. "…" or title, x + 6, 70)
  end

  -- Selected Hero Showcase Card + Live Preview Sprite
  local hero = Heroes[state.heroIdx]
  love.graphics.setColor(0.1, 0.11, 0.22, 0.96)
  love.graphics.rectangle("fill", 18, 104, 604, 240, 14, 14)
  love.graphics.setColor(hero.color[1]/255, hero.color[2]/255, hero.color[3]/255, 1)
  love.graphics.setLineWidth(3)
  love.graphics.rectangle("line", 18, 104, 604, 240, 14, 14)
  love.graphics.setLineWidth(1)

  local cardImg = Sprites.loadImage(hero.card)
  if cardImg then
    love.graphics.setColor(1, 1, 1, 1)
    love.graphics.draw(cardImg, 36, 118)
  end

  -- Live animated hero sprite on right
  love.graphics.setColor(1, 1, 1, 1)
  local anim = (math.floor(love.timer.getTime() * 4) % 2 == 0) and "idle_1" or "idle_2"
  Sprites.drawHero(hero.id, anim, 530, 312, -1, 1.05)

  love.graphics.setFont(state.fonts.xl)
  love.graphics.setColor(hero.color[1]/255, hero.color[2]/255, hero.color[3]/255, 1)
  love.graphics.print(hero.name .. (state.save.clearedHeroes[hero.id] and " 👑" or ""), 196, 122)

  love.graphics.setFont(state.fonts.md)
  love.graphics.setColor(1, 1, 1, 1)
  love.graphics.print(hero.subtitle, 196, 162)
  love.graphics.setColor(1, 0.85, 0.35, 1)
  love.graphics.print("Special (X): " .. hero.specialName, 196, 192)
  love.graphics.setFont(state.fonts.sm)
  love.graphics.setColor(0.82, 0.88, 1, 1)
  love.graphics.print(string.format("Speed %.0f%%  ·  Jump %.0f%%  ·  Power %.0f%%", hero.speed * 100, hero.jump * 100, hero.power * 100), 196, 224)
  if hero.invincible then
    love.graphics.setColor(1, 0.55, 0.85, 1)
    love.graphics.print("★ Invincible Hero Mode!", 196, 248)
  end

  -- Bottom Hero Roster Dots
  love.graphics.setFont(state.fonts.sm)
  for i, h in ipairs(Heroes) do
    local x = 20 + (i - 1) * 55
    local active = (i == state.heroIdx)
    love.graphics.setColor(active and {h.color[1]/255, h.color[2]/255, h.color[3]/255, 1} or {0.16, 0.18, 0.3, 1})
    love.graphics.rectangle("fill", x, 358, 50, 46, 8, 8)
    love.graphics.setColor(active and {0.06, 0.06, 0.12, 1} or {0.85, 0.88, 0.95, 1})
    love.graphics.printf(h.name:sub(1, 6), x, 372, 50, "center")
  end

  love.graphics.setColor(0.95, 0.92, 0.6, 1)
  love.graphics.printf("←/→ Hero · ↑/↓ Chapter (L1/R1) · B/A Start · X/Select Back", 0, 422, W, "center")
  love.graphics.setColor(0.65, 0.72, 0.85, 1)
  love.graphics.printf("Controls: B Jump · Y Melee Combo · A Shoot · X Special · L1 Dash · R1 Swap", 0, 446, W, "center")
end

local function drawPause()
  if state.session then state.session:draw(); drawHud() end
  love.graphics.setColor(0, 0, 0, 0.65)
  love.graphics.rectangle("fill", 0, 0, W, H)
  love.graphics.setColor(0.1, 0.12, 0.22, 0.98)
  love.graphics.rectangle("fill", 150, 120, 340, 240, 16, 16)
  love.graphics.setColor(1, 0.85, 0.3, 1)
  love.graphics.setLineWidth(3)
  love.graphics.rectangle("line", 150, 120, 340, 240, 16, 16)
  love.graphics.setLineWidth(1)

  love.graphics.setFont(state.fonts.lg)
  love.graphics.printf("PAUSED", 150, 138, 340, "center")

  local opts = { "Resume", "Restart Chapter", "Music: " .. (Audio.musicMuted and "OFF" or "ON"), "Quit to Title" }
  love.graphics.setFont(state.fonts.md)
  for i, o in ipairs(opts) do
    local y = 186 + (i - 1) * 38
    if i == state.pauseCursor then
      love.graphics.setColor(1, 0.82, 0.25, 1)
      love.graphics.rectangle("fill", 180, y - 4, 280, 30, 8, 8)
      love.graphics.setColor(0.08, 0.08, 0.14, 1)
    else
      love.graphics.setColor(0.92, 0.94, 1, 1)
    end
    love.graphics.printf(o, 180, y, 280, "center")
  end
end

local function drawResults()
  local r = state.lastResult
  love.graphics.clear(0.07, 0.06, 0.16)
  love.graphics.setColor(0.12, 0.13, 0.25, 0.98)
  love.graphics.rectangle("fill", 48, 32, 544, 416, 16, 16)
  love.graphics.setColor(1, 0.85, 0.3, 1)
  love.graphics.setLineWidth(3)
  love.graphics.rectangle("line", 48, 32, 544, 416, 16, 16)
  love.graphics.setLineWidth(1)

  love.graphics.setFont(state.fonts.lg)
  love.graphics.printf("CHAPTER " .. r.level .. " COMPLETE! · RANK " .. r.rank .. (state.isNewBest and " ★ NEW BEST" or ""), 60, 48, 520, "center")

  if r.fullSweep then
    love.graphics.setColor(1, 0.85, 0.2, 0.22)
    love.graphics.rectangle("fill", 78, 88, 484, 64, 10, 10)
    love.graphics.setColor(1, 0.85, 0.25, 1)
    love.graphics.rectangle("line", 78, 88, 484, 64, 10, 10)
    love.graphics.setFont(state.fonts.md)
    love.graphics.printf((state.allSixSwept and "👑 ALL 6 LEVELS SWEPT! " or "🏆 ACHIEVEMENT: ") .. r.sweepTitle, 84, 96, 472, "center")
    love.graphics.setFont(state.fonts.sm)
    love.graphics.printf("Reward: +" .. r.sweepGold .. " Gold" .. (r.bonusGems > 0 and ("  ·  +" .. r.bonusGems .. " Workshop Gems!") or ""), 84, 124, 472, "center")
  end

  local y = r.fullSweep and 170 or 118
  love.graphics.setFont(state.fonts.md)
  love.graphics.setColor(0.92, 0.95, 1, 1)
  love.graphics.print("Score Earned:", 96, y); love.graphics.printf(tostring(r.score), 96, y, 448, "right")
  love.graphics.print("Items Collected:", 96, y + 32); love.graphics.printf(r.itemsCollected .. " / " .. r.itemsTotal .. (r.fullSweep and " ★" or ""), 96, y + 32, 448, "right")
  love.graphics.print("Enemies Defeated:", 96, y + 64); love.graphics.printf(tostring(r.kills), 96, y + 64, 448, "right")
  love.graphics.setColor(1, 0.88, 0.3, 1)
  love.graphics.print("Total Gold Earned:", 96, y + 104); love.graphics.printf("+" .. r.earnedGold .. " Gold", 96, y + 104, 448, "right")
  love.graphics.setFont(state.fonts.sm)
  love.graphics.setColor(0.75, 0.85, 1, 1)
  love.graphics.printf("Wallet: " .. state.save.gold .. " Gold  ·  " .. state.save.gems .. " Workshop Gems", 60, y + 140, 520, "center")

  love.graphics.setFont(state.fonts.md)
  love.graphics.setColor(0.45, 1, 0.65, 1)
  love.graphics.printf(r.level < 6 and "Press B / A for Next Chapter →" or "Press B / A for Victory Screen →", 60, 404, 520, "center")
end

local function drawGameOver()
  love.graphics.clear(0.1, 0.04, 0.08)
  love.graphics.setFont(state.fonts.xl)
  love.graphics.setColor(1, 0.35, 0.4, 1)
  love.graphics.printf("GAME OVER", 0, 150, W, "center")
  love.graphics.setFont(state.fonts.md)
  love.graphics.setColor(0.95, 0.92, 0.95, 1)
  love.graphics.printf("Press B / A to Retry Chapter " .. state.chapterIdx, 0, 225, W, "center")
  love.graphics.printf("Press X / Select for Title Screen", 0, 265, W, "center")
end

local function drawVictory()
  love.graphics.clear(0.06, 0.05, 0.16)
  love.graphics.setFont(state.fonts.xl)
  love.graphics.setColor(1, 0.88, 0.3, 1)
  love.graphics.printf("★ UNIVERSE SAVED! ★", 0, 48, W, "center")
  love.graphics.setFont(state.fonts.md)
  love.graphics.setColor(0.92, 0.95, 1, 1)
  love.graphics.printf("You cleared all 6 Chapters and defeated the Void Regent!", 40, 108, W - 80, "center")

  -- 6-Chapter Rank & Sweep Summary
  for lv = 1, 6 do
    local x = 40 + (lv - 1) * 94
    love.graphics.setColor(0.14, 0.16, 0.3, 1)
    love.graphics.rectangle("fill", x, 168, 86, 86, 10, 10)
    love.graphics.setColor(1, 0.85, 0.3, 1)
    love.graphics.rectangle("line", x, 168, 86, 86, 10, 10)
    love.graphics.setFont(state.fonts.sm)
    love.graphics.printf("L" .. lv .. (state.save.levelSweeps[lv] and " ★" or ""), x, 178, 86, "center")
    love.graphics.setFont(state.fonts.lg)
    love.graphics.printf(state.save.bestRanks[lv] or "—", x, 206, 86, "center")
  end

  love.graphics.setFont(state.fonts.md)
  love.graphics.setColor(0.55, 1, 0.72, 1)
  love.graphics.printf("All 6 Chapters Unlocked in Replay Map!", 0, 290, W, "center")
  love.graphics.setColor(1, 0.88, 0.35, 1)
  love.graphics.printf("Total Gold: " .. state.save.gold .. "  ·  Gems: " .. state.save.gems, 0, 326, W, "center")
  love.graphics.setColor(0.85, 0.9, 1, 1)
  love.graphics.printf("Press B / A to Return to Title", 0, 396, W, "center")
end

function love.draw()
  -- Auto-scale 640x480 cleanly to any display (native 1:1 on RG28XX, or HDMI TV output!)
  local sw, sh = love.graphics.getDimensions()
  local scale = math.min(sw / W, sh / H)
  local ox = (sw - W * scale) * 0.5
  local oy = (sh - H * scale) * 0.5
  love.graphics.push()
  love.graphics.translate(ox, oy)
  love.graphics.scale(scale, scale)

  if state.screen == "title" then drawTitle()
  elseif state.screen == "select" then drawSelect()
  elseif state.screen == "game" and state.session then
    state.session:draw()
    drawHud()
  elseif state.screen == "pause" then drawPause()
  elseif state.screen == "results" then drawResults()
  elseif state.screen == "gameover" then drawGameOver()
  elseif state.screen == "victory" then drawVictory()
  end

  love.graphics.pop()
end
