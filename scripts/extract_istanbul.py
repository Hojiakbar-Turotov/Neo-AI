import json
import os
import re
import unicodedata
from pathlib import Path

from pypdf import PdfReader

ROOT_DIR = Path(__file__).resolve().parent.parent
SOURCE_BASE = Path(os.environ["USERPROFILE"]) / "Desktop" / "Turk tili"
OUT_FILE = ROOT_DIR / "data_raw" / "istanbul_raw.json"

BOOKS = [
    {
        "book_id": "istanbul-a1",
        "title": "İstanbul Yabancılar İçin Türkçe A1",
        "short_title": "İstanbul A1",
        "level": "A1",
        "pdf": "İstanbul_Yabancılar_İçin_Türkçe_Ders_Kitabı_A1.pdf",
        "units": [
            (1, 20, "Merhaba"),
            (2, 36, "Nerede?"),
            (3, 50, "Ne Yapıyorsun?"),
            (4, 66, "Benim Dünyam"),
            (5, 80, "Zaman Zaman"),
            (6, 96, "Çevremiz ve Biz"),
        ],
    },
    {
        "book_id": "istanbul-a2",
        "title": "İstanbul Yabancılar İçin Türkçe A2",
        "short_title": "İstanbul A2",
        "level": "A2",
        "pdf": "İstanbul_Yabancılar_İçin_Türkçe_Ders_Kitabı_A2.pdf",
        "units": [
            (1, 22, "Gezelim Görelim"),
            (2, 36, "Haberiniz Olsun"),
            (3, 50, "Neler Olacak?"),
            (4, 66, "Evvel Zaman İçinde"),
            (5, 80, "Ne Olur Ne Olmaz"),
            (6, 94, "Neler Yapabilirsiniz?"),
        ],
    },
    {
        "book_id": "istanbul-b1",
        "title": "İstanbul Yabancılar İçin Türkçe B1",
        "short_title": "İstanbul B1",
        "level": "B1",
        "pdf": "İstanbul_Yabancılar_İçin_Türkçe_Ders_Kitabı_B1.pdf",
        "units": [
            (1, 22, "Yeni Bir Hayat"),
            (2, 38, "İş Dünyası"),
            (3, 54, "Her Şeyin Başı Sağlık"),
            (4, 68, "Eğitim Hayatı"),
            (5, 84, "Hayallerimiz"),
            (6, 99, "İnsanlar Konuşa Konuşa"),
        ],
    },
    {
        "book_id": "istanbul-b2",
        "title": "İstanbul Yabancılar İçin Türkçe B2",
        "short_title": "İstanbul B2",
        "level": "B2",
        "pdf": "İstanbul_Yabancılar_İçin_Türkçe_Ders_Kitabı_B2.pdf",
        "units": [
            (1, 22, "Leyleği Havada Görmek"),
            (2, 42, "Geçmişten Günümüze"),
            (3, 58, "Bir Yudum İnsan"),
            (4, 72, "Bana Her Şey Yakışır"),
            (5, 88, "Harikalar Diyarı"),
            (6, 108, "Şaştım Kaldım!"),
        ],
    },
    {
        "book_id": "istanbul-c1",
        "title": "İstanbul Yabancılar İçin Türkçe C1+",
        "short_title": "İstanbul C1+",
        "level": "C1+",
        "pdf": "İstanbul_Yabancılar_İçin_Türkçe_Ders_Kitabı_C1 +.pdf",
        "units": [
            (1, 30, "Zaman"),
            (2, 48, "Aşk Olsun"),
            (3, 64, "İşini Şansa Bırakma"),
            (4, 78, "Bir Maruzatım Var"),
            (5, 98, "Film Şeridi Gibi"),
            (6, 114, "Bilgi Dünyası"),
            (7, 128, "Sanat Sanat İçindir"),
            (8, 142, "Suç ve Ceza"),
            (9, 158, "Hayata Gülümse"),
            (10, 176, "Yastık Altı"),
            (11, 190, "Dünya"),
            (12, 214, "Dördüncü Kuvvet: Medya"),
        ],
    },
]

HEADER_PATTERNS = [
    r"^\d*\s*İSTANBUL YABANCILAR İÇİN TÜRKÇE.*$",
    r"^KELİME LİSTESİ$",
    r"^\d+$",
]

