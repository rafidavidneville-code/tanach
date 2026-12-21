#!/usr/bin/env python3
"""Build fonts/tanach-hebrew.woff2: Noto Serif Hebrew (SIL OFL) cut down to the Hebrew block, with extra positioning so
that two marks under one letter never land on each other.

Noto Serif Hebrew hangs the meteg (silluq) from the same point as the vowels — so in מִזֶּֽה the silluq stands in the
middle of the segol — and, under a few letters (lamed above all), the te'amim from the same point as the vowels too:
הָעֹלָ֑ה, לִ֖י. A ta'am under a narrow letter (גֶּ֣רֶשׂ) reaches under the next letter's vowel.

For every letter and every pair of marks under it (a vowel, then a meteg or a ta'am below; a meteg, then a ta'am), the
pair is shaped with the font itself (HarfBuzz) and, where the two touch, the vowel is moved right (as far as the letter
allows, up to half the way) and the meteg or ta'am left, so they stand side by side with a small gap — as in a printed
Tanach. Three marks (vowel, meteg, ta'am) are done the same way. Then, where a ta'am under one letter would touch the
vowel under the next, the next letter is moved apart a little. The rules go in a 'mkmk' lookup of their own, after the
font's own.

Run: python3 tools/build_font.py [path to NotoSerifHebrew.ttf]   (the variable font, from Google Fonts)
Needs: pip install fonttools brotli uharfbuzz
"""
import io, os, re, sys, itertools
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools import subset
from fontTools.otlLib.builder import buildCoverage

SRC = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/fonts/NotoSerifHebrew.ttf"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "fonts", "tanach-hebrew.woff2")
GAP = 36            # font units between two marks set side by side
QUANT = 16         # moves rounded to this, so that letters needing about the same move share a rule
NEXT_GAP = 30       # and between marks under two letters side by side
ALLOW = 20          # how far past its letter's edge a mark may be moved

BASES = [chr(c) for c in range(0x05D0, 0x05EB)]
VOWELS = [chr(c) for c in list(range(0x05B0, 0x05B9)) + [0x05BB, 0x05C7]]
METEG = "\u05BD"
TAAM_BELOW = [chr(c) for c in (0x0591, 0x0596, 0x059A, 0x059B, 0x05A2, 0x05A3, 0x05A4, 0x05A5, 0x05A6, 0x05A7, 0x05AA, 0x05AD)]
BELOW = VOWELS + [METEG] + TAAM_BELOW
HIRIQ = "\u05B4"                                       # (the hiriq after a CGJ, as in יְרוּשָׁלַ͏ִם)
DAGESH = "\u05BC"
UPPER_V = ["\u05B9", "\u05BA"]                        # holam
TAAM_ABOVE = [chr(c) for c in (0x0592, 0x0593, 0x0594, 0x0595, 0x0597, 0x0598, 0x0599, 0x059C, 0x059D, 0x059E, 0x059F, 0x05A0, 0x05A1, 0x05A8, 0x05A9, 0x05AB, 0x05AC, 0x05AE, 0x05AF)]
ABOVE = UPPER_V + TAAM_ABOVE

font_bytes = open(SRC, "rb").read()


def shaper(data):
    f = hb.Font(hb.Face(hb.Blob(data)))
    ext = {}

    def box(g):
        if g not in ext:
            e = f.get_glyph_extents(g)
            ext[g] = (e.x_bearing, e.y_bearing + e.height, e.x_bearing + e.width, e.y_bearing) if e else None
        return ext[g]

    def shape(s):
        buf = hb.Buffer(); buf.add_str(s); buf.direction = "rtl"; buf.script = "Hebr"; buf.language = "he"
        hb.shape(f, buf, {})
        out, x = [], 0
        for i, p in zip(buf.glyph_infos, buf.glyph_positions):
            b = box(i.codepoint)
            out.append((f.glyph_to_string(i.codepoint), i.cluster, p.x_advance == 0,
                        None if b is None else (x + p.x_offset + b[0], p.y_offset + b[1], x + p.x_offset + b[2], p.y_offset + b[3])))
            x += p.x_advance
        return out
    return shape


def overlap(a, b, gap):
    """how far b must move left of a (positive) to leave `gap`, if they touch at all (vertically overlapping)"""
    if min(a[3], b[3]) - max(a[1], b[1]) <= 0: return 0
    if b[2] + gap <= a[0] or a[2] + gap <= b[0]: return 0
    return b[2] + gap - a[0]


def gname(ch, shape):
    return shape(ch)[0][0]


