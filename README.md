# Strength Coach

A training app that runs in the browser and works offline once it is on the home screen. Two programs: squat, bench press and deadlift, or a first pull-up with full-body training for beginners.

- iPhone: open the page in Safari, tap Share, then Add to Home Screen.
- Android: open the page in Chrome, then tap Install the app.

Languages: English, Korean, Dutch, German, Spanish, French, Italian, Chinese and Japanese. The app follows the phone's language. Change it in Progress, Settings, Language. The texts are in [lang](lang), one file per language.

## Your body

Body, Your body: measure your bone lengths and how far your joints move, with the phone's tilt sensor, the camera or by typing. The squat, deadlift, bench press and overhead press lessons then use your build. In a barbell squat lesson you can also check a video of your set. Pictures and video are read on the phone and never sent.

Camera angles are several degrees off, so small differences mean nothing. This is training advice, not a medical check.

The rules, their sources and how strong the evidence is are in [core](core). Every Monday `.github/workflows/research.yml` looks for new papers and lists them in the app under Settings, The science. A new paper never changes a rule by itself.

## Your data

Training data stays on the phone. If you turn on Claude in Settings, your questions, photos and a training summary go to Anthropic with your own API key. The key stays on the phone.

## Garmin

`.github/workflows/garmin.yml` reads your Garmin Connect data three times a day, encrypts it and keeps it on the `data` branch. Only a phone with your sync code can read it. Set it up from Settings, Garmin in the app. It uses the unofficial [garminconnect](https://github.com/cyberjunky/python-garminconnect) library and can stop working at any time.
