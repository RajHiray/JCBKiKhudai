# JCBkiKhudai

A game for learning to operate the rear excavator arm of a JCB backhoe loader, one joystick movement at a time.

> **Status: planning.** There is no playable version yet. The full plan is in [PLAN.md](PLAN.md).

## What you will practise

- Boom, dipper, bucket and swing, one at a time
- Smooth movement with both joysticks together
- Setting the bucket teeth at the correct angle and filling the bucket
- The full dig, swing, dump and repeat cycle
- Digging a level trench

## How it will work

There is one setup stage and 12 practice stages. Each practice stage shows which stick to move, what the machine does, the steps, the common beginner mistake and a practical tip. You watch the movement, practise it with hints, then take a test. The last stage is a full job with no hints.

## Ways to play

- **Gamepad:** two thumbsticks, the closest low-cost match to real joysticks
- **Touch screen:** two on-screen joysticks on a touch laptop, tablet or phone
- **Keyboard:** W A S D for the left stick and the arrow keys for the right

You will be able to switch between them at any time, and every menu and button will work by touch alone. Details are under [touch screens](PLAN.md#touch-screens) in the plan.

## Check your joystick pattern first

Backhoe loaders do not all use the same joystick pattern. On some machines the left stick raises the boom (SAE), and on others the right stick does (ISO). The game will support both, plus custom layouts, and will not pick one for you. See [how to confirm your control pattern](PLAN.md#1-confirm-your-control-pattern-first).

## Planned platforms

1. Web browser, including offline play on a PC
2. Windows `.exe`
3. Android
4. iOS, if needed

The plan is to build one web game with TypeScript and Three.js, then package the same code for each platform. The reasons are in the [technology section](PLAN.md#6-technology).

## Safety

This game is a practice aid. It does not replace your machine's operator's manual, supervised training or a licence.

JCB is a registered trademark of J.C. Bamford Excavators Limited. This is an independent learning project and is not connected with JCB.
