# My Breath

A calm, private breathing app for Android. The tide rises as you breathe in and falls as you breathe out. Everything is included: no paid tier, no account and no ads.

<p>
<img src="docs/home.png" width="200" alt="Home screen with a suggested pattern">
<img src="docs/session.png" width="200" alt="A session, with the tide rising on the in-breath">
<img src="docs/ice.png" width="200" alt="Ice Breathing settings">
<img src="docs/sounds.png" width="200" alt="Sound mixer">
</p>

## Install

1. On your phone, download [my-breath.apk](https://github.com/jjbasken/MyBreath/releases/latest/download/my-breath.apk) (Android 10 or newer).
2. Open it and allow installs from that source. Android warns you because the app is not from the Play Store.

After that the app keeps itself up to date: it downloads new versions and shows an **Install** button on the home screen. The first time, Android asks you to allow My Breath to install apps.

## Features

- **25 breathing patterns** for calm, sleep, focus, energy and training, including box, 4-7-8, coherent and alternate nostril breathing
- **Ice Breathing**: 1 to 10 rounds, with adjustable breaths, pace and hold length
- **Pattern builder**: make your own, or customise most of the built-in ones
- **Sound mixer**: seven sounds and binaural beats, all generated on the device, with a sleep timer
- **Plays while locked**: sounds and sessions continue with the screen off
- **Cues**: chimes, a breath-like sound, spoken steps and vibration
- **Breath-hold timer** with charts
- **Seven-day course** on breathing basics
- **Progress**: streaks, minutes and session history
- **Daily reminders**, a dark screen for bedtime, and backup files you can save and restore

## Safety

Fast breathing and long breath-holds can make you faint. Do them sitting or lying down, and never in or near water, while driving, or standing. Ask a doctor first if you are pregnant or have a heart, lung, blood pressure or seizure condition. This app is for general wellbeing and is not medical advice.

## Privacy

Your history and settings stay on your phone, apart from backup files you save yourself and Android's own device backup, if you have it turned on.

The app goes online for one thing: checking this repository's releases for a new version, at most every six hours. GitHub sees that request like any other download. You can turn it off in Settings.

## Build it yourself

You need Linux with `bash`, `curl`, `unzip` and `zip`. On an ARM machine you also need x86 emulation, such as FEX, because Google only ships x86 build tools.

```bash
./get-tools.sh   # once: downloads JDK 17 and the Android build tools into tools/
./build.sh       # writes my-breath.apk
```

The first build creates `signing.keystore` and `signing.pass`. Keep them private and backed up, since an update only installs over an app signed with the same key. An APK you build yourself will not install over the one in this repository; save a backup in the app and uninstall that one first.

## Releases

Pushing a change to the app on `main` makes GitHub Actions run the tests, build and sign the APK, and publish it as the next version. Changes to the README alone do not. You can also start it by hand from the Actions tab.

It needs two repository secrets: `SIGNING_KEYSTORE` (`base64 -w0 signing.keystore`) and `SIGNING_PASS` (the contents of `signing.pass`). Without them it only runs the tests.

## Tests

The tests drive the app's screens in headless Firefox and need Python 3. They also check the updater's download code. Run `./get-tools.sh` first.

```bash
./test/all.sh
```

They do not cover the Android-only parts: vibration, spoken cues, notifications, installing updates and playback on a locked phone.

## Where things are

| Path | What it holds |
|---|---|
| `app/assets/data.js` | Patterns, sounds and lessons |
| `app/assets/app.js` | Screens and the session timer |
| `app/assets/audio.js` | Sound generation |
| `app/java/` | Android side: reminders, vibration, speech, locked playback, updates |

The app id is `io.github.jjbasken.mybreath`.

## Licence

[GPL-3.0](LICENSE). The bundled Familjen Grotesk font is under the [SIL Open Font License](app/assets/font-OFL.txt).
