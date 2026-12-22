"""
Paid Tier (gemini-nano-banana-2.1) uchun ixtiyoriy rastr rasm (WebP) generatsiya skripti.
gemini.readme bo'yicha v1beta/interactions + 4.5s navbat himoyasi bilan ishlaydi.
"""
import base64
import io
import json
import os
import time
from pathlib import Path

import requests
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parent.parent
BOOKS_DIR = ROOT_DIR / "www" / "data" / "books"
OUT_DIR = ROOT_DIR / "www" / "assets" / "vocab_img"
MIN_REQUEST_SPACING_MS = 4500


def load_api_key() -> str:
    env_path = ROOT_DIR / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("GEMINI_API_KEY="):
                return line.strip().split("=", 1)[1].strip().strip('"').strip("'")
    return os.environ["GEMINI_API_KEY"]


def generate_word_webp(api_key: str, word: dict, dest: Path) -> bool:
    prompt = (
        f"Clean flat editorial educational illustration representing the Turkish word "
        f"'{word['tr']}' (meaning: '{word['uz']}'). Warm cream background, vivid teal "
        f"and coral accents, centered composition, no text or letters."
    )
    resp = requests.post(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
        json={
            "model": "gemini-nano-banana-2.1",
            "input": prompt,
            "response_modalities": ["image"],
            "response_format": {
                "type": "image",
                "mime_type": "image/png",
                "aspect_ratio": "1:1",
                "image_size": "1K",
            },
        },
        timeout=60,
    )
    if resp.status_code != 200:
        print(f"  Skip {word['id']}: HTTP {resp.status_code} {resp.text[:160]}")
        return False

    data = resp.json()
    b64 = None
    if data.get("output_image", {}).get("data"):
        b64 = data["output_image"]["data"]
    else:
        for step in data.get("steps", []):
            for c in step.get("content", []):
                if c.get("type") == "image" and c.get("data"):
                    b64 = c["data"]
    if not b64:
        return False

    raw = base64.b64decode(b64)
    with Image.open(io.BytesIO(raw)) as im:
        im = im.convert("RGB").resize((384, 384), Image.Resampling.LANCZOS)
        im.save(dest, "WEBP", quality=80)
    return True


def main() -> None:
    api_key = load_api_key()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for book_file in sorted(BOOKS_DIR.glob("*.json")):
        book = json.loads(book_file.read_text(encoding="utf-8"))
        for mod in book.get("modules", []):
            for w in mod.get("words", []):
                dest = OUT_DIR / f"{w['id']}.webp"
                if dest.exists():
                    continue
                ok = generate_word_webp(api_key, w, dest)
                if not ok:
                    return
                time.sleep(MIN_REQUEST_SPACING_MS / 1000.0)


if __name__ == "__main__":
    main()
