# 🌊 AegisAI – Flood Risk Intelligence Platform

A full-stack AI-powered flood risk prediction system with explainability, scenario simulation, geographic visualization, and PDF reporting.

Built using:
- **FastAPI (Python)**
- **scikit-learn (Random Forest)**
- **React + Vite**
- **Leaflet (Interactive Maps)**
- **ReportLab (PDF generation)**

---

## 🎯 Project Overview

AegisAI predicts flood probability using environmental, infrastructural, and socio-political factors.

It is not just a prediction model — it is a complete **decision-support dashboard** that includes:

- Flood probability prediction
- Local explainability (Why this risk?)
- Scenario comparison
- City-level simulation across India
- Interactive geographic visualization
- Automated PDF risk reports
- Model performance metrics

---

## 🧠 Key Features

### 1️⃣ Flood Probability Prediction
Uses a Random Forest regression model trained on multi-factor flood dataset.

### 2️⃣ Explainability Engine
For each input:
- Shows top drivers increasing risk
- Shows top factors reducing risk
- Confidence estimation using ensemble variance

### 3️⃣ Scenario Comparison
Compares:
- Base case
- Monsoon +2
- Deforestation +2
- Infrastructure upgrade

Displays delta impact across scenarios.

### 4️⃣ India Risk Simulation Map
Simulates risk across major Indian cities:
- Delhi
- Mumbai
- Bengaluru
- Chennai
- Hyderabad
- Kolkata
- Jaipur
- Ahmedabad

Visualized using dynamic circle markers based on probability.

### 5️⃣ Automated PDF Risk Report
Generates downloadable professional PDF containing:
- Flood probability
- Risk category
- Local drivers
- Confidence estimate
- City simulations
- Scenario details

### 6️⃣ Model Performance Metrics
Displays:
- R² score
- MAE
- Number of estimators
- Dataset sample size

---

## 🏗️ System Architecture


Frontend (React + Vite)
↓
FastAPI Backend
↓
RandomForest Model (scikit-learn)
↓
Explainability + PDF Engine


---

## 📊 Machine Learning Model

- Algorithm: RandomForestRegressor
- Features: 20 environmental & socio-infrastructure factors
- Target: FloodProbability
- Explainability: Sensitivity-based local perturbation
- Confidence proxy: Ensemble standard deviation

---

## 🖥️ UI Highlights

- Modern light SaaS-style dashboard
- Responsive grid layout
- Scenario simulation controls
- Interactive Leaflet map
- Smooth UI transitions
- Clean typography hierarchy

---

## 🚀 How to Run Locally

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --reload

Backend runs on:

http://127.0.0.1:8000
Frontend
cd frontend
npm install
npm run dev

Frontend runs on:

http://localhost:5173
📁 Project Structure
aegisai-flood-risk/
│
├── backend/
│   ├── app.py
│   ├── train_model.py
│   ├── model.pkl
│   ├── metrics.json
│   └── feature_importance.json
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│
└── README.md
💡 Why This Project Matters

Flood risk prediction is critical for:

Urban planning

Disaster preparedness

Infrastructure design

Climate risk modeling

Government policy simulation

This system demonstrates:

End-to-end ML deployment

Explainable AI

Interactive geospatial visualization

Production-ready UI

Report automation

📌 Resume Value

This project showcases:

✔ Full-stack AI deployment
✔ Model explainability techniques
✔ Scenario simulation logic
✔ Geospatial visualization
✔ PDF automation
✔ Clean UI/UX engineering
✔ Real-world climate-tech use case

🔮 Future Improvements

SHAP-based explainability

Real-time rainfall API integration

Live satellite data ingestion

Deployment on AWS / GCP

Authentication & multi-user reports

Database integration for historical tracking

👤 Author

Amulya Anutej
B.E. Computer Science & Engineering
Ramaiah Institute of Technology

GitHub: https://github.com/amulya6904


---

# 🚀 After Saving

Run:

```powershell
git add README.md
git commit -m "Added professional README"
git push
