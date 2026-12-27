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


# Static TTFs for the generated Open Graph images (app/api/og): Satori reads TTF/OTF only and
# no variable fonts, so the variable families are instanced at one weight.
OG_SOURCES = {
    "Cinzel-SemiBold.ttf": (f"{BASE}/cinzel/Cinzel%5Bwght%5D.ttf", {"wght": 600}),
    "CormorantGaramond-Medium.ttf": (f"{BASE}/cormorantgaramond/CormorantGaramond%5Bwght%5D.ttf", {"wght": 500}),
    "Amiri-Regular.ttf": (f"{BASE}/amiri/Amiri-Regular.ttf", None),
    "ReemKufi-Medium.ttf": (f"{BASE}/reemkufi/ReemKufi%5Bwght%5D.ttf", {"wght": 500}),
}
OG_OUT = pathlib.Path(__file__).resolve().parents[2] / "assets" / "og-fonts"


def build_og(name: str, url: str, axes) -> None:
    from fontTools.varLib import instancer

    raw = urllib.request.urlopen(url, timeout=60).read()
    print(name, "source sha256", hashlib.sha256(raw).hexdigest())
    font = TTFont(io.BytesIO(raw))
    if axes:
        font = instancer.instantiateVariableFont(font, axes)
    if "Cinzel" in name or "Cormorant" in name:  # Latin only (with transliteration marks)
        opts = subset.Options()
        opts.layout_features = ["*"]
        opts.name_IDs = ["*"]
        sub = subset.Subsetter(opts)
        sub.populate(
            unicodes=[*range(0x20, 0x250), *range(0x2BB, 0x2C0), *range(0x1E00, 0x1F00),
                      *range(0x2000, 0x2070), 0x2212]
        )
        sub.subset(font)
    if "GSUB" in font:
        # Satori's OpenType reader stops at contextual substitutions it does not implement
        # (type 5, and type 6 formats 1-2). Empty those lookups: the Arabic joining forms
        # (single substitutions) and ligatures stay; only refinements are lost in the OG images.
        for lookup in font["GSUB"].table.LookupList.Lookup:
            fmt = getattr(lookup.SubTable[0], "Format", None) if lookup.SubTable else None
            if lookup.LookupType == 5 or (lookup.LookupType == 6 and fmt in (1, 2)):
                lookup.SubTable = []
                lookup.SubTableCount = 0
    OG_OUT.mkdir(parents=True, exist_ok=True)
    font.save(str(OG_OUT / name))
    print(" ->", (OG_OUT / name).stat().st_size, "bytes")


if __name__ == "__main__":
    for k, u in SOURCES.items():
        build(k, u)
    for n, (u, axes) in OG_SOURCES.items():
        build_og(n, u, axes)
    sys.exit(0)
