# ColdChain // KNN — Food Freshness Classification Edge AI Demo

An interactive, client-side **K-Nearest Neighbors (KNN)** cold-chain telemetry analytics demo and accompanying technical report for classifying perishable food inventory into **Fresh**, **Spoiling**, and **Spoiled** states using **Gas VOC/NH₃ (ppm)**, **Temperature (°C)**, and **Relative Humidity (%RH)** readings.

## Features

1. **01 Data Collection, Simulation & Preparation**
   - Multi-commodity sensor profiles (*Atlantic Salmon Fillet*, *Baby Spinach Crate*, *Pasteurized Whole Milk*, *Strawberries Pallet*)
   - Stratified synthetic batch generation (`90` / `150` / `240` samples) with simulated sensor glitch/NaN imputation
   - Leak-free `80/20` train-test split with **Min-Max `[0, 1]`**, **Z-Score `(μ, σ)`**, and **Unscaled** toggles plus CSV export
2. **02 Analytics Implementation (KNN Engine)**
   - Configurable `K` (`1`–`15`), distance metric (`Euclidean L2` / `Manhattan L1`), and vote weighting (`Inverse Distance 1/d` / `Uniform`)
   - Interactive 2D decision-boundary canvas (`Gas vs Temp`, `Gas vs Humidity`, `Temp vs Humidity`) with draggable query probe and nearest-neighbor vector tracing
   - Live Test Accuracy, Macro-F1, 3×3 Confusion Matrix, and per-class F1 breakdown
3. **03 Edge Analytics & Architecture**
   - 4-stage Edge-to-Cloud pipeline (`Probe Array` → `ESP32-S3 Edge Gateway` → `Local Relay` / `MQTT Cloud Broker`)
   - Topology benchmark comparing **Edge-Only MCU** (`~1.3 ms`, `1.41 KB` LUT SRAM, `0.2 KB/hr`), **Hybrid Edge + Cloud**, and **Cloud-Only Polling** (`148.0 ms`, `42.2 KB/hr`)
   - Interactive **Simulate Cloud Link Outage** toggle demonstrating local ring-buffer resilience
4. **04 Real-Time Demonstration (Stream, Decision & Alert)**
   - `1–4 Hz` live multi-channel stream chart with scenario injectors (*Cold-Chain Normal*, *Cooling Failure Drift*, *Ammonia / Gas Spike*, *Manual Override* sliders)
   - Sub-millisecond edge inference timing, neighbor vote margin, optional Web Audio alert chime, and timestamped escalation log

## Quick Start

Open `index.html` directly in any modern browser, or serve locally:

```bash
python -m http.server 8765
```

Then visit `http://localhost:8765`.

## Repository Contents

- `index.html`, `styles.css`, `knn.js`, `app.js` — Interactive ColdChain // KNN web application
- `Food_Freshness_KNN_Report.docx` / `Food_Freshness_KNN_Report.pdf` — 7-page assignment report with block diagrams and screenshots
- `make_diagrams.py`, `build_report.py`, `report_assets/` — Reproducible block diagram and report generation scripts