def pair_rules(shape, names, pairs, triples):
    """for every letter, each pair (F, S) of marks on it, and each three (X, Y, Z): rules (context, index moved, dx)
    that set the second mark beside the first (and the third beside the two), with GAP between"""
    rules = []
    by = lambda out, n: next((o for o in out if o[0] == n), None)
    for B in BASES:
        bbox = by(shape(B), names[B])[3]
        for F, S in pairs:
            out = shape(B + F + S)
            if len([o for o in out if not o[2]]) != 1: continue
            fo, so = by(out, names[F]), by(out, names[S])
            if not fo or not so or fo[3] is None or so[3] is None: continue
            fb, sb = fo[3], so[3]
            cf, cs = (fb[0] + fb[2]) / 2, (sb[0] + sb[2]) / 2
            ctx = [names[B], names[F], names[S]]
            if cs <= cf + 20:                                         # S to the left of F (the usual way)
                s = overlap(fb, sb, GAP)
                if s <= 0: continue
                room = max(0, bbox[2] - fb[2])                        # F may move right as far as the letter reaches
                a = int(round(min(s / 2, room))); b = int(round(s - a))
                if a: rules.append((ctx, 1, a))
                rules.append((ctx, 2, -b))
            else:                                                     # S to the right of F
                s = overlap(sb, fb, GAP)
                if s <= 0: continue
                room = max(0, fb[0] - bbox[0])
                a = int(round(min(s / 2, room))); b = int(round(s - a))
                if a: rules.append((ctx, 1, -a))
                rules.append((ctx, 2, b))
        for X, Y, Z in triples:
            out = shape(B + X + Y + "\u034F" + Z) if Z == HIRIQ else shape(B + X + Y + Z)
            if len([o for o in out if not o[2] and o[0] != "space"]) != 1: continue
            xo, yo, zo = by(out, names[X]), by(out, names[Y]), by(out, names[Z])
            if None in (xo, yo, zo) or None in (xo[3], yo[3], zo[3]): continue
            xb, yb, zb = xo[3], yo[3], zo[3]
            dx = sum(d for c, i, d in rules if c == [names[B], names[X], names[Y]] and i == 1)
            dy = sum(d for c, i, d in rules if c == [names[B], names[X], names[Y]] and i == 2)
            xb2 = (xb[0] + dx, xb[1], xb[2] + dx, xb[3]); yb2 = (yb[0] + dy, yb[1], yb[2] + dy, yb[3])
            u = (min(xb2[0], yb2[0]), min(xb2[1], yb2[1]), max(xb2[2], yb2[2]), max(xb2[3], yb2[3]))
            ctx = [names[B], names[X], names[Y], names[Z]]
            if (zb[0] + zb[2]) / 2 <= (u[0] + u[2]) / 2 + 20 or Z == HIRIQ:
                s = overlap(u, zb, GAP)
                if s > 0: rules.append((ctx, 3, -int(round(s))))
            else:
                s = overlap(zb, u, GAP)
                if s > 0: rules.append((ctx, 3, int(round(s))))
    return rules


def fea_for(groups):
    """groups: (lookup name, glyph set name, its glyphs, rules)"""
    lines = []
    q = lambda dx: int(QUANT * round(dx / QUANT + (0.49 if dx > 0 else -0.49)))      # (rounded away from zero: never less)
    for name, setname, glyphs, rules in groups:
        lines += [f"@{setname} = [{' '.join(sorted(glyphs))}];", f"lookup {name} {{", f"  lookupflag UseMarkFilteringSet @{setname};"]
        # longer contexts first; the letters that need the same move, as one rule
        by = {}
        for ctx, i, dx in rules: by.setdefault((tuple(ctx[1:]), i, q(dx)), []).append(ctx[0])
        for (rest, i, dx), bs in sorted(by.items(), key=lambda kv: (-len(kv[0][0]), kv[0])):
            ctx = ["[" + " ".join(sorted(set(bs))) + "]"] + list(rest)
            lines.append("  pos " + " ".join(f"{g}' <{dx} 0 0 0>" if k == i else g for k, g in enumerate(ctx)) + ";")
        lines.append(f"}} {name};")
        print(name, len(by), "rules")
    lines.append("feature mkmk { script hebr;" + "".join(f" lookup {g[0]};" for g in groups) + " } mkmk;")
    return "\n".join(lines)


def merge_into(font, fea):
    """the lookups of `fea`, built on a copy of the font, added after the font's own (its GPOS kept as it is)"""
    tmp = TTFont(io.BytesIO(font_bytes))
    addOpenTypeFeaturesFromString(tmp, fea, tables=["GPOS", "GDEF"])
    tg, g = tmp["GPOS"].table, font["GPOS"].table
    off = len(g.LookupList.Lookup)
    # the mark filtering set
    gdef = font["GDEF"].table
    from fontTools.ttLib.tables import otTables as ot
    if getattr(gdef, "MarkGlyphSetsDef", None) is None:
        gdef.MarkGlyphSetsDef = ot.MarkGlyphSetsDef(); gdef.MarkGlyphSetsDef.MarkSetTableFormat = 1; gdef.MarkGlyphSetsDef.Coverage = []
        if gdef.Version < 0x00010002: gdef.Version = 0x00010002
    tsets = tmp["GDEF"].table.MarkGlyphSetsDef.Coverage if "GDEF" in tmp and getattr(tmp["GDEF"].table, "MarkGlyphSetsDef", None) else []
    base_set = len(gdef.MarkGlyphSetsDef.Coverage)
    for c in tsets: gdef.MarkGlyphSetsDef.Coverage.append(buildCoverage(c.glyphs, font.getReverseGlyphMap()))
    gdef.MarkGlyphSetsDef.MarkSetCount = len(gdef.MarkGlyphSetsDef.Coverage)
    for lk in tg.LookupList.Lookup:
        if lk.LookupFlag & 0x0010: lk.MarkFilteringSet += base_set
        for st in lk.SubTable:
            for attr in ("PosLookupRecord", "ChainPosLookupRecord"):
                for rec in getattr(st, attr, None) or []: rec.LookupListIndex += off
            for rs in (getattr(st, "ChainPosRuleSet", None) or []) + (getattr(st, "ChainPosClassSet", None) or []):
                if rs is None: continue
                for r in (getattr(rs, "ChainPosRule", None) or getattr(rs, "ChainPosClassRule", None) or []):
                    for rec in r.PosLookupRecord: rec.LookupListIndex += off
        g.LookupList.Lookup.append(lk)
    g.LookupList.LookupCount = len(g.LookupList.Lookup)
    # its lookups (the top ones only) added to the font's own 'mkmk' (a language system may have only one feature of a
    # tag: HarfBuzz uses the first)
    tf = [fr for fr in tg.FeatureList.FeatureRecord if fr.FeatureTag == "mkmk"][0]
    mine = [i + off for i in tf.Feature.LookupListIndex]
    for fr in g.FeatureList.FeatureRecord:
        if fr.FeatureTag == "mkmk":
            fr.Feature.LookupListIndex = list(fr.Feature.LookupListIndex) + mine; fr.Feature.LookupCount = len(fr.Feature.LookupListIndex)
    return font


def corpus_words():
    import json, glob
    words = set()
    for fn in glob.glob(os.path.join(HERE, "..", "data", "text", "*.json")):
        for ch in json.load(open(fn))["he"]:
            for v in ch:
                v = re.sub(r"<[^>]+>|\{[^}]*\}|&[a-z]+;", " ", v)
                for w in v.replace("\u05BE", " \u05BE ").split(): words.add(w)
    return sorted(words)


def clusters(shape, w):
    """the word's letters in reading order: (base glyph name, its box, [(below mark name, its box)])"""
    out = shape(w); cl = {}
    for g in reversed(out): cl.setdefault(g[1], []).append(g)
    res = []
    for k in sorted(cl):
        gs = cl[k]; base = next((g for g in gs if not g[2]), None)
        if base is None or base[3] is None: res.append(None); continue
        res.append((base[0], base[3], [(g[0], g[3]) for g in gs if g[2] and g[0] in BELOW_NAMES and g[3] is not None]))
    return res


