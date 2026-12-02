"""Recreate the shipped archive from the source ZIP without changing weights.
Usage: python3 tools/repack-vosk-model.py source.zip [output-folder]
Download provenance and expected source SHA-256: optional/speech/PROVENANCE.json.
Directories are required by the WASM extractor; do not omit them.
"""
import gzip,hashlib,io,json,sys,tarfile,zipfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]);provenance=json.loads((root/'optional/speech/PROVENANCE.json').read_text())
assert hashlib.sha256(source.read_bytes()).hexdigest()==provenance['originalZipSHA256'],'Unexpected model ZIP'
output=Path(sys.argv[2]) if len(sys.argv)>2 else root/'optional/speech'
output.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(source) as archive:
    names=[n for n in archive.namelist() if not n.endswith('/')];dirs={'model'}
    for name in names:
        assert name.startswith('vosk-model-small-ru-0.22/') and '..' not in Path(name).parts
        for parent in (Path('model')/name.split('/',1)[1]).parents:
            if str(parent)!='.':dirs.add(str(parent))
    with (output/'ru-small-0.22.tar.gz').open('wb') as raw:
        with gzip.GzipFile(fileobj=raw,mode='wb',mtime=0,compresslevel=6) as compressed:
            with tarfile.open(fileobj=compressed,mode='w',format=tarfile.GNU_FORMAT) as tar:
                for name in sorted(dirs,key=lambda s:(s.count('/'),s)):
                    info=tarfile.TarInfo(name+'/');info.type=tarfile.DIRTYPE;info.mode=0o755;info.mtime=1630000000;tar.addfile(info)
                for name in sorted(names):
                    data=archive.read(name);info=tarfile.TarInfo('model/'+name.split('/',1)[1]);info.size=len(data);info.mode=0o644;info.mtime=1630000000;tar.addfile(info,io.BytesIO(data))
