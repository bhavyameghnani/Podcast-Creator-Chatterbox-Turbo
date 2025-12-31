"""FastAPI wrapper for the existing Gradio-based generator in `app.py`.

Endpoints:
- POST /generate_podcast: accept host/speaker reference audio (file upload or URL) and lists of host/speaker segments (as JSON strings in form fields), plus advanced options. Returns generated podcast audio (audio/wav) as a file download.
- GET /health: basic health check

Notes:
- Independent implementation: this file loads the model directly and does not call `app.py`.
- Saves uploaded reference files temporarily and cleans up after sending the response.
"""

import json
import os
import tempfile
import logging
from typing import Optional, List

from fastapi import FastAPI, File, UploadFile, Form, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

import soundfile as sf

# Initialize model locally (keep API independent from app.py)
import random
import numpy as np
import torch
import requests
from chatterbox.tts_turbo import ChatterboxTurboTTS

# Check device
device = "mps" if torch.backends.mps.is_available() else "cpu"

# Load model from local folder
MODEL = ChatterboxTurboTTS.from_local(
    "./chatterbox/models/chatterboxturbo",
    device=device
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Podcast Creator API")

# Allow the React dev server to talk to this API (adjust as needed)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}


def _save_upload_to_tempfile(upload: UploadFile) -> str:
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(upload.filename or "")[1] or ".wav")
    try:
        contents = upload.file.read()
        tmp.write(contents)
        tmp.flush()
    finally:
        upload.file.close()
        tmp.close()
    return tmp.name


def _write_wav_and_get_path(wav: "numpy.ndarray", sr: int) -> str:
    tf = tempfile.NamedTemporaryFile(delete=False, suffix=".wav")
    tf.close()
    sf.write(tf.name, wav, sr, format="WAV", subtype="PCM_16")
    return tf.name


def set_seed(seed: int):
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed(seed)
        torch.cuda.manual_seed_all(seed)
    random.seed(seed)
    np.random.seed(seed)


def _download_url_to_tempfile(url: str) -> str:
    resp = requests.get(url, stream=True)
    resp.raise_for_status()
    suffix = os.path.splitext(url.split("?")[0])[1] or ".wav"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    try:
        for chunk in resp.iter_content(chunk_size=8192):
            if chunk:
                tmp.write(chunk)
        tmp.flush()
    finally:
        tmp.close()
    return tmp.name


def model_generate_podcast(
    host_ref_audio,
    speaker_ref_audio,
    h1, h2, h3, h4, h5,
    s1, s2, s3, s4, s5,
    temperature,
    seed_num,
    min_p,
    top_p,
    top_k,
    repetition_penalty,
    norm_loudness,
):
    """Legacy compatibility function kept for existing callers."""
    if seed_num != 0:
        set_seed(int(seed_num))

    host_texts = [h for h in [h1, h2, h3, h4, h5] if h and h.strip()]
    speaker_texts = [s for s in [s1, s2, s3, s4, s5] if s and s.strip()]

    if not host_texts and not speaker_texts:
        return None, "Please add at least one text segment."
    if not host_ref_audio:
        return None, "Missing host reference audio"
    if not speaker_ref_audio:
        return None, "Missing speaker reference audio"

    # Alternate segments
    podcast_segments = []
    max_segments = max(len(host_texts), len(speaker_texts))
    for i in range(max_segments):
        if i < len(host_texts):
            podcast_segments.append(("host", host_texts[i]))
        if i < len(speaker_texts):
            podcast_segments.append(("speaker", speaker_texts[i]))

    combined_audio = []
    for role, text in podcast_segments:
        ref_audio = host_ref_audio if role == "host" else speaker_ref_audio
        wav = MODEL.generate(
            text,
            audio_prompt_path=ref_audio,
            temperature=temperature,
            min_p=min_p,
            top_p=top_p,
            top_k=int(top_k),
            repetition_penalty=repetition_penalty,
            norm_loudness=norm_loudness,
        )
        # MODEL.generate returns a torch tensor (1, T)
        combined_audio.append(wav.squeeze(0).cpu().numpy())

    final_audio = np.concatenate(combined_audio)
    return (MODEL.sr, final_audio), f"Generated podcast with {len(podcast_segments)} segments!"


