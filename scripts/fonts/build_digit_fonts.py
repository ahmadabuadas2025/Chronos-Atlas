"""
Latin digits for the Arabic UI at first paint (the digit setting, cookie `chronos-digits`).

Builds three tiny fonts whose only characters are the Arabic-Indic digits U+0660-0669 and the
Arabic decimal/thousands separators U+066B/U+066C, drawn with the Latin digit, "." and ","
glyphs of the same typeface (Amiri 400 and 700, Reem Kufi variable). With
<html data-digits="latn"> (set by the server from the cookie) the CSS puts them first in the
Arabic font stacks, so numbers show as Latin before any script runs; DigitShaper then also
rewrites the text itself after hydration (copy and paste, assistive technology).

Sources: Google Fonts repository, SIL Open Font License 1.1 (pinned commit below). The fonts are
renamed ("Chronos Digits ...") as modified versions. Run with: python -I scripts/fonts/build_digit_fonts.py
"""
import hashlib
import io
import pathlib
import sys
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

COMMIT = "d50d12f162efc7bde4ce60f64b03949c56c9f317"
BASE = f"https://raw.githubusercontent.com/google/fonts/{COMMIT}/ofl"
SOURCES = {
    "amiri-400": f"{BASE}/amiri/Amiri-Regular.ttf",
    "amiri-700": f"{BASE}/amiri/Amiri-Bold.ttf",
    "reemkufi": f"{BASE}/reemkufi/ReemKufi%5Bwght%5D.ttf",
}
FAMILY = {"amiri-400": "Chronos Digits Amiri", "amiri-700": "Chronos Digits Amiri", "reemkufi": "Chronos Digits Reem Kufi"}
SHA256 = {'amiri-400': 'ab391c4147d054c48976e98322ad0eefe1427aa0e0502a12a4c75d80a70cfcd7', 'amiri-700': 'cfccb794268e7d573d857e6d6a67f89cf8a053e8ffd85dfa0c8ec1bb36fc4827', 'reemkufi': '33ead1986cd48c138c4d906c9e5a6341877268461f97623409a2014de1cd4aa4'}
OUT = pathlib.Path(__file__).resolve().parents[2] / "public" / "fonts"


def build(key: str, url: str) -> None:
    raw = urllib.request.urlopen(url, timeout=60).read()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != SHA256[key]:
        sys.exit(f"{key}: source changed ({digest}); check the licence and update SHA256")
    font = TTFont(io.BytesIO(raw))
    cmap = font.getBestCmap()
    glyphs = {0x0660 + d: cmap[0x30 + d] for d in range(10)}
    glyphs[0x066B] = cmap[0x2E]  # Arabic decimal separator -> "."
    glyphs[0x066C] = cmap[0x2C]  # Arabic thousands separator -> ","
    opts = subset.Options()
    opts.layout_features = []  # no shaping features: plain digits
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.flavor = "woff2"
    sub = subset.Subsetter(opts)
    sub.populate(glyphs=sorted(set(glyphs.values())))
    sub.subset(font)
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap = dict(glyphs)
    family = FAMILY[key]
    for rec in font["name"].names:
        if rec.nameID in (1, 16):
            rec.string = family
        elif rec.nameID in (4,):
            rec.string = f"{family} {key.split('-')[-1]}"
        elif rec.nameID == 6:
            rec.string = (family + "-" + key).replace(" ", "")
    font.flavor = "woff2"
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"digits-{key}.woff2"
    font.save(str(path))
    print(" ->", path.relative_to(OUT.parents[1]), path.stat().st_size, "bytes")


if __name__ == "__main__":
    for k, u in SOURCES.items():
        build(k, u)
    sys.exit(0)
