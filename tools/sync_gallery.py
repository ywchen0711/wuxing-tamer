"""Copy the monster gallery into the game: the list, the cartoon 3D code and small paintings.

Run from anywhere:  C:/sdenv/Scripts/python -I tools/sync_gallery.py [path-to-gallery]

- gallery/monsters.json, gallery/toon3d.js, gallery/toonkit.js, gallery/toon/*.js are copied as they are
  (the game looks up 3D with build(id), so new models in the gallery show up after the next sync);
- img/mon/<id>.webp is each cut-out painting, about 320 px on its long side, with transparency.
Running it again refreshes everything; files for monsters that were removed are deleted.
"""
import json
import shutil
import sys
from pathlib import Path

from PIL import Image

GAME = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('C:/MonsterGallery')
SIZE = 320


def main():
    if not (SRC / 'monsters.json').exists():
        sys.exit(f'no gallery at {SRC}')
    out = GAME / 'gallery'
    (out / 'toon').mkdir(parents=True, exist_ok=True)
    for name in ('monsters.json', 'toon3d.js', 'toonkit.js'):
        shutil.copyfile(SRC / name, out / name)
    have = set()
    for f in sorted((SRC / 'toon').glob('*.js')):
        shutil.copyfile(f, out / 'toon' / f.name)
        have.add(f.name)
    for f in (out / 'toon').glob('*.js'):
        if f.name not in have:
            f.unlink()

    mons = json.loads((SRC / 'monsters.json').read_text(encoding='utf8'))
    img = GAME / 'img' / 'mon'
    img.mkdir(parents=True, exist_ok=True)
    ids = set()
    for m in mons:
        ids.add(m['id'])
        src = SRC / 'cut' / f"{m['id']}.png"
        dst = img / f"{m['id']}.webp"
        if not src.exists():
            print('missing painting', m['id'])
            continue
        if dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime:
            continue
        im = Image.open(src).convert('RGBA')
        box = im.getbbox()          # trim the empty margin so the standee stands on its feet
        if box:
            im = im.crop(box)
        k = SIZE / max(im.size)
        if k < 1:
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        im.save(dst, 'WEBP', quality=86, method=6)
    for f in img.glob('*.webp'):
        if f.stem not in ids:
            f.unlink()
    print(f'synced {len(mons)} monsters, {len(have)} family files into {GAME}')


if __name__ == '__main__':
    main()
