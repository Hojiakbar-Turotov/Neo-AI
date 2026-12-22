import json
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import requests

ROOT_DIR = Path(__file__).resolve().parent.parent
ADIZONE_FILE = ROOT_DIR / "data_raw" / "adizone_ocr.json"
ISTANBUL_FILE = ROOT_DIR / "data_raw" / "istanbul_raw.json"
CACHE_FILE = ROOT_DIR / "data_raw" / "enriched_cache.json"

TOPICS = [
    "salomlashish",
    "oila-odamlar",
    "uy-buyumlar",
    "ovqat-ichimlik",
    "kasb-ish",
    "talim-fan",
    "sogliq-tana",
    "sayohat-joylar",
    "tabiat-obhavo",
    "vaqt-sonlar",
    "his-xarakter",
    "harakat-feillar",
    "kiyim-savdo",
    "madaniyat-sanat",
    "jamiyat-huquq",
    "texnologiya-media",
]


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


def build_all_items() -> list[dict]:
    items: list[dict] = []

    # 1. ADIZONE scans
    if ADIZONE_FILE.exists():
        adizone = json.loads(ADIZONE_FILE.read_text(encoding="utf-8"))
        for key in sorted(adizone.keys()):
            page = adizone[key]
            book_label = page.get("book", "ADIZONE A1")
            book_id = "adizone-a1" if "A1" in book_label else "adizone-a2"
            pno = page.get("page_number") or key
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
                    items.append({
                        "id": wid,
                        "book_id": book_id,
                        "tr": tr,
                        "uz_fixed": uz,
                        "pos": pos,
                    })

    # 2. Istanbul PDFs
    if ISTANBUL_FILE.exists():
        istanbul = json.loads(ISTANBUL_FILE.read_text(encoding="utf-8"))
        for book in istanbul:
            book_id = book["book_id"]
            for mod in book["modules"]:
                for w in mod["words"]:
                    items.append({
                        "id": w["id"],
                        "book_id": book_id,
                        "tr": w["tr"],
                        "uz_fixed": "",
                        "pos": w.get("pos", "isim"),
                    })

    return items


