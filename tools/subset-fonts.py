"""Builds public/fonts from the original OFL fonts, keeping only what the app's three languages need.

    npm pack @fontsource/lalezar @fontsource-variable/rubik   (then unpack both into one folder)
    pip install fonttools brotli
    python3 tools/subset-fonts.py <folder with the two packages> public/fonts
"""

import io
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ARABIC = [
    *(0x20, 0xA0, 0xAB, 0xBB, 0x60C, 0x61B, 0x61F),
    *range(0x621, 0x653),
    *range(0x660, 0x66D),
    *(0x670, 0x671, 0x679, 0x67E, 0x686, 0x688, 0x691, 0x698, 0x6A4, 0x6A9, 0x6AF, 0x6BA, 0x6BE, 0x6C1, 0x6CC, 0x6D2),
    *range(0x6F0, 0x6FA),
]
LATIN = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x100),
    *(0x131, 0x152, 0x153, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2039),
    *(0x203A, 0x20AC, 0x2212),
]
FEATURES = "ccmp locl isol init medi fina rlig liga calt kern mark mkmk tnum".split()

FONTS = {
    "lalezar-arabic": ("lalezar/files/lalezar-arabic-400-normal.woff2", ARABIC, None),
    "lalezar-latin": ("lalezar/files/lalezar-latin-400-normal.woff2", LATIN, None),
    "rubik-arabic": ("rubik/files/rubik-arabic-wght-normal.woff2", ARABIC, (400, 700)),
    "rubik-latin": ("rubik/files/rubik-latin-wght-normal.woff2", LATIN, (400, 700)),
}


def limit_weight(font, weights):
    font = instancer.instantiateVariableFont(font, {"wght": weights})
    buffer = io.BytesIO()
    font.save(buffer)
    buffer.seek(0)
    return TTFont(buffer)


def main(source, target):
    for name, (path, codes, weights) in FONTS.items():
        font = TTFont(next(Path(source).rglob(path)))
        if weights:
            font = limit_weight(font, weights)
        options = subset.Options(hinting=False, layout_features=FEATURES, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14])
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=codes)
        subsetter.subset(font)
        font.flavor = "woff2"
        out = Path(target) / f"{name}.woff2"
        font.save(out)
        print(out, out.stat().st_size)


main(*sys.argv[1:3])
