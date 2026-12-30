# Run the game on your computer

This works the same on Windows, macOS and Linux.

## What you need

| Tool                                 | Version                      | What it is for                                                                                   | Check it with    |
| ------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------ | ---------------- |
| [Node.js](https://nodejs.org/)       | 24 or newer (26 recommended) | Runs and builds the game. It includes npm, which downloads the packages                          | `node --version` |
| [Git](https://git-scm.com/downloads) | Any current version          | Downloads the code. You can also use **Code > Download ZIP** on GitHub                           | `git --version`  |
| A web browser                        | Any current version          | Plays the game. The automatic browser tests need [Google Chrome](https://www.google.com/chrome/) |                  |

You also need an internet connection the first time, to download the packages. After that the game runs offline.

You do **not** need Rust, Java or Android Studio to play. Those are only for building the Windows and Android apps yourself, which is explained in [Building](BUILDING.md).

## Start the game

Open a terminal (on Windows: Command Prompt) and run these one at a time:

```sh
git clone https://github.com/RajHiray/JCBKiKhudai.git
cd JCBKiKhudai
npm ci
npm run dev
```

Then open <http://localhost:5173> in your browser. Press `Ctrl+C` in the terminal to stop.

Next time you only need `npm run dev`. Run `npm ci` again after you download a newer version of the code.

> Until pull request #1 is merged, the game is on its branch. Run `git switch copilot/plan-and-project-setup` after `cd JCBKiKhudai`.

## Make one file you can double-click

```sh
npm run build:single
```

This makes `dist/single/JCBkiKhudai.html`. Double-click it to play. It needs no server, no Node.js and no internet, so you can copy it to another computer or a USB stick.

## Play on your phone or tablet

Your phone and computer must be on the same Wi-Fi.

```sh
npm run dev -- --host
```

Open the `Network` address it prints, such as `http://192.168.1.20:5173`, on the phone. Hold the phone sideways.

## First steps in the game

1. Answer which stick raises the boom on your machine. The game never guesses this. Choose **Not sure** if you cannot check yet.
2. Move both sticks to see that they respond.
3. Start with stage 0. Each pass opens the next stage.

To look at any stage straight away, go to **Settings** and turn on **Open all stages, to try things out**.

## Controls

| Device       | Left stick              | Right stick              |
| ------------ | ----------------------- | ------------------------ |
| Keyboard     | W A S D                 | Arrow keys               |
| Touch screen | Round stick on the left | Round stick on the right |
| Gamepad      | Left thumbstick         | Right thumbstick         |

Hold `Shift` to move slowly on the keyboard. Press `Esc` to pause. You can switch between devices at any time.

## Useful commands

| Command            | What it does                                                             |
| ------------------ | ------------------------------------------------------------------------ |
| `npm run dev`      | Starts the game and reloads it when the code changes                     |
| `npm run build`    | Makes the web version in `dist/web` and the single file in `dist/single` |
| `npm run preview`  | Serves the finished web version at <http://localhost:4173>               |
| `npm test`         | Runs the unit tests                                                      |
| `npm run test:e2e` | Plays the finished builds in Google Chrome. Run `npm run build` first    |
| `npm run format`   | Formats the code and fixes simple problems                               |
| `npm run validate` | Runs every check: lint, types, tests, builds and browser tests           |

## If something goes wrong

| What you see                                | What to do                                                                                                |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `node` or `npm` is not recognised           | Install Node.js, then close and reopen the terminal                                                       |
| PowerShell says running scripts is disabled | Use Command Prompt instead of PowerShell                                                                  |
| `npm ci` warns about an unsupported engine  | Your Node.js is older than 24. Install a newer one                                                        |
| The game says it cannot show 3D graphics    | Turn on hardware acceleration in the browser's settings, or try another browser                           |
| The game is slow                            | In the game, go to **Settings > Picture** and choose **Faster, for older devices**                        |
| The gamepad does nothing                    | Press any button on it once. If that does not help, try Chrome or Edge, which recognise the most gamepads |
| Port 5173 is busy                           | The game starts on the next free port. Use the address shown in the terminal                              |
| `localhost:4173` shows an old version       | Reload twice. The offline copy updates in the background                                                  |
| Browser tests cannot find Chrome            | Install Google Chrome                                                                                     |
