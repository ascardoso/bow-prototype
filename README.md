# Mouse Bow

Play a bowed string by dragging the mouse. How fast you move, how hard you press and where you touch the string shape the sound as it happens.

**[Open it in your browser](https://ascardoso.github.io/bow-prototype/)**. There is nothing to install. To use it offline, download the folder and double-click `index.html`.

There is also an iPhone app, **[Touch Violin](https://apps.apple.com/app/id6852518909)**, with the same violins and cellos.

- **Bow**: press on the string and drag from side to side. Faster is louder. Turning round is a change of bow, and letting go lets the string ring.
- **Pressure**: up is lighter, with glassy overtones. Down is heavier and rougher.
- **Position**: set "Up and down is" to Position to move between the bridge and the fingerboard instead.
- **Notes**: the letter keys A to ; or the keys on the page. The last note stays chosen, so the bow alone decides when it sounds.
- **Ribbon**: swaps the keys for a smooth strip where you can play any pitch, not only the notes. Slide along it, or rock your finger for vibrato. The highest finger down is the one that sounds. With a mouse, hold ← or → to slide while you bow.
- **Violin**: 1 is the bare string and 2 adds the resonances of a simple body. 3 is Cardon, a real violin retuned for this page. 4 is Levaggi, a real violin.
- **Cello**: 5 is Cardone, made from the Cardon. 6 is the Levaggi scaled up. They move the keys down an octave.

**Show me** plays a short phrase.

## How it works

It is a physical model: two waves travel along the string, and at each moment the bow either drags the string along or lets it slip. The grip follows a fixed curve and adjusts itself to the speed of the bow, which makes a note easier to get than on a real violin.

## Files

- `index.html`: the whole program in one file. It is built from the others.
- `string.js`: the bowed string.
- `page.html`: the page, with the bow, keys and controls.
- `study-violins.json`: the Levaggi violin, and two others that the page does not use, Klimke and Stoppani, as impulse responses.
- `prepare.mjs` and `build.py`: match the loudness of the bodies and build the page. Put `Violin Sweep.wav` from [Conner's IR Library](https://github.com/itsmusician/IR-Library) (in `Instruments/Miscellaneous`) in a folder called `bodies`, then run `node prepare.mjs` and `python3 build.py`.

The scripts also write `Bow.html`, a copy with every recording found in `bodies`. It is not kept here. Violin and cello recordings by [pe_mace on Freesound](https://freesound.org/people/pe_mace/packs/38764/) and a few instruments from [Conner's IR Library](https://github.com/itsmusician/IR-Library) can go in `bodies` as downloaded, and appear only in that copy. The list is in `prepare.mjs`.

## Credits

The Levaggi violin, and the Klimke and Stoppani in `study-violins.json`, are adapted from the [CNSM Dataset](https://doi.org/10.5281/zenodo.18696786) by Hugo Pauget Ballesteros (2026), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Each one combines the measurements taken at that violin's bridge with an adjustment of tone worked out from recordings of it being played. The Levaggi cello is made from the violin.

The Cardon violin is made from Violin Sweep in [Conner's IR Library](https://github.com/itsmusician/IR-Library), under the [MIT licence](LICENSE-IR-Library.md). Its overall tone was set by comparison with the Langhof violin in [Angelo Farina's collection](https://www.angelofarina.it/Public/), but no part of that recording is in it. Its strongest resonances were then moved onto notes, mainly the open strings and their overtones, and some bite was added. The Cardone is that violin scaled up to a cello and tuned again.

## Licence

[MIT licence](LICENSE) for the program. The Levaggi violin and cello in `index.html`, and everything in `study-violins.json`, are under CC BY 4.0.
