from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import joblib
import pandas as pd
import json
from typing import List, Optional, Dict, Any
import numpy as np
from io import BytesIO
from datetime import datetime

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.units import cm

app = FastAPI(title="AegisAI Flood Risk API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

model = joblib.load("model.pkl")

FEATURES = [
    "id",
    "MonsoonIntensity",
    "TopographyDrainage",
    "RiverManagement",
    "Deforestation",
    "Urbanization",
    "ClimateChange",
    "DamsQuality",
    "Siltation",
    "AgriculturalPractices",
    "Encroachments",
    "IneffectiveDisasterPreparedness",
    "DrainageSystems",
    "CoastalVulnerability",
    "Landslides",
    "Watersheds",
    "DeterioratingInfrastructure",
    "PopulationScore",
    "WetlandLoss",
    "InadequatePlanning",
    "PoliticalFactors",
]
NUM_FEATURES = [f for f in FEATURES if f != "id"]

# -------------------- Schemas --------------------

class FloodFeatures(BaseModel):
    id: int
    MonsoonIntensity: float
    TopographyDrainage: float
    RiverManagement: float
    Deforestation: float
    Urbanization: float
    ClimateChange: float
    DamsQuality: float
    Siltation: float
    AgriculturalPractices: float
    Encroachments: float
    IneffectiveDisasterPreparedness: float
    DrainageSystems: float
    CoastalVulnerability: float
    Landslides: float
    Watersheds: float
    DeterioratingInfrastructure: float
    PopulationScore: float
    WetlandLoss: float
    InadequatePlanning: float
    PoliticalFactors: float

class FloodBatch(BaseModel):
    rows: List[FloodFeatures]

class ReportRequest(BaseModel):
    scenario: str
    inputs: FloodFeatures
    city_predictions: Optional[List[Dict[str, Any]]] = None
    # Each item like: {"name":"Delhi","prob":0.62}
    notes: Optional[str] = None

# -------------------- Helpers --------------------

def clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))

def to_df(data: FloodFeatures) -> pd.DataFrame:
    row = {k: getattr(data, k) for k in FEATURES}
    return pd.DataFrame([row])

def risk_label(p: float) -> str:
    if p < 0.33:
        return "LOW"
    if p < 0.66:
        return "MEDIUM"
    return "HIGH"

def compute_explain(data: FloodFeatures) -> Dict[str, Any]:
    X = to_df(data)
    base_pred = clamp01(model.predict(X)[0])

    # ensemble std (confidence proxy)
    std = None
    try:
        rf = model.named_steps["model"]
        prep = model.named_steps["prep"]
        Xt = prep.transform(X)
        tree_preds = np.array([t.predict(Xt)[0] for t in rf.estimators_], dtype=float)
        tree_preds = np.clip(tree_preds, 0, 1)
        std = float(np.std(tree_preds))
    except Exception:
        std = None

    impacts = []
    base_row = X.iloc[0].to_dict()

    for f in NUM_FEATURES:
        original = float(base_row[f])

        up = dict(base_row)
        down = dict(base_row)
        up[f] = min(10.0, original + 1.0)
        down[f] = max(0.0, original - 1.0)

        pup = clamp01(model.predict(pd.DataFrame([up]))[0])
        pdown = clamp01(model.predict(pd.DataFrame([down]))[0])

        delta_up = pup - base_pred
        delta_down = base_pred - pdown
        magnitude = abs(delta_up) + abs(delta_down)

        impacts.append({
            "feature": f,
            "delta_up": float(delta_up),
            "delta_down": float(delta_down),
            "magnitude": float(magnitude),
        })

    impacts.sort(key=lambda x: x["magnitude"], reverse=True)
    top = impacts[:8]

    confidence = None
    if std is not None:
        confidence = clamp01(1.0 - (std * 2.5))

    return {
        "FloodProbability": float(base_pred),
        "std": std,
        "confidence": confidence,
        "top_local_drivers": top
    }

# -------------------- Routes --------------------

@app.get("/")
def home():
    return {"message": "AegisAI Flood Risk API is running"}

@app.post("/predict")
def predict(data: FloodFeatures):
    p = clamp01(model.predict(to_df(data))[0])
    return {"FloodProbability": p}

@app.post("/predict-batch")
def predict_batch(batch: FloodBatch):
    rows = [{k: getattr(item, k) for k in FEATURES} for item in batch.rows]
    X = pd.DataFrame(rows)
    preds = model.predict(X)
    return {"predictions": [clamp01(p) for p in preds]}

