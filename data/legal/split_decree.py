"""Split decree 2014-1039 (JORT n° 22, 18/03/2014) into data/legal/articles.jsonl.
FR: lois.tn official PDF, extracted column by column. AR: lois.tn OCR of the Arabic JORT.
Each row keeps its place in the decree (path_fr, path_ar: titre › chapitre › section › sous-section)
and the articles it refers to (cites), so retrieval can follow the decree's own structure.
Usage: python3 -I split_decree.py <decree_dir> <out.jsonl> [amended_ids_comma]"""
import json, re, sys
from pathlib import Path

PAGE = re.compile(r"^(N° 22|Page \d+|.*Tunisienne — 18 mars 2014|Journal Officiel de la R.*|\f"
                  r"|الرائد الرسمي للجمهورية التونسية.*|-{2,})$")  # page furniture, FR and AR
HEAD_FR = re.compile(r"^(TITRE|Titre|CHAPITRE|Chapitre|Section|Sous\s*[-–]\s*[Ss]ection)\b")
HEAD_AR = re.compile(r"^(العنوان|الباب|القسم|الفرع) \S+$")  # one ordinal only: "العنوان الرابع من هذا الأمر" is prose
LEVEL = {"titre": 0, "chapitre": 1, "section": 2, "sous": 3,
         "العنوان": 0, "الباب": 1, "القسم": 2, "الفرع": 3}


def clean(lines):
    lines = [l.strip() for l in lines if l.strip() and not PAGE.match(l.strip())]
    txt = ""
    for l in lines:
        if txt.endswith("-") and not txt.endswith(" -"):
            txt = txt[:-1] + l  # word cut at end of line
        elif txt and (l.startswith("-") or txt.endswith((":", "."))):
            txt += "\n" + l
        else:
            txt += (" " if txt else "") + l
    return txt


def norm_head(words):
    h = re.sub(r"\s+", " ", " ".join(words))
    h = re.sub(r"^Sous\s*[-–]\s*[Ss]ection", "Sous-section", h)
    return re.sub(r"^((?:Sous-section|Section) \S+?)\s*[-–]\s*", r"\1 – ", h)


def split(lines, art_head, first, struct_head):
    """Article heading = the next article number (or one skipped); any other match is a cross reference.
    Structure headings and their wrapped title lines go to the path, never into article text."""
    arts, paths, cur, path, head = {}, {}, 0, [None] * 4, None
    for raw in lines:
        l = raw.strip()
        m = art_head.match(l)
        n = (1 if m.group(1) in first else int(m.group(2))) if m else None
        if n and cur < n <= cur + 2:
            head, cur = None, n
            arts[n], paths[n] = [raw], [p for p in path if p]
        elif struct_head.match(l):
            lvl = level_of(l)
            head = [l]
            path[lvl:] = [head] + [None] * (3 - lvl)
        elif head is not None:
            if l and not PAGE.match(l):
                head.append(l)  # wrapped heading title
        elif cur:
            arts[cur].append(raw)
    return arts, paths


def level_of(l):
    w = l.split()[0].lower()
    return LEVEL["sous"] if w.startswith("sous") else LEVEL[w]


REF = re.compile(r"\b(?:articles?|art\.)\s+((?:\d+\s*(?:,|et|à|ou)?\s*)+)([^.;]{0,60})", re.I)
EXTERNAL = re.compile(r"\b(loi|code|constitution|décret|arrêté|convention)\b", re.I)


def cites(text, self_n):
    """Internal references ("articles 58 à 62 du présent décret"); references to other texts are left out."""
    out = set()
    for nums, tail in REF.findall(text or ""):
        if "présent" not in tail and EXTERNAL.search(tail):
            continue
        for a, b in re.findall(r"(\d+)(?:\s*à\s*(\d+))?", nums):
            out.update(range(int(a), int(b or a) + 1))
    return [f"2014-1039/art{n}" for n in sorted(out) if 1 <= n <= 194 and n != self_n]


