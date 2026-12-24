"""Build a portable, reproducible web archive from the runtime and public notices."""
import hashlib
import json
import os
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

version = json.loads(Path("package.json").read_text())["version"]
if os.getenv("GITHUB_REF_TYPE") == "tag" and os.environ["GITHUB_REF_NAME"] != "v" + version:
    raise SystemExit("Release tag differs from the studio version")
if version not in Path("site/index.html").read_text():
    raise SystemExit("Studio footer version differs from package.json")
out = Path("dist")
out.mkdir(exist_ok=True)
archive = out / f"kinetic-{version}-web.zip"
with ZipFile(archive, "w") as bundle:
    for path in sorted(Path("site").glob("*")):
        if path.suffix not in {".js", ".css", ".html", ".svg", ".txt"} or path.is_symlink():
            raise ValueError(path)
        bundle.writestr(ZipInfo(path.name), path.read_bytes(), compress_type=ZIP_DEFLATED)
    for name in ["LICENSE", "README.md", "CHANGELOG.md", "examples/gate-rush.json"]:
        bundle.writestr(ZipInfo(name), Path(name).read_bytes(), compress_type=ZIP_DEFLATED)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(out / "SHA256SUMS").write_text(f"{digest}  {archive.name}\n")
print(archive, digest)