SECTION_TOKENS = [
    ("KALIP İFADELER", "ibora"),
    ("İSİMLER", "isim"),
    ("FİİLLER", "fiil"),
    ("SIFATLAR", "sifat"),
    ("ZARFLAR", "boshqa"),
]


def clean_text_line(line: str) -> tuple[str, str | None]:
    s = unicodedata.normalize("NFC", line).strip()
    s = re.sub(r"\s+", " ", s)
    if not s:
        return "", None

    for pat in HEADER_PATTERNS:
        if re.match(pat, s, flags=re.IGNORECASE):
            return "", None

    # Strip exact or glued section headers
    detected_pos = None
    changed = True
    while changed and s:
        changed = False
        for token, pos in SECTION_TOKENS:
            if s.upper() == token:
                return "", pos
            if s.upper().startswith(token):
                rest = s[len(token):].strip()
                detected_pos = pos
                s = rest
                changed = True
                break
            if s.upper().endswith(token) and len(s) > len(token):
                s = s[:-len(token)].strip()
                changed = True
                break
    return s, detected_pos


def infer_pos(word: str, current_pos: str) -> str:
    low = word.lower().strip()
    # Clean trailing punctuation for checks
    bare = re.sub(r"[.!?]+$", "", low)
    if " " in bare:
        # Multi-word verb ending in mak/mek or expression
        if bare.endswith(("mak", "mek")):
            return "fiil"
        if current_pos == "ibora" or word.endswith(("!", ".", "?")):
            return "ibora"
    if bare.endswith(("mak", "mek")) and len(bare) > 4:
        return "fiil"
    return current_pos or "isim"


def extract_page_words(raw_text: str) -> list[dict]:
    lines = [l for l in raw_text.splitlines() if l.strip()]
    cleaned_entries: list[dict] = []
    current_pos = "isim"
    pending_join = ""

    for raw_line in lines:
        text, pos_hint = clean_text_line(raw_line)
        if pos_hint:
            current_pos = pos_hint
        if not text:
            continue

        # Handle wrapped lines ending with hyphen or comma
        if pending_join:
            if pending_join.endswith("-"):
                text = pending_join[:-1] + text
            else:
                text = pending_join + " " + text
            pending_join = ""

        if text.endswith("-") or text.endswith(","):
            pending_join = text
            continue

        # Sometimes standalone lowercase tag like "sıfat" or "zarf" appears in parentheses or alone
        if text.lower() in ("sıfat", "zarf", "isim", "fiil"):
            continue

        cleaned_entries.append({
            "tr": text,
            "pos": infer_pos(text, current_pos),
        })

    if pending_join:
        cleaned_entries.append({
            "tr": pending_join.rstrip("-,"),
            "pos": infer_pos(pending_join, current_pos),
        })

    # Deduplicate within the exact same page while preserving order
    seen = set()
    unique = []
    for item in cleaned_entries:
        key = item["tr"].lower()
        if key not in seen:
            seen.add(key)
            unique.append(item)
    return unique


def main() -> None:
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    books_out = []
    total_words = 0

    for book in BOOKS:
        pdf_path = SOURCE_BASE / book["pdf"]
        reader = PdfReader(str(pdf_path))
        units_out = []
        book_word_count = 0

        for unit_num, page_num, unit_title in book["units"]:
            raw_text = reader.pages[page_num - 1].extract_text() or ""
            words = extract_page_words(raw_text)
            mod_id = f"{book['book_id']}-u{unit_num}"
            entries = []
            for idx, w in enumerate(words, 1):
                entries.append({
                    "id": f"{mod_id}-{idx:03d}",
                    "tr": w["tr"],
                    "pos": w["pos"],
                })
            book_word_count += len(entries)
            total_words += len(entries)
            units_out.append({
                "module_id": mod_id,
                "unit_number": unit_num,
                "page": page_num,
                "title": f"{unit_num}-modul: {unit_title}",
                "word_count": len(entries),
                "words": entries,
            })

        books_out.append({
            "book_id": book["book_id"],
            "title": book["title"],
            "short_title": book["short_title"],
            "level": book["level"],
            "source": "pdf",
            "module_count": len(units_out),
            "word_count": book_word_count,
            "modules": units_out,
        })
        print(f"{book['short_title']}: {len(units_out)} modules, {book_word_count} words")

    OUT_FILE.write_text(json.dumps(books_out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"TOTAL Istanbul PDF words: {total_words} -> {OUT_FILE}")


if __name__ == "__main__":
    main()
