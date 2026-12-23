-- Persistent save storage for RG28XX (stored cleanly inside PortMaster conf/).

local Save = {}
local SAVE_FILE = "unknown_universe_save.lua"

local RANK_ORDER = { C = 1, B = 2, A = 3, S = 4 }

local function defaultData()
  return {
    gold = 0,
    gems = 0,
    difficulty = "EASY", -- EASY | HARD | X-GOD
    selectedHero = "xgod",
    unlockedChapter = 1,
    bestRanks = {},      -- [1..6] = "S" | "A" | "B" | "C"
    levelSweeps = {},    -- [1..6] = true (100% item sweep achievements!)
    clearedHeroes = {},  -- [heroId] = true
    musicMuted = false,
    sfxMuted = false,
  }
end

local function serialize(val, indent)
  indent = indent or 0
  local t = type(val)
  if t == "number" or t == "boolean" then
    return tostring(val)
  elseif t == "string" then
    return string.format("%q", val)
  elseif t == "table" then
    local parts = {}
    local pad = string.rep("  ", indent + 1)
    for k, v in pairs(val) do
      local keyStr
      if type(k) == "string" and k:match("^[a-zA-Z_][a-zA-Z0-9_]*$") then
        keyStr = k
      elseif type(k) == "number" then
        keyStr = "[" .. tostring(k) .. "]"
      else
        keyStr = "[" .. string.format("%q", tostring(k)) .. "]"
      end
      table.insert(parts, pad .. keyStr .. " = " .. serialize(v, indent + 1))
    end
    return "{\n" .. table.concat(parts, ",\n") .. "\n" .. string.rep("  ", indent) .. "}"
  end
  return "nil"
end

function Save.load()
  local data = defaultData()
  if love.filesystem.getInfo(SAVE_FILE) then
    local ok, chunk = pcall(love.filesystem.load, SAVE_FILE)
    if ok and type(chunk) == "function" then
      local okRun, loaded = pcall(chunk)
      if okRun and type(loaded) == "table" then
        for k, v in pairs(loaded) do
          if data[k] ~= nil then
            data[k] = v
          end
        end
      end
    end
  end
  return data
end

function Save.write(data)
  local body = "return " .. serialize(data, 0) .. "\n"
  pcall(love.filesystem.write, SAVE_FILE, body)
end

function Save.recordChapterClear(data, level, heroId, rank, fullSweep)
  local prevRank = data.bestRanks[level]
  local isNewBest = (not prevRank) or ((RANK_ORDER[rank] or 0) > (RANK_ORDER[prevRank] or 0))
  if isNewBest then
    data.bestRanks[level] = rank
  end
  if level + 1 > data.unlockedChapter then
    data.unlockedChapter = math.min(6, level + 1)
  end
  if level == 6 then
    data.unlockedChapter = 6
    data.clearedHeroes[heroId] = true
  end

  local isNewSweep = false
  local completedAllSix = false
  if fullSweep then
    if not data.levelSweeps[level] then
      data.levelSweeps[level] = true
      isNewSweep = true
      local count = Save.countSweeps(data)
      if count >= 6 then
        completedAllSix = true
      end
    end
  end

  Save.write(data)
  return isNewBest, isNewSweep, completedAllSix
end

function Save.countRanks(data)
  local cleared, sRanks = 0, 0
  for lv = 1, 6 do
    local r = data.bestRanks[lv]
    if r then
      cleared = cleared + 1
      if r == "S" then sRanks = sRanks + 1 end
    end
  end
  return cleared, sRanks
end

function Save.countSweeps(data)
  local n = 0
  for lv = 1, 6 do
    if data.levelSweeps[lv] then n = n + 1 end
  end
  return n
end

return Save
