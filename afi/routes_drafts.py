"""Modèle text for the letter view (workstream A). Read-only: the page shows B's slots inside the modèle's own paragraphs."""
import json

from docx import Document
from fastapi import APIRouter, HTTPException

from .agent.draft import MODELES


def router() -> APIRouter:
    r = APIRouter(prefix="/api")

    @r.get("/modeles/{name}")
    def modele(name: str):
        defs = json.loads((MODELES / "slots.json").read_text(encoding="utf-8"))
        if name not in defs:  # also keeps the path inside data/modeles
            raise HTTPException(404, "Modèle inconnu")
        paras = [p.text for p in Document(MODELES / defs[name]["file"]).paragraphs if p.text.strip()]
        return {"name": name, "note": defs[name].get("note"), "paragraphs": [p for p in paras if p.strip() != "PROJET À VALIDER"]}

    return r