@app.get("/feature-importance")
def feature_importance():
    try:
        with open("feature_importance.json", "r", encoding="utf-8") as f:
            data = json.load(f)
        return {"top": data}
    except Exception:
        return {"top": []}

@app.post("/explain")
def explain(data: FloodFeatures):
    return compute_explain(data)

@app.get("/metrics")
def metrics():
    try:
        with open("metrics.json", "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"error": "metrics.json not found. Run train_model.py once."}

@app.post("/report")
def report(req: ReportRequest):
    exp = compute_explain(req.inputs)
    p = exp["FloodProbability"]
    label = risk_label(p)

    # ---- Build PDF in memory ----
    buffer = BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    x_left = 2 * cm
    y = height - 2 * cm

    def line(txt, size=11, gap=14, bold=False):
        nonlocal y
        c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        c.drawString(x_left, y, txt)
        y -= gap

    # Header
    line("AegisAI Flood Risk Report", size=18, gap=22, bold=True)
    line(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M')}", size=10, gap=16)
    line(f"Scenario: {req.scenario}", size=12, gap=18, bold=True)

    # Summary
    y -= 6
    line("Summary", size=14, gap=18, bold=True)
    line(f"Predicted Flood Probability: {p:.2f}")
    line(f"Risk Category: {label}", bold=True)
    conf = exp.get("confidence")
    std = exp.get("std")
    line(f"Confidence: {('—' if conf is None else f'{conf*100:.0f}%')}")
    line(f"Model Std (proxy): {('—' if std is None else f'{std:.3f}')}", size=10, gap=14)

    # Inputs (top few only to keep it readable)
    y -= 8
    line("Selected Inputs (0–10 scale)", size=14, gap=18, bold=True)

    # Print in 2 columns
    inp = req.inputs.model_dump()
    keys = [k for k in FEATURES if k != "id"]
    col1 = keys[:10]
    col2 = keys[10:]

    c.setFont("Helvetica", 10)
    y0 = y
    x1 = x_left
    x2 = x_left + 9.2 * cm

    for i, k in enumerate(col1):
        c.drawString(x1, y0 - i * 12, f"{k}: {inp[k]}")
    for i, k in enumerate(col2):
        c.drawString(x2, y0 - i * 12, f"{k}: {inp[k]}")
    y = y0 - max(len(col1), len(col2)) * 12 - 10

    # Local explanation
    line("Top Local Drivers (Sensitivity)", size=14, gap=18, bold=True)
    drivers = exp.get("top_local_drivers", [])[:6]
    if not drivers:
        line("—", size=11, gap=14)
    else:
        for d in drivers:
            f = d["feature"]
            du = d["delta_up"]
            dd = d["delta_down"]
            line(f"{f}:  +1 → {du:+.3f}   |   -1 → {-dd:+.3f}", size=11, gap=14)

    # City predictions table
    y -= 6
    line("City Simulation (if provided)", size=14, gap=18, bold=True)
    if not req.city_predictions:
        line("No city simulation attached.", size=11, gap=14)
    else:
        c.setFont("Helvetica-Bold", 11)
        c.drawString(x_left, y, "City")
        c.drawString(x_left + 8 * cm, y, "Probability")
        y -= 14
        c.setFont("Helvetica", 11)

        for row in req.city_predictions[:12]:
            if y < 2.5 * cm:
                c.showPage()
                y = height - 2 * cm
            name = str(row.get("name", ""))
            probv = row.get("prob", None)
            probtxt = "—" if probv is None else f"{float(probv):.2f}"
            c.drawString(x_left, y, name)
            c.drawString(x_left + 8 * cm, y, probtxt)
            y -= 14

    # Notes
    if req.notes:
        y -= 8
        line("Notes", size=14, gap=18, bold=True)
        c.setFont("Helvetica", 11)
        for chunk in req.notes.split("\n"):
            if y < 2.5 * cm:
                c.showPage()
                y = height - 2 * cm
                c.setFont("Helvetica", 11)
            c.drawString(x_left, y, chunk[:110])
            y -= 14

    c.showPage()
    c.save()
    buffer.seek(0)

    filename = f"aegisai_flood_report_{datetime.now().strftime('%Y%m%d_%H%M')}.pdf"
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )
