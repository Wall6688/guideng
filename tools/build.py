r"""Build the portable Windows edition from a verified local Electron ZIP.

    python tools/build.py                      # publish and unpack-test
    python tools/build.py --smoke              # disposable build, no publish
    python tools/build.py --runtime C:\path\to\electron-v44.5.0-win32-x64.zip

Requirements: Windows, Python 3.12, Pillow. All writes are inside dist/.
"""
from __future__ import annotations

import argparse
import ctypes
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
from struct import pack
import tempfile
import time
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
VERSION = json.loads((APP / "package.json").read_text("utf-8"))["version"]
assert all(part.isdigit() for part in VERSION.split("."))
DIST = ROOT / "dist" / ("v" + VERSION)
RUNTIME = "electron-v44.5.0-win32-x64.zip"
RUNTIME_SHA256 = "b3405d8847bc5054cd16272f538d22ba5b73032945e85cef26241f7135035278"
GAME = "Guideng"
EXE = "归灯录.exe"
ARCHIVE = GAME + "-win-x64.zip"
MANIFEST = ".guideng-release.json"


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def digest(file):
    with file.open("rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest()


def runtime_path(argument):
    if argument:
        candidate = argument.resolve()
    else:
        cache = Path(os.environ["LOCALAPPDATA"]) / "electron/Cache"
        candidate = next(cache.glob("*/" + RUNTIME), None)
    require(candidate and candidate.is_file(), f"Missing {RUNTIME}. Supply --runtime PATH.")
    require(digest(candidate) == RUNTIME_SHA256, "Electron runtime SHA-256 mismatch.")
    return candidate


def lantern(size):
    """Paint a gold hanging lantern and vermilion tassel in a jade seal."""
    side = 1024
    img = Image.new("RGBA", (side, side))
    brush = ImageDraw.Draw(img)
    ink, brass, paper = "#0b1d22", "#bc8243", "#ffe29a"

    def xy(points):
        return tuple(4 * p for p in points)

    def polygon(points, color):
        brush.polygon(xy(points), fill=color)

    def line(points, color, width):
        brush.line(xy(points), fill=color, width=4 * width, joint="curve")

    brush.ellipse(xy((3, 3, 253, 253)), fill=ink, outline="#312317", width=12)
    brush.ellipse(xy((9, 9, 247, 247)), outline=brass, width=12 if size >= 48 else 20)
    brush.ellipse(xy((17, 17, 239, 239)), fill="#15343a")
    if size >= 48:
        for angle in (18, 108, 198, 288):
            brush.arc(xy((21, 21, 235, 235)), angle, angle + 54, fill=brass, width=4)
        for x in (36, 220):
            polygon((x, 114, x + 6, 128, x, 142, x - 6, 128), paper)

    # Handle, tassel and cap.
    line((101, 67, 128, 30, 155, 67), paper, 5)
    polygon((120, 171, 136, 171, 143, 222, 132, 218, 127, 230, 113, 222), "#cf3e1d")
    brush.ellipse(xy((118, 183, 138, 201)), fill=brass)
    polygon((77, 63, 101, 52, 155, 52, 179, 63, 176, 74, 80, 74), brass)
    line((80, 63, 176, 63), paper, 5)
    polygon((80, 166, 176, 166, 161, 181, 95, 181), brass)

    # Folded paper side panels.
    polygon((80, 75, 176, 75, 198, 91, 185, 151, 165, 165, 91, 165, 71, 151, 58, 91), "#e87b23")
    polygon((80, 75, 176, 75, 164, 165, 92, 165), "#ffc448")
    polygon((91, 81, 165, 81, 156, 158, 100, 158), paper)
    if size >= 48:
        for y in (98, 119, 140):
            line((64 + (y - 98) // 4, y, 192 - (y - 98) // 4, y), "#ffad34", 2)
    line((83, 75, 95, 165), "#783519", 4)
    line((173, 75, 161, 165), "#783519", 4)
    line((89, 166, 167, 166), paper, 4)
    polygon((132, 87, 133, 112, 145, 104, 151, 128, 143, 143,
             126, 151, 106, 138, 105, 125, 114, 111, 116, 121), "#ac321d")
    polygon((129, 116, 140, 133, 128, 149, 117, 136), "#ffecae")

    buf = io.BytesIO()
    icon = img.resize((size, size), Image.Resampling.LANCZOS)
    icon.quantize(colors=144, method=Image.Quantize.FASTOCTREE).save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def version_info(version):
    """A VS_VERSION_INFO tree for the product's Explorer properties."""
    def wide(value):
        return (value + "\0").encode("utf-16le")

    def align(data):
        return data + bytes(-len(data) % 4)

    def node(key, value=b"", strings=False, children=()):
        header = pack("<HHH", 0, len(value) // (2 if strings else 1), int(strings))
        data = align(header + wide(key)) + value
        for child in children:
            data = align(data) + child
        return pack("<H", len(data)) + data[2:]

    major, minor, patch = map(int, version.split("."))
    ms, ls = (major << 16) | minor, patch << 16
    fixed = pack("<13I", 0xFEEF04BD, 0x10000, ms, ls, ms, ls, 0x3F, 0, 0x40004, 1, 0, 0, 0)
    strings = {
        "FileDescription": "归灯录", "InternalName": GAME, "ProductName": "归灯录",
        "OriginalFilename": EXE, "FileVersion": version, "ProductVersion": version
    }
    table = node("040904b0", strings=True, children=[node(k, wide(v), True) for k, v in strings.items()])
    return node("VS_VERSION_INFO", fixed, children=[
        node("StringFileInfo", strings=True, children=[table]),
        node("VarFileInfo", strings=True, children=[node("Translation", pack("<HH", 1033, 1200))])
    ])


def brand(exe, version):
    """Embed icon and file properties with the Windows resource API."""
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    ptr, word = ctypes.c_void_p, ctypes.c_ushort
    begin = kernel.BeginUpdateResourceW
    begin.argtypes = [ctypes.c_wchar_p, ctypes.c_int]
    begin.restype = ptr
    update = kernel.UpdateResourceW
    update.argtypes = [ptr, ptr, ptr, word, ctypes.c_void_p, ctypes.c_uint32]
    end = kernel.EndUpdateResourceW
    end.argtypes = [ptr, ctypes.c_int]
    resources = {}
    group = pack("<HHH", 0, 1, 4)
    for ident, size in enumerate((16, 32, 48, 256), start=1):
        data = lantern(size)
        resources[3, ident] = data
        group += pack("<BBBBHHIH", size % 256, size % 256, 0, 0, 1, 32, len(data), ident)
    resources[14, 1] = group
    resources[16, 1] = version_info(version)
    handle = begin(str(exe), 0)
    if not handle:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        for (kind, ident), data in resources.items():
            if not update(handle, kind, ident, 1033, data, len(data)):
                raise ctypes.WinError(ctypes.get_last_error())
    except BaseException:
        end(handle, 1)
        raise
    if not end(handle, 0):
        raise ctypes.WinError(ctypes.get_last_error())
    # Ensure all Windows resources can be read back without launching the game.
    load = kernel.LoadLibraryExW
    load.argtypes = [ctypes.c_wchar_p, ptr, ctypes.c_uint32]
    load.restype = ptr
    find = kernel.FindResourceExW
    find.argtypes = [ptr, ptr, ptr, word]
    find.restype = ptr
    kernel.LoadResource.argtypes = [ptr, ptr]
    kernel.LoadResource.restype = ptr
    kernel.LockResource.argtypes = [ptr]
    kernel.LockResource.restype = ptr
    kernel.FreeLibrary.argtypes = [ptr]
    lib = load(str(exe), None, 2 | 32)
    if not lib:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        for (kind, ident), data in resources.items():
            rid = find(lib, kind, ident, 1033)
            address = rid and kernel.LockResource(kernel.LoadResource(lib, rid))
            require(address and ctypes.string_at(address, len(data)) == data, "Resource verification failed.")
    finally:
        kernel.FreeLibrary(lib)


def files(folder):
    for path in sorted(folder.rglob("*")):
        require(not path.is_symlink() and not path.is_junction(), f"Unexpected link: {path}")
        if path.is_file():
            yield path


def tree(folder):
    return {p.relative_to(folder).as_posix(): digest(p) for p in files(folder)}


def package(runtime, output, smoke):
    version = json.loads((APP / "package.json").read_text("utf-8"))["version"]
    with ZipFile(runtime) as source:
        for item in source.infolist():
            if item.filename != "resources/default_app.asar":
                source.extract(item, output)
    exe = output / EXE
    (output / "electron.exe").rename(exe)
    brand(exe, version)
    dest = output / "resources/app"
    for src in files(APP):
        rel = src.relative_to(APP)
        if "node_modules" in rel.parts or any(part.startswith(".") for part in rel.parts):
            continue
        target = dest / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, target)
    for filename in ("package.json", "main.cjs", "preload.cjs", "index.html"):
        if smoke and filename == "index.html" and not (dest / filename).is_file():
            print("Smoke run with a disposable HTML entry.")
            (dest / filename).write_text("<!doctype html><title>Smoke</title>", "utf-8")
        require((dest / filename).is_file(), f"Missing app/{filename}.")
    for filename in ("LICENSE", "LICENSES.chromium.html"):
        require((output / filename).is_file(), f"Missing {filename}.")
    print(f"Packaged {GAME} {version} for Windows x64.")


def compress_and_verify(output, archive, check):
    hashes = tree(output)
    with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=5) as dest:
        for rel in hashes:
            # Recompressing most media only adds CPU time.
            mode = ZIP_STORED if Path(rel).suffix in {".png", ".webp", ".jpg", ".ogg", ".mp3"} else ZIP_DEFLATED
            dest.write(output / rel, GAME + "/" + rel, compress_type=mode)
    with ZipFile(archive) as source:
        source.extractall(check)
    require(tree(check / GAME) == hashes, "Unpacked contents differ.")
    print(f"Re-extracted and verified {len(hashes)} files, {archive.stat().st_size / 2**20:.1f} MiB ZIP.")
    return {"files": hashes, "zip": digest(archive)}


def move_output(src, dest):
    # Antivirus scanners and synced folders may hold an open directory handle.
    for attempt in range(6):
        try:
            src.rename(dest)
            return
        except PermissionError:
            if attempt >= 5:
                if not src.is_dir() or dest.exists():
                    raise
                # An unused destination only. Never merge with an existing tree.
                shutil.copytree(src, dest, copy_function=shutil.copyfile)
                require(tree(src) == tree(dest), "Copy verification failed")
                return
            time.sleep(.2 * (attempt + 1))


def publish(stage, report):
    # Existing releases must match the previous tool's complete inventory.
    # Never remove or replace a manually assembled directory or unrelated ZIP.
    current = DIST / GAME
    archive = DIST / ARCHIVE
    manifest = DIST / MANIFEST
    checksum = DIST / (ARCHIVE + ".sha256")
    products = [current, archive, checksum, manifest]
    for path in products:
        require(not path.is_symlink() and not path.is_junction(), f"Refusing to replace link: {path}")
    if any(p.exists() for p in products):
        require(manifest.is_file(), "Output already exists without a build manifest. Preserve it separately.")
        old = json.loads(manifest.read_text("utf-8"))
        if current.exists():
            require(current.is_dir() and tree(current) == old["files"], f"Unexpected changes in {current}.")
        if archive.exists():
            require(digest(archive) == old["zip"], f"Unexpected ZIP at {archive}.")
        if checksum.exists():
            require(checksum.read_text("ascii") == old["zip"] + "  " + ARCHIVE + "\n", "Unexpected checksum.")
    (stage / MANIFEST).write_text(json.dumps(report, ensure_ascii=False, indent=2), "utf-8")
    (stage / checksum.name).write_text(report["zip"] + "  " + ARCHIVE + "\n", "ascii")
    backup = stage / "previous"
    backup.mkdir()
    saved, placed = [], []
    try:
        for old in products:
            if old.exists():
                old.rename(backup / old.name)
                saved.append(old)
        for new in products:
            move_output(stage / new.name, new)
            placed.append(new)
    except BaseException:
        for new in reversed(placed):
            new.rename(stage / new.name)
        for old in saved:
            (backup / old.name).rename(old)
        raise
    print(f"Ready: {current / EXE}\nZIP:   {archive}\nSHA256 {report['zip']}")


def main():
    parser = argparse.ArgumentParser(description="Build and verify the Windows x64 edition")
    parser.add_argument("--runtime", type=Path, help=f"path to {RUNTIME}")
    parser.add_argument("--smoke", action="store_true", help="discard output after verification")
    args = parser.parse_args()
    require(os.name == "nt", "Run this packaging tool on Windows.")
    runtime = runtime_path(args.runtime)
    require(args.smoke or (APP / "index.html").is_file(), "Missing app/index.html.")
    DIST.mkdir(parents=True, exist_ok=True)
    require(DIST.resolve() == ROOT / "dist" / ("v" + VERSION), "Use a local dist directory.")
    with tempfile.TemporaryDirectory(prefix="build-", dir=DIST) as temp:
        stage = Path(temp).resolve()
        require(stage.parent == DIST, "Unexpected staging path.")
        package(runtime, stage / GAME, args.smoke)
        report = compress_and_verify(stage / GAME, stage / ARCHIVE, stage / "check")
        if not args.smoke:
            publish(stage, report)


if __name__ == "__main__":
    main()
