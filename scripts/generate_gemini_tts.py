"""
Gemini 3.8 TTS (gemini-3.8-flash-lite-tts) yordamida ADIZONE A1 va A2 so'zlari uchun
Turkcha (TR) va O'zbekcha (UZ) ixcham ovoz fayllarini yaratish skripti.
"""
import base64
import io
import json
import os
import sys
import time
import wave
from pathlib import Path

import requests

ROOT_DIR = Path(__file__).resolve().parent.parent
BOOKS_DIR = ROOT_DIR / "www" / "data" / "books"
AUDIO_DIR = ROOT_DIR / "www" / "assets" / "audio"
MANIFEST_FILE = ROOT_DIR / "www" / "data" / "audio_manifest.json"


def load_api_key() -> str:
    env_path = ROOT_DIR / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("GEMINI_API_KEY="):
                return line.strip().split("=", 1)[1].strip().strip('"').strip("'")
    return os.environ["GEMINI_API_KEY"]


def downsample_wav(raw_wav: bytes, target_rate: int = 12000) -> bytes:
    """Compact mono WAV downsampling without external ffmpeg dependency."""
    with wave.open(io.BytesIO(raw_wav), "rb") as w_in:
        nch = w_in.getnchannels()
        sw = w_in.getsampwidth()
        rate = w_in.getframerate()
        frames = w_in.readframes(w_in.getnframes())

    if rate <= target_rate or sw != 2:
        return raw_wav

    import array

    samples = array.array("h")
    samples.frombytes(frames)
    if nch > 1:
        samples = array.array("h", samples[::nch])

    step = max(1, round(rate / target_rate))
    down = array.array("h", samples[::step])
    new_rate = rate // step

    out_buf = io.BytesIO()
    with wave.open(out_buf, "wb") as w_out:
        w_out.setnchannels(1)
        w_out.setsampwidth(2)
        w_out.setframerate(new_rate)
        w_out.writeframes(down.tobytes())
    return out_buf.getvalue()


def tts_generate(api_key: str, text: str, style: str, voice: str) -> bytes | None:
    url = "https://generativelanguage.googleapis.com/v1beta/interactions"
    payload = {
        "model": "gemini-3.8-flash-lite-tts",
        "input": [
            {
                "type": "user_input",
                "content": [
                    {
                        "type": "text",
                        "text": text,
                        "annotations": [{"type": "speech_metadata", "style": style}],
                    }
                ],
            }
        ],
        "response_format": {"type": "audio"},
        "generation_config": {"speech_config": [{"voice": voice}]},
    }
    for attempt in range(4):
        try:
            resp = requests.post(
                url,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json=payload,
                timeout=45,
            )
            if resp.status_code == 200:
                data = resp.json()
                for step in data.get("steps", []):
                    for c in step.get("content", []):
                        if c.get("type") == "audio" and c.get("data"):
                            return downsample_wav(base64.b64decode(c["data"]))
            elif resp.status_code in (429, 500, 503):
                time.sleep(5 * (attempt + 1))
                continue
            else:
                print(f"  TTS HTTP {resp.status_code}: {resp.text[:160]}", flush=True)
                return None
        except Exception as exc:
            print(f"  TTS err: {exc}", flush=True)
            time.sleep(4)
    return None


def main() -> None:
    api_key = load_api_key()
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 60

    manifest: dict[str, dict] = {}
    if MANIFEST_FILE.exists():
        manifest = json.loads(MANIFEST_FILE.read_text(encoding="utf-8"))

    target_books = ["adizone-a1.json", "adizone-a2.json"]
    generated = 0

    for bf in target_books:
        p = BOOKS_DIR / bf
        if not p.exists():
            continue
        book = json.loads(p.read_text(encoding="utf-8"))
        for mod in book.get("modules", []):
            for w in mod.get("words", []):
                wid = w["id"]
                tr_rel = f"assets/audio/{wid}_tr.wav"
                uz_rel = f"assets/audio/{wid}_uz.wav"
                tr_path = ROOT_DIR / "www" / tr_rel
                uz_path = ROOT_DIR / "www" / uz_rel

                if tr_path.exists() and uz_path.exists():
                    manifest[wid] = {"tr": tr_rel, "uz": uz_rel}
                    continue

                if generated >= limit:
                    MANIFEST_FILE.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
                    print(f"Reached batch limit ({limit} words). Manifest entries: {len(manifest)}")
                    return

                if not tr_path.exists():
                    wav_tr = tts_generate(
                        api_key,
                        w["tr"],
                        "clear, natural Turkish language teacher pronouncing one vocabulary item",
                        "Kore",
                    )
                    if wav_tr:
                        tr_path.write_bytes(wav_tr)
                if not uz_path.exists():
                    wav_uz = tts_generate(
                        api_key,
                        w["uz"],
                        "clear, natural Uzbek language teacher pronouncing the translation",
                        "Puck",
                    )
                    if wav_uz:
                        uz_path.write_bytes(wav_uz)

                if tr_path.exists() or uz_path.exists():
                    manifest[wid] = {
                        **({"tr": tr_rel} if tr_path.exists() else {}),
                        **({"uz": uz_rel} if uz_path.exists() else {}),
                    }
                    generated += 1
                    MANIFEST_FILE.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
                    print(f"  [TTS {generated}/{limit}] {wid}: {w['tr']} / {w['uz']}", flush=True)
                time.sleep(0.5)

    MANIFEST_FILE.write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    print(f"TTS finished. Total words in audio_manifest: {len(manifest)}")


if __name__ == "__main__":
    main()
