-- Streaming MP3 music + cached WAV SFX manager for low-RAM handhelds (RG28XX).

local Audio = {
  musicMuted = false,
  sfxMuted = false,
  currentTrack = nil,
  currentSource = nil,
  sfxCache = {},
}

function Audio.init(save)
  if save then
    Audio.musicMuted = save.musicMuted == true
    Audio.sfxMuted = save.sfxMuted == true
  end
end

function Audio.playMusic(path)
  if not path or path == "" then return end
  if Audio.currentTrack == path and Audio.currentSource then
    if not Audio.musicMuted and not Audio.currentSource:isPlaying() then
      Audio.currentSource:play()
    end
    return
  end

  if Audio.currentSource then
    pcall(function() Audio.currentSource:stop() end)
    Audio.currentSource = nil
  end
  Audio.currentTrack = path

  if not love.filesystem.getInfo(path) then return end
  local ok, src = pcall(love.audio.newSource, path, "stream")
  if ok and src then
    src:setLooping(true)
    src:setVolume(Audio.musicMuted and 0 or 0.48)
    if not Audio.musicMuted then
      pcall(function() src:play() end)
    end
    Audio.currentSource = src
  end
end

function Audio.setMusicMuted(muted)
  Audio.musicMuted = muted == true
  if Audio.currentSource then
    Audio.currentSource:setVolume(Audio.musicMuted and 0 or 0.48)
    if Audio.musicMuted then
      pcall(function() Audio.currentSource:pause() end)
    else
      pcall(function() Audio.currentSource:play() end)
    end
  end
end

function Audio.setSfxMuted(muted)
  Audio.sfxMuted = muted == true
end

function Audio.playSfx(name, pitch, volume)
  if Audio.sfxMuted then return end
  local base = Audio.sfxCache[name]
  if base == nil then
    local path = "assets/audio/sfx/" .. name .. ".wav"
    if love.filesystem.getInfo(path) then
      local ok, src = pcall(love.audio.newSource, path, "static")
      base = ok and src or false
    else
      base = false
    end
    Audio.sfxCache[name] = base
  end
  if not base then return end
  local ok, inst = pcall(function() return base:clone() end)
  if ok and inst then
    inst:setPitch(pitch or 1.0)
    inst:setVolume(volume or 0.72)
    pcall(function() inst:play() end)
  end
end

return Audio
