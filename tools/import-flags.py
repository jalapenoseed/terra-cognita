"""Generate the offline 4:3 atlas flag sheet from flag-icons 7.6.0.

Run from the repository root with Python 3, Pillow, and Inkscape installed:
  python tools/import-flags.py /path/to/unpacked/flag-icons/package
The pinned upstream archive URL is recorded in content/flags.json.
"""
import argparse
import json
import math
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

VERSION = '7.6.0'
WIDTH, HEIGHT, COLUMNS = 144, 108, 16
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('package', type=Path)
args = parser.parse_args()
package = args.package.resolve()
assert json.loads((package / 'package.json').read_text())['version'] == VERSION
countries = json.loads(Path('content/world.json').read_text())['countries']
codes = sorted({c['iso2'] for c in countries if c.get('iso2')})
assert all(len(code) == 2 and code.isalpha() for code in codes)
rows = math.ceil(len(codes) / COLUMNS)
sheet = Image.new('RGBA', (WIDTH * COLUMNS, HEIGHT * rows))
with tempfile.TemporaryDirectory() as temp:
    def rasterize(code):
        target = Path(temp) / (code + '.png')
        source = package / 'flags' / '4x3' / (code.lower() + '.svg')
        subprocess.run(['inkscape', str(source), '--export-width=' + str(WIDTH),
                        '--export-height=' + str(HEIGHT),
                        '--export-filename=' + str(target)], check=True,
                       capture_output=True)
        return target

    with ThreadPoolExecutor(max_workers=4) as pool:
        for index, path in enumerate(pool.map(rasterize, codes)):
            with Image.open(path) as image:
                assert image.size == (WIDTH, HEIGHT)
                sheet.paste(image.convert('RGBA'),
                            (index % COLUMNS * WIDTH, index // COLUMNS * HEIGHT))
sheet.save('public/atlas-flags.webp', lossless=True, method=6)
shutil.copyfile(package / 'LICENSE', 'public/licenses/flag-icons.txt')
source = f'https://registry.npmjs.org/flag-icons/-/flag-icons-{VERSION}.tgz'
data = dict(version=VERSION, source=source, license='MIT', width=WIDTH,
            height=HEIGHT, columns=COLUMNS, rows=rows, codes=codes)
Path('content/flags.json').write_text(json.dumps(data, indent=2) + '\n')