def call_gemini_batch(api_key: str, batch: list[dict]) -> list[dict]:
    compact_in = [
        {
            "id": x["id"],
            "tr": x["tr"],
            **({"uz": x["uz_fixed"]} if x["uz_fixed"] else {}),
            "pos": x["pos"],
        }
        for x in batch
    ]

    prompt = f"""Siz turk tili va o'zbek tili bo'yicha tajribali o'qituvchisiz (ADIZONE o'quv markazi).
Quyidagi {len(compact_in)} ta turkcha so'z/ibora ro'yxati uchun o'zbekcha o'quv ma'lumotlarini JSON array shaklida tayyorlang.

QOIDALAR:
1. Agar kirishda "uz" berilgan bo'lsa, "uz" maydonida o'sha rasmiy tarjimani saqlang (faqat imlo xatosi bo'lsa yumshoq tuzating); berilmagan bo'lsa, eng aniq, tabiiy o'zbekcha tarjimani yozing.
2. "pos": faqat bittasi: "isim", "fiil", "sifat", "ibora", "boshqa".
3. "tr_read": turkcha talaffuzning o'zbekcha o'qilishi bo'g'inlab, masalan: "[o'g'-ren-ji]", "[te-shek-kyur]", "[chok gyu-zel]".
4. "uz_read": o'zbekcha tarjimaning bo'g'inlab aniq o'qilishi, masalan: "[ta-la-ba]".
5. "exp": o'quvchiga so'z ma'nosini juda sodda va aniq tushuntiradigan 1 ta qisqa o'zbekcha gap.
6. "tip": yodlashga yordam beruvchi mnemonika (o'zbek/turkiy ildiz o'xshashligi, hayotiy assotsiatsiya yoki eslab qolish siri, 1 qisqa gap).
7. "ex_tr": tabiiy, qisqa turkcha misol gap.
8. "ex_uz": o'sha misol gapning o'zbekcha tarjimasi.
9. "topic": faqat quyidagi ro'yxatdan ENG MOS bittasi:
   {", ".join(TOPICS)}

KIRISH RO'YXATI:
{json.dumps(compact_in, ensure_ascii=False)}

Har bir element uchun aynan shu kalitlar bilan JSON array qaytaring:
[{{"id":"...", "uz":"...", "pos":"...", "tr_read":"...", "uz_read":"...", "exp":"...", "tip":"...", "ex_tr":"...", "ex_uz":"...", "topic":"..."}}]"""

    models = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]

    for attempt in range(8):
        model = models[attempt % len(models)]
        gen_cfg = {
            "temperature": 0.25,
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
                if isinstance(parsed, dict) and "items" in parsed:
                    parsed = parsed["items"]
                if isinstance(parsed, list):
                    return parsed
            elif resp.status_code in (429, 500, 503):
                wait_s = min(30, 4 * (attempt + 1))
                print(f"  [{model}] HTTP {resp.status_code}, waiting {wait_s}s...")
                time.sleep(wait_s)
                continue
            else:
                print(f"  [{model}] HTTP {resp.status_code}: {resp.text[:250]}")
                time.sleep(4)
        except Exception as exc:
            wait_s = 4 * (attempt + 1)
            print(f"  [{model}] Err: {exc}. Waiting {wait_s}s...")
            time.sleep(wait_s)

    raise RuntimeError("Batch failed after 6 attempts")


def main() -> None:
    api_key = load_api_key()
    CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
    cache: dict[str, dict] = {}
    if CACHE_FILE.exists():
        cache = json.loads(CACHE_FILE.read_text(encoding="utf-8"))

    all_items = build_all_items()
    pending = [x for x in all_items if x["id"] not in cache or not cache[x["id"]].get("uz")]
    print(f"Total words: {len(all_items)} | Cached: {len(cache)} | Pending: {len(pending)}")

    batch_size = 55
    batches = [pending[i : i + batch_size] for i in range(0, len(pending), batch_size)]
    total_batches = len(batches)
    lock = threading.Lock()

    def process_batch(bi_batch):
        bi, batch = bi_batch
        try:
            res_list = call_gemini_batch(api_key, batch)
        except Exception as exc:
            print(f"  [Batch {bi+1}/{total_batches}] Failed: {exc}", flush=True)
            return
        by_id = {str(r.get("id", "")): r for r in res_list if isinstance(r, dict)}
        matched = 0
        with lock:
            for item in batch:
                rec = by_id.get(item["id"])
                if rec:
                    if item["uz_fixed"] and not rec.get("uz"):
                        rec["uz"] = item["uz_fixed"]
                    topic = rec.get("topic", "harakat-feillar")
                    if topic not in TOPICS:
                        rec["topic"] = "harakat-feillar"
                    cache[item["id"]] = rec
                    matched += 1
            CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"  [Batch {bi+1}/{total_batches}] +{matched}/{len(batch)} (cached: {len(cache)}/{len(all_items)})", flush=True)

    with ThreadPoolExecutor(max_workers=4) as pool:
        futs = [pool.submit(process_batch, (bi, b)) for bi, b in enumerate(batches)]
        for f in as_completed(futs):
            f.result()

    # Retry any missed individual items once
    missed = [x for x in all_items if x["id"] not in cache or not cache[x["id"]].get("uz")]
    if missed:
        print(f"Retrying {len(missed)} missed items...")
        for bi in range(0, len(missed), 25):
            batch = missed[bi : bi + 25]
            res_list = call_gemini_batch(api_key, batch)
            by_id = {str(r.get("id", "")): r for r in res_list if isinstance(r, dict)}
            for item in batch:
                rec = by_id.get(item["id"])
                if rec:
                    if item["uz_fixed"]:
                        rec["uz"] = item["uz_fixed"]
                    if rec.get("topic") not in TOPICS:
                        rec["topic"] = "harakat-feillar"
                    cache[item["id"]] = rec
            CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Enrichment complete! Cached: {len(cache)} / {len(all_items)}")


if __name__ == "__main__":
    main()
