import base64
import io
import json
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import requests
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
SOURCE_BASE = Path(os.environ["USERPROFILE"]) / "Desktop" / "Turk tili"
OUT_FILE = ROOT_DIR / "data_raw" / "adizone_ocr.json"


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


def prepare_image_b64(img_path: Path) -> str:
    with Image.open(img_path) as im:
        im = im.convert("RGB")
        im = im.rotate(180, expand=True)
        max_h = 1650
        if im.height > max_h:
            ratio = max_h / im.height
            im = im.resize((int(im.width * ratio), max_h), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format="JPEG", quality=82)
        return base64.b64encode(buf.getvalue()).decode("ascii")


def call_gemini_ocr(api_key: str, b64_jpeg: str, folder_name: str, file_name: str) -> dict:
    prompt = f"""This is a scanned vocabulary page from "{folder_name}" ({file_name}), already rotated upright.
Extract ALL vocabulary entries accurately in exact order.
Rules:
1. Read the page footer to get `page_number` (integer, e.g. 19) and `footer_text` (e.g. "ÖZBEKLER İÇİN TÜRKÇE | A1 | ADIZONE.UZ").
2. Identify every section heading on the page (e.g., "İSİMLER", "FİİLLER", "İFADELER VE DİĞERLERİ", "SOSYAL İLİŞKİLER", "SIFATLAR", etc.).
3. For each numbered entry `N. Turkish: Uzbek`, extract:
   - `num`: integer number
   - `tr`: exact Turkish word or phrase (preserve Turkish characters: ç, ğ, ı, İ, ö, ş, ü)
   - `uz`: exact Uzbek translation as printed on the page (preserve o', g', sh, ch, etc.)
4. Map section to `pos`: "isim" (for İSİMLER), "fiil" (for FİİLLER), "ibora" (for İFADELER / SOSYAL İLİŞKİLER / KALIP İFADELER), "sifat" (for SIFATLAR), or "boshqa".
5. Do not skip any entry and do not invent entries.

Return valid JSON matching this schema:
{{
  "page_number": 19,
  "footer_text": "string",
  "sections": [
    {{
      "section_title": "İSİMLER",
      "pos": "isim",
      "entries": [
        {{"num": 1, "tr": "Ad", "uz": "Ism"}}
      ]
    }}
  ]
}}"""

    models = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"]

    for attempt in range(6):
        model = models[attempt % len(models)]
        gen_cfg = {
            "temperature": 0.1,
            "responseMimeType": "application/json",
        }
        payload = {
            "contents": [
                {
                    "parts": [
                        {"text": prompt},
                        {"inlineData": {"mimeType": "image/jpeg", "data": b64_jpeg}},
                    ]
                }
            ],
            "generationConfig": gen_cfg,
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        try:
            resp = requests.post(url, params={"key": api_key}, json=payload, timeout=75)
            if resp.status_code == 200:
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text)
            if resp.status_code in (429, 500, 503):
                wait_s = 4 * (attempt + 1)
                print(f"  [{file_name}][{model}] HTTP {resp.status_code}, waiting {wait_s}s...", flush=True)
                time.sleep(wait_s)
                continue
            print(f"  [{file_name}][{model}] HTTP {resp.status_code}: {resp.text[:200]}", flush=True)
        except (requests.RequestException, json.JSONDecodeError, KeyError) as exc:
            wait_s = 4 * (attempt + 1)
            print(f"  [{file_name}][{model}] Err: {exc}. Waiting {wait_s}s...", flush=True)
            time.sleep(wait_s)
    raise RuntimeError(f"Failed OCR for {folder_name}/{file_name}")


def main() -> None:
    api_key = load_api_key()
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    results = {}
    if OUT_FILE.exists():
        results = json.loads(OUT_FILE.read_text(encoding="utf-8"))

    targets = []
    for sub in ("ADIZONE A1", "ADIZONE A2"):
        sub_dir = SOURCE_BASE / sub
        for img_path in sorted(sub_dir.glob("*.jpg")):
            targets.append((sub, img_path))

    pending = []
    for sub, img_path in targets:
        key_id = f"{sub}/{img_path.name}"
        if key_id in results and results[key_id].get("sections"):
            total_e = sum(len(s.get("entries", [])) for s in results[key_id]["sections"])
            print(f"[SKIP] {key_id} (p.{results[key_id].get('page_number')}, {total_e} entries)", flush=True)
        else:
            pending.append((sub, img_path))

    print(f"Found {len(targets)} ADIZONE scans. Pending: {len(pending)}", flush=True)
    lock = threading.Lock()

    def run_one(item):
        sub, img_path = item
        key_id = f"{sub}/{img_path.name}"
        print(f"[OCR] Processing {key_id}...", flush=True)
        b64 = prepare_image_b64(img_path)
        parsed = call_gemini_ocr(api_key, b64, sub, img_path.name)
        parsed["book"] = sub
        parsed["file"] = img_path.name
        with lock:
            results[key_id] = parsed
            OUT_FILE.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
            total_e = sum(len(s.get("entries", [])) for s in parsed.get("sections", []))
            print(f"  -> {key_id} Page {parsed.get('page_number')}: {len(parsed.get('sections', []))} sections, {total_e} entries", flush=True)

    with ThreadPoolExecutor(max_workers=2) as pool:
        futs = [pool.submit(run_one, item) for item in pending]
        for f in as_completed(futs):
            f.result()

    print(f"Saved ADIZONE OCR results ({len(results)}/13) to {OUT_FILE}", flush=True)


if __name__ == "__main__":
    main()
