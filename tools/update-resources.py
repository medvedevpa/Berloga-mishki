"""Generate checksums for versioned, local offline packs."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]


def glbs(folder):
    return [p.relative_to(root).as_posix() for p in sorted((root / folder).glob('*.glb'))]


shared_landscape = ['optional/transport/alpine-sky-v21.webp']

files = {
    'speech': ['optional/speech/vosk-0.0.8.js', 'optional/speech/ru-small-0.22.tar.gz'],
    'shop': ['assets/models/bunny-chef-v15.glb', 'optional/bus/bus-v18.glb', *glbs('optional/shop')],
    'airport': [*glbs('optional/airport'), *shared_landscape, 'optional/house/guests-v20.glb'],
    'railway': [*glbs('optional/railway'), *shared_landscape, 'optional/house/guests-v20.glb'],
    'bus': glbs('optional/bus'),
    'models': glbs('assets/models'),
    'house': ['optional/house/house-v20.glb', 'optional/house/guests-v20.glb',
              'optional/shop/toys-v19.glb', 'optional/bus/bus-v18.glb'],
}

packs = {}
for key, paths in files.items():
    packs[key] = [
        {'path': name, 'bytes': (root / name).stat().st_size,
         'sha256': hashlib.sha256((root / name).read_bytes()).hexdigest()}
        for name in paths
    ]
(root / 'js/resource-manifest.js').write_text(
    '// Generated from local immutable resources; byte lengths are decoded file sizes.\n'
    + 'export const RESOURCE_PACKS=' + json.dumps(packs, indent=2) + ';\n'
)
