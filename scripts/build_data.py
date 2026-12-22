import json
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
ADIZONE_FILE = ROOT_DIR / "data_raw" / "adizone_ocr.json"
ISTANBUL_FILE = ROOT_DIR / "data_raw" / "istanbul_raw.json"
ENRICH_FILE = ROOT_DIR / "data_raw" / "enriched_cache.json"
OUT_DATA = ROOT_DIR / "www" / "data"
BOOKS_DIR = OUT_DATA / "books"
ILLUS_DIR = OUT_DATA / "illustrations"
MANIFEST_FILE = OUT_DATA / "audio_manifest.json"

TOPIC_META = [
    {"id": "salomlashish", "name": "Salomlashish va Muomala", "icon": "👋", "color": "#0D9488"},
    {"id": "oila-odamlar", "name": "Oila va Odamlar", "icon": "👨‍👩‍👧", "color": "#2563EB"},
    {"id": "uy-buyumlar", "name": "Uy va Buyumlar", "icon": "🏠", "color": "#D97706"},
    {"id": "ovqat-ichimlik", "name": "Ovqat va Ichimliklar", "icon": "🍽️", "color": "#EA580C"},
    {"id": "kasb-ish", "name": "Kasb va Ish Hayoti", "icon": "💼", "color": "#4F46E5"},
    {"id": "talim-fan", "name": "Ta'lim va Fan", "icon": "📚", "color": "#7C3AED"},
    {"id": "sogliq-tana", "name": "Sog'liq va Tana", "icon": "🩺", "color": "#E11D48"},
    {"id": "sayohat-joylar", "name": "Sayohat va Joylar", "icon": "🧭", "color": "#0284C7"},
    {"id": "tabiat-obhavo", "name": "Tabiat va Ob-havo", "icon": "🌿", "color": "#16A34A"},
    {"id": "vaqt-sonlar", "name": "Vaqt va Sonlar", "icon": "⏳", "color": "#CA8A04"},
    {"id": "his-xarakter", "name": "His-tuyg'u va Xarakter", "icon": "💛", "color": "#DB2777"},
    {"id": "harakat-feillar", "name": "Harakat va Fe'llar", "icon": "⚡", "color": "#059669"},
    {"id": "kiyim-savdo", "name": "Kiyim va Savdo", "icon": "🛍️", "color": "#9333EA"},
    {"id": "madaniyat-sanat", "name": "Madaniyat va San'at", "icon": "🎭", "color": "#BE185D"},
    {"id": "jamiyat-huquq", "name": "Jamiyat va Huquq", "icon": "🏛️", "color": "#334155"},
    {"id": "texnologiya-media", "name": "Texnologiya va Media", "icon": "📱", "color": "#0891B2"},
]

BOOK_ACCENTS = {
    "adizone-a1": ("#0D9488", "ADIZONE O'quv Markazi"),
    "adizone-a2": ("#0284C7", "ADIZONE O'quv Markazi"),
    "istanbul-a1": ("#059669", "İstanbul Ders Kitabı"),
    "istanbul-a2": ("#2563EB", "İstanbul Ders Kitabı"),
    "istanbul-b1": ("#7C3AED", "İstanbul Ders Kitabı"),
    "istanbul-b2": ("#D97706", "İstanbul Ders Kitabı"),
    "istanbul-c1": ("#E11D48", "İstanbul Ders Kitabı"),
}


def fallback_phonetic_tr(tr: str) -> str:
    return "[" + tr.lower().replace("ç", "ch").replace("ş", "sh").replace("ğ", "g'").replace("ü", "yu").replace("ö", "o'").replace("ı", "i") + "]"


def build_word_obj(wid: str, tr: str, uz_fallback: str, pos_fallback: str, cache: dict) -> dict:
    rec = cache.get(wid, {})
    uz = (uz_fallback or rec.get("uz") or "").strip() or tr
    if not uz_fallback and rec.get("uz"):
        uz = rec["uz"].strip()
    elif uz_fallback and rec.get("uz"):
        uz = rec["uz"].strip()

    topic = rec.get("topic", "harakat-feillar")
    valid_topics = {t["id"] for t in TOPIC_META}
    if topic not in valid_topics:
        topic = "harakat-feillar"

    return {
        "id": wid,
        "tr": tr,
        "uz": uz,
        "pos": rec.get("pos") or pos_fallback or "isim",
        "tr_read": rec.get("tr_read") or fallback_phonetic_tr(tr),
        "uz_read": rec.get("uz_read") or f"[{uz.lower()}]",
        "exp": rec.get("exp") or f'"{tr}" so\'zi o\'zbek tilida "{uz}" ma\'nosini bildiradi.',
        "tip": rec.get("tip") or f'"{tr}" ↔ "{uz}" juftligini misol gap ichida 3 marta ovoz chiqarib takrorlang.',
        "ex_tr": rec.get("ex_tr") or f"Bugün \"{tr}\" kelimesini öğrendim.",
        "ex_uz": rec.get("ex_uz") or f"Bugun \"{uz}\" so'zini o'rgandim.",
        "topic": topic,
    }


