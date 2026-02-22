import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "./App.css";

const API = "http://127.0.0.1:8000";

const cities = [
  { name: "Delhi", lat: 28.6139, lon: 77.209 },
  { name: "Mumbai", lat: 19.076, lon: 72.8777 },
  { name: "Bengaluru", lat: 12.9716, lon: 77.5946 },
  { name: "Kolkata", lat: 22.5726, lon: 88.3639 },
  { name: "Chennai", lat: 13.0827, lon: 80.2707 },
  { name: "Hyderabad", lat: 17.385, lon: 78.4867 },
  { name: "Ahmedabad", lat: 23.0225, lon: 72.5714 },
  { name: "Jaipur", lat: 26.9124, lon: 75.7873 },
];

const FEATURES = [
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
];

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function getRiskMeta(p) {
  if (p < 0.33) return { label: "LOW", color: "var(--success)" };
  if (p < 0.66) return { label: "MEDIUM", color: "var(--warning)" };
  return { label: "HIGH", color: "var(--danger)" };
}

export default function App() {
  const [tab, setTab] = useState("dashboard"); // dashboard | compare | metrics

  const [values, setValues] = useState(() => {
    const base = {};
    FEATURES.forEach((f) => (base[f] = 5));
    return base;
  });

  const payload = useMemo(() => ({ id: 1, ...values }), [values]);

  // Predict/Explain
  const [prob, setProb] = useState(null);
  const [loadingPredict, setLoadingPredict] = useState(false);

  const [explain, setExplain] = useState(null);
  const [loadingExplain, setLoadingExplain] = useState(false);

  // Global importance
  const [topImp, setTopImp] = useState([]);

  // Map simulation
  const [scenario, setScenario] = useState("Base");
  const [cityRisk, setCityRisk] = useState({});
  const [loadingSim, setLoadingSim] = useState(false);

  // Compare
  const [compare, setCompare] = useState(null);
  const [loadingCompare, setLoadingCompare] = useState(false);

  // Metrics
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    fetch(`${API}/feature-importance`)
      .then((r) => r.json())
      .then((d) => setTopImp(d.top || []))
      .catch(() => setTopImp([]));

    fetch(`${API}/metrics`)
      .then((r) => r.json())
      .then((d) => setMetrics(d))
      .catch(() => setMetrics(null));
  }, []);

  async function doPredict() {
    setLoadingPredict(true);
    setExplain(null);
    try {
      const res = await fetch(`${API}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setProb(data.FloodProbability);
    } catch {
      alert("Predict failed. Check backend is running on 127.0.0.1:8000");
    } finally {
      setLoadingPredict(false);
    }
  }

  async function doExplain() {
    setLoadingExplain(true);
    try {
      const res = await fetch(`${API}/explain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      setExplain(data);
      setProb(data.FloodProbability);
    } catch {
      alert("Explain failed. Make sure backend has /explain endpoint.");
    } finally {
      setLoadingExplain(false);
    }
  }

  function applyScenario(baseVals, name) {
    const v = { ...baseVals };

    if (name === "Monsoon +2") {
      v.MonsoonIntensity = clamp(v.MonsoonIntensity + 2, 0, 10);
      v.Siltation = clamp(v.Siltation + 1, 0, 10);
      v.DrainageSystems = clamp(v.DrainageSystems - 1, 0, 10);
    } else if (name === "Deforestation +2") {
      v.Deforestation = clamp(v.Deforestation + 2, 0, 10);
      v.WetlandLoss = clamp(v.WetlandLoss + 1, 0, 10);
      v.Watersheds = clamp(v.Watersheds - 1, 0, 10);
    } else if (name === "Infrastructure Upgrade") {
      v.DeterioratingInfrastructure = clamp(v.DeterioratingInfrastructure - 2, 0, 10);
      v.DrainageSystems = clamp(v.DrainageSystems + 2, 0, 10);
      v.IneffectiveDisasterPreparedness = clamp(v.IneffectiveDisasterPreparedness - 1, 0, 10);
    }

    return v;
  }

  async function runSimulation() {
    setLoadingSim(true);
    try {
      const rows = cities.map((c, idx) => {
        const scenarioVals = applyScenario(values, scenario);
        return { id: 1000 + idx, ...scenarioVals };
      });

      const res = await fetch(`${API}/predict-batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });

      const data = await res.json();
      const preds = data.predictions || [];
      const next = {};
      cities.forEach((c, i) => (next[c.name] = preds[i]));
      setCityRisk(next);
    } catch {
      alert("Simulation failed. Check /predict-batch endpoint + CORS.");
    } finally {
      setLoadingSim(false);
    }
  }

  async function runCompare() {
    setLoadingCompare(true);
    try {
      const scenarios = ["Base", "Monsoon +2", "Deforestation +2", "Infrastructure Upgrade"];
      const rows = scenarios.map((name, idx) => {
        const v = applyScenario(values, name);
        return { id: 2000 + idx, ...v };
      });

      const res = await fetch(`${API}/predict-batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });

      const data = await res.json();
      const preds = data.predictions || [];
      const base = preds[0] ?? null;

      const table = scenarios.map((name, i) => ({
        name,
        prob: preds[i],
        delta: base == null || preds[i] == null ? null : preds[i] - base,
      }));

      setCompare({ base, table });
    } catch {
      alert("Compare failed. Check backend.");
    } finally {
      setLoadingCompare(false);
    }
  }

  async function downloadPdfReport() {
    try {
      const city_predictions = Object.keys(cityRisk || {}).map((name) => ({
        name,
        prob: cityRisk[name],
      }));

      const body = {
        scenario,
        inputs: payload, // same input used for /predict (includes id)
        city_predictions: city_predictions.length ? city_predictions : [],
        notes: "Generated from AegisAI Flood Risk Predictor",
      };

      const res = await fetch(`${API}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = `aegisai_flood_report_${Date.now()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      window.URL.revokeObjectURL(url);
    } catch (e) {
      alert("PDF download failed: " + e.message);
    }
  }

  const riskMeta = prob == null ? null : getRiskMeta(prob);

  const driverLists = useMemo(() => {
    if (!explain?.top_local_drivers) return { up: [], down: [] };
    const items = explain.top_local_drivers.map((x) => ({
      feature: x.feature,
      deltaUp: x.delta_up,
      deltaDown: x.delta_down,
    }));
    const up = [...items].filter((x) => x.deltaUp > 0).sort((a, b) => b.deltaUp - a.deltaUp).slice(0, 4);
    const down = [...items].filter((x) => x.deltaDown > 0).sort((a, b) => b.deltaDown - a.deltaDown).slice(0, 4);
    return { up, down };
  }, [explain]);

  return (
    <div className="page">
      <div className="shell">
        <div className="header">
          <div>
            <div className="title">AegisAI Flood Risk Predictor</div>
            <div className="subtitle">
              Predict flood probability, explain “why”, compare scenarios, simulate across Indian cities, and export a PDF report.
            </div>
          </div>

          <div className="headerRight">
            <div className="badgeSoft">FastAPI • scikit-learn • React • Leaflet</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs">
          <button className={`tab ${tab === "dashboard" ? "tabActive" : ""}`} onClick={() => setTab("dashboard")}>
            Dashboard
          </button>
          <button className={`tab ${tab === "compare" ? "tabActive" : ""}`} onClick={() => setTab("compare")}>
            Compare
          </button>
          <button className={`tab ${tab === "metrics" ? "tabActive" : ""}`} onClick={() => setTab("metrics")}>
            Performance
          </button>
        </div>

        {/* DASHBOARD */}
        {tab === "dashboard" && (
          <>
            <div className="actions">
              <button className="btn btnPrimary" onClick={doPredict} disabled={loadingPredict}>
                {loadingPredict ? "Predicting..." : "Predict Flood Risk"}
              </button>

              <button className="btn btnDark" onClick={doExplain} disabled={loadingExplain}>
                {loadingExplain ? "Explaining..." : "Explain (Why?)"}
              </button>

              <button className="btn btnGhost" onClick={downloadPdfReport}>
                Download PDF Report
              </button>

              {prob != null && (
                <div className="resultPill">
                  <div className="resultText">
                    Probability <span className="resultValue">{prob.toFixed(2)}</span>
                  </div>
                  <span className="riskChip" style={{ background: riskMeta.color }}>
                    {riskMeta.label}
                  </span>
                </div>
              )}
            </div>

            <div className="grid2">
              {/* Sliders */}
              <div className="card">
                <div className="cardHeaderRow">
                  <div className="cardTitle">Risk Factors</div>
                  <div className="cardHint">0–10 scale</div>
                </div>

                <div className="sliders">
                  {FEATURES.map((f) => (
                    <div key={f} className="sliderRow">
                      <div className="labelRow">
                        <div className="label">{f}</div>
                        <div className="value">{values[f]}</div>
                      </div>
                      <input
                        className="slider"
                        type="range"
                        min="0"
                        max="10"
                        step="1"
                        value={values[f]}
                        onChange={(e) => setValues((p) => ({ ...p, [f]: Number(e.target.value) }))}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Explain */}
              <div className="card">
                <div className="cardHeaderRow">
                  <div className="cardTitle">Why this risk?</div>
                  <div className="cardHint">Local sensitivity + confidence</div>
                </div>

                {!explain ? (
                  <div className="empty">
                    Click <b>Explain</b> to see which factors push risk up/down for this input.
                  </div>
                ) : (
                  <>
                    <div className="statGrid">
                      <div className="stat">
                        <div className="statLabel">Confidence</div>
                        <div className="statValue">
                          {explain.confidence == null ? "—" : `${Math.round(explain.confidence * 100)}%`}
                        </div>
                        <div className="statSub">std: {explain.std == null ? "—" : explain.std.toFixed(3)}</div>
                      </div>

                      <div className="stat">
                        <div className="statLabel">Probability</div>
                        <div className="statValue">{explain.FloodProbability.toFixed(2)}</div>
                        <div className="statSub">status: {getRiskMeta(explain.FloodProbability).label}</div>
                      </div>
                    </div>

                    <div className="driverGrid">
                      <div>
                        <div className="driverTitle danger">Top drivers ↑</div>
                        {driverLists.up.length === 0 ? (
                          <div className="emptySmall">No strong upward drivers detected.</div>
                        ) : (
                          driverLists.up.map((d) => (
                            <div className="driverCard driverDanger" key={d.feature}>
                              <div className="driverName">{d.feature}</div>
                              <div className="driverDelta">+{d.deltaUp.toFixed(3)} if +1</div>
                            </div>
                          ))
                        )}
                      </div>

                      <div>
                        <div className="driverTitle success">Top reducers ↓</div>
                        {driverLists.down.length === 0 ? (
                          <div className="emptySmall">No strong reducers detected.</div>
                        ) : (
                          driverLists.down.map((d) => (
                            <div className="driverCard driverSuccess" key={d.feature}>
                              <div className="driverName">{d.feature}</div>
                              <div className="driverDelta">-{d.deltaDown.toFixed(3)} if -1</div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="grid2Wide">
              {/* Importance */}
              <div className="card">
                <div className="cardHeaderRow">
                  <div className="cardTitle">Top Feature Importance</div>
                  <div className="cardHint">Global importance from RandomForest</div>
                </div>

                {topImp.length === 0 ? (
                  <div className="empty">No importance file found. Re-run training.</div>
                ) : (
                  <div className="bars">
                    {topImp.slice(0, 10).map((x) => {
                      const pct = topImp[0]?.importance ? (x.importance / topImp[0].importance) * 100 : 0;
                      return (
                        <div className="barRow" key={x.feature}>
                          <div className="barLeft">
                            <div className="barName">{x.feature}</div>
                            <div className="barTrack">
                              <div className="barFill" style={{ width: `${Math.round(pct)}%` }} />
                            </div>
                          </div>
                          <div className="barVal">{x.importance.toFixed(3)}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Map */}
              <div className="card">
                <div className="mapHeader">
                  <div>
                    <div className="cardTitle">India Risk Simulation</div>
                    <div className="cardHint">Scenario what-if across major cities</div>
                  </div>

                  <div className="mapControls">
                    <select className="select" value={scenario} onChange={(e) => setScenario(e.target.value)}>
                      <option>Base</option>
                      <option>Monsoon +2</option>
                      <option>Deforestation +2</option>
                      <option>Infrastructure Upgrade</option>
                    </select>

                    <button className="btn btnPrimary" onClick={runSimulation} disabled={loadingSim}>
                      {loadingSim ? "Running..." : "Run"}
                    </button>
                  </div>
                </div>

                <div className="mapWrap">
                  <MapContainer center={[22.9734, 78.6569]} zoom={4.4} style={{ height: "100%", width: "100%" }}>
                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />

                    {cities.map((c) => {
                      const p = cityRisk[c.name];

                      if (p == null) {
                        return (
                          <CircleMarker
                            key={c.name}
                            center={[c.lat, c.lon]}
                            radius={10}
                            pathOptions={{ color: "var(--muted)", fillColor: "var(--muted)", fillOpacity: 0.35 }}
                          >
                            <Popup>
                              <div className="popupTitle">{c.name}</div>
                              <div className="popupText">
                                Scenario: <b>{scenario}</b>
                              </div>
                              <div className="popupText">
                                <b>Click Run</b> to simulate
                              </div>
                            </Popup>
                          </CircleMarker>
                        );
                      }

                      const meta = getRiskMeta(p);
                      const radius = 8 + Math.round(p * 14);

                      return (
                        <CircleMarker
                          key={c.name}
                          center={[c.lat, c.lon]}
                          radius={radius}
                          pathOptions={{ color: meta.color, fillColor: meta.color, fillOpacity: 0.62 }}
                        >
                          <Popup>
                            <div className="popupTitle">{c.name}</div>
                            <div className="popupText">
                              Scenario: <b>{scenario}</b>
                            </div>
                            <div className="popupText">
                              Flood Probability: <b>{p.toFixed(2)}</b>
                            </div>
                            <div className="popupText">
                              Status: <b>{meta.label}</b>
                            </div>
                          </Popup>
                        </CircleMarker>
                      );
                    })}
                  </MapContainer>
                </div>

                <div className="cityGrid">
                  {cities.map((c) => (
                    <div className="cityCard" key={c.name}>
                      <div className="cityName">{c.name}</div>
                      <div className="cityVal">
                        {cityRisk[c.name] == null ? "Not simulated" : `Prob: ${cityRisk[c.name].toFixed(2)}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* COMPARE */}
        {tab === "compare" && (
          <div className="card">
            <div className="cardHeaderRow">
              <div>
                <div className="cardTitle">Compare Scenarios</div>
                <div className="cardHint">Runs 4 scenarios and shows deltas vs Base</div>
              </div>

              <button className="btn btnDark" onClick={runCompare} disabled={loadingCompare}>
                {loadingCompare ? "Comparing..." : "Run Compare"}
              </button>
            </div>

            {!compare ? (
              <div className="empty">Click <b>Run Compare</b> to generate results.</div>
            ) : (
              <div className="compareWrap">
                <div className="compareBase">
                  Base: <b>{compare.base == null ? "—" : compare.base.toFixed(2)}</b>
                </div>

                <div className="compareList">
                  {compare.table.map((row) => {
                    const p = row.prob;
                    const meta = p == null ? { label: "—", color: "var(--muted)" } : getRiskMeta(p);
                    const delta = row.delta;
                    const deltaTxt = delta == null ? "—" : `${delta >= 0 ? "+" : ""}${delta.toFixed(3)}`;

                    return (
                      <div className="compareRow" key={row.name}>
                        <div className="compareName">{row.name}</div>
                        <div className="compareRight">
                          <div className="compareProb">{p == null ? "—" : p.toFixed(2)}</div>
                          <span className="riskChip" style={{ background: meta.color }}>
                            {meta.label}
                          </span>
                          <div className={`compareDelta ${delta == null ? "muted" : delta >= 0 ? "deltaUp" : "deltaDown"}`}>
                            Δ {deltaTxt}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* METRICS */}
        {tab === "metrics" && (
          <div className="card">
            <div className="cardHeaderRow">
              <div>
                <div className="cardTitle">Model Performance</div>
                <div className="cardHint">Loaded from backend <code>/metrics</code></div>
              </div>
            </div>

            {!metrics ? (
              <div className="empty">Could not load metrics. Is backend running?</div>
            ) : metrics.error ? (
              <div className="empty dangerText">{metrics.error}</div>
            ) : (
              <div className="metricsGrid">
                <div className="metricCard">
                  <div className="metricLabel">R² Score</div>
                  <div className="metricValue">{Number(metrics.r2).toFixed(3)}</div>
                </div>

                <div className="metricCard">
                  <div className="metricLabel">MAE</div>
                  <div className="metricValue">{Number(metrics.mae).toFixed(4)}</div>
                </div>

                <div className="metricCard">
                  <div className="metricLabel">Training rows (sample)</div>
                  <div className="metricValue small">{metrics.sample_rows}</div>
                </div>

                <div className="metricCard">
                  <div className="metricLabel">RandomForest trees</div>
                  <div className="metricValue small">{metrics.n_estimators}</div>
                </div>

                <div className="metricCard wide">
                  <div className="metricLabel">Target</div>
                  <div className="metricValue small">{metrics.target}</div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="footerNote">
          Tip: For best demo — run Predict → Explain → Run Simulation → Download PDF.
        </div>
      </div>
    </div>
  );
}