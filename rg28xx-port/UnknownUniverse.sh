#!/bin/bash

XDG_DATA_HOME=${XDG_DATA_HOME:-$HOME/.local/share}

if [ -d "/opt/system/Tools/PortMaster/" ]; then
  controlfolder="/opt/system/Tools/PortMaster"
elif [ -d "/opt/tools/PortMaster/" ]; then
  controlfolder="/opt/tools/PortMaster"
elif [ -d "$XDG_DATA_HOME/PortMaster" ]; then
  controlfolder="$XDG_DATA_HOME/PortMaster"
elif [ -d "/userdata/system/.local/share/PortMaster" ]; then
  controlfolder="/userdata/system/.local/share/PortMaster"
else
  controlfolder="/roms/ports/PortMaster"
fi

source "$controlfolder/control.txt"
[ -f "${controlfolder}/mod_${CFW_NAME}.txt" ] && source "${controlfolder}/mod_${CFW_NAME}.txt"
get_controls

# Locate port directory dynamically (works on Knulli /userdata/roms/ports AND /roms/ports!)
GAMEDIR="$directory/ports/unknownuniverse"
if [ ! -d "$GAMEDIR" ]; then
  GAMEDIR="$(cd "$(dirname "$0")" && pwd)/unknownuniverse"
fi

CONFDIR="$GAMEDIR/conf"
mkdir -p "$CONFDIR"
cd "$GAMEDIR"

> "$GAMEDIR/log.txt" && exec > >(tee "$GAMEDIR/log.txt") 2>&1

export XDG_DATA_HOME="$CONFDIR"
export XDG_CONFIG_HOME="$CONFDIR"
export SDL_GAMECONTROLLERCONFIG="$sdl_controllerconfig"

# Mount PortMaster's shared LÖVE 11.5 runtime
if [ -f "$controlfolder/runtimes/love_11.5/love.txt" ]; then
  source "$controlfolder/runtimes/love_11.5/love.txt"
elif [ -f "$controlfolder/libs/love_11.5.squashfs" ]; then
  LOVE_RUNTIME="$controlfolder/libs/love_11.5.squashfs"
  pm_message "Using love_11.5.squashfs..."
else
  pm_message "Missing PortMaster love_11.5 runtime! Install love_11.5.squashfs in PortMaster/libs/."
  sleep 5
  exit 1
fi

if [ -n "$LOVE_GPTK" ]; then
  $GPTOKEYB "$LOVE_GPTK" -c "$GAMEDIR/unknownuniverse.gptk" &
fi

pm_platform_helper "$LOVE_BINARY"
$LOVE_RUN "$GAMEDIR/gamedata"

pm_finish
