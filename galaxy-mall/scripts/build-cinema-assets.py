"""Package the companion Skill and refresh static resource checksums."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

mall = Path(__file__).resolve().parents[1]
skill = mall.parent / "skills" / "galaxy-mall"
with ZipFile(mall / "web" / "galaxy-mall.zip", "w", ZIP_DEFLATED) as archive:
    for source in sorted(path for path in skill.rglob("*") if path.is_file() and "__pycache__" not in path.parts and path.suffix != ".pyc"):
        name = source.relative_to(skill).as_posix()
        entry = ZipInfo("galaxy-mall/" + name, (2026, 12, 23, 0, 0, 0))
        entry.compress_type = ZIP_DEFLATED
        archive.writestr(entry, source.read_bytes())
loader = mall / "assets-loader.js"
source = loader.read_text(encoding="utf8")
line = next(l for l in source.splitlines() if l.startswith("const pins="))
names = [p[0] for p in json.loads(line[len("const pins="):])]
names += ["cinema-ui.js", "cinema.css", "device-authorize.js"] + ["assets/cinema-" + n + ".svg" for n in ("scene", "building", "article", "web")]
pins = []
for name in dict.fromkeys(names):
    data = (mall / "web" / name).read_bytes()
    pins.append([name, hashlib.sha256(data).hexdigest(), len(data)])
loader.write_text(source.replace(line, "const pins=" + json.dumps(pins, ensure_ascii=False)), encoding="utf8")
