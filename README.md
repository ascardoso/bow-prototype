# Mouse Bow

A bowed string you play by dragging the mouse. Speed, pressure and position shape the sound as you move, and the string can be heard through the bodies of real instruments.

Open `Bow.html` in a browser. Press on the string and drag from side to side. The letter keys A to ; choose the note, and 1 to 7 choose the body.

## Files

- `string.js`: the bowed string, a physical model.
- `page.html`: the page, with the bow, keys and controls.
- `prepare.mjs`: turns the recordings in `bodies/` into `bodies.json`, cleaned up and matched in loudness. It also makes the cello, by stretching the Langhof violin.
- `build.py`: combines all of it into `Bow.html`, one file that works offline.

## Building it

```sh
node prepare.mjs
python3 build.py
```

This needs Node and Python 3, with nothing else to install.

`bodies/`, `bodies.json` and `Bow.html` are not in this repository. They hold four recordings from Angelo Farina's collection, whose terms of use are unclear, so they should not be published without his permission. To build the page, put `KLOTZ.WAV`, `CALCANI.WAV`, `LANGHOF.WAV` and `VIOLA.WAV` from [his site](https://www.angelofarina.it/Public/IMP-RESP/Violins/) in `bodies/`.