def model_generate_from_segments(
    segments_seq: List[dict],
    speaker_ref_paths: dict,
    temperature,
    seed_num,
    min_p,
    top_p,
    top_k,
    repetition_penalty,
    norm_loudness,
):
    """Generate podcast given a sequenced list of segments and a mapping of speakerId -> reference audio path."""
    if seed_num != 0:
        set_seed(int(seed_num))

    # Validate references exist for all speakers
    for sid in {s['speakerId'] for s in segments_seq}:
        if sid not in speaker_ref_paths:
            return None, f"Missing reference audio for speaker id '{sid}'"

    combined_audio = []
    for seg in segments_seq:
        sid = seg['speakerId']
        text = seg['content']
        ref_path = speaker_ref_paths[sid]
        wav = MODEL.generate(
            text,
            audio_prompt_path=ref_path,
            temperature=temperature,
            min_p=min_p,
            top_p=top_p,
            top_k=int(top_k),
            repetition_penalty=repetition_penalty,
            norm_loudness=norm_loudness,
        )
        combined_audio.append(wav.squeeze(0).cpu().numpy())

    if not combined_audio:
        return None, "No audio segments generated"

    final_audio = np.concatenate(combined_audio)
    return (MODEL.sr, final_audio), f"Generated podcast with {len(segments_seq)} segments!"

