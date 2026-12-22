import json
import os
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import requests

ROOT_DIR = Path(__file__).resolve().parent.parent
ADIZONE_FILE = ROOT_DIR / "data_raw" / "adizone_ocr.json"
ISTANBUL_FILE = ROOT_DIR / "data_raw" / "istanbul_raw.json"
ENRICH_FILE = ROOT_DIR / "data_raw" / "enriched_cache.json"
OUT_DIR = ROOT_DIR / "www" / "data" / "illustrations"


def load_api_key() -> str:
    env_path = ROOT_DIR / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise RuntimeError("GEMINI_API_KEY not found in .env or environment")
    return key


def sanitize_svg(svg: str) -> str:
    if not isinstance(svg, str):
        return ""
    svg = svg.strip()
    m = re.search(r"<svg[\s\S]*</svg>", svg, flags=re.IGNORECASE)
    if not m:
        return ""
    s = m.group(0)
    # Strip any script or foreignObject for safety
    s = re.sub(r"<script[\s\S]*?</script>", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\s+on\w+\s*=\s*(['\"]).*?\1", "", s, flags=re.IGNORECASE)
    if "viewBox" not in s:
        s = s.replace("<svg", '<svg viewBox="0 0 160 160"', 1)
    return s


def gather_words_by_book() -> dict[str, list[dict]]:
    cache = json.loads(ENRICH_FILE.read_text(encoding="utf-8")) if ENRICH_FILE.exists() else {}
    by_book: dict[str, list[dict]] = {}

    if ADIZONE_FILE.exists():
        adizone = json.loads(ADIZONE_FILE.read_text(encoding="utf-8"))
        for key in sorted(adizone.keys()):
            page = adizone[key]
            book_label = page.get("book", "ADIZONE A1")
            book_id = "adizone-a1" if "A1" in book_label else "adizone-a2"
            pno = page.get("page_number") or key
            idx = 0
            for sec in page.get("sections", []):
                for ent in sec.get("entries", []):
                    idx += 1
                    wid = f"{book_id}-p{pno}-{idx:03d}"
                    rec = cache.get(wid, {})
                    by_book.setdefault(book_id, []).append({
                        "id": wid,
                        "tr": ent.get("tr", ""),
                        "uz": rec.get("uz") or ent.get("uz", ""),
                        "topic": rec.get("topic", "harakat-feillar"),
                    })

    if ISTANBUL_FILE.exists():
        istanbul = json.loads(ISTANBUL_FILE.read_text(encoding="utf-8"))
        for book in istanbul:
            book_id = book["book_id"]
            for mod in book["modules"]:
                for w in mod["words"]:
                    rec = cache.get(w["id"], {})
                    by_book.setdefault(book_id, []).append({
                        "id": w["id"],
                        "tr": w["tr"],
                        "uz": rec.get("uz", ""),
                        "topic": rec.get("topic", "harakat-feillar"),
                    })

    return by_book


def call_gemini_svg_batch(api_key: str, batch: list[dict]) -> dict[str, str]:
    prompt = f"""Siz ta'limiy illyustrator va SVG dizaynersiz.
Quyidagi {len(batch)} ta turkcha-o'zbekcha lug'at so'zining har biri uchun so'z ma'nosini aniq va chiroyli ifodalovchi ixcham, rangli flat-editorial SVG illyustratsiya yarating.

QOIDALAR:
1. Har bir SVG qat'iyan `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">...</svg>` ko'rinishida bo'lsin.
2. Ichida HECH QANDAY matn (<text>, harf, raqam) bo'lmasin — faqat sof vizual rasm!
3. Har bir SVG da yumshoq rangli fon doirasi/kvadrati va 4-8 ta aniq shakl (`circle`, `rect`, `path`, `polygon`, `line`, `ellipse`) bo'lsin, hajmi 450-1100 bayt atrofida ixcham bo'lsin.
4. So'z mavhum bo'lsa (fe'l, sifat, ibora), uning ma'nosini tushuntiradigan aniq vizual metafora chizing (masalan: "sabır" -> qum soati va osoyishta barg; "başarmak" -> kubok va yulduz).
5. Javobni faqat JSON object shaklida qaytaring: `{{"word_id": "<svg ...>...</svg>"}}`.

SO'ZLAR:
{json.dumps(batch, ensure_ascii=False)}"""

    models = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]

    for attempt in range(6):
        model = models[attempt % len(models)]
        gen_cfg = {
            "temperature": 0.4,
            "responseMimeType": "application/json",
        }
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": gen_cfg,
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        try:
            resp = requests.post(url, params={"key": api_key}, json=payload, timeout=110)
            if resp.status_code == 200:
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    out = {}
                    for k, v in parsed.items():
                        cleaned = sanitize_svg(v)
                        if cleaned:
                            out[str(k)] = cleaned
                    return out
            elif resp.status_code in (429, 500, 503):
                wait_s = min(30, 4 * (attempt + 1))
                print(f"  [{model}] HTTP {resp.status_code}, waiting {wait_s}s...", flush=True)
                time.sleep(wait_s)
                continue
            else:
                print(f"  [{model}] HTTP {resp.status_code}: {resp.text[:200]}", flush=True)
                time.sleep(4)
        except Exception as exc:
            print(f"  [{model}] Err: {exc}", flush=True)
            time.sleep(4 * (attempt + 1))
    return {}


def main() -> None:
    import sys

    api_key = load_api_key()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    by_book = gather_words_by_book()

    target_books = sys.argv[1:] if len(sys.argv) > 1 else [
        "adizone-a1",
        "adizone-a2",
        "istanbul-a1",
        "istanbul-a2",
        "istanbul-b1",
        "istanbul-b2",
        "istanbul-c1",
    ]

    batch_size = 25
    for book_id in target_books:
        words = by_book.get(book_id, [])
        if not words:
            continue
        out_path = OUT_DIR / f"{book_id}.json"
        existing: dict[str, str] = {}
        if out_path.exists():
            existing = json.loads(out_path.read_text(encoding="utf-8"))

        pending = [w for w in words if w["id"] not in existing]
        print(f"=== SVG [{book_id}]: total={len(words)}, existing={len(existing)}, pending={len(pending)} ===", flush=True)
        batches = [pending[i : i + batch_size] for i in range(0, len(pending), batch_size)]
        total_batches = len(batches)
        lock = threading.Lock()

        def run_svg_batch(bi_batch):
            bi, batch = bi_batch
            res = call_gemini_svg_batch(api_key, batch)
            if not res:
                return
            with lock:
                existing.update(res)
                out_path.write_text(json.dumps(existing, ensure_ascii=False), encoding="utf-8")
                print(f"  [{book_id} {bi+1}/{total_batches}] +{len(res)} SVGs (saved {len(existing)}/{len(words)})", flush=True)

        with ThreadPoolExecutor(max_workers=4) as pool:
            futs = [pool.submit(run_svg_batch, (bi, b)) for bi, b in enumerate(batches)]
            for f in as_completed(futs):
                f.result()


if __name__ == "__main__":
    main()
