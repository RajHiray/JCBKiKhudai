# JCBkiKhudai: game plan

**Status:** built. Stages 0 to 12 and Free Dig are playable. To start, see [Run the game on your computer](docs/RUNNING-LOCALLY.md). What still needs you is in [section 7](#7-build-order).

JCBkiKhudai is a 3D practice game for learning the rear excavator arm of a JCB backhoe loader. You play with two joysticks, as in the real cab, and go from single movements to digging a full trench.

**The machine this plan is based on:** a JCB backhoe loader with two joysticks beside the seat. The operator faces the rear arm (boom, dipper and bucket) and digs in natural soil.

The plan in brief:

- **Stages:** one setup stage and 12 practice stages, covering all 12 techniques on your list.
- **Controls:** gamepad, keyboard or touch screen, including touch laptops. Every screen works by touch alone.
- **Technology:** one web game built with TypeScript and Three.js. The same code is packaged as a Windows `.exe` and an Android app, and could become an iOS app if you want it.
- **Needed from you:** which joystick raises the boom on your machine. The game asks this when it starts, because it cannot know which directions are correct for you.

## Contents

1. [Confirm your control pattern first](#1-confirm-your-control-pattern-first)
2. [How the game plays](#2-how-the-game-plays)
3. [Stages at a glance](#3-stages-at-a-glance)
4. [Stages one by one](#4-stages-one-by-one)
5. [Scoring](#5-scoring)
6. [Technology](#6-technology)
7. [Build order](#7-build-order)
8. [Decisions needed from you](#8-decisions-needed-from-you)
9. [Limits and risks](#9-limits-and-risks)
10. [Sources](#10-sources)

## 1. Confirm your control pattern first

There are two common joystick patterns, SAE and ISO. The directions below are from the operator's seat, facing the rear arm. Forward means pushing the stick away from you, and back means pulling it toward you.

| Movement                | SAE (backhoe style) | ISO (excavator style) |
| ----------------------- | ------------------- | --------------------- |
| Boom up                 | Left stick back     | Right stick back      |
| Boom down               | Left stick forward  | Right stick forward   |
| Dipper out              | Right stick forward | Left stick forward    |
| Dipper in               | Right stick back    | Left stick back       |
| Bucket curl (gather)    | Right stick left    | Right stick left      |
| Bucket uncurl (release) | Right stick right   | Right stick right     |
| Swing left              | Left stick left     | Left stick left       |
| Swing right             | Left stick right    | Left stick right      |

Only the boom and dipper change hands. In both patterns, swing is on the left stick and the bucket is on the right stick.

**Check the movement, not just the name.** Manufacturers do not always use these labels the same way, some machines can switch patterns, and some have levers instead of joysticks. To confirm yours:

1. Read the control decal in the cab and the operator's manual.
2. Ask a qualified operator to show you which stick raises the boom.
3. Ask whether the machine has a pattern switch. If it does, check it every time before you start.

The game has no default pattern. It asks "Which stick raises the boom?" and then shows the full table so you can compare every direction with your decal.

| Your answer    | What the game does                                                         |
| -------------- | -------------------------------------------------------------------------- |
| Left stick     | Uses the SAE pattern                                                       |
| Right stick    | Uses the ISO pattern                                                       |
| Something else | Lets you set each direction yourself                                       |
| Not sure       | Lets you try both, and marks every lesson "not confirmed for your machine" |

Other names you may hear: stick or arm (dipper), slew (swing), outriggers (stabilisers).

## 2. How the game plays

1. **Control check.** Choose your control pattern, as above. This appears on the first run and stays available in Settings.
2. **Input check.** Try your gamepad, keyboard or touch screen, and see both sticks respond. On a touch screen, this includes moving both sticks at the same time.
3. **Stage map.** Pick a stage. Each pass unlocks the next one.
4. **Warm-up.** For 20 seconds the game calls out movements such as "Boom up!" and you move the correct stick in the correct direction.
5. **Lesson card.** Shows the joystick movement, machine response, movement sequence, coordination, beginner mistake and practical tip.
6. **Watch.** A see-through ghost arm does the movement while on-screen sticks show what the hands do.
7. **Practise.** You do it at half speed, with hints.
8. **Test.** You do it at normal speed, without hints.
9. **Result.** You get a score, up to three stars and the one thing to fix next, such as "You stopped the boom late 3 times". Meeting the pass mark on the stage card scores 70% and unlocks the next stage. Doing better earns more stars.

### Camera views

| View | What it is for                                                    |
| ---- | ----------------------------------------------------------------- |
| Cab  | What the operator really sees. The final job uses only this view  |
| Side | Shows the boom, dipper and bucket angles, and the cut in the soil |
| Top  | Shows the swing and where the soil lands                          |

### Controls

| Device          | Left stick           | Right stick           | Notes                                                                      |
| --------------- | -------------------- | --------------------- | -------------------------------------------------------------------------- |
| Gamepad (best)  | Left thumbstick      | Right thumbstick      | Closest low-cost match to two real joysticks                               |
| Keyboard        | W A S D              | Arrow keys            | Keys are only on or off, so the game builds up speed gently                |
| Touch laptop    | Left finger or thumb | Right finger or thumb | Two on-screen sticks in the lower corners. Keyboard and gamepad still work |
| Phone or tablet | Left thumb           | Right thumb           | The same on-screen sticks, screen held sideways                            |

### Touch screens

Everything in the game works by touch alone, on a touch laptop, tablet or phone. You can also switch between touch, keyboard and gamepad at any time.

- **Two sticks at once.** Each hand has its own on-screen stick, so two-stick movements work just as they do on a gamepad.
- **Speed control.** A small drag moves the arm slowly, and a longer drag moves it faster. Lift your finger and the stick returns to centre.
- **Shown automatically.** The touch sticks appear when you touch the screen and hide when you use a gamepad or keyboard. Settings can keep them always on or always off.
- **Adjustable.** You can move and resize the sticks. They start a little in from the screen edges, because Windows opens its own panels when you swipe in from the left or right edge. On Windows 11 you can turn those swipes off in the Windows Settings app, under Bluetooth & devices > Touch.
- **Finger-sized buttons.** Menus, stage cards, camera views, pause and restart all use buttons at least 48 by 48 pixels, with space between them.
- **Nothing hidden.** No action or hint needs a mouse hover, a right-click or a keyboard shortcut.
- **No accidental scrolling or zooming** while you play.

## 3. Stages at a glance

| Stage | Name                         | Technique from your list                  |
| ----- | ---------------------------- | ----------------------------------------- |
| 0     | Machine check and safe setup | Machine setup                             |
| 1     | Boom up and down             | 1. Boom movement                          |
| 2     | Dipper out and in            | 2. Dipper arm movement                    |
| 3     | Bucket curl and uncurl       | 3. Bucket curling, 4. Bucket uncurling    |
| 4     | Swing left and right         | Added (see below)                         |
| 5     | Smooth control               | 10. Smooth operation                      |
| 6     | Two sticks together          | 8. Combined joystick control              |
| 7     | Arm positioning              | 9. Arm positioning                        |
| 8     | Teeth on target              | 5. Digging position, 11. Bucket alignment |
| 9     | First full bucket            | 6. Soil excavation                        |
| 10    | Dig, swing, dump, repeat     | 12. Repeated digging cycle                |
| 11    | Trench                       | 7. Trench excavation                      |
| 12    | Final job                    | All of them, without hints                |

Two things were not on your list and have been added. **Swing** is needed to carry soil to the dumping spot, and **safe setup** has to come before any digging.

**Free Dig** opens after Stage 9. It is an open field with no score, for practising anything you like.

## 4. Stages one by one

All pass marks are starting values, to be adjusted after you play-test each stage.

### Stage 0: Machine check and safe setup

- **Parts to name:** boom, dipper, bucket, teeth, stabilisers, front bucket, left and right joysticks.
- **Setup sequence:** (1) Check for people, overhead wires and buried services. (2) Parking brake on, transmission in neutral. (3) Front bucket down on the ground. (4) Stabilisers down, machine level. (5) Seat turned to the rear and locked, belt on. (6) Joysticks switched on, if your machine has an enable button.
- **Beginner mistake:** digging without the stabilisers down, so the machine rocks.
- **Practical tip:** on soft ground, put pads or timber under the stabilisers. In India, the Call Before u Dig (CBuD) app helps you find who owns buried services at a site.
- **Pass:** every step done in order, and the control check completed.

### Stage 1: Boom up and down

- **Joystick movement:** SAE: left stick back for up, forward for down. ISO: right stick back for up, forward for down.
- **Machine response:** the whole arm rises or lowers.
- **Movement sequence:** (1) Raise to the top marker. (2) Stop and hold for 2 seconds. (3) Lower to the bottom marker. (4) Stop before the bucket touches the ground.
- **Coordination:** none yet. Keep the other stick still.
- **Beginner mistake:** letting the boom drop fast and stopping hard, which rocks the machine.
- **Practical tip:** start easing the stick to centre before the marker, not at it.
- **Pass:** 5 clean stops inside the marker zones.

### Stage 2: Dipper out and in

- **Joystick movement:** SAE: right stick forward for out, back for in. ISO: left stick forward for out, back for in.
- **Machine response:** the bucket moves away from or toward the machine in a curve. It is lowest when the dipper is vertical.
- **Movement sequence:** (1) Raise the boom to a safe height. (2) Move the dipper out to the far marker and stop. (3) Bring it in to the near marker and stop.
- **Coordination:** set the boom height first, then move only the dipper.
- **Beginner mistake:** pulling the dipper in too far, so the bucket hits the machine.
- **Practical tip:** learn what a vertical dipper looks like from the seat. It is your starting reference for digging.
- **Pass:** 5 clean stops with no contact.

### Stage 3: Bucket curl and uncurl

- **Joystick movement:** both patterns: right stick left to curl, right to uncurl.
- **Machine response:** curling turns the teeth in to hold soil. Uncurling turns them out to release soil or get ready to dig.
- **Movement sequence:** (1) Uncurl fully (empty). (2) Curl until the teeth point at the ground (ready). (3) Curl fully (holding). (4) Uncurl to release.
- **Coordination:** keep the boom and dipper still, and watch only the bucket.
- **Beginner mistake:** still holding the stick over after the bucket has reached its limit.
- **Practical tip:** remember three positions: ready, holding, empty.
- **Pass:** reach each called position 3 times, within 10°.

### Stage 4: Swing left and right

- **Joystick movement:** both patterns: left stick left to swing left, right to swing right.
- **Machine response:** the whole arm turns to that side. The full range is about 180°.
- **Movement sequence:** (1) Raise the bucket clear of the ground. (2) Check that the swing area is empty. (3) Swing to the marker. (4) Ease off early and stop. (5) Return to centre.
- **Coordination:** raise first, then swing. Stage 6 joins the two.
- **Beginner mistake:** swinging before the bucket is clear.
- **Practical tip:** ease off early, because a heavy arm takes time to stop.
- **Pass:** 6 stops within 5°, and an immediate stop when a person walks into the swing area.

### Stage 5: Smooth control

- **Joystick movement:** every movement so far, in the same directions, using only part of the stick's travel.
- **Machine response:** a small stick movement is slow, and a bigger one is faster.
- **Movement sequence:** (1) Ease the stick in over about a second. (2) Hold it steady. (3) Ease it back to centre over about a second.
- **Coordination:** one movement at a time, with every start and stop gentle.
- **Beginner mistake:** flicking the stick on and off, which makes the arm jerk.
- **Practical tip:** rest your forearms, and move the sticks with your wrists and fingers.
- **Pass:** carry a bucket of water from one side to the other and spill less than 10%.

### Stage 6: Two sticks together

The main drill is moving the teeth along a flat line. Two shorter drills follow: raising while swinging, and tracing a square.

- **Joystick movement:** pull both sticks back for dipper in and boom up, then ease the boom stick forward. SAE: the right stick is the dipper and the left is the boom. ISO: the left stick is the dipper and the right is the boom.
- **Machine response:** the teeth travel in a straight, level line instead of a curve.
- **Movement sequence:** (1) Start with the dipper out and the teeth just above the line. (2) Bring the dipper in while raising the boom slightly. (3) Once the dipper passes vertical, lower the boom slightly. (4) Throughout, open the bucket a little to keep its angle the same.
- **Coordination:** the dipper leads, the boom corrects the height and the bucket holds its angle.
- **Beginner mistake:** moving one stick, stopping, then moving the other. This makes a staircase instead of a line.
- **Practical tip:** start slowly with only the dipper and boom. Add the bucket when the line is straight.
- **Pass:** stay within 10 cm of a 2.5 m line.

### Stage 7: Arm positioning

- **Joystick movement:** mostly dipper and bucket, with small boom corrections. SAE: right stick for dipper and bucket, left stick for the boom. ISO: left stick for the dipper, right stick for the bucket and boom. The directions are the same as in Stages 1 to 3.
- **Machine response:** the boom stays fairly upright while the dipper and bucket reach the digging area.
- **Movement sequence:** (1) Set the boom in the green zone. (2) Move the dipper until the bucket is above the flag. (3) Turn the bucket until the teeth face the ground. (4) Lower the boom gently to touch the flag.
- **Coordination:** move the dipper and bucket together. Use the boom only for the final height.
- **Beginner mistake:** working at full stretch with a low boom, where the arm is weakest and the machine is least stable.
- **Practical tip:** if you cannot reach comfortably, move the machine instead of stretching the arm.
- **Pass:** touch 6 flags (near, middle and far) with the boom in the green zone for 80% of the time.

### Stage 8: Teeth on target

- **Joystick movement:** to open the bucket, both patterns: right stick right. To lower the boom, SAE: left stick forward. ISO: right stick forward.
- **Machine response:** the teeth meet the ground first, at an angle that cuts.
- **Movement sequence:** (1) Set the dipper about 0.6 m past vertical, away from the machine. (2) Turn the bucket until the teeth point into the ground at about 45°. (3) Lower the boom gently until the teeth touch. (4) Stop.
- **Coordination:** finish setting the bucket angle while the boom comes down, before contact.
- **Beginner mistake:** landing on the flat bottom of the bucket, which presses the soil instead of cutting it.
- **Practical tip:** if the angle is wrong, lift and set it again. Do not twist the bucket on the ground.
- **Pass:** 5 touches in a row, within 10 cm of the mark and 10° of the target angle.

### Stage 9: First full bucket

- **Joystick movement:** dipper in, then add curl. SAE: pull the right stick back, then move it diagonally back and left. ISO: pull the left stick back, then move the right stick left.
- **Machine response:** the teeth shave off a layer of soil and the bucket fills.
- **Movement sequence:** (1) Touch the teeth to the ground as in Stage 8. (2) Lower the boom slightly so they bite. (3) Bring the dipper in. (4) Curl as the bucket fills. (5) Curl fully, then raise the boom.
- **Coordination:** the dipper digs, the curl collects and the boom sets the depth.
- **Beginner mistake:** biting too deep, so the bucket stalls.
- **Practical tip:** if the bucket stalls, raise the boom slightly and keep curling.
- **Pass:** 3 buckets at least 80% full, in layers 7.5 to 15 cm deep.

### Stage 10: Dig, swing, dump, repeat

- **Joystick movement:** to raise and swing, SAE: left stick back, then diagonally back and to the side. ISO: right stick back, then left stick to the side. To release the soil, both patterns: right stick right.
- **Machine response:** the arm lifts the full bucket out, turns to the soil pile and empties it.
- **Movement sequence:** (1) Position the bucket over the digging area. (2) Lower and extend the arm. (3) Engage the teeth. (4) Curl to collect soil. (5) Raise and swing. (6) Release the soil on the pile. (7) Return and repeat.
- **Coordination:** once the bucket is clear, raise and swing together. On the way back, combine swing, dipper out and bucket angle.
- **Beginner mistake:** swinging before the bucket clears the edge, or dumping too close to the edge.
- **Practical tip:** be tidy first. Speed comes once you no longer have to think about each step.
- **Pass:** 5 cycles in the correct order, with an average fill of 80% and all soil at least 1 m from the edge.

### Stage 11: Trench

- **Joystick movement:** all movements. For a level floor, use the flat line from Stage 6: both sticks back, then ease the boom stick forward.
- **Machine response:** the trench gets deeper in even layers, with a level floor and straight sides.
- **Movement sequence:** (1) Cut a thin layer along the marked line. (2) Dump it on the pile. (3) Repeat layer by layer to the target depth. (4) Level the floor with one light pass.
- **Coordination:** the dipper pulls, the boom holds the depth and the bucket holds its angle. Swing only when the bucket is clear.
- **Beginner mistake:** digging under the stabilisers, or scraping the trench wall with the swing.
- **Practical tip:** pick a mark on the dipper and compare it with ground level to judge depth.
- **Safety lesson:** in soil, a trench deeper than 1.5 m needs shoring before anyone enters (India's IS 3764). The game's trench is 1 m deep.
- **Pass:** a trench 3 m long and 1 m deep, with the floor level within 10 cm and the soil pile at least 1 m from the edge.

### Stage 12: Final job

- **Task:** set the machine up, dig a marked trench, make a tidy soil pile, level the floor and park safely.
- **Rules:** cab view only, normal speed, no hints.
- **Pass:** 70% overall and no serious safety mistake. India's Backhoe Loader Operator qualification also needs at least 70% overall, but passing the game is not a certificate.

## 5. Scoring

| Scored       | How it is measured                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------ |
| Accuracy     | Distance and angle from the target                                                                     |
| Smoothness   | Sudden changes in arm speed                                                                            |
| Coordination | Share of moving time with two or more movements running together (from Stage 6)                        |
| Digging      | Bucket fill, layer depth, stalls and spilled soil (from Stage 9)                                       |
| Safety       | Hitting the machine, swinging near a person, soil too close to the edge, digging under the stabilisers |
| Time         | Always shown, but scored only from Stage 10, so you are not rushed while learning                      |

## 6. Technology

**Recommended: a web game in TypeScript and Three.js.**

- One codebase covers every platform you listed.
- You can play in a browser from the first build, before any installer or app store work.
- The tools are free and open source (MIT or Apache-2.0 licences).
- 3D gives you the cab view and the swing. The side view can still look like a simple 2D trainer, because the boom, dipper and bucket all move in one flat plane.

### Where it will run

| Order | Platform           | How                                        | What it needs                                                                                       |
| ----- | ------------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| 1     | Local play on a PC | One HTML file you double-click             | Nothing to install. To be proven in Phase 0, with the installable web page as the backup            |
| 1     | Static web page    | GitHub Pages, installable for offline play | Your approval to publish. Free for this public repository                                           |
| 2     | Windows `.exe`     | Tauri, built by GitHub Actions             | Free. Windows may show a warning because the app is unsigned                                        |
| 3     | Android            | Capacitor, as an APK                       | Free on your own phone. Play Store: $25 once, plus 12 testers for 14 days on a new personal account |
| 4     | iOS                | Capacitor                                  | A Mac build machine. App Store: Apple Developer Program at $99 a year                               |

Until the phone apps exist, a phone can use the web page and add it to the home screen.

### Engines compared

| Option                | Good for                                     | Drawback for this game                                                                               |
| --------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Three.js (chosen)** | Light 3D in any browser, all in plain code   | A 3D library, not a full engine, so input, sound and scoring are added separately                    |
| Babylon.js            | Complete web game engine                     | Larger than this game needs                                                                          |
| Godot 4               | Visual editor, exports to all your platforms | Its own documentation says phone apps run much better than its web version, and web comes first here |
| Unity                 | Powerful 3D on all your platforms            | Heaviest setup, for features this game would not use                                                 |
| Phaser                | Simple 2D games                              | No 3D, so no cab view or real swing                                                                  |

None of these comes with digging soil built in, so a heavier engine would not save that work.

### Main parts

| Part          | Approach                                                                                                                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arm movement  | Each stick direction sets the speed of one joint, with limits and gentle acceleration. No physics engine is needed                                                                                   |
| Arm speed     | Starts from published JCB 3CX/4CX test times (boom raise about 2.6 s, swing about 5 s), then tuned to your machine                                                                                   |
| Soil          | A grid of ground heights with 5 cm cells. The teeth remove soil, the bucket holds it, and dumping adds it to a pile that slumps naturally                                                            |
| Digging force | Cuts that are too deep or badly angled slow the arm and can stall it                                                                                                                                 |
| Controls      | Gamepad, keyboard and touch all become "left stick" and "right stick". One table then applies SAE, ISO or your custom pattern. All three stay active, so the game never has to guess the device type |
| Touch         | The browser's Pointer Events follow each finger separately, so both on-screen sticks work together. The same code runs in the web page, the Windows `.exe` and the phone apps                        |
| Lessons       | Text, targets and pass marks sit in data files, so they can be corrected without changing game code                                                                                                  |
| Sound         | Engine and hydraulic sounds change with load                                                                                                                                                         |
| Progress      | Saved on the device, with no account or server                                                                                                                                                       |
| Testing       | Automatic tests (Vitest and Playwright) for every control direction, both touch sticks held together, touch-only use of every screen, arm limits, soil volume and scoring                            |

## 7. Build order

| Phase             | What you get                                                                                                                                | Stages    | Copilot working time |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------- |
| 0. Setup          | Control check and input check screens, on-screen touch sticks, automatic tests, and a small digging test, because soil is the riskiest part | None      | About 15 min         |
| 1. First playable | 3D machine, three camera views, warm-up, lesson cards and ghost arm                                                                         | 0 to 4    | About 30 min         |
| 2. Coordination   | Smoothness and coordination scoring, water bucket, flat line and flag drills                                                                | 5 to 8    | About 20 min         |
| 3. Soil           | Digging, bucket fill, stalling, dumping and Free Dig                                                                                        | 9 and 10  | About 30 min         |
| 4. Trench         | Trench measuring, safety checks and the final job                                                                                           | 11 and 12 | About 20 min         |
| 5. Apps           | Windows `.exe`, then Android                                                                                                                | All       | About 45 min         |

Each phase ends with you playing it and saying what feels wrong. The next phase starts after that. A phase is finished only when every new screen also works by touch.

The times are rough and add up to under 3 hours. They cover Copilot writing, building and testing the game. They do not include your play-testing, changes you ask for afterwards, app store waiting periods or iOS, which depends on having a Mac build machine and an Apple account.

**Later ideas, not in this plan:** truck loading, backfilling, harder soils, the front loader, and moving the machine along a longer trench.

## 8. Decisions needed from you

Work can start with the defaults. The first question matters most.

| Question                                                | Why it matters                                                   | Default until you answer                                                                                           |
| ------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Which JCB model is it, and which stick raises the boom? | Correct joystick directions and arm size                         | Both patterns offered and marked "not confirmed". Arm size from public JCB 3CX figures (about 4.2 m digging depth) |
| Will you play mostly on a laptop or a phone?            | Which screen size is designed first                              | Laptop, with or without a touch screen                                                                             |
| Do you have a gamepad?                                  | Its two thumbsticks are the best low-cost practice for two hands | Keyboard and touch also work                                                                                       |
| English only, or Hindi as well?                         | Text is easier to separate at the start                          | English first, with text kept separate so Hindi can be added                                                       |
| Only for you, or public?                                | Publishing, and use of the JCB name                              | Local only, with nothing published                                                                                 |

## 9. Limits and risks

- **It does not replace real training.** The game builds hand memory and the order of steps. It cannot teach the feel of a real machine, ground conditions or site safety. Follow your machine's manual and a qualified trainer.
- **The JCB name is a registered trademark.** Before publishing, get permission or choose a neutral name, and do not use the JCB logo. App stores can reject apps that use a brand without permission.
- **Soil is simplified.** A height grid cannot show undercut or collapsing walls. The game will mark undercutting as a mistake instead.
- **Keys and glass do not feel like a joystick.** A touch screen allows finer control than keys, but you cannot feel where the stick's centre is. Use a gamepad from Stage 5 onward if you can.
- **Touch on a laptop needs a real test.** Automatic tests can prove the sticks work, but not that they are comfortable on an upright screen. If you have a touch laptop, try it in Phase 0.
- **Older phones may be slow.** The Phase 0 digging test will show this early, and a low-detail setting can help.
- **Gamepads on iPhone need testing.** Touch will be the default there.
- **Android install rules are changing.** Google plans to require verified developers for app installs worldwide in 2027. Its free hobby account allows up to 20 devices.

## 10. Sources

Checked on 22 and 23 December 2026 from search extracts of these pages, not the full documents. Your own machine's manual overrides all of them.

- **Control patterns:** [Newton Institute of Technology](https://niteducation.com/resources/excavator-joystick-controls/), which also covers the JCB and Caterpillar label difference, and [Desi Machines](https://desimachines.com/excavator-guide/joystick-controls/)
- **Digging method:** John Deere operator's manuals for the [410G](http://manuals.deere.com/omview/OMT166701_19/TX_35_BG248_19_29AUG97_1.htm) and [710D](http://manuals.deere.com/omview/OMT164842_19/TX_35_BG766_19_20FEB97_1.htm) backhoe loaders
- **Teeth angle:** [Backhoe Operator field guide](https://backhoeoperator.com/backhoe-operator-bucket-operation/)
- **Swing range:** [Backhoe Operator excavation techniques](https://backhoeoperator.com/backhoe-operator-excavation-techniques/)
- **Setup and safety:** [Oregon Department of Transportation](https://www.oregon.gov/odot/Programs/T2/TailgateTalks/BackhoeOperationJobsite.PDF) and [John Deere](http://manuals.deere.com/cceomview/OMLVU18410_B6/Output/OMLVU18410_B65.html)
- **Trench rules (IS 3764):** [ISCodeHub](https://www.iscodehub.com/is/is-3764)
- **Buried services in India:** [Call Before u Dig](https://cbud.gov.in/about-us.html)
- **Operator qualification in India:** [IES/Q0101 Backhoe Loader Operator](https://iescindia.com/wp-content/uploads/2026/10/IES_Q0101_v4.0.pdf)
- **JCB 3CX size and speed:** [3CX brochure](https://www.equipmentplaza.com/wp-content/uploads/2024/07/JCB-3cx-specs.pdf) and [3CX/4CX joystick control notes](https://jcbpro.com.tr/jcb-diagrams-and-manuals_en/jcb-3cx-4cx-diagrams-and-manuals_en/jcb-3cx-4cx-servo-controls-joysticks_en/)
- **JCB trademark:** [Trademarkia record](https://www.trademarkia.com/jcb-87486509)
- **Windows app:** [Tauri installer guide](https://v2.tauri.app/distribute/windows-installer/)
- **Android:** [Play Store testing rules](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en), [developer verification](https://android-developers.googleblog.com/2026/06/android-developer-verification.html), and [store fees](https://spreadcast.app/blog/how-to-publish-an-app-on-google-play), which also covers Apple's fee
- **Touch screens:** [Using several fingers at once](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Multi-touch_interaction) and [Windows touch gestures](https://support.microsoft.com/en-gb/windows/hardware/input-devices/touch-gestures-for-windows)
- **Web version:** [Gamepad support](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) and [Godot web export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)
