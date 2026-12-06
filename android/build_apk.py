from __future__ import annotations

import math
import os
import shutil
import struct
import subprocess
import sys
import zipfile
import zlib
from pathlib import Path

ANDROID_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = ANDROID_DIR.parent
BUILD_DIR = ANDROID_DIR / "build"
KEYSTORE_PATH = ANDROID_DIR / "heytea-release.keystore"
OUTPUT_APK = PROJECT_ROOT / "喜茶库存监控.apk"

KEYSTORE_PASS = os.environ.get("HEYTEA_KEYSTORE_PASS", "heytea2026")
KEY_ALIAS = os.environ.get("HEYTEA_KEY_ALIAS", "heytea")


def find_sdk() -> tuple[Path, Path]:
    sdk_root = Path(os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or (Path(os.environ["LOCALAPPDATA"]) / "Android" / "Sdk"))
    bt_dir = sdk_root / "build-tools" / "35.0.0"
    if not bt_dir.exists():
        candidates = sorted((sdk_root / "build-tools").glob("*"), reverse=True)
        if not candidates:
            raise FileNotFoundError(f"未找到 Android build-tools: {sdk_root}")
        bt_dir = candidates[0]

    pl_dir = sdk_root / "platforms" / "android-35"
    if not pl_dir.exists():
        candidates = sorted((sdk_root / "platforms").glob("android-*"), reverse=True)
        if not candidates:
            raise FileNotFoundError(f"未找到 Android platform: {sdk_root}")
        pl_dir = candidates[0]

    return bt_dir, pl_dir


