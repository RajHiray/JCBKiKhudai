# JCBkiKhudai

A 3D practice game for learning to operate the rear excavator arm of a JCB backhoe loader, one joystick movement at a time. It runs on your own computer and works with a touch screen, a keyboard or a gamepad.

## Play it

You need [Node.js](https://nodejs.org/) 24 or newer. Open a terminal and run:

```sh
git clone https://github.com/RajHiray/JCBKiKhudai.git
cd JCBKiKhudai
npm ci
npm run dev
```

Then open <http://localhost:5173>.

> Until pull request #1 is merged, the game is on its branch. Run `git switch copilot/plan-and-project-setup` after `cd JCBKiKhudai`.

**[Run the game on your computer](docs/RUNNING-LOCALLY.md)** explains every step. It also shows how to make one file you can double-click, how to play on a phone, and what to do if something goes wrong.

## What you will practise

| Stages    | What you learn                                                      |
| --------- | ------------------------------------------------------------------- |
| 0         | Checking and setting up the machine safely                          |
| 1 to 4    | Boom, dipper, bucket and swing, one at a time                       |
| 5 to 8    | Smooth movement, both sticks together, arm position and teeth angle |
| 9 and 10  | Filling the bucket, then the full dig, swing, dump and repeat cycle |
| 11 and 12 | Digging a level trench, then a whole job without hints              |

In stages 1 to 11 you read a short lesson, watch the movement, practise it at half speed with hints, and then take a test. The final job is a test straight away. Each pass opens the next stage. Free Dig, an open field with no score, opens after stage 9.

## Controls

| Device                              | Left stick              | Right stick              |
| ----------------------------------- | ----------------------- | ------------------------ |
| Touch screen                        | Round stick on the left | Round stick on the right |
| Keyboard                            | W A S D                 | Arrow keys               |
| Gamepad (closest to real joysticks) | Left thumbstick         | Right thumbstick         |

You can switch between them at any time, and every menu and button works by touch alone.

## Check your joystick pattern first

Backhoe loaders do not all use the same joystick pattern. On some machines the left stick raises the boom (SAE), and on others the right stick does (ISO). The game supports both, plus custom layouts, and does not pick one for you. See [how to confirm your control pattern](PLAN.md#1-confirm-your-control-pattern-first).

## Where it runs

| Platform        | How to get it                                               |
| --------------- | ----------------------------------------------------------- |
| Web browser     | Run it as above, or make one file you can double-click      |
| Windows         | An installer and a portable `.exe`, built by GitHub Actions |
| Android         | An `.apk`, built by GitHub Actions                          |
| iPhone and iPad | No app yet                                                  |

[Build the game and its apps](docs/BUILDING.md) explains where to download the finished files and how to build them yourself.

## Documentation

- [Run the game on your computer](docs/RUNNING-LOCALLY.md): what to install, steps, commands and fixes
- [Build the game and its apps](docs/BUILDING.md): the build pipeline, Windows and Android
- [Architecture](docs/ARCHITECTURE.md): how the code is organised and where to change things
- [Game plan](PLAN.md): every stage in detail, the reasons behind the design, and its sources

## Safety

This game is a practice aid. It does not replace your machine's operator's manual, supervised training or a licence.

JCB is a registered trademark of J.C. Bamford Excavators Limited. This is an independent learning project and is not connected with JCB.
