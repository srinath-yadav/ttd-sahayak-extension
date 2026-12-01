# Vendored OCR (used only by "Scan ID photo" on the Pilgrims page)

Runs fully on the user's computer — no network, nothing uploaded.

| File                                    | Package                                 | Version | License                         |
| --------------------------------------- | --------------------------------------- | ------- | ------------------------------- |
| `tesseract.esm.min.js`, `worker.min.js` | tesseract.js                            | 7.0.0   | Apache-2.0                      |
| `core/*-lstm.wasm.js`                   | tesseract.js-core                       | 7.0.0   | Apache-2.0                      |
| `lang/eng.traineddata.gz`               | @tesseract.js-data/eng (4.0.0_best_int) | 1.0.0   | MIT (model: Apache-2.0, Google) |

Only the LSTM cores are shipped (we create the worker with OEM 1 = LSTM only); the worker
picks relaxed-SIMD → SIMD → plain automatically. Source-map comments were removed.
To update: `npm pack` the packages above and copy the same files.
