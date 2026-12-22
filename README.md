# Strength Coach

A training app that runs in the browser and works offline once it is on the home screen. Two programs: squat, bench press and deadlift, or a first pull-up with full-body training for beginners.

- iPhone: open the page in Safari, tap Share, then Add to Home Screen.
- Android: open the page in Chrome, then tap Install the app.

Training data stays on the phone. If you turn on Claude in Settings, your questions, photos and a training summary go to Anthropic with your own API key. The key stays on the phone.

## Garmin

`.github/workflows/garmin.yml` reads your Garmin Connect data three times a day, encrypts it and keeps it on the `data` branch. Only a phone with your sync code can read it. Set it up from Settings, Garmin in the app. It uses the unofficial [garminconnect](https://github.com/cyberjunky/python-garminconnect) library and can stop working at any time.
