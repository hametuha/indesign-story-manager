"""Build the single-host, JavaScript-only InDesign CCX from a release tag."""
import argparse
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugin"
# Explicit distribution list: never include local samples, credentials or dev files.
FILES = ("index.html", "index.js", "stories.js", "metadata.js")


def build(tag, destination):
    version = tag.removeprefix("v")
    if not re.fullmatch(r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}", version):
        raise ValueError("Expected X.Y.Z or vX.Y.Z")
    manifest = json.loads((PLUGIN / "manifest.json").read_text(encoding="utf-8"))
    if manifest["host"]["app"] != "ID" or manifest["main"] not in FILES:
        raise ValueError("Expected a single InDesign host and a packaged entry point")
    manifest["version"] = version
    files = {"manifest.json": json.dumps(manifest, ensure_ascii=False, indent=2).encode()}
    files.update({name: (PLUGIN / name).read_bytes() for name in FILES})
    files["LICENSE"] = (ROOT / "LICENSE").read_bytes()

    destination.mkdir(parents=True, exist_ok=True)
    output = destination / f"indesign-story-manager-{version}.ccx"
    with ZipFile(output, "w") as archive:
        for name, data in files.items():
            # Fixed timestamps and permissions for repeatable builds.
            entry = ZipInfo(name)
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(output) as archive:
        if archive.namelist() != list(files) or any(archive.read(k) != v for k, v in files.items()):
            raise ValueError("Package verification failed")
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("tag")
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    print(build(args.tag, args.destination))