def toc(rows):
    """Table-of-contents tree for reasoning-based navigation (PageIndex style): headings and each article's
    opening words, all copied from the decree, nothing generated. Leaves list article ids."""
    root = {"id": "toc", "title_fr": "Décret n° 2014-1039 du 13 mars 2014", "title_ar": "أمر عدد 1039 لسنة 2014", "children": []}
    for r in rows:
        node = root
        for fr, ar in zip(r["path_fr"], r["path_ar"] + [""] * 4):
            kids = node["children"]
            if not kids or kids[-1].get("title_fr") != fr:
                kids.append({"id": f"{node['id']}.{len(kids) + 1}", "title_fr": fr, "title_ar": ar, "children": []})
            node = kids[-1]
        first = re.sub(r"^(Article premier|Art(?:icle)?\.?\s?\d+)\.?\s?[-–]?\s*", "", r["text_fr"] or "")
        node["children"].append({"article": r["id"], "start_fr": " ".join(first.split()[:14]) + " …"})
    return root


if __name__ == "__main__":
    d, out = Path(sys.argv[1]), Path(sys.argv[2])
    amended = {int(x) for x in sys.argv[3].split(",")} if len(sys.argv) > 3 and sys.argv[3] else set()

    fr_lines = (d / "fr_cols.txt").read_text(encoding="utf-8").split("\n")
    start = next(i for i, l in enumerate(fr_lines) if l.startswith("Article premier - Le présent décret"))
    end = next(i for i, l in enumerate(fr_lines) if i > start and l.startswith("Tunis, le 13 mars 2014"))
    head_start = max(i for i in range(start) if fr_lines[i].startswith("TITRE PREMIER"))
    fr, fr_path = split(fr_lines[head_start:end + 1],
                        re.compile(r"^(Article premier|Art(?:icle)?\.?\s?(\d+))\.?\s?[-–]?\s"), ("Article premier",), HEAD_FR)

    # the OCR often runs a heading into the previous line: break before every "الفصل N -"
    ar_all = re.sub(r"\s(الفصل \d+\s?[-–])", r"\n\1", (d / "fr.txt").read_text(encoding="utf-8")).split("\n")
    astart = next(i for i, l in enumerate(ar_all) if l.startswith("الفصل الأول") and "الأمر" in l)
    aend = next(i for i, l in enumerate(ar_all) if i > astart and l.startswith("الفصل 194"))
    ahead = max(i for i in range(astart) if ar_all[i].strip() == "العنوان الأول")
    ar, ar_path = split(ar_all[ahead:aend + 3], re.compile(r"^الفصل (الأول|(\d+))\s?[-–]"), ("الأول",), HEAD_AR)

    def heads(p):
        return [norm_head(h) for h in p]

    rows = []
    for n in range(1, 195):
        text_fr = clean(fr.get(n, [])) or None
        rows.append(dict(
            id=f"2014-1039/art{n}", article=n,
            text_fr=text_fr, text_ar=clean(ar.get(n, [])) or None,
            path_fr=heads(fr_path.get(n, [])), path_ar=heads(ar_path.get(n, [])),
            cites=cites(text_fr, n),
            version="JORT n° 22 du 18/03/2014 (texte initial)", date_effet="2014-03-18",
            amended_by="2018-416" if n in amended else None, repealed_by=None,
            source_url="https://www.lois.tn/doc/16035", category="reglementaire",
            extraction="FR: PDF officiel lois.tn ; AR: reconnaissance automatique lois.tn (seul le PDF fait foi)"))
    # Decree 2018-416 (JORT n° 38, 11/05/2018) replaced art. 53 §1–3 and added art. 77 §2; the only amendment lois.tn lists.
    for a in json.loads((Path(__file__).parent / "amend_2018_416.json").read_text(encoding="utf-8")):
        base = rows[a["article"] - 1]
        rows.append({**a, "path_fr": base["path_fr"], "path_ar": base["path_ar"], "cites": cites(a["text_fr"], a["article"])})
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8", newline="\n")
    (out.parent / "toc.json").write_text(json.dumps(toc(rows[:194]), ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print("fr missing", [r["article"] for r in rows if not r["text_fr"]],
          "ar missing", [r["article"] for r in rows if not r["text_ar"]])
