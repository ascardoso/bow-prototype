# Mouse Bow

Play a bowed string by dragging the mouse. How fast you move, how hard you press and where you touch the string shape the sound as it happens.

**[Open it in your browser](https://ascardoso.github.io/bow-prototype/)**. There is nothing to install. To use it offline, download the folder and double-click `index.html`.

- **Bow**: press on the string and drag from side to side. Faster is louder. Turning round is a change of bow, and letting go lets the string ring.
- **Pressure**: up is lighter, with glassy overtones. Down is heavier and rougher.
- **Position**: set "Up and down is" to Position to move between the bridge and the fingerboard instead.
- **Notes**: the letter keys A to ; or the keys on the page. The last note stays chosen, so the bow alone decides when it sounds.
- **Body**: 1 is the bare string and 2 adds the resonances of a simple body. 3 is a real violin, Langhof, from a recording. 4 is a cello made by scaling that violin up, and moves the keys down an octave.

**Show me** plays a short phrase.

## How it works

It is a physical model: two waves travel along the string, and at each moment the bow either drags the string along or lets it slip. The grip follows a fixed curve and adjusts itself to the speed of the bow, which makes a note easier to get than on a real violin.

## Files

- `index.html`: the whole program in one file. It is built from the others.
- `string.js`: the bowed string.
- `page.html`: the page, with the bow, keys and controls.
- `prepare.mjs` and `build.py`: match the loudness of the bodies and build the page. Put [`LANGHOF.WAV`](https://www.angelofarina.it/Public/IMP-RESP/Violins/LANGHOF.WAV) in a folder called `bodies`, then run `node prepare.mjs` and `python3 build.py`.

The scripts also write `Bow.html`, a copy with every recording found in `bodies`. It is not kept here.

## Credits

The Langhof violin body is a recording from the [public collection](https://www.angelofarina.it/Public/) of Angelo Farina, at the University of Parma. In the page it is resampled, shortened and adjusted in level, and the cello is made from it.

## Licence

[MIT licence](LICENSE) for the program. It does not cover the Langhof recording or the cello made from it, inside `index.html`.
