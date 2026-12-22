# Body core

The part that knows about bodies. It has no screen and no phone in it, so it can move to whatever comes after the phone.

    measure            think                      tell
    phone tilt   \                             /  moving figure
    phone camera  >  records -> body.js -> facts   voice
    tape, typed  /        knowledge.json       \  watch, glasses, ...
    scanner ...

- **body.js**: numbers in, numbers out. Runs in a browser, in Node, or inside another app.
- **knowledge.json**: every rule and number the coach uses, how strong the evidence is, and the source. Edit a rule here and every device follows.
- **inbox.json**: new papers found by `research/find.mjs` each Monday. They change nothing by themselves.
- **test.js**: `node core/test.js`. Must pass before a rule changes.

## A measurement

    {"m":"ankle_df","v":38,"side":"l","by":"tilt","e":4,"t":1797950000000}

`m` what, `v` value (cm or degrees), `e` expected error, `t` time in ms. A new sensor only has to write this record. Better sensors (smaller `e`) automatically count more.

## Changing a rule

1. Read the paper. One small study does not overturn a meta-analysis.
2. Change the number or the sentence in `knowledge.json`, add the source, set the grade, raise `version`.
3. Run the test.
