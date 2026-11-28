"""Run existing CPU models through SSH without installing a remote service."""
import json
import os
from pathlib import Path
import re
import shlex
import subprocess


def cpu_request(payload):
    host = os.getenv("AFI_REMOTE_SSH", "")
    if not re.fullmatch(r"[A-Za-z0-9_.-]+@[A-Za-z0-9_.-]+", host):
        return {"status": "unavailable", "code": "remote_ssh_unconfigured"}
    worker = Path(__file__).with_name("remote_worker.py").read_text(encoding="utf-8")
    python = os.getenv("AFI_REMOTE_PYTHON", "python3")
    command = shlex.join([python, "-u", "-c", worker])
    try:
        timeout = 300 if payload.get("task") == "embed" and len(payload.get("texts", [])) > 2 else 120
        process = subprocess.run([
            "ssh", "-T", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8",
            "-o", "StrictHostKeyChecking=yes", host, command,
        ], input=json.dumps(payload, ensure_ascii=False), encoding="utf-8", capture_output=True,
            timeout=timeout, check=True)
        result = json.loads(process.stdout)
        if not isinstance(result, dict):
            raise ValueError("Invalid CPU worker response")
        return result
    except (OSError, subprocess.SubprocessError, ValueError) as error:
        return {"status": "unavailable", "code": "remote_cpu_" + type(error).__name__}
