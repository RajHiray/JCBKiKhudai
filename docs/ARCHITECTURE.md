# Architecture

The game follows clean architecture: the rules of the machine and the lessons know nothing about browsers, 3D drawing or buttons. That makes them easy to test, and lets the same code run on the web, Windows and Android.

## Layers

Each layer may only use the layers listed above it. Infrastructure and presentation may not use each other.

| Layer          | Folder               | What it holds                                                                                                       |
| -------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Shared         | `src/shared`         | Small helpers for maths and random numbers. Uses nothing else                                                       |
| Domain         | `src/domain`         | The machine, the soil, the exercises, scoring and the expert operator                                               |
| Content        | `src/content`        | Stage targets, pass marks and every word on screen                                                                  |
| Application    | `src/application`    | Settings, saved progress, combined stick input and the running session. `ports.ts` lists what it needs from outside |
| Infrastructure | `src/infrastructure` | Browser versions of those ports: keyboard, gamepad, storage and sound                                               |
| Presentation   | `src/presentation`   | Screens, touch sticks and the 3D view                                                                               |

`src/main.ts` is the only file that joins the layers together.

`npm run lint` enforces these rules (see `biome.json`). For example, it fails when domain code imports Three.js or uses `document`.

## What happens in each step

The simulation always advances in steps of 1/60 of a second, however fast the screen is.

1. `StickInput` reads the keyboard, gamepad and touch sticks and combines them.
2. `PlaySession` turns stick positions into commands, using the player's own pattern.
3. `Worksite` moves the arm, digs, pours soil and lets loose soil slide.
4. It returns an `Observation`: everything an operator could see or feel.
5. The exercise reads the observation, updates its progress and reports mistakes.
6. The screen draws the latest observation.

## Decisions worth knowing

- **No default joystick pattern.** A wrong direction would teach a bad habit, so the player must choose. Lesson texts never name a stick. The game fills in the right one from the player's pattern.
- **One table for all inputs.** `domain/controls/pattern.ts` is the only place that links sticks to movements. Its tests compare every direction with the table in [the plan](../PLAN.md#1-confirm-your-control-pattern-first).
- **The arm is not a physics simulation.** Each stick sets the speed of one joint, with limits and gentle acceleration. The soil then slows or stops the joint.
- **Soil has two layers per cell.** Firm soil keeps vertical trench walls. Loose soil slumps. Dug soil grows by 25%, as it does in real life.
- **The expert operator plays with real sticks.** It gives the Watch demonstrations and the practice hints, and tests use it to prove that every stage can be passed. Other tests push the sticks at random first, to prove that the hints always lead back.
- **Missing words are compile errors.** Every instruction has a fixed name, so a new language cannot leave a gap.

## Where to change things

| To change                        | Edit                                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Targets, pass marks, time limits | `src/content/stages.ts`                                                                                       |
| Any wording                      | `src/content/en.ts` and `src/content/en-lessons.ts`                                                           |
| Add a language                   | Write another `GameText` object like `en.ts` and pass it in `src/main.ts`                                     |
| Machine size and speed           | `src/domain/machine/spec.ts`                                                                                  |
| How soil resists and spills      | `src/domain/worksite/resistance.ts` and `bucket-load.ts`                                                      |
| A new kind of exercise           | Add a class in `src/domain/exercises`, list it in `stage-run.ts` and teach the expert in `src/domain/experts` |

Run `npm test` after changing targets or machine values. If a stage can no longer be passed, a test fails.

## Tests

| Folder       | What it checks                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit` | Stick directions, arm limits, soil volume, exercises, scoring, saved data, and an expert run of every stage                        |
| `tests/e2e`  | The finished builds in Google Chrome: keyboard, gamepad, two fingers at once, button sizes, the double-click file and offline play |