def make_icon_png(size: int) -> bytes:
    w = h = size
    pixels = bytearray(w * h * 4)
    scale = size / 64.0

    def set_px(x: int, y: int, r: int, g: int, b: int, a: int) -> None:
        if 0 <= x < w and 0 <= y < h:
            idx = (y * w + x) * 4
            src_a = a / 255.0
            dst_a = pixels[idx + 3] / 255.0
            out_a = src_a + dst_a * (1.0 - src_a)
            if out_a > 0:
                pixels[idx] = int((r * src_a + pixels[idx] * dst_a * (1.0 - src_a)) / out_a)
                pixels[idx + 1] = int((g * src_a + pixels[idx + 1] * dst_a * (1.0 - src_a)) / out_a)
                pixels[idx + 2] = int((b * src_a + pixels[idx + 2] * dst_a * (1.0 - src_a)) / out_a)
                pixels[idx + 3] = int(out_a * 255)

    def sd_rounded_box(px: float, py: float, bx: float, by: float, r: float) -> float:
        qx = abs(px) - bx + r
        qy = abs(py) - by + r
        return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r

    def sd_seg(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
        pax, pay = px - ax, py - ay
        bax, bay = bx - ax, by - ay
        denom = bax * bax + bay * bay
        t = max(0.0, min(1.0, (pax * bax + pay * bay) / denom)) if denom else 0.0
        return math.hypot(pax - bax * t, pay - bay * t)

    cx, cy = (w - 1) / 2.0, (h - 1) / 2.0
    segs = [
        (18.0 * scale, 21.0 * scale, 46.0 * scale, 21.0 * scale),
        (32.0 * scale, 12.0 * scale, 32.0 * scale, 21.0 * scale),
        (20.5 * scale, 21.0 * scale, 23.5 * scale, 48.0 * scale),
        (43.5 * scale, 21.0 * scale, 40.5 * scale, 48.0 * scale),
        (23.5 * scale, 48.0 * scale, 40.5 * scale, 48.0 * scale),
        (22.2 * scale, 32.0 * scale, 41.8 * scale, 32.0 * scale),
    ]
    stroke_r = 1.9 * scale
    box_half = 29.0 * scale
    corner_r = 14.0 * scale

    for y in range(h):
        for x in range(w):
            d_bg = sd_rounded_box(x - cx, y - cy, box_half, box_half, corner_r)
            if d_bg < 1.0:
                cov = max(0.0, min(1.0, 0.5 - d_bg))
                set_px(x, y, 26, 25, 24, int(cov * 255))

            d_line = min(sd_seg(x, y, *s) for s in segs) - stroke_r
            if d_line < 1.0:
                cov = max(0.0, min(1.0, 0.5 - d_line))
                set_px(x, y, 250, 249, 246, int(cov * 255))

    raw = bytearray()
    for y in range(h):
        raw.append(0)
        rs = y * w * 4
        raw.extend(pixels[rs : rs + w * 4])

    def chunk(ctype: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + ctype + data + struct.pack(">I", zlib.crc32(ctype + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


def generate_launcher_icons() -> None:
    densities = [
        ("mipmap-xhdpi", 96),
        ("mipmap-xxhdpi", 144),
        ("mipmap-xxxhdpi", 192),
    ]
    for folder, size in densities:
        out_dir = ANDROID_DIR / "res" / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        out_file = out_dir / "ic_launcher.png"
        if not out_file.exists():
            out_file.write_bytes(make_icon_png(size))


def run(cmd: list[str], cwd: Path | None = None) -> None:
    print(">", " ".join(cmd))
    subprocess.run(cmd, cwd=str(cwd) if cwd else None, check=True)


def ensure_keystore() -> None:
    if KEYSTORE_PATH.exists():
        return
    run(
        [
            "keytool",
            "-genkeypair",
            "-v",
            "-keystore",
            KEYSTORE_PATH.name,
            "-storepass",
            KEYSTORE_PASS,
            "-keypass",
            KEYSTORE_PASS,
            "-alias",
            KEY_ALIAS,
            "-keyalg",
            "RSA",
            "-keysize",
            "2048",
            "-validity",
            "9125",
            "-dname",
            "CN=HeyteaMonitor, OU=Personal, O=HeyteaMonitor, L=Shenzhen, ST=Guangdong, C=CN",
        ],
        cwd=ANDROID_DIR,
    )


def main() -> None:
    bt_dir, pl_dir = find_sdk()
    android_jar = pl_dir / "android.jar"
    aapt2 = bt_dir / "aapt2.exe"
    d8 = bt_dir / "d8.bat"
    zipalign = bt_dir / "zipalign.exe"
    apksigner = bt_dir / "apksigner.bat"

    generate_launcher_icons()
    ensure_keystore()

    if BUILD_DIR.exists():
        shutil.rmtree(BUILD_DIR)
    gen_dir = BUILD_DIR / "gen"
    classes_dir = BUILD_DIR / "classes"
    dex_dir = BUILD_DIR / "dex"
    for d in (gen_dir, classes_dir, dex_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Use ASCII relative paths with cwd=ANDROID_DIR so Windows aapt2/d8 never fail on CJK parent folder names
    res_zip_rel = "build/res.zip"
    unaligned_rel = "build/unaligned.apk"
    aligned_rel = "build/aligned.apk"
    signed_rel = "build/heytea_signed.apk"

    # 1. Compile resources
    run([str(aapt2), "compile", "--dir", "res", "-o", res_zip_rel], cwd=ANDROID_DIR)

    # 2. Link resources + assets + manifest -> R.java + base APK
    run(
        [
            str(aapt2),
            "link",
            "-o",
            unaligned_rel,
            "-I",
            str(android_jar),
            "--manifest",
            "AndroidManifest.xml",
            "--java",
            "build/gen",
            "-A",
            "assets",
            "--min-sdk-version",
            "26",
            "--target-sdk-version",
            "34",
            "--version-code",
            "1",
            "--version-name",
            "1.0.0",
            res_zip_rel,
        ],
        cwd=ANDROID_DIR,
    )

    # 3. Compile Java sources targeting Java 11 bytecode
    java_files = [
        p.relative_to(ANDROID_DIR).as_posix()
        for p in list((ANDROID_DIR / "src").rglob("*.java")) + list(gen_dir.rglob("*.java"))
    ]
    run(
        [
            "javac",
            "--release",
            "11",
            "-encoding",
            "UTF-8",
            "-classpath",
            str(android_jar),
            "-d",
            "build/classes",
            *java_files,
        ],
        cwd=ANDROID_DIR,
    )

    # 4. Dex classes with d8
    class_files = [p.relative_to(ANDROID_DIR).as_posix() for p in classes_dir.rglob("*.class")]
    run(
        [
            "cmd",
            "/c",
            str(d8),
            "--min-api",
            "26",
            "--lib",
            str(android_jar),
            "--output",
            "build/dex",
            *class_files,
        ],
        cwd=ANDROID_DIR,
    )

    # 5. Rebuild a clean unaligned APK with classes.dex (preserve STORED for resources.arsc & uncompressed assets)
    base_apk = BUILD_DIR / "unaligned.apk"
    merged_rel = "build/merged.apk"
    merged_apk = BUILD_DIR / "merged.apk"
    with zipfile.ZipFile(base_apk, "r") as zin, zipfile.ZipFile(merged_apk, "w") as zout:
        for info in zin.infolist():
            data = zin.read(info.filename)
            new_info = zipfile.ZipInfo(info.filename, date_time=(2026, 1, 1, 0, 0, 0))
            if info.filename == "resources.arsc" or info.compress_type == zipfile.ZIP_STORED:
                new_info.compress_type = zipfile.ZIP_STORED
            else:
                new_info.compress_type = zipfile.ZIP_DEFLATED
            zout.writestr(new_info, data)
        for dex_file in sorted(dex_dir.glob("*.dex")):
            dex_info = zipfile.ZipInfo(dex_file.name, date_time=(2026, 1, 1, 0, 0, 0))
            dex_info.compress_type = zipfile.ZIP_DEFLATED
            zout.writestr(dex_info, dex_file.read_bytes())

    # 6. Zipalign (4-byte alignment) and verify alignment
    run([str(zipalign), "-f", "-p", "4", merged_rel, aligned_rel], cwd=ANDROID_DIR)
    run([str(zipalign), "-c", "4", aligned_rel], cwd=ANDROID_DIR)

    # 7. Sign APK (v1 + v2 + v3)
    run(
        [
            "cmd",
            "/c",
            str(apksigner),
            "sign",
            "--ks",
            KEYSTORE_PATH.name,
            "--ks-pass",
            f"pass:{KEYSTORE_PASS}",
            "--key-pass",
            f"pass:{KEYSTORE_PASS}",
            "--ks-key-alias",
            KEY_ALIAS,
            "--v1-signing-enabled",
            "true",
            "--v2-signing-enabled",
            "true",
            "--v3-signing-enabled",
            "true",
            "--out",
            signed_rel,
            aligned_rel,
        ],
        cwd=ANDROID_DIR,
    )

    # 8. Verify signature and inspect badging on ASCII path
    run(["cmd", "/c", str(apksigner), "verify", "--verbose", signed_rel], cwd=ANDROID_DIR)
    run([str(aapt2), "dump", "badging", signed_rel], cwd=ANDROID_DIR)

    shutil.copy2(BUILD_DIR / "heytea_signed.apk", OUTPUT_APK)
    size_kb = OUTPUT_APK.stat().st_size / 1024.0
    print(f"\n[SUCCESS] APK built & verified: {OUTPUT_APK} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
