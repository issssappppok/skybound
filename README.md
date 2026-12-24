# Skybound

A realistic flight simulator for Mac, Windows, phones and the browser. Six aircraft with working cockpits, six airports and an aircraft carrier, weather from clear sky to thunderstorm, flight lessons, missions and a career. A beginner is in the air within a minute, and the instruments, systems and autopilot work the way a pilot expects.

Everything in it is made by code: the ground, the clouds, the aircraft and the engine sound. No models, photos or recordings are loaded.

![An airliner over the city in the evening](docs/city.jpg)

## Download

| | File | Needs |
|---|---|---|
| **Mac** | [Skybound-Mac.dmg](../../releases/latest/download/Skybound-Mac.dmg) | macOS 13 or newer, Apple chip or Intel |
| **Windows** | [Skybound-Windows-Setup.exe](../../releases/latest/download/Skybound-Windows-Setup.exe) | Windows 10 or 11, 64-bit |
| **Browser** | [Skybound-Browser.html](../../releases/latest/download/Skybound-Browser.html) | One file. Open it in a current Chrome, Edge, Safari or Firefox |

It works without the internet, and flights, career and settings stay on your computer.

### First start on a Mac

1. Open `Skybound-Mac.dmg` and drag Skybound onto the Applications folder.
2. Start Skybound. macOS says it could not check the app. Choose **Done**.
3. Open **System Settings**, **Privacy & Security**, scroll down and choose **Open Anyway**.

This is needed only once.

### First start on Windows

1. Open `Skybound-Windows-Setup.exe`. If Windows shows "Windows protected your PC", choose **More info**, then **Run anyway**.
2. Skybound installs without an administrator password and puts an icon on the desktop.

Mac and Windows show these warnings for every app whose maker has not bought a signing certificate.

## The first minute

Choose **Fly now**. You sit in a Skyhawk on the runway.

1. Press `.` to release the parking brake, then hold `R` for full throttle.
2. At 55 knots hold `S` to lift the nose. Keep 74 knots in the climb.
3. Press `C` to look from outside, and `Esc` for the menu, the map and the checklists.

| Keys | |
|---|---|
| `W` `S` `A` `D` or arrows | Pitch and roll |
| `Q` `E` | Rudder |
| `R` `F` | Throttle up, down |
| `[` `]` | Flaps up, down |
| `G` | Landing gear |
| `Space` | Wheel brakes |
| `Z` | Autopilot |
| `J` | Approach and autoland |
| `Enter` | Radio |
| `1` to `7` | Views |

Mouse, gamepad and joystick work too, and every key can be changed under **Controls**. On a phone or tablet the game shows its own touch controls. You can also steer by tilting it, if the browser allows that.

![Cockpit of the Skyhawk on the approach](docs/cockpit.jpg)

## What there is to do

- **Six aircraft:** C172 Skyhawk, S-2 Biplane, A32X Airliner, F-18X Naval Fighter, Bush Cub and LS-15 Sailplane.
- **Flight school:** eight lessons, from straight and level to instrument landings, autoland and the carrier.
- **Missions:** dead stick, storm approach, carrier trap, canyon run, bush delivery, fire bomber, search and rescue, air race and thermal hunter.
- **Career:** licences, paid contracts and your own aircraft.
- **Free flight:** any airport, time of day, weather and system failure.
- **Replay and photo mode** for every flight.

| | |
|---|---|
| ![Fighter on the catapult](docs/carrier.jpg) | ![Bush plane at the mountain strip](docs/mountain.jpg) |

![The same game on a phone](docs/phone.jpg)

## What is simplified

- The world is invented, there is no real map data. All six airports lie within about 100 km. Beyond them land and sea go on, without airports.
- Other aircraft fly fixed routes around the airports. There is no multiplayer.
- The aircraft follow published figures for speed, climb, glide and stall, but they are not certified training devices.
- Phones get a lighter picture: fewer trees and shapes, simpler clouds and shadows.

## Build it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run build    # the whole game in one file: dist/index.html
npm test         # 162 checks of physics, systems, autopilot, lessons and missions
npm run mac      # on a Mac: desktop/out/Skybound-Mac.dmg
npm run win      # on Windows or Linux with NSIS: desktop/out/Skybound-Windows-Setup.exe
```

| Folder | |
|---|---|
| `src` | The game |
| `desktop` | The Mac and Windows app around it, and how it is packed |
| `tests` | `npm test`, and tools that fly and measure the game in a real browser (they need [Playwright](https://playwright.dev), each file says how it is used at its top) |

Every push builds and tests the game. To bring out a new version, raise `version` in `desktop/package.json` and push: GitHub packs both apps, starts and flies them on a Mac (Apple chip and Intel) and on Windows, and puts them on the Releases page. If GitHub has no Mac with an Apple chip free, that one flight is left out and the release says so.

Made with [three.js](https://threejs.org) and [Electron](https://www.electronjs.org). See [THIRD-PARTY.md](THIRD-PARTY.md).
