-- Unified RG28XX Handheld + Desktop Keyboard input layer.
-- Supports native SDL2 GameController/Joystick (Knulli / PortMaster) AND gptokeyb/keyboard simultaneously!

local Input = {}

local ACTIONS = {
  "left", "right", "up", "down",
  "jump", "attack", "shoot", "special",
  "dash", "swap", "confirm", "cancel", "pause", "select"
}

Input.down = {}
Input.pressed = {}
Input.prev = {}

for _, a in ipairs(ACTIONS) do
  Input.down[a] = false
  Input.pressed[a] = false
  Input.prev[a] = false
end

local function readPad()
  local pads = love.joystick.getJoysticks()
  local pad = pads and pads[1]
  if not pad then
    return {}
  end

  local r = {}
  -- Support both SDL GameController mapping and raw hats/axes for maximum H700/Knulli compatibility
  if pad:isGamepad() then
    local lx = pad:getGamepadAxis("leftx") or 0
    local ly = pad:getGamepadAxis("lefty") or 0
    r.left = pad:isGamepadDown("dpleft") or lx < -0.4
    r.right = pad:isGamepadDown("dpright") or lx > 0.4
    r.up = pad:isGamepadDown("dpup") or ly < -0.4
    r.down = pad:isGamepadDown("dpdown") or ly > 0.4

    -- On RG28XX (Nintendo-style physical layout: B=South, A=East, Y=West, X=North):
    -- SDL standard maps South="a", East="b", West="x", North="y"
    r.jump = pad:isGamepadDown("a")
    r.shoot = pad:isGamepadDown("b")
    r.attack = pad:isGamepadDown("x")
    r.special = pad:isGamepadDown("y")
    r.dash = pad:isGamepadDown("leftshoulder") or (pad:getGamepadAxis("triggerleft") or 0) > 0.4
    r.swap = pad:isGamepadDown("rightshoulder") or (pad:getGamepadAxis("triggerright") or 0) > 0.4
    r.pause = pad:isGamepadDown("start")
    r.select = pad:isGamepadDown("back")
    r.confirm = pad:isGamepadDown("a") or pad:isGamepadDown("b") or pad:isGamepadDown("start")
    r.cancel = pad:isGamepadDown("x") or pad:isGamepadDown("back")
  else
    local hat = pad:getHatCount() > 0 and pad:getHat(1) or "c"
    local ax = pad:getAxisCount() >= 1 and pad:getAxis(1) or 0
    local ay = pad:getAxisCount() >= 2 and pad:getAxis(2) or 0
    r.left = hat:find("l") ~= nil or ax < -0.45
    r.right = hat:find("r") ~= nil or ax > 0.45
    r.up = hat:find("u") ~= nil or ay < -0.45
    r.down = hat:find("d") ~= nil or ay > 0.45
    r.jump = pad:isDown(1)
    r.shoot = pad:isDown(2)
    r.attack = pad:isDown(3)
    r.special = pad:isDown(4)
    r.dash = pad:isDown(5) or pad:isDown(7)
    r.swap = pad:isDown(6) or pad:isDown(8)
    r.select = pad:isDown(9)
    r.pause = pad:isDown(10)
    r.confirm = pad:isDown(1) or pad:isDown(2) or pad:isDown(10)
    r.cancel = pad:isDown(3) or pad:isDown(9)
  end
  return r
end

local function readKeys()
  local k = love.keyboard.isDown
  return {
    left = k("left") or k("a"),
    right = k("right") or k("d"),
    up = k("up") or k("w"),
    down = k("down") or k("s"),
    jump = k("z") or k("j"),
    attack = k("space") or k("f"),
    shoot = k("c") or k("k"),
    special = k("x") or k("r"),
    dash = k("lshift") or k("q"),
    swap = k("e") or k("rshift"),
    confirm = k("return") or k("space") or k("z"),
    cancel = k("escape") or k("backspace"),
    pause = k("return") or k("p"),
    select = k("tab") or k("backspace"),
  }
end

function Input.update()
  local pad = readPad()
  local key = readKeys()
  for _, a in ipairs(ACTIONS) do
    local now = (pad[a] == true) or (key[a] == true)
    Input.pressed[a] = now and not Input.prev[a]
    Input.down[a] = now
    Input.prev[a] = now
  end
  -- Standard PortMaster handheld combo: Select + Start exits cleanly to EmulationStation!
  if Input.down.select and Input.down.pause then
    love.event.quit()
  end
end

return Input