@app.post("/generate_podcast")
async def generate_podcast(
    background_tasks: BackgroundTasks,
    # Legacy single host/speaker upload fields (kept for backwards compatibility)
    host_ref_file: Optional[UploadFile] = File(None),
    speaker_ref_file: Optional[UploadFile] = File(None),
    host_ref_url: Optional[str] = Form(None),
    speaker_ref_url: Optional[str] = Form(None),
    # New fields for multi-speaker flow
    segments: str = Form("[]"),  # JSON array of { speakerId, content }
    speaker_ref_urls: str = Form("{}"),  # JSON object mapping speakerId -> url
    # Legacy per-role text fields (kept for backwards compatibility)
    host_texts: str = Form("[]"),  # JSON array string
    speaker_texts: str = Form("[]"),
    # Generation options
    temperature: float = Form(0.8),
    seed_num: int = Form(0),
    min_p: float = Form(0.0),
    top_p: float = Form(0.95),
    top_k: int = Form(1000),
    repetition_penalty: float = Form(1.2),
    norm_loudness: bool = Form(True),
):
    """Generate a podcast by alternating host/speaker segments.

    - Upload host_ref_file and speaker_ref_file (preferred), OR pass host_ref_url and speaker_ref_url (public URLs).
    - host_texts and speaker_texts should be JSON arrays (e.g. ["line 1", "line 2"]).

    Returns a WAV file (Content-Type: audio/wav).
    """

    # Handle optional reference audio uploads or single role URLs (legacy)
    tmp_files = []
    host_ref_path = None
    speaker_ref_path = None
    try:
        if host_ref_file is not None:
            host_ref_path = _save_upload_to_tempfile(host_ref_file)
            tmp_files.append(host_ref_path)
        elif host_ref_url:
            # Download the URL into a tempfile so the model can load it from disk
            host_ref_path = _download_url_to_tempfile(host_ref_url)
            tmp_files.append(host_ref_path)

        if speaker_ref_file is not None:
            speaker_ref_path = _save_upload_to_tempfile(speaker_ref_file)
            tmp_files.append(speaker_ref_path)
        elif speaker_ref_url:
            # Download the URL into a tempfile so the model can load it from disk
            speaker_ref_path = _download_url_to_tempfile(speaker_ref_url)
            tmp_files.append(speaker_ref_path)

        # Parse segments JSON (preferred) or fall back to legacy host/speaker text fields
        try:
            segments_list = json.loads(segments) if isinstance(segments, str) else segments
        except Exception:
            segments_list = None

        try:
            speaker_urls_map = json.loads(speaker_ref_urls) if isinstance(speaker_ref_urls, str) else speaker_ref_urls
        except Exception:
            speaker_urls_map = {}

        segments_seq = []

        if segments_list:
            if not isinstance(segments_list, list):
                raise HTTPException(400, detail="`segments` must be a JSON array of {speakerId, content}")
            for item in segments_list:
                if not isinstance(item, dict) or 'speakerId' not in item or 'content' not in item:
                    raise HTTPException(400, detail="Each segment must be an object with 'speakerId' and 'content'")
                txt = (item.get('content') or '').strip()
                if not txt:
                    continue
                segments_seq.append({'speakerId': str(item.get('speakerId')), 'content': txt})
        else:
            # Legacy behavior: build alternation from host_texts / speaker_texts
            try:
                host_list = json.loads(host_texts) if isinstance(host_texts, str) else host_texts
                speaker_list = json.loads(speaker_texts) if isinstance(speaker_texts, str) else speaker_texts
            except Exception as e:
                raise HTTPException(400, detail=f"Invalid JSON for texts: {e}")

            if not isinstance(host_list, list) or not isinstance(speaker_list, list):
                raise HTTPException(400, detail="host_texts and speaker_texts must be JSON arrays")

            def _pad_texts(lst: List[str]) -> List[str]:
                padded = [lst[i] if i < len(lst) else "" for i in range(5)]
                return padded

            h1, h2, h3, h4, h5 = _pad_texts(host_list)
            s1, s2, s3, s4, s5 = _pad_texts(speaker_list)

            host_texts_seq = [h for h in [h1, h2, h3, h4, h5] if h and h.strip()]
            speaker_texts_seq = [s for s in [s1, s2, s3, s4, s5] if s and s.strip()]

            max_segments = max(len(host_texts_seq), len(speaker_texts_seq))
            for i in range(max_segments):
                if i < len(host_texts_seq):
                    segments_seq.append({'speakerId': 'host', 'content': host_texts_seq[i]})
                if i < len(speaker_texts_seq):
                    segments_seq.append({'speakerId': 'speaker', 'content': speaker_texts_seq[i]})

        if not segments_seq:
            raise HTTPException(400, detail="No valid segments provided")

        # Resolve speaker reference audio files (download URLs to temp files if needed)
        speaker_ref_paths = {}
        unique_speaker_ids = set(s['speakerId'] for s in segments_seq)

        for sid in unique_speaker_ids:
            # Prefer explicit speaker_urls_map mapping
            if isinstance(speaker_urls_map, dict) and sid in speaker_urls_map and speaker_urls_map[sid]:
                url = speaker_urls_map[sid]
                path = _download_url_to_tempfile(url)
                tmp_files.append(path)
                speaker_ref_paths[sid] = path
            else:
                # Legacy mapping for host/speaker ids
                if sid == 'host':
                    if host_ref_file is not None:
                        speaker_ref_paths[sid] = host_ref_path
                    elif host_ref_url:
                        speaker_ref_paths[sid] = host_ref_path
                    else:
                        raise HTTPException(400, detail=f"Missing reference audio for speaker id '{sid}'")
                elif sid == 'speaker':
                    if speaker_ref_file is not None:
                        speaker_ref_paths[sid] = speaker_ref_path
                    elif speaker_ref_url:
                        speaker_ref_paths[sid] = speaker_ref_path
                    else:
                        raise HTTPException(400, detail=f"Missing reference audio for speaker id '{sid}'")
                else:
                    raise HTTPException(400, detail=f"Missing reference audio for speaker id '{sid}'")

        # Run generation in threadpool to avoid blocking event loop
        result = await run_in_threadpool(
            model_generate_from_segments,
            segments_seq,
            speaker_ref_paths,
            temperature,
            seed_num,
            min_p,
            top_p,
            top_k,
            repetition_penalty,
            norm_loudness,
        )

        audio_result, status_msg = result

        if audio_result is None:
            # generation returned a (None, message) pair
            raise HTTPException(400, detail=status_msg)

        sr, wav = audio_result
        output_path = _write_wav_and_get_path(wav, sr)

        # Schedule cleanup of temp files including uploaded refs and generated file
        def _cleanup(files):
            for f in files:
                try:
                    if os.path.exists(f):
                        os.remove(f)
                except Exception:
                    logger.exception("Failed to remove temp file %s", f)

        background_tasks.add_task(_cleanup, tmp_files + [output_path])

        headers = {"X-Message": status_msg}
        return FileResponse(output_path, media_type="audio/wav", filename="podcast.wav", headers=headers)

    except HTTPException:
        # re-raise HTTP exceptions
        raise
    except Exception as exc:
        logger.exception("Generation failed: %s", exc)
        raise HTTPException(500, detail=str(exc))


# Example usage notes in OpenAPI description
app.description = (
    "FastAPI wrapper around the Gradio podcast generator. POST /generate_podcast accepts multipart/form-data with files and JSON strings. "
    "See function docstring for field details."
)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
