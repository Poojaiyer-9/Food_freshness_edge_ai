/**
 * Food Freshness KNN Analytics & Cold-Chain Sensor Simulation Engine
 * Pure client-side implementation supporting Min-Max & Z-Score scaling,
 * Euclidean & Manhattan distances, Uniform & Distance-Weighted voting,
 * deterministic seeded PRNG, and live 3x3 confusion matrix evaluation.
 */

(function (global) {
  'use strict';

  const CLASSES = ['Fresh', 'Spoiling', 'Spoiled'];

  const COMMODITY_PROFILES = {
    salmon: {
      id: 'salmon',
      name: 'Atlantic Salmon Fillet',
      sensorNote: 'MQ-135 TVB-N / NH3 + BME280',
      idealTemp: '0.5 – 4.0 °C',
      thresholds: { gasWarn: 240, gasCrit: 490, tempWarn: 5.5, tempCrit: 13.0 },
      centers: {
        Fresh: { gas: 140, temp: 2.6, humidity: 72 },
        Spoiling: { gas: 345, temp: 8.8, humidity: 82 },
        Spoiled: { gas: 690, temp: 18.5, humidity: 92 },
      },
      spreads: {
        Fresh: { gas: 42, temp: 1.4, humidity: 4.5 },
        Spoiling: { gas: 68, temp: 2.3, humidity: 4.0 },
        Spoiled: { gas: 115, temp: 3.6, humidity: 3.2 },
      },
    },
    spinach: {
      id: 'spinach',
      name: 'Baby Spinach Crate',
      sensorNote: 'Ethylene VOC + SHT31 RH/T',
      idealTemp: '1.0 – 4.5 °C',
      thresholds: { gasWarn: 195, gasCrit: 420, tempWarn: 6.0, tempCrit: 15.0 },
      centers: {
        Fresh: { gas: 112, temp: 3.0, humidity: 81 },
        Spoiling: { gas: 295, temp: 9.6, humidity: 88 },
        Spoiled: { gas: 605, temp: 20.0, humidity: 94 },
      },
      spreads: {
        Fresh: { gas: 36, temp: 1.5, humidity: 4.0 },
        Spoiling: { gas: 64, temp: 2.5, humidity: 3.2 },
        Spoiled: { gas: 108, temp: 3.8, humidity: 2.6 },
      },
    },
    milk: {
      id: 'milk',
      name: 'Pasteurized Whole Milk',
      sensorNote: 'Headspace VOC + Pt100 Probe',
      idealTemp: '1.5 – 4.0 °C',
      thresholds: { gasWarn: 215, gasCrit: 465, tempWarn: 5.5, tempCrit: 14.5 },
      centers: {
        Fresh: { gas: 125, temp: 2.8, humidity: 64 },
        Spoiling: { gas: 325, temp: 9.2, humidity: 78 },
        Spoiled: { gas: 685, temp: 21.0, humidity: 90 },
      },
      spreads: {
        Fresh: { gas: 38, temp: 1.3, humidity: 4.8 },
        Spoiling: { gas: 65, temp: 2.4, humidity: 4.5 },
        Spoiled: { gas: 120, temp: 3.8, humidity: 3.8 },
      },
    },
    strawberries: {
      id: 'strawberries',
      name: 'Strawberries Pallet',
      sensorNote: 'Ester/Ethylene + Cold-Chain RH',
      idealTemp: '0.5 – 3.5 °C',
      thresholds: { gasWarn: 225, gasCrit: 455, tempWarn: 5.0, tempCrit: 13.0 },
      centers: {
        Fresh: { gas: 145, temp: 2.2, humidity: 77 },
        Spoiling: { gas: 320, temp: 8.5, humidity: 87 },
        Spoiled: { gas: 635, temp: 19.0, humidity: 94 },
      },
      spreads: {
        Fresh: { gas: 38, temp: 1.2, humidity: 4.2 },
        Spoiling: { gas: 62, temp: 2.2, humidity: 3.6 },
        Spoiled: { gas: 105, temp: 3.5, humidity: 2.8 },
      },
    },
  };

  function createRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s += 0x6d2b79f5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randNormal(rng) {
    const u1 = Math.max(1e-7, rng());
    const u2 = rng();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  /**
   * Generates a labeled, stratified dataset with optional missing-value / spike cleaning simulation.
   */
  function generateDataset(commodityId, totalCount, noiseScale, seed) {
    const profile = COMMODITY_PROFILES[commodityId] || COMMODITY_PROFILES.salmon;
    const rng = createRng(seed || 2026);
    const perClass = Math.floor(totalCount / 3);
    const remainder = totalCount - perClass * 3;
    const counts = [perClass + (remainder > 0 ? 1 : 0), perClass + (remainder > 1 ? 1 : 0), perClass];

    const records = [];
    let idCounter = 1;

    CLASSES.forEach((label, idx) => {
      const c = profile.centers[label];
      const sp = profile.spreads[label];
      for (let i = 0; i < counts[idx]; i++) {
        // Inject realistic cold-chain variation
        const gasRaw = clamp(c.gas + randNormal(rng) * sp.gas * noiseScale, 35, 980);
        const tempRaw = clamp(c.temp + randNormal(rng) * sp.temp * noiseScale, -1.5, 34);
        const humRaw = clamp(c.humidity + randNormal(rng) * sp.humidity * noiseScale, 40, 99.5);

        // Simulate 4% raw sensor glitches that preprocessing cleans/imputes
        const hadGlitch = rng() < 0.04;
        records.push({
          id: `SMPL-${String(idCounter++).padStart(3, '0')}`,
          gas: Number(gasRaw.toFixed(1)),
          temp: Number(tempRaw.toFixed(2)),
          humidity: Number(humRaw.toFixed(1)),
          label,
          hadGlitch,
          rawGlitchNote: hadGlitch ? 'NaN / Spike imputed' : 'Clean',
        });
      }
    });

    // Deterministic shuffle so train/test split is stratified-friendly & mixed
    for (let i = records.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = records[i];
      records[i] = records[j];
      records[j] = tmp;
    }

    return records;
  }

  /**
   * Computes normalization statistics from the training split only (prevents data leakage).
   */
  function fitScaler(trainRecords) {
    const features = ['gas', 'temp', 'humidity'];
    const stats = {};
    features.forEach((f) => {
      let min = Infinity;
      let max = -Infinity;
      let sum = 0;
      trainRecords.forEach((r) => {
        const v = r[f];
        if (v < min) min = v;
        if (v > max) max = v;
        sum += v;
      });
      const mean = sum / Math.max(1, trainRecords.length);
      let sqSum = 0;
      trainRecords.forEach((r) => {
        const d = r[f] - mean;
        sqSum += d * d;
      });
      const std = Math.sqrt(sqSum / Math.max(1, trainRecords.length)) || 1;
      stats[f] = { min, max, span: max - min || 1, mean, std };
    });
    return stats;
  }

  function transformVector(sample, scalerStats, mode) {
    if (mode === 'none') {
      return [sample.gas, sample.temp, sample.humidity];
    }
    if (mode === 'zscore') {
      return [
        (sample.gas - scalerStats.gas.mean) / scalerStats.gas.std,
        (sample.temp - scalerStats.temp.mean) / scalerStats.temp.std,
        (sample.humidity - scalerStats.humidity.mean) / scalerStats.humidity.std,
      ];
    }
    // Default: minmax [0, 1]
    return [
      (sample.gas - scalerStats.gas.min) / scalerStats.gas.span,
      (sample.temp - scalerStats.temp.min) / scalerStats.temp.span,
      (sample.humidity - scalerStats.humidity.min) / scalerStats.humidity.span,
    ];
  }

  function computeDistance(vecA, vecB, metric) {
    if (metric === 'manhattan') {
      return (
        Math.abs(vecA[0] - vecB[0]) +
        Math.abs(vecA[1] - vecB[1]) +
        Math.abs(vecA[2] - vecB[2])
      );
    }
    const d0 = vecA[0] - vecB[0];
    const d1 = vecA[1] - vecB[1];
    const d2 = vecA[2] - vecB[2];
    return Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2);
  }

  /**
   * Builds a trained KNN model object with cached scaled vectors for fast inference.
   */
  function createKNNModel(records, options) {
    const opts = Object.assign(
      {
        trainRatio: 0.8,
        k: 5,
        metric: 'euclidean',
        scaling: 'minmax',
        weighting: 'distance',
      },
      options || {}
    );

    const splitIdx = Math.max(9, Math.min(records.length - 3, Math.round(records.length * opts.trainRatio)));
    const trainRecords = records.slice(0, splitIdx);
    const testRecords = records.slice(splitIdx);
    const scaler = fitScaler(trainRecords);

    const preparedTrain = trainRecords.map((rec) => ({
      record: rec,
      vec: transformVector(rec, scaler, opts.scaling),
    }));

    function predict(sample, overrideK) {
      const k = Math.max(1, Math.min(preparedTrain.length, overrideK || opts.k));
      const qVec = transformVector(sample, scaler, opts.scaling);

      const scored = preparedTrain.map((item) => ({
        record: item.record,
        vec: item.vec,
        distance: computeDistance(qVec, item.vec, opts.metric),
      }));

      scored.sort((a, b) => a.distance - b.distance);
      const neighbors = scored.slice(0, k);

      const votes = { Fresh: 0, Spoiling: 0, Spoiled: 0 };
      const counts = { Fresh: 0, Spoiling: 0, Spoiled: 0 };

      neighbors.forEach((n) => {
        counts[n.record.label] += 1;
        const w = opts.weighting === 'distance' ? 1 / (n.distance + 1e-4) : 1;
        votes[n.record.label] += w;
      });

      let bestLabel = CLASSES[0];
      let bestScore = -1;
      let totalWeight = 0;
      CLASSES.forEach((lbl) => {
        totalWeight += votes[lbl];
        if (votes[lbl] > bestScore) {
          bestScore = votes[lbl];
          bestLabel = lbl;
        }
      });

      const confidence = totalWeight > 0 ? bestScore / totalWeight : 0;

      return {
        label: bestLabel,
        confidence,
        votes,
        counts,
        neighbors,
        queryVec: qVec,
        k,
      };
    }

    function evaluateTestSet() {
      const matrix = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ];
      let correct = 0;

      testRecords.forEach((sample) => {
        const res = predict(sample);
        const actualIdx = CLASSES.indexOf(sample.label);
        const predIdx = CLASSES.indexOf(res.label);
        matrix[actualIdx][predIdx] += 1;
        if (actualIdx === predIdx) correct += 1;
      });

      const accuracy = testRecords.length ? correct / testRecords.length : 0;

      // Macro F1 across 3 classes
      let f1Sum = 0;
      const perClass = CLASSES.map((lbl, idx) => {
        const tp = matrix[idx][idx];
        let fp = 0;
        let fn = 0;
        for (let i = 0; i < 3; i++) {
          if (i !== idx) {
            fp += matrix[i][idx];
            fn += matrix[idx][i];
          }
        }
        const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
        const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
        const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
        f1Sum += f1;
        return { label: lbl, precision, recall, f1 };
      });

      return {
        accuracy,
        macroF1: f1Sum / 3,
        correct,
        total: testRecords.length,
        matrix,
        perClass,
      };
    }

    return {
      opts,
      scaler,
      trainRecords,
      testRecords,
      preparedTrain,
      predict,
      evaluateTestSet,
    };
  }

  global.FoodKNN = {
    CLASSES,
    COMMODITY_PROFILES,
    generateDataset,
    fitScaler,
    transformVector,
    createKNNModel,
  };
})(window);
