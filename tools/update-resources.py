"""Generate immutable resource metadata; called by the release build."""
import hashlib,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
packs={}
for key,files in [('speech',['optional/speech/vosk-0.0.8.js','optional/speech/ru-small-0.22.tar.gz']),('shop',['assets/models/bunny-chef-v15.glb','optional/bus/bus-v18.glb']+[str(p.relative_to(root)) for p in sorted((root/'optional/shop').glob('*.glb'))]),('bus',[str(p.relative_to(root)) for p in sorted((root/'optional/bus').glob('*.glb'))]),('models',[str(p.relative_to(root)) for p in sorted((root/'assets/models').glob('*.glb'))])]:
    packs[key]=[{'path':name,'bytes':(root/name).stat().st_size,'sha256':hashlib.sha256((root/name).read_bytes()).hexdigest()} for name in files]
(root/'js/resource-manifest.js').write_text('// Generated from local immutable resources; byte lengths are decoded file sizes.\nexport const RESOURCE_PACKS='+json.dumps(packs,indent=2)+';\n')