def main() -> None:
    BOOKS_DIR.mkdir(parents=True, exist_ok=True)
    ILLUS_DIR.mkdir(parents=True, exist_ok=True)

    cache = json.loads(ENRICH_FILE.read_text(encoding="utf-8")) if ENRICH_FILE.exists() else {}
    books: list[dict] = []

    # 1. ADIZONE Books (sorted by page_number)
    if ADIZONE_FILE.exists():
        adizone = json.loads(ADIZONE_FILE.read_text(encoding="utf-8"))
        grouped: dict[str, list[tuple[int, str, dict]]] = {"adizone-a1": [], "adizone-a2": []}
        for key in sorted(adizone.keys()):
            page = adizone[key]
            book_label = page.get("book", "ADIZONE A1")
            book_id = "adizone-a1" if "A1" in book_label else "adizone-a2"
            pno = int(page.get("page_number") or 0)
            grouped[book_id].append((pno, key, page))

        for book_id, level, title, short in [
            ("adizone-a1", "A1", "ADIZONE A1 — O'zbeklar uchun Turkcha", "ADIZONE A1"),
            ("adizone-a2", "A2", "ADIZONE A2 — O'zbeklar uchun Turkcha", "ADIZONE A2"),
        ]:
            pages_list = sorted(grouped[book_id], key=lambda x: (x[0], x[1]))
            modules = []
            for mod_idx, (pno, key, page) in enumerate(pages_list, 1):
                words = []
                idx = 0
                for sec in page.get("sections", []):
                    pos = sec.get("pos", "isim")
                    for ent in sec.get("entries", []):
                        idx += 1
                        tr = (ent.get("tr") or "").strip()
                        uz = (ent.get("uz") or "").strip()
                        if not tr:
                            continue
                        wid = f"{book_id}-p{pno}-{idx:03d}"
                        words.append(build_word_obj(wid, tr, uz, pos, cache))
                modules.append({
                    "module_id": f"{book_id}-m{mod_idx}",
                    "title": f"{mod_idx}-modul ({pno}-bet)",
                    "page": pno,
                    "words": words,
                })
            books.append({
                "book_id": book_id,
                "title": title,
                "short_title": short,
                "level": level,
                "modules": modules,
            })

    # 2. Istanbul Books
    if ISTANBUL_FILE.exists():
        istanbul = json.loads(ISTANBUL_FILE.read_text(encoding="utf-8"))
        for b in istanbul:
            modules = []
            for mod in b["modules"]:
                words = [
                    build_word_obj(w["id"], w["tr"], "", w.get("pos", "isim"), cache)
                    for w in mod["words"]
                ]
                modules.append({
                    "module_id": mod["module_id"],
                    "title": mod["title"],
                    "page": mod["page"],
                    "words": words,
                })
            books.append({
                "book_id": b["book_id"],
                "title": b["title"],
                "short_title": b["short_title"],
                "level": b["level"],
                "modules": modules,
            })

    # Write per-book JSONs & gather stats
    topic_counts = {t["id"]: 0 for t in TOPIC_META}
    catalog_books = []
    total_words = 0
    total_modules = 0

    for b in books:
        book_id = b["book_id"]
        book_path = BOOKS_DIR / f"{book_id}.json"
        book_json = json.dumps(b, ensure_ascii=False)
        book_path.write_text(book_json, encoding="utf-8")

        illus_path = ILLUS_DIR / f"{book_id}.json"
        if not illus_path.exists():
            illus_path.write_text("{}", encoding="utf-8")
        illus_data = json.loads(illus_path.read_text(encoding="utf-8"))

        mod_summaries = []
        b_words = 0
        for m in b["modules"]:
            wc = len(m["words"])
            b_words += wc
            for w in m["words"]:
                topic_counts[w["topic"]] = topic_counts.get(w["topic"], 0) + 1
            mod_summaries.append({
                "module_id": m["module_id"],
                "title": m["title"],
                "page": m["page"],
                "word_count": wc,
            })

        total_words += b_words
        total_modules += len(mod_summaries)
        size_kb = round((len(book_json.encode("utf-8")) + illus_path.stat().st_size) / 1024, 1)
        accent, source = BOOK_ACCENTS.get(book_id, ("#0D9488", "ADIZONE"))
        catalog_books.append({
            "book_id": book_id,
            "title": b["title"],
            "short_title": b["short_title"],
            "level": b["level"],
            "source": source,
            "accent": accent,
            "word_count": b_words,
            "module_count": len(mod_summaries),
            "size_kb": size_kb,
            "svg_count": len(illus_data),
            "modules": mod_summaries,
        })

    if not MANIFEST_FILE.exists():
        MANIFEST_FILE.write_text("{}", encoding="utf-8")

    catalog = {
        "app": "ADIZONE Türkçe",
        "version": "1.0.0",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_words": total_words,
        "total_modules": total_modules,
        "topics": [{**t, "count": topic_counts.get(t["id"], 0)} for t in TOPIC_META],
        "books": catalog_books,
    }
    (OUT_DATA / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Built catalog.json: {len(catalog_books)} books, {total_modules} modules, {total_words} words.")


if __name__ == "__main__":
    main()
