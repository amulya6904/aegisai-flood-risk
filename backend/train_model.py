import json
import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.ensemble import RandomForestRegressor

CSV_PATH = "../data/flood.csv"
TARGET_COL = "FloodProbability"

# FAST SETTINGS (edit if you want)
SAMPLE_N = 120000
N_ESTIMATORS = 80

df = pd.read_csv(CSV_PATH).dropna()
df.columns = [c.strip().replace(" ", "_") for c in df.columns]

if len(df) > SAMPLE_N:
    df = df.sample(n=SAMPLE_N, random_state=42)

y = df[TARGET_COL]
X = df.drop(columns=[TARGET_COL])

cat_cols = [c for c in X.columns if X[c].dtype == "object"]
num_cols = [c for c in X.columns if c not in cat_cols]

preprocess = ColumnTransformer(
    transformers=[
        ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
        ("num", "passthrough", num_cols),
    ]
)

model = RandomForestRegressor(
    n_estimators=N_ESTIMATORS,
    random_state=42,
    n_jobs=-1
)

pipe = Pipeline(steps=[("prep", preprocess), ("model", model)])

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

pipe.fit(X_train, y_train)

pred = pipe.predict(X_test)
mae = mean_absolute_error(y_test, pred)
r2 = r2_score(y_test, pred)

print("✅ Sample rows:", len(df))
print("✅ MAE:", mae)
print("✅ R2 :", r2)

joblib.dump(pipe, "model.pkl")
print("✅ Saved: backend/model.pkl")

# Save metrics for “Model Performance” page
metrics = {
    "sample_rows": int(len(df)),
    "n_estimators": int(N_ESTIMATORS),
    "mae": float(mae),
    "r2": float(r2),
    "target": TARGET_COL
}
with open("metrics.json", "w", encoding="utf-8") as f:
    json.dump(metrics, f, indent=2)
print("✅ Saved: backend/metrics.json")