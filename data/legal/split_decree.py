"""Split decree 2014-1039 (JORT n° 22, 18/03/2014) into data/legal/articles.jsonl.
FR: lois.tn official PDF, extracted column by column. AR: lois.tn OCR of the Arabic JORT.
Usage: python3 -I split_decree.py <decree_dir> <out.jsonl> [amended_ids_comma]"""
import json, re, sys
from pathlib import Path

d, out = Path(sys.argv[1]), Path(sys.argv[2])
amended = {int(x) for x in sys.argv[3].split(",")} if len(sys.argv) > 3 and sys.argv[3] else set()
NOISE = re.compile(r"^(N° 22|Page \d+|.*Tunisienne — 18 mars 2014|Journal Officiel de la R.*|\f)$"
                   r"|^(Section|Sous-section|Chapitre|CHAPITRE|Titre|TITRE)\b")  # page furniture and structure headings


def clean(lines):
    lines = [l.strip() for l in lines if l.strip() and not NOISE.match(l.strip())]
    txt = ""
    for l in lines:
        if txt.endswith("-") and not txt.endswith(" -"):
            txt = txt[:-1] + l  # word cut at end of line
        elif txt and (l.startswith("-") or txt.endswith((":", "."))):
            txt += "\n" + l
        else:
            txt += (" " if txt else "") + l
    return txt


def split(lines, head, first):
    """A heading counts only if it is the next article number (or skips one); anything else is a cross reference."""
    arts, cur = {}, 0
    for l in lines:
        m = head.match(l.strip())
        n = (1 if m.group(1) in first else int(m.group(2))) if m else None
        if n and cur < n <= cur + 2:
            cur = n
            arts[n] = [l]
        elif cur:
            arts[cur].append(l)
    return arts


fr_lines = (d / "fr_cols.txt").read_text().split("\n")
start = next(i for i, l in enumerate(fr_lines) if l.startswith("Article premier - Le présent décret"))
end = next(i for i, l in enumerate(fr_lines) if i > start and l.startswith("Tunis, le 13 mars 2014"))
fr = split(fr_lines[start:end + 1],
           re.compile(r"^(Article premier|Art(?:icle)?\.?\s?(\d+))\.?\s?[-–]?\s"), ("Article premier",))

# the OCR often runs a heading into the previous line: break before every "الفصل N -"
ar_all = re.sub(r"\s(الفصل \d+\s?[-–])", r"\n\1", (d / "fr.txt").read_text()).split("\n")
astart = next(i for i, l in enumerate(ar_all) if l.startswith("الفصل الأول") and "الأمر" in l)
aend = next(i for i, l in enumerate(ar_all) if i > astart and l.startswith("الفصل 194"))
ar = split(ar_all[astart:aend + 3], re.compile(r"^الفصل (الأول|(\d+))\s?[-–]"), ("الأول",))

rows = []
for n in range(1, 195):
    rows.append(dict(
        id=f"2014-1039/art{n}", article=n,
        text_fr=clean(fr.get(n, [])) or None, text_ar=clean(ar.get(n, [])) or None,
        version="JORT n° 22 du 18/03/2014 (texte initial)", date_effet="2014-03-18",
        amended_by="2018-416" if n in amended else None, repealed_by=None,
        source_url="https://www.lois.tn/doc/16035", category="reglementaire",
        extraction="FR: PDF officiel lois.tn ; AR: reconnaissance automatique lois.tn (seul le PDF fait foi)"))
# Decree 2018-416 (JORT n° 38, 11/05/2018) replaced art. 53 §1–3 and added art. 77 §2; the only amendment lois.tn lists.
AMEND = json.loads((Path(__file__).parent / "amend_2018_416.json").read_text())
rows += AMEND
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
print("fr missing", [r["article"] for r in rows if not r["text_fr"]],
      "ar missing", [r["article"] for r in rows if not r["text_ar"]])
