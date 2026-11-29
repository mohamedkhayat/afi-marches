"""Single CPU request on an SSH host. Input and result are JSON on stdin/stdout."""
import base64
from contextlib import redirect_stdout
import json
import os
from pathlib import Path
import sys
import tempfile


def run(request):
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TOKENIZERS_PARALLELISM"] = "false"
    task = request["task"]
    with redirect_stdout(sys.stderr):
        if task == "embed":
            from sentence_transformers import SentenceTransformer
            import torch
            torch.set_num_threads(4)
            model = SentenceTransformer(request["model_path"], device="cpu", local_files_only=True)
            model.max_seq_length = 256
            vectors = model.encode(request["texts"], batch_size=8, normalize_embeddings=True, show_progress_bar=False)
            return {"status": "ok", "vectors": vectors.tolist(), "device": "cpu"}
        if task == "transcribe":
            from faster_whisper import WhisperModel
            model = WhisperModel(request["model_path"], device="cpu", compute_type="int8", cpu_threads=4, local_files_only=True)
            with tempfile.TemporaryDirectory() as directory:
                audio = Path(directory) / ("audio" + request["suffix"])
                audio.write_bytes(base64.b64decode(request["content"], validate=True))
                segments, info = model.transcribe(str(audio), initial_prompt=request["vocabulary"])
                return {"status": "ok", "text": " ".join(segment.text for segment in segments).strip(),
                        "lang": info.language, "device": "cpu"}
    raise ValueError("Unknown CPU task")


if __name__ == "__main__":
    try:
        result = run(json.load(sys.stdin))
    except Exception as error:
        result = {"status": "unavailable", "code": "remote_cpu_" + type(error).__name__}
    print(json.dumps(result, ensure_ascii=False))
