/**
 * UI Controller for ColdChain KNN Food Freshness Demo
 * Connects Data Prep, KNN Decision Canvas, Edge Architecture Simulator,
 * and Real-Time Telemetry Stream + Alert Engine.
 */

(function () {
  'use strict';

  const { CLASSES, COMMODITY_PROFILES, generateDataset, transformVector, createKNNModel } = window.FoodKNN;

  const CLASS_GLYPHS = { Fresh: '✓', Spoiling: '◆', Spoiled: '▲' };
  const CLASS_COLORS = { Fresh: '#18d88b', Spoiling: '#f59e0b', Spoiled: '#ef4444' };

  const state = {
    commodity: 'salmon',
    sampleCount: 150,
    noiseScale: 1.0,
    scalerMode: 'minmax',
    seed: 2026,
    tableView: 'raw',

    k: 5,
    metric: 'euclidean',
    weighting: 'distance',
    plotAxes: 'gas-temp',

    records: [],
    model: null,
    evalResult: null,
    probe: { gas: 330, temp: 8.5, humidity: 82 },

    archMode: 'edge',
    cloudOutage: false,

    streamRunning: true,
    streamIntervalMs: 1100,
    streamTimer: null,
    scenario: 'normal',
    audioEnabled: false,
    tickCount: 0,
    streamCursor: { gas: 140, temp: 2.6, humidity: 72 },
    history: [],
    lastAlertState: 'Fresh',
    alerts: [],
    bufferedAlerts: 0,
  };

  // DOM References
  const el = {
    commoditySelect: document.getElementById('commodity-select'),
    heroSensorNote: document.getElementById('hero-sensor-note'),
    heroIdealTemp: document.getElementById('hero-ideal-temp'),
    heroCommodityName: document.getElementById('hero-commodity-name'),
    heroGasThresh: document.getElementById('hero-gas-thresh'),
    heroTempThresh: document.getElementById('hero-temp-thresh'),
    heroAccSummary: document.getElementById('hero-acc-summary'),

    sampleCount: document.getElementById('sample-count'),
    noiseLevel: document.getElementById('noise-level'),
    scalerMode: document.getElementById('scaler-mode'),
    btnRegen: document.getElementById('btn-regen'),
    btnExportCsv: document.getElementById('btn-export-csv'),

    prepSplitTag: document.getElementById('prep-split-tag'),
    countFresh: document.getElementById('count-fresh'),
    countSpoiling: document.getElementById('count-spoiling'),
    countSpoiled: document.getElementById('count-spoiled'),
    countGlitches: document.getElementById('count-glitches'),
    scalerStatsBody: document.getElementById('scaler-stats-body'),
    prepCallout: document.getElementById('prep-callout'),
    datasetTableBody: document.getElementById('dataset-table-body'),
    btnViewRaw: document.getElementById('btn-view-raw'),
    btnViewNorm: document.getElementById('btn-view-norm'),

    knnK: document.getElementById('knn-k'),
    knnKVal: document.getElementById('knn-k-val'),
    knnMetric: document.getElementById('knn-metric'),
    knnWeighting: document.getElementById('knn-weighting'),
    plotAxes: document.getElementById('plot-axes'),
    knnCanvas: document.getElementById('knn-canvas'),
    probeCoordsTag: document.getElementById('probe-coords-tag'),
    probePredictionPill: document.getElementById('probe-prediction-pill'),
    evalScalingTag: document.getElementById('eval-scaling-tag'),
    evalAccuracy: document.getElementById('eval-accuracy'),
    evalF1: document.getElementById('eval-f1'),
    evalCorrect: document.getElementById('eval-correct'),
    confusionBody: document.getElementById('confusion-body'),
    perClassBars: document.getElementById('per-class-bars'),
    probeKTag: document.getElementById('probe-k-tag'),
    probeNeighborsBody: document.getElementById('probe-neighbors-body'),

    archPipeline: document.getElementById('arch-pipeline'),
    btnToggleOutage: document.getElementById('btn-toggle-outage'),
    edgeRamMeta: document.getElementById('edge-ram-meta'),
    edgeActuationMeta: document.getElementById('edge-actuation-meta'),
    wanConduitLabel: document.getElementById('wan-conduit-label'),
    cloudNodeDesc: document.getElementById('cloud-node-desc'),
    cloudNodeMeta: document.getElementById('cloud-node-meta'),
    edgeLatency: document.getElementById('edge-latency'),
    edgeLatencyNote: document.getElementById('edge-latency-note'),
    edgeBandwidth: document.getElementById('edge-bandwidth'),
    edgeBandwidthNote: document.getElementById('edge-bandwidth-note'),
    edgeMemory: document.getElementById('edge-memory'),
    edgeMemoryNote: document.getElementById('edge-memory-note'),
    edgeResilience: document.getElementById('edge-resilience'),
    edgeResilienceNote: document.getElementById('edge-resilience-note'),

    liveAlertBanner: document.getElementById('live-alert-banner'),
    bannerIcon: document.getElementById('banner-icon'),
    bannerHeadline: document.getElementById('banner-headline'),
    bannerSub: document.getElementById('banner-sub'),
    bannerLatency: document.getElementById('banner-latency'),
    btnStreamToggle: document.getElementById('btn-stream-toggle'),
    btnAudioToggle: document.getElementById('btn-audio-toggle'),
    streamSpeed: document.getElementById('stream-speed'),
    streamTickTag: document.getElementById('stream-tick-tag'),
    liveGas: document.getElementById('live-gas'),
    liveTemp: document.getElementById('live-temp'),
    liveHumidity: document.getElementById('live-humidity'),
    streamCanvas: document.getElementById('stream-canvas'),
    manualGas: document.getElementById('manual-gas'),
    manualTemp: document.getElementById('manual-temp'),
    manualHumidity: document.getElementById('manual-humidity'),
    manualGasVal: document.getElementById('manual-gas-val'),
    manualTempVal: document.getElementById('manual-temp-val'),
    manualHumidityVal: document.getElementById('manual-humidity-val'),
    decisionPanel: document.getElementById('decision-panel'),
    decisionConf: document.getElementById('decision-conf'),
    verdictGlyph: document.getElementById('verdict-glyph'),
    verdictLabel: document.getElementById('verdict-label'),
    verdictAction: document.getElementById('verdict-action'),
    voteKLabel: document.getElementById('vote-k-label'),
    liveVoteBars: document.getElementById('live-vote-bars'),
    alertLog: document.getElementById('alert-log'),
    btnClearAlerts: document.getElementById('btn-clear-alerts'),
  };

  function getAxisBounds() {
    return {
      gas: { min: 40, max: 940, label: 'Gas VOC (ppm)' },
      temp: { min: -1, max: 32, label: 'Temperature (°C)' },
      humidity: { min: 45, max: 100, label: 'Humidity (%RH)' },
    };
  }

  function getSelectedAxes() {
    const [xKey, yKey] = state.plotAxes.split('-');
    const all = ['gas', 'temp', 'humidity'];
    const zKey = all.find((k) => k !== xKey && k !== yKey);
    return { xKey, yKey, zKey };
  }

  function rebuildDataAndModel(regenerate) {
    if (regenerate) {
      state.records = generateDataset(state.commodity, state.sampleCount, state.noiseScale, state.seed);
    }
    state.model = createKNNModel(state.records, {
      trainRatio: 0.8,
      k: state.k,
      metric: state.metric,
      scaling: state.scalerMode,
      weighting: state.weighting,
    });
    state.evalResult = state.model.evaluateTestSet();

    renderHero();
    renderDataPrep();
    renderAnalytics();
    renderEdgeArchitecture();
  }

  function renderHero() {
    const prof = COMMODITY_PROFILES[state.commodity];
    el.heroSensorNote.textContent = prof.sensorNote;
    el.heroIdealTemp.textContent = `Ideal: ${prof.idealTemp}`;
    el.heroCommodityName.textContent = prof.name;
    el.heroGasThresh.textContent = `Warn ≥ ${prof.thresholds.gasWarn} ppm · Crit ≥ ${prof.thresholds.gasCrit} ppm`;
    el.heroTempThresh.textContent = `Warn ≥ ${prof.thresholds.tempWarn} °C · Crit ≥ ${prof.thresholds.tempCrit} °C`;
    const accPct = (state.evalResult.accuracy * 100).toFixed(1);
    el.heroAccSummary.textContent = `${accPct}% (K=${state.k}, ${state.scalerMode.toUpperCase()})`;
  }

  function renderDataPrep() {
    const counts = { Fresh: 0, Spoiling: 0, Spoiled: 0 };
    let glitches = 0;
    state.records.forEach((r) => {
      counts[r.label] += 1;
      if (r.hadGlitch) glitches += 1;
    });

    el.countFresh.textContent = counts.Fresh;
    el.countSpoiling.textContent = counts.Spoiling;
    el.countSpoiled.textContent = counts.Spoiled;
    el.countGlitches.textContent = glitches;
    el.prepSplitTag.textContent = `${state.model.trainRecords.length} Train / ${state.model.testRecords.length} Test`;

    const s = state.model.scaler;
    const rows = [
      { key: 'gas', label: 'Gas (ppm)', dec: 1 },
      { key: 'temp', label: 'Temp (°C)', dec: 2 },
      { key: 'humidity', label: 'Humidity (%)', dec: 1 },
    ];
    el.scalerStatsBody.innerHTML = rows
      .map(
        (r) => `
      <tr>
        <td>${r.label}</td>
        <td>${s[r.key].min.toFixed(r.dec)}</td>
        <td>${s[r.key].max.toFixed(r.dec)}</td>
        <td>${s[r.key].mean.toFixed(r.dec)}</td>
        <td>${s[r.key].std.toFixed(r.dec)}</td>
      </tr>`
      )
      .join('');

    if (state.scalerMode === 'none') {
      el.prepCallout.innerHTML =
        '<strong>Unscaled Warning:</strong> Gas spans ~800 ppm while Temp spans ~25 °C. Distance calculations are currently dominated by Gas, degrading temperature sensitivity!';
    } else if (state.scalerMode === 'zscore') {
      el.prepCallout.innerHTML =
        '<strong>Z-Score Active:</strong> Features centered at μ=0, σ=1 using training split stats only (zero test leakage).';
    } else {
      el.prepCallout.innerHTML =
        '<strong>Min-Max Active:</strong> Gas, Temp, and Humidity scaled uniformly to [0, 1] using training bounds before KNN distance checks.';
    }

    const preview = state.records.slice(0, 36);
    el.datasetTableBody.innerHTML = preview
      .map((rec) => {
        let gVal = `${rec.gas.toFixed(1)} ppm`;
        let tVal = `${rec.temp.toFixed(2)} °C`;
        let hVal = `${rec.humidity.toFixed(1)} %`;

        if (state.tableView === 'norm') {
          const vec = transformVector(rec, state.model.scaler, state.scalerMode);
          const fmt = state.scalerMode === 'none' ? 1 : 3;
          gVal = vec[0].toFixed(fmt);
          tVal = vec[1].toFixed(fmt);
          hVal = vec[2].toFixed(fmt);
        }

        return `
        <tr>
          <td>${rec.id}</td>
          <td>${gVal}</td>
          <td>${tVal}</td>
          <td>${hVal}</td>
          <td>${rec.rawGlitchNote}</td>
          <td><span class="status-chip chip-${rec.label}-light">${CLASS_GLYPHS[rec.label]} ${rec.label}</span></td>
        </tr>`;
      })
      .join('');
  }

  function renderAnalytics() {
    const ev = state.evalResult;
    const scalerNames = { minmax: 'Min-Max', zscore: 'Z-Score', none: 'Unscaled' };
    el.evalScalingTag.textContent = `Scaler: ${scalerNames[state.scalerMode]}`;
    el.evalAccuracy.textContent = `${(ev.accuracy * 100).toFixed(1)}%`;
    el.evalF1.textContent = ev.macroF1.toFixed(3);
    el.evalCorrect.textContent = `${ev.correct}/${ev.total}`;

    // Confusion Matrix
    el.confusionBody.innerHTML = CLASSES.map((lbl, rIdx) => {
      const cells = ev.matrix[rIdx]
        .map((count, cIdx) => {
          const cls = rIdx === cIdx ? 'cm-diag' : count > 0 ? 'cm-err' : '';
          return `<td class="${cls}">${count}</td>`;
        })
        .join('');
      return `<tr><th>${CLASS_GLYPHS[lbl]} ${lbl}</th>${cells}</tr>`;
    }).join('');

    // Per-Class F1 Bars
    el.perClassBars.innerHTML = ev.perClass
      .map((item) => {
        const pct = Math.round(item.f1 * 100);
        return `
        <div class="class-bar-row">
          <span>${CLASS_GLYPHS[item.label]} ${item.label}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${CLASS_COLORS[item.label]}"></div></div>
          <span>F1 ${item.f1.toFixed(2)}</span>
        </div>`;
      })
      .join('');

    renderProbeAndCanvas();
  }

  function renderProbeAndCanvas() {
    const probeRes = state.model.predict(state.probe);
    el.probeCoordsTag.textContent = `Probe: ${Math.round(state.probe.gas)} ppm · ${state.probe.temp.toFixed(1)} °C · ${Math.round(state.probe.humidity)}%`;
    el.probePredictionPill.textContent = `Prediction: ${CLASS_GLYPHS[probeRes.label]} ${probeRes.label} (${Math.round(probeRes.confidence * 100)}%)`;
    el.probeKTag.textContent = `K = ${state.k}`;

    el.probeNeighborsBody.innerHTML = probeRes.neighbors
      .slice(0, 7)
      .map(
        (n, idx) => `
      <tr>
        <td>#${idx + 1}</td>
        <td>${n.record.id}</td>
        <td>${Math.round(n.record.gas)} / ${n.record.temp.toFixed(1)}° / ${Math.round(n.record.humidity)}%</td>
        <td>${n.distance.toFixed(3)}</td>
        <td><span class="status-chip chip-${n.record.label}-dark">${CLASS_GLYPHS[n.record.label]} ${n.record.label}</span></td>
      </tr>`
      )
      .join('');

    drawKNNCanvas(probeRes);
  }

  function drawKNNCanvas(probeRes) {
    const canvas = el.knnCanvas;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const pad = { left: 58, right: 20, top: 20, bottom: 44 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const bounds = getAxisBounds();
    const { xKey, yKey, zKey } = getSelectedAxes();
    const bx = bounds[xKey];
    const by = bounds[yKey];

    const toPxX = (val) => pad.left + ((val - bx.min) / (bx.max - bx.min)) * plotW;
    const toPxY = (val) => pad.top + plotH - ((val - by.min) / (by.max - by.min)) * plotH;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090e0d';
    ctx.fillRect(0, 0, w, h);

    // 1. Decision Boundary Mesh (36 x 22 grid for snappy interactive updates)
    const cols = 36;
    const rows = 22;
    const cellW = plotW / cols;
    const cellH = plotH / rows;
    const bgFill = {
      Fresh: 'rgba(24, 216, 139, 0.14)',
      Spoiling: 'rgba(245, 158, 11, 0.15)',
      Spoiled: 'rgba(239, 68, 68, 0.16)',
    };

    for (let cx = 0; cx < cols; cx++) {
      for (let cy = 0; cy < rows; cy++) {
        const xv = bx.min + ((cx + 0.5) / cols) * (bx.max - bx.min);
        const yv = by.max - ((cy + 0.5) / rows) * (by.max - by.min);
        const sample = { [xKey]: xv, [yKey]: yv, [zKey]: state.probe[zKey] };
        const pred = state.model.predict(sample);
        ctx.fillStyle = bgFill[pred.label];
        ctx.fillRect(pad.left + cx * cellW, pad.top + cy * cellH, cellW + 0.75, cellH + 0.75);
      }
    }

    // 2. Subtle Grid Lines
    ctx.strokeStyle = 'rgba(244, 241, 232, 0.12)';
    ctx.lineWidth = 1;
    ctx.font = '11px "Azeret Mono", monospace';
    ctx.fillStyle = '#b7c3bd';

    for (let i = 0; i <= 5; i++) {
      const gx = pad.left + (i / 5) * plotW;
      const xTick = bx.min + (i / 5) * (bx.max - bx.min);
      ctx.beginPath();
      ctx.moveTo(gx, pad.top);
      ctx.lineTo(gx, pad.top + plotH);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(xTick), gx, pad.top + plotH + 18);

      const gy = pad.top + (i / 5) * plotH;
      const yTick = by.max - (i / 5) * (by.max - by.min);
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(pad.left + plotW, gy);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(yTick), pad.left - 8, gy + 4);
    }

    // Axis Labels
    ctx.fillStyle = '#f4f1e8';
    ctx.font = '12px "Azeret Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(bx.label, pad.left + plotW / 2, h - 8);
    ctx.save();
    ctx.translate(16, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(by.label, 0, 0);
    ctx.restore();

    // 3. Draw Training Samples (Circle=Fresh, Diamond=Spoiling, Triangle=Spoiled)
    state.model.trainRecords.forEach((rec) => {
      const px = toPxX(rec[xKey]);
      const py = toPxY(rec[yKey]);
      ctx.fillStyle = CLASS_COLORS[rec.label];
      ctx.strokeStyle = '#090e0d';
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      if (rec.label === 'Fresh') {
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      } else if (rec.label === 'Spoiling') {
        ctx.moveTo(px, py - 5.2);
        ctx.lineTo(px + 5.2, py);
        ctx.lineTo(px, py + 5.2);
        ctx.lineTo(px - 5.2, py);
        ctx.closePath();
      } else {
        ctx.moveTo(px, py - 5.2);
        ctx.lineTo(px + 5.2, py + 4.5);
        ctx.lineTo(px - 5.2, py + 4.5);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    });

    // 4. Lines from Active Probe to its K Nearest Neighbors
    const qx = toPxX(state.probe[xKey]);
    const qy = toPxY(state.probe[yKey]);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    probeRes.neighbors.forEach((n) => {
      const nx = toPxX(n.record[xKey]);
      const ny = toPxY(n.record[yKey]);
      ctx.beginPath();
      ctx.moveTo(qx, qy);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(nx, ny, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    });
    ctx.restore();

    // 5. Probe Crosshair
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = CLASS_COLORS[probeRes.label];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(qx, qy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function renderEdgeArchitecture() {
    const nTrain = state.model.trainRecords.length;
    // 3 float32 features + 1 byte label = 13 bytes/sample (or quantized int16 = 7 bytes/sample)
    const lutKb = ((nTrain * 12) / 1024).toFixed(2);
    el.edgeRamMeta.textContent = `LUT RAM: ${lutKb} KB (${nTrain} vecs)`;
    el.edgeMemory.textContent = `${lutKb} KB`;
    el.edgeMemoryNote.textContent = `Quantized ${nTrain}×3 LUT fits in ESP32 SRAM (<0.3% used).`;

    el.archPipeline.dataset.mode = state.archMode;
    el.archPipeline.dataset.outage = String(state.cloudOutage);

    if (state.cloudOutage) {
      el.wanConduitLabel.textContent = 'LINK DOWN';
      el.cloudNodeDesc.textContent =
        state.archMode === 'cloud'
          ? 'Cloud-Only inference HALTED! No alerts reaching cold room.'
          : 'Backhaul offline; Edge Gateway ring-buffering state logs locally.';
      el.cloudNodeMeta.textContent = `Link: OFFLINE · Buffered: ${state.bufferedAlerts} events`;
    } else {
      el.wanConduitLabel.textContent = 'MQTT TLS';
      el.cloudNodeDesc.textContent = 'Receives compressed state transitions & batch audit summaries.';
      el.cloudNodeMeta.textContent = 'Link: Connected (42 ms RTT)';
    }

    if (state.archMode === 'edge') {
      el.edgeLatency.textContent = `${(0.8 + nTrain * 0.004).toFixed(1)} ms`;
      el.edgeLatencyNote.textContent = 'On-device SRAM distance scan, zero network round-trip.';
      el.edgeBandwidth.textContent = '0.2 KB/hr';
      el.edgeBandwidthNote.textContent = 'Only state-change alerts synced; 96% raw traffic pruned.';
      el.edgeResilience.textContent = '100% Autonomous';
      el.edgeResilienceNote.textContent = state.cloudOutage
        ? 'Cloud offline — local chiller relay & siren remain fully armed!'
        : 'Local ring buffer stores 72 hrs of alerts during WAN loss.';
      el.edgeActuationMeta.textContent = 'Status: Armed & Local';
    } else if (state.archMode === 'hybrid') {
      el.edgeLatency.textContent = `${(1.1 + nTrain * 0.004).toFixed(1)} ms`;
      el.edgeLatencyNote.textContent = 'Real-time KNN at edge; cloud handles periodic model retrain.';
      el.edgeBandwidth.textContent = '1.8 KB/hr';
      el.edgeBandwidthNote.textContent = '60s aggregated summaries + instant anomaly frames.';
      el.edgeResilience.textContent = 'Fail-Safe Edge';
      el.edgeResilienceNote.textContent = state.cloudOutage
        ? 'Cloud link lost — edge continues classifying and buffering.'
        : 'Dual-path reliability with cloud fleet drift monitoring.';
      el.edgeActuationMeta.textContent = 'Status: Armed (Hybrid)';
    } else {
      el.edgeLatency.textContent = state.cloudOutage ? 'TIMEOUT (∞)' : '148.0 ms';
      el.edgeLatencyNote.textContent = state.cloudOutage
        ? 'WAN outage blocks cloud API classification!'
        : 'Raw sensor frames wait on cellular/WAN TLS round-trip.';
      el.edgeBandwidth.textContent = '42.2 KB/hr';
      el.edgeBandwidthNote.textContent = 'Streams every 1 Hz raw payload continuously to broker.';
      el.edgeResilience.textContent = state.cloudOutage ? '0% (Halted)' : 'WAN Dependent';
      el.edgeResilienceNote.textContent = 'Spoilage alarms cannot fire when backhaul drops.';
      el.edgeActuationMeta.textContent = state.cloudOutage ? 'Status: STALLED' : 'Status: Remote Relay';
    }
  }

  function playAlertTone(severity) {
    if (!state.audioEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = severity === 'Spoiled' ? 'sawtooth' : 'triangle';
      osc.frequency.value = severity === 'Spoiled' ? 880 : 520;
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch (_) {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  function stepTelemetryStream(forceManualRender) {
    const prof = COMMODITY_PROFILES[state.commodity];
    const freshCenter = prof.centers.Fresh;
    const jitter = () => (Math.random() - 0.5) * 2;

    if (state.scenario === 'manual') {
      state.streamCursor = {
        gas: Number(el.manualGas.value),
        temp: Number(el.manualTemp.value),
        humidity: Number(el.manualHumidity.value),
      };
    } else if (state.scenario === 'normal') {
      state.streamCursor.gas += (freshCenter.gas - state.streamCursor.gas) * 0.25 + jitter() * 9;
      state.streamCursor.temp += (freshCenter.temp - state.streamCursor.temp) * 0.25 + jitter() * 0.25;
      state.streamCursor.humidity += (freshCenter.humidity - state.streamCursor.humidity) * 0.25 + jitter() * 1.1;
    } else if (state.scenario === 'drift') {
      state.streamCursor.gas = Math.min(860, state.streamCursor.gas + 19 + jitter() * 7);
      state.streamCursor.temp = Math.min(27, state.streamCursor.temp + 0.68 + jitter() * 0.15);
      state.streamCursor.humidity = Math.min(96, state.streamCursor.humidity + 0.75 + jitter() * 0.5);
    } else if (state.scenario === 'spike') {
      state.streamCursor.gas += (690 - state.streamCursor.gas) * 0.32 + jitter() * 18;
      state.streamCursor.temp += (12.5 - state.streamCursor.temp) * 0.14 + jitter() * 0.3;
      state.streamCursor.humidity += (90 - state.streamCursor.humidity) * 0.2 + jitter() * 1.0;
    }

    state.streamCursor.gas = Math.max(40, Math.min(920, state.streamCursor.gas));
    state.streamCursor.temp = Math.max(0, Math.min(30, state.streamCursor.temp));
    state.streamCursor.humidity = Math.max(45, Math.min(98, state.streamCursor.humidity));

    if (state.scenario !== 'manual') {
      el.manualGas.value = Math.round(state.streamCursor.gas);
      el.manualTemp.value = state.streamCursor.temp.toFixed(1);
      el.manualHumidity.value = Math.round(state.streamCursor.humidity);
    }
    el.manualGasVal.textContent = `${Math.round(state.streamCursor.gas)} ppm`;
    el.manualTempVal.textContent = `${state.streamCursor.temp.toFixed(1)} °C`;
    el.manualHumidityVal.textContent = `${Math.round(state.streamCursor.humidity)} %`;

    const t0 = performance.now();
    const res = state.model.predict(state.streamCursor);
    const inferMs = Math.max(0.2, performance.now() - t0);

    if (!forceManualRender) {
      state.tickCount += 1;
      state.history.push({
        gas: state.streamCursor.gas,
        temp: state.streamCursor.temp,
        humidity: state.streamCursor.humidity,
        label: res.label,
      });
      if (state.history.length > 40) state.history.shift();
    }

    if (state.cloudOutage && res.label !== 'Fresh') {
      state.bufferedAlerts += 1;
      renderEdgeArchitecture();
    }

    renderLiveDecision(res, inferMs);
    drawStreamCanvas();
  }

  function renderLiveDecision(res, inferMs) {
    el.streamTickTag.textContent = `Frame #${String(state.tickCount).padStart(3, '0')}`;
    el.liveGas.innerHTML = `${state.streamCursor.gas.toFixed(1)} <small>ppm</small>`;
    el.liveTemp.innerHTML = `${state.streamCursor.temp.toFixed(2)} <small>°C</small>`;
    el.liveHumidity.innerHTML = `${state.streamCursor.humidity.toFixed(1)} <small>%RH</small>`;

    const bannerMeta = {
      Fresh: {
        head: 'COLD-CHAIN NOMINAL — BATCH CLASSIFIED FRESH',
        sub: 'All telemetry within target shelf-life envelope. Local edge relay idle.',
        action: 'Maintain cold storage & standard dispatch.',
      },
      Spoiling: {
        head: 'EARLY SPOILAGE DETECTED — INSPECT BATCH',
        sub: 'Elevated VOC/thermal drift detected by edge KNN. Prioritizing shelf dispatch.',
        action: 'Trigger amber beacon, inspect crate & boost chiller airflow.',
      },
      Spoiled: {
        head: 'CRITICAL SPOILAGE ALERT — QUARANTINE PALLET',
        sub: 'Severe gas/temperature breach classified SPOILED. Edge quarantine relay energized.',
        action: 'QUARANTINE BATCH IMMEDIATELY · Log QA rejection.',
      },
    };

    const meta = bannerMeta[res.label];
    el.liveAlertBanner.dataset.state = res.label;
    el.bannerIcon.textContent = CLASS_GLYPHS[res.label];
    el.bannerHeadline.textContent = meta.head;
    el.bannerSub.textContent = meta.sub;
    el.bannerLatency.textContent = `Edge Infer: ${inferMs.toFixed(2)} ms`;

    el.decisionPanel.dataset.state = res.label;
    el.decisionConf.textContent = `Confidence: ${Math.round(res.confidence * 100)}%`;
    el.verdictGlyph.textContent = CLASS_GLYPHS[res.label];
    el.verdictLabel.textContent = res.label.toUpperCase();
    el.verdictAction.textContent = meta.action;
    el.voteKLabel.textContent = `K=${res.k}`;

    el.liveVoteBars.innerHTML = CLASSES.map((lbl) => {
      const count = res.counts[lbl];
      const pct = Math.round((count / res.k) * 100);
      return `
      <div class="class-bar-row">
        <span>${CLASS_GLYPHS[lbl]} ${lbl}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${CLASS_COLORS[lbl]}"></div></div>
        <span>${count}/${res.k} votes</span>
      </div>`;
    }).join('');

    // Trigger Alert Log entry on transition into Spoiling or Spoiled (or new critical frame)
    if (res.label !== 'Fresh' && res.label !== state.lastAlertState) {
      const now = new Date().toLocaleTimeString([], { hour12: false });
      state.alerts.unshift({
        id: `ALT-${Date.now().toString().slice(-4)}`,
        time: now,
        severity: res.label,
        conf: Math.round(res.confidence * 100),
        gas: state.streamCursor.gas.toFixed(0),
        temp: state.streamCursor.temp.toFixed(1),
        hum: state.streamCursor.humidity.toFixed(0),
        ack: false,
      });
      if (state.alerts.length > 18) state.alerts.pop();
      playAlertTone(res.label);
      renderAlertLog();
    }
    state.lastAlertState = res.label;
  }

  function renderAlertLog() {
    if (!state.alerts.length) {
      el.alertLog.innerHTML =
        '<div class="alert-empty">No spoilage alerts triggered yet. Inject a fault or drag manual sliders to test escalation.</div>';
      return;
    }

    el.alertLog.innerHTML = state.alerts
      .map(
        (a, idx) => `
      <div class="alert-entry ${a.ack ? 'is-ack' : ''}" data-severity="${a.severity}">
        <div>
          <strong>${CLASS_GLYPHS[a.severity]} ${a.severity.toUpperCase()} (${a.conf}% conf)</strong>
          <div class="alert-entry-meta">${a.time} · Gas ${a.gas} ppm · ${a.temp}°C · ${a.hum}%RH</div>
        </div>
        <button type="button" class="btn-mini" data-ack-idx="${idx}">${a.ack ? 'Acked' : 'Ack'}</button>
      </div>`
      )
      .join('');
  }

  function drawStreamCanvas() {
    const canvas = el.streamCanvas;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const pad = { left: 42, right: 14, top: 18, bottom: 32 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090e0d';
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(244, 241, 232, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (i / 4) * plotH;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
    }

    if (state.history.length < 2) return;

    const maxPts = 40;
    const stepX = plotW / (maxPts - 1);

    // Bottom state strip showing KNN decision per frame
    state.history.forEach((pt, idx) => {
      const x = pad.left + idx * stepX;
      ctx.fillStyle = CLASS_COLORS[pt.label];
      ctx.fillRect(x, pad.top + plotH + 6, Math.max(4, stepX - 1), 6);
    });

    const drawSeries = (getter, min, max, color) => {
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      state.history.forEach((pt, idx) => {
        const norm = Math.max(0, Math.min(1, (getter(pt) - min) / (max - min)));
        const x = pad.left + idx * stepX;
        const y = pad.top + plotH - norm * plotH;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    };

    drawSeries((p) => p.gas, 40, 920, '#18d88b');
    drawSeries((p) => p.temp, 0, 30, '#f59e0b');
    drawSeries((p) => p.humidity, 45, 98, '#38bdf8');

    // Legend top-left inside plot
    ctx.font = '11px "Azeret Mono", monospace';
    ctx.fillStyle = '#18d88b';
    ctx.fillText('— Gas (40..920 ppm)', pad.left + 8, pad.top + 14);
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('— Temp (0..30°C)', pad.left + 170, pad.top + 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('— Humidity (45..98%)', pad.left + 315, pad.top + 14);
  }

  function resetStreamLoop() {
    if (state.streamTimer) {
      clearInterval(state.streamTimer);
      state.streamTimer = null;
    }
    if (state.streamRunning) {
      state.streamTimer = setInterval(() => stepTelemetryStream(false), state.streamIntervalMs);
    }
  }

  function bindEvents() {
    el.commoditySelect.addEventListener('change', (e) => {
      state.commodity = e.target.value;
      const prof = COMMODITY_PROFILES[state.commodity];
      state.probe = Object.assign({}, prof.centers.Spoiling);
      state.streamCursor = Object.assign({}, prof.centers.Fresh);
      state.history = [];
      state.lastAlertState = 'Fresh';
      rebuildDataAndModel(true);
    });

    el.sampleCount.addEventListener('change', (e) => {
      state.sampleCount = Number(e.target.value);
      rebuildDataAndModel(true);
    });

    el.noiseLevel.addEventListener('change', (e) => {
      state.noiseScale = Number(e.target.value);
      rebuildDataAndModel(true);
    });

    el.scalerMode.addEventListener('change', (e) => {
      state.scalerMode = e.target.value;
      rebuildDataAndModel(false);
    });

    el.btnRegen.addEventListener('click', () => {
      state.seed += 17;
      rebuildDataAndModel(true);
    });

    el.btnExportCsv.addEventListener('click', () => {
      const header = 'sample_id,gas_ppm,temp_c,humidity_rh,prep_note,label\n';
      const body = state.records
        .map((r) => `${r.id},${r.gas},${r.temp},${r.humidity},"${r.rawGlitchNote}",${r.label}`)
        .join('\n');
      const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `food-freshness-${state.commodity}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });

    [el.btnViewRaw, el.btnViewNorm].forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tableView = btn.dataset.view;
        el.btnViewRaw.classList.toggle('active', state.tableView === 'raw');
        el.btnViewNorm.classList.toggle('active', state.tableView === 'norm');
        renderDataPrep();
      });
    });

    el.knnK.addEventListener('input', (e) => {
      state.k = Number(e.target.value);
      el.knnKVal.textContent = state.k;
      rebuildDataAndModel(false);
    });

    el.knnMetric.addEventListener('change', (e) => {
      state.metric = e.target.value;
      rebuildDataAndModel(false);
    });

    el.knnWeighting.addEventListener('change', (e) => {
      state.weighting = e.target.value;
      rebuildDataAndModel(false);
    });

    el.plotAxes.addEventListener('change', (e) => {
      state.plotAxes = e.target.value;
      renderProbeAndCanvas();
    });

    // Interactive Canvas Probe placement (click or drag)
    let draggingProbe = false;
    const updateProbeFromPointer = (evt) => {
      const rect = el.knnCanvas.getBoundingClientRect();
      const scaleX = el.knnCanvas.width / rect.width;
      const scaleY = el.knnCanvas.height / rect.height;
      const px = (evt.clientX - rect.left) * scaleX;
      const py = (evt.clientY - rect.top) * scaleY;

      const pad = { left: 58, right: 20, top: 20, bottom: 44 };
      const plotW = el.knnCanvas.width - pad.left - pad.right;
      const plotH = el.knnCanvas.height - pad.top - pad.bottom;

      const nx = Math.max(0, Math.min(1, (px - pad.left) / plotW));
      const ny = Math.max(0, Math.min(1, 1 - (py - pad.top) / plotH));

      const bounds = getAxisBounds();
      const { xKey, yKey } = getSelectedAxes();
      state.probe[xKey] = bounds[xKey].min + nx * (bounds[xKey].max - bounds[xKey].min);
      state.probe[yKey] = bounds[yKey].min + ny * (bounds[yKey].max - bounds[yKey].min);
      renderProbeAndCanvas();
    };

    el.knnCanvas.addEventListener('pointerdown', (evt) => {
      draggingProbe = true;
      el.knnCanvas.setPointerCapture(evt.pointerId);
      updateProbeFromPointer(evt);
    });
    el.knnCanvas.addEventListener('pointermove', (evt) => {
      if (draggingProbe) updateProbeFromPointer(evt);
    });
    el.knnCanvas.addEventListener('pointerup', () => {
      draggingProbe = false;
    });

    // Edge Architecture switches
    document.querySelectorAll('[data-arch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.archMode = btn.dataset.arch;
        document.querySelectorAll('[data-arch]').forEach((b) => b.classList.toggle('active', b === btn));
        renderEdgeArchitecture();
      });
    });

    el.btnToggleOutage.addEventListener('click', () => {
      state.cloudOutage = !state.cloudOutage;
      el.btnToggleOutage.classList.toggle('is-active', state.cloudOutage);
      el.btnToggleOutage.textContent = state.cloudOutage ? 'Restore Cloud Link' : 'Simulate Cloud Link Outage';
      renderEdgeArchitecture();
    });

    // Live Stream controls
    el.btnStreamToggle.addEventListener('click', () => {
      state.streamRunning = !state.streamRunning;
      el.btnStreamToggle.textContent = state.streamRunning ? 'Pause Stream' : 'Resume Stream';
      resetStreamLoop();
    });

    el.btnAudioToggle.addEventListener('click', () => {
      state.audioEnabled = !state.audioEnabled;
      el.btnAudioToggle.textContent = state.audioEnabled ? 'Audio Alert: On' : 'Audio Alert: Off';
    });

    el.streamSpeed.addEventListener('change', (e) => {
      state.streamIntervalMs = Number(e.target.value);
      resetStreamLoop();
    });

    document.querySelectorAll('[data-scenario]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.scenario = btn.dataset.scenario;
        document.querySelectorAll('[data-scenario]').forEach((b) => b.classList.toggle('active', b === btn));
        if (state.scenario === 'normal') {
          state.lastAlertState = 'Fresh';
        }
        stepTelemetryStream(true);
      });
    });

    [el.manualGas, el.manualTemp, el.manualHumidity].forEach((slider) => {
      slider.addEventListener('input', () => {
        state.scenario = 'manual';
        document.querySelectorAll('[data-scenario]').forEach((b) => {
          b.classList.toggle('active', b.dataset.scenario === 'manual');
        });
        stepTelemetryStream(true);
      });
    });

    el.alertLog.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ack-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.ackIdx);
      if (state.alerts[idx]) {
        state.alerts[idx].ack = true;
        renderAlertLog();
      }
    });

    el.btnClearAlerts.addEventListener('click', () => {
      state.alerts = [];
      state.bufferedAlerts = 0;
      renderAlertLog();
      renderEdgeArchitecture();
    });
  }

  function init() {
    bindEvents();
    rebuildDataAndModel(true);
    // Seed initial 12 stream points so the live chart looks active immediately
    for (let i = 0; i < 12; i++) {
      stepTelemetryStream(false);
    }
    resetStreamLoop();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