def next_letter_rules(shape, words):
    """a ta'am (or meteg, or vowel) under one letter reaching under the next letter's marks: the next letter's marks
    moved left, as far as that letter reaches, and the rest of the way this letter's marks moved right, as far as it
    reaches — every pair of letters in the Tanach, as they are written there"""
    need = {}
    for w in words:
        cs = clusters(shape, w)
        for c1, c2 in zip(cs, cs[1:]):
            if not c1 or not c2 or not c1[2] or not c2[2]: continue
            n = 0
            for _, s in c1[2]:
                for _, v in c2[2]:
                    if min(s[3], v[3]) - max(s[1], v[1]) <= 0: continue
                    n = max(n, v[2] + NEXT_GAP - s[0])
            if n <= 0: continue
            k = (c1[0], tuple(m for m, _ in c1[2]), c2[0], tuple(m for m, _ in c2[2]))
            room2 = max(0, min(b[0] for _, b in c2[2]) - (c2[1][0] - ALLOW))
            room1 = max(0, (c1[1][2] + ALLOW) - max(b[2] for _, b in c1[2]))
            d2 = min(n, room2); r1 = min(n - d2, room1)
            q = lambda x: int(QUANT * -(-x // QUANT))
            if k not in need or need[k][0] < q(d2) or need[k][1] < q(r1): need[k] = (q(d2), q(r1))
    right, left = [], []
    for (b1, m1, b2, m2), (d2, r1) in need.items():
        if r1: right.append(([b1], list(m1), [b2] + list(m2), r1))
        if d2: left.append(([b1] + list(m1) + [b2], list(m2), [], -d2))
    return right, left


def fea_next(right, left):
    lines = [f"@BELOW = [{' '.join(sorted(BELOW_NAMES))}];"]
    for name, rules in (("tnNextR", right), ("tnNextL", left)):
        if not rules: continue
        lines += [f"lookup {name} {{", "  lookupflag UseMarkFilteringSet @BELOW;"]
        for back, inp, ahead, dx in sorted(rules, key=lambda r: (-len(r[2]), -len(r[0]), -len(r[1]))):
            lines.append("  pos " + " ".join(back + [f"{g}' <{dx} 0 0 0>" for g in inp] + ahead) + ";")
        lines.append(f"}} {name};")
    lines.append("feature mkmk { script hebr;" + "".join(f" lookup {n};" for n, r in (("tnNextR", right), ("tnNextL", left)) if r) + " } mkmk;")
    return "\n".join(lines)


def save(font):
    buf = io.BytesIO(); font.save(buf); return buf.getvalue()


if __name__ == "__main__":
    shape = shaper(font_bytes)
    names = {c: gname(c, shape) for c in BASES + BELOW + ABOVE + [DAGESH]}
    BELOW_NAMES = {names[c] for c in BELOW}
    below = pair_rules(shape, names,
                       list(itertools.product(VOWELS, [METEG] + TAAM_BELOW)) + list(itertools.product([METEG], TAAM_BELOW)),
                       list(itertools.product(VOWELS, [METEG], TAAM_BELOW)) + list(itertools.product(["\u05B7", "\u05B8"], TAAM_BELOW + [METEG], [HIRIQ])))
    below += pair_rules(shape, names, [("\u05B7", HIRIQ), ("\u05B8", HIRIQ)], [])
    above = pair_rules(shape, names, list(itertools.product(UPPER_V, TAAM_ABOVE)), [])
    kaf = [r for r in pair_rules(shape, names, [(DAGESH, v) for v in VOWELS], []) if r[0][0] == names["\u05DA"]]
    print(len(below), len(above), len(kaf), "rules for marks on one letter")
    font = TTFont(io.BytesIO(font_bytes))
    merge_into(font, fea_for([("tnBelow", "BELOW", BELOW_NAMES, below), ("tnAbove", "ABOVE", {names[c] for c in ABOVE}, above),
                              ("tnKaf", "KAF", {names[DAGESH]} | {names[v] for v in VOWELS}, kaf)]))
    patched = save(font)
    # then the next letter's, from the Tanach's own words
    words = corpus_words()
    right, left = next_letter_rules(shaper(patched), words)
    print(len(right), "+", len(left), "rules for marks under two letters side by side")
    font = TTFont(io.BytesIO(patched)); merge_into(font, fea_next(right, left)); patched = save(font)
    open("/tmp/tn_patched.ttf", "wb").write(patched)
    # the Hebrew block only, every layout feature kept, the axes kept (weights and widths)
    opts = subset.Options(); opts.layout_features = ["*"]; opts.flavor = "woff2"; opts.name_IDs = ["*"]; opts.notdef_outline = True
    opts.drop_tables = [t for t in opts.drop_tables if t not in ("STAT",)]
    f2 = TTFont(io.BytesIO(patched))
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=list(range(0x0590, 0x0600)) + list(range(0xFB1D, 0xFB50)) + [0x25CC, 0x200D, 0x034F])
    sub.subset(f2)
    # a modified font: named for the site (the OFL asks that a changed font not pass as the original)
    for rec in f2["name"].names:
        try: t = rec.toUnicode()
        except Exception: continue
        t2 = t.replace("Noto Serif Hebrew", "Tanach Hebrew").replace("NotoSerifHebrew", "TanachHebrew")
        if t2 != t: rec.string = t2
    f2.flavor = None; f2.save("/tmp/tn_sub.ttf")
    f2.flavor = "woff2"; f2.save(OUT)
    print("wrote", OUT, os.path.getsize(OUT), "bytes")
