# System Limitations & Academic Scope

HydroShield AI is designed as an intelligent decision-support and early-warning prototype. It honestly documents its operational boundaries:

1. **Near-Real-Time vs. True Real-Time:** Upstream hydrological telemetry from NWIC / CWC and Open-Meteo GloFAS updates on hourly or daily cadences rather than sub-second streaming.
2. **Current Demo Model Provenance (`is_demo_model: true`):** The bundled `lstm_v2.0_synthetic_demo` artifact in `ml/models/artifacts/` was trained on synthetic multi-year data (`data_source: "SYNTHETIC"`) for `CWC_PATNA_001` (`level_unit: "m"`). It must be retrained on verified historical station flood labels before use in live disaster operations.
3. **Station-Specific Extrapolation:** When `/predict` is called for a station other than `CWC_PATNA_001`, `station_match` is `false` and the service flags the response with an extrapolation warning.
4. **Safe Rule-Based Fallback:** When history is shorter than 95 hourly rows, data is stale (`> 6h`), or `level_unit` differs from `'m'`, the ML service returns `degraded: true` with a transparent threshold-comparison fallback instead of fabricating a neural network score.
5. **Upstream Government Portal Availability:** NWIC and CWC portals may experience periodic timeouts or maintenance; HydroShield AI logs failures in `IngestionLog` and falls back to Open-Meteo Flood (GloFAS) without fabricating telemetry.
6. **Class Imbalance:** True flood onset events represent a small fraction of annual observations, so model evaluation prioritizes **Recall**, **PR-AUC**, **Brier Score**, and **Onset Subset Recall** alongside Accuracy.
