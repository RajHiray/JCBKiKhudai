# Build the game and its apps

To simply play, see [Run the game on your computer](RUNNING-LOCALLY.md). This page is about making the files you can share or install.

## Let GitHub build everything

The **Build** workflow runs on every pull request, on every push to `main`, and when you start it yourself from the **Actions** tab. It checks the code first and only then builds the apps.

GitHub holds the run when Copilot pushed the change. In that case, press **Approve and run workflows** on the pull request first.

To download the results, open a finished run and scroll to **Artifacts**:

| Artifact                   | What it is                       | How to use it                                   |
| -------------------------- | -------------------------------- | ----------------------------------------------- |
| `JCBkiKhudai-setup.exe`    | Windows installer                | Run it, then start the game from the Start menu |
| `JCBkiKhudai-portable.exe` | Windows app without an installer | Double-click it                                 |
| `JCBkiKhudai.apk`          | Android app                      | Copy it to an Android phone and open it         |
| `JCBkiKhudai-single-file`  | Zip with one HTML file           | Unzip it and double-click the file              |
| `JCBkiKhudai-web`          | Zip with the web version         | Unzip it onto any web server                    |

GitHub asks you to sign in before you can download artifacts, and deletes them after 90 days by default.

**Windows** may show a blue "Windows protected your PC" warning, because the app is not signed. Choose **More info > Run anyway** if the file came from your own build. The portable `.exe` needs Microsoft's WebView2, which Windows 11 already has.

**Android** asks you to allow installs from the app you open the file with. This is a debug build for your own phone. The Play Store needs a signed release build.

Nothing is published automatically. Hosting the web version or using an app store is a separate decision, explained in [the plan](../PLAN.md#where-it-will-run).

## Build on your own computer

All builds need Node.js 24 or newer and `npm ci` first.

### Web version and single file

```sh
npm run build
```

### Windows app

Needs Windows, [Rust](https://rustup.rs/) 1.92 or newer and the [Microsoft C++ Build Tools](https://v2.tauri.app/start/prerequisites/#windows).

```sh
npm run desktop:build
```

The installer is in `src-tauri/target/release/bundle/nsis` and the portable app is `src-tauri/target/release/jcbkikhudai.exe`.

### Android app

Needs Java 21 and [Android Studio](https://developer.android.com/studio), which includes the Android SDK.

```sh
npm run android:sync
cd android
./gradlew assembleDebug
```

On Windows, use `gradlew assembleDebug`. The app is `android/app/build/outputs/apk/debug/app-debug.apk`.

### iPhone and iPad

There is no iOS app yet, because building one needs a Mac, and sharing it needs an Apple developer account. The web version should run in Safari, but nobody has tried it there yet.

## Release a new version

1. Change `version` in `package.json`. The Windows and Android apps read it from there.
2. For Android, also raise `versionCode` in `android/app/build.gradle`.
3. Push the change and download the artifacts from the run.

After changing `public/icon.svg`, run `npm run icons` for the web icons. The Windows and Android icons are separate files. To make a new set to copy from, run `npx tauri icon public/icon-512.png -o new-icons`.
