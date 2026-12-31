# The collectible stickers

The ten stickers in `public/images/stickers` are 3D medals filmed with
[Bloodshot](https://github.com/anomalyco/bloodshot). The site only serves the finished pictures;
nothing here runs in the build.

To change a medal and shoot them again:

1. Copy `medals.blood` to `src/examples/flagship/medals.blood` in a Bloodshot checkout and run
   `./scripts/bloodshot build medals` there.
2. `scripts/stickers/shoot.sh <checkout>/target/medals /tmp/medals` (about 25 minutes on a laptop GPU).
3. `python3 scripts/stickers/cut.py /tmp/medals public/images/stickers` (needs Pillow).

The medals carry no words and no numbers on purpose: the page writes the name and the real count
beside them, and another community can use them as they are.
