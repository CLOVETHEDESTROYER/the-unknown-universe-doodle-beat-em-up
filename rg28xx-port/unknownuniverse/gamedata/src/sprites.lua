-- Lightweight texture & quad cache for 6x4 hero sheets (144x144 cells), bosses, enemies, and props.

local Sprites = {
  images = {},
  heroQuads = nil,
  bossQuads = nil,
}

local HERO_FRAMES = {
  "idle_1", "idle_2", "walk_1", "walk_2", "crouch", "jump",
  "block", "victory", "jab", "heavy", "kick", "low_kick",
  "air_kick", "hitstun", "ko_air", "ko_ground", "hadouken_charge", "hadouken_release",
  "shoryuken_launch", "shoryuken_apex", "tatsu_1", "tatsu_2", "tatsu_3", "tatsu_4"
}

function Sprites.loadImage(path)
  if Sprites.images[path] ~= nil then
    return Sprites.images[path] or nil
  end
  if not love.filesystem.getInfo(path) then
    Sprites.images[path] = false
    return nil
  end
  local ok, img = pcall(love.graphics.newImage, path)
  if ok and img then
    img:setFilter("linear", "linear")
    Sprites.images[path] = img
    return img
  end
  Sprites.images[path] = false
  return nil
end

function Sprites.getHeroQuads()
  if Sprites.heroQuads then return Sprites.heroQuads end
  local quads = {}
  local cell = 144
  local sheetW, sheetH = 864, 576
  for i, name in ipairs(HERO_FRAMES) do
    local idx = i - 1
    local col = idx % 6
    local row = math.floor(idx / 6)
    quads[name] = love.graphics.newQuad(col * cell, row * cell, cell, cell, sheetW, sheetH)
  end
  Sprites.heroQuads = quads
  return quads
end

function Sprites.getBossQuads()
  if Sprites.bossQuads then return Sprites.bossQuads end
  Sprites.bossQuads = {
    walk = love.graphics.newQuad(0, 0, 160, 160, 320, 160),
    attack = love.graphics.newQuad(160, 0, 160, 160, 320, 160),
  }
  return Sprites.bossQuads
end

function Sprites.drawHero(heroId, frameName, x, footY, facing, scale)
  local img = Sprites.loadImage("assets/heroes/" .. heroId .. ".png")
  if not img then return end
  local quads = Sprites.getHeroQuads()
  local q = quads[frameName] or quads.idle_1
  local s = scale or 0.62
  -- Foot baseline inside 144x144 cell is ~137px from top (274/2)
  love.graphics.draw(img, q, x, footY, 0, (facing or 1) * s, s, 72, 137)
end

return Sprites
