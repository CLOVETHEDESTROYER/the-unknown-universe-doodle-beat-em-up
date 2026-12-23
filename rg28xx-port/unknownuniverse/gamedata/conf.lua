function love.conf(t)
  t.identity = "unknownuniverse"
  t.version = "11.5"
  t.console = false

  t.window.title = "The Unknown Universe (RG28XX)"
  t.window.width = 640
  t.window.height = 480
  t.window.resizable = true
  t.window.vsync = 1
  t.window.msaa = 0
  t.window.highdpi = false

  t.modules.audio = true
  t.modules.data = true
  t.modules.event = true
  t.modules.font = true
  t.modules.graphics = true
  t.modules.image = true
  t.modules.joystick = true
  t.modules.keyboard = true
  t.modules.math = true
  t.modules.mouse = false
  t.modules.physics = false
  t.modules.sound = true
  t.modules.system = true
  t.modules.thread = false
  t.modules.timer = true
  t.modules.touch = false
  t.modules.video = false
  t.modules.window = true
end
