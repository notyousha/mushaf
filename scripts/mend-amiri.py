"""Teaches Amiri Quran the text's spelling of staggered tanween. Run after scripts/build-fonts.mjs.

The text (Tanzil, KFGQPC) writes it as a pair: fathatan or dammatan with a small LOW meem, kasratan with a small HIGH meem.
The font drew the pair as it stands, so a loose meem hung by the word. It has the proper signs (U+08F0 to U+08F2): this adds
the rule that joins each pair into its sign. The text itself is not touched. The other three pairs are the real small meem
of iqlab, before a ba, and stay as they are.

    python scripts/mend-amiri.py           mend the font
    python scripts/mend-amiri.py --check   shape every word of the mushaf and prove it (needs uharfbuzz)
"""
import json, re, sys
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import otTables as ot

FILE = 'public/fonts/amiri-quran-400-arabic.woff2'
PAIRS = {(0x64B, 0x6ED): 0x8F0, (0x64C, 0x6ED): 0x8F1, (0x64D, 0x6E2): 0x8F2}


def mend(font):
    cmap, gsub = font.getBestCmap(), font['GSUB'].table
    sub = ot.LigatureSubst()
    sub.ligatures = {}
    for (tanween, meem), sign in PAIRS.items():
        lig = ot.Ligature()
        lig.Component, lig.LigGlyph = [cmap[meem]], cmap[sign]
        sub.ligatures[cmap[tanween]] = [lig]
    look = ot.Lookup()
    look.LookupType, look.LookupFlag, look.SubTable, look.SubTableCount = 4, 0, [sub], 1
    gsub.LookupList.Lookup.append(look)
    gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
    for r in gsub.FeatureList.FeatureRecord:
        if r.FeatureTag == 'ccmp':
            r.Feature.LookupListIndex.append(gsub.LookupList.LookupCount - 1)
            r.Feature.LookupCount = len(r.Feature.LookupListIndex)


def mended(font):
    cmap = font.getBestCmap()
    want = {cmap[a]: cmap[s] for (a, _), s in PAIRS.items()}
    return any(
        l.LookupType == 4 and any({k: v[0].LigGlyph for k, v in s.ligatures.items()} == want for s in l.SubTable)
        for l in font['GSUB'].table.LookupList.Lookup
    )


def check(font):
    import io
    import uharfbuzz as hb

    font.flavor = None
    buf = io.BytesIO()
    font.save(buf)
    shaper = hb.Font(hb.Face(buf.getvalue()))

    def shape(text):
        b = hb.Buffer()
        b.add_str(text)
        b.guess_segment_properties()
        hb.shape(shaper, b)
        return [(i.codepoint, p.x_advance, p.x_offset, p.y_offset) for i, p in zip(b.glyph_infos, b.glyph_positions)]

    pages = json.load(open('data/mushaf-layout.json', encoding='utf8'))['pages']
    words = [w[0] for p in pages for line in p for w in line['w'] if len(w) > 1]
    staggered = iqlab = wrong = 0
    for w in words:
        n = 0
        want = w
        for (a, m), s in PAIRS.items():
            n += want.count(chr(a) + chr(m))
            want = want.replace(chr(a) + chr(m), chr(s))
        staggered += n
        iqlab += len(re.findall('[\u064B\u064C]\u06E2|\u064D\u06ED', w))
        # Drawn just as the font draws its own sign.
        wrong += n > 0 and shape(w) != shape(want)
    print(f'{len(words)} words: {staggered} staggered tanween, {wrong} of them not drawn as the sign; {iqlab} iqlab meems left alone')
    return staggered == 6643 and iqlab == 339 and not wrong


if __name__ == '__main__':
    font = TTFont(FILE)
    if '--check' in sys.argv:
        sys.exit(0 if check(font) else 1)
    if mended(font):
        sys.exit('already mended')
    mend(font)
    font.save(FILE)
