import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
const copy = (module, target) =>
  copyFileSync(
    new URL("../node_modules/" + module, import.meta.url),
    new URL("../public/" + target, import.meta.url),
  );
copy("pdfjs-dist/build/pdf.worker.min.mjs", "pdf.worker.min.mjs");

// Serve every OCR dependency from this origin. No runtime CDN or document upload.
mkdirSync(new URL("../public/ocr/", import.meta.url), { recursive: true });
for (const file of ["worker.min.js", "worker.min.js.LICENSE.txt"]) {
  copy("tesseract.js/dist/" + file, "ocr/" + file);
}
for (const platform of ["", "simd-", "relaxedsimd-"]) {
  const name = "tesseract-core-" + platform + "lstm.wasm.js";
  copy("tesseract.js-core/" + name, "ocr/" + name);
}
copy("tesseract.js-core/LICENSE", "ocr/tesseract-core-LICENSE.txt");
copy(
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "ocr/eng.traineddata.gz",
);

for (const lang of ["hin", "mar"]) {
  const name = lang + ".traineddata.gz";
  const pack = new URL(
    "../node_modules/@tesseract.js-data/" + lang + "/4.0.0_best_int/" + name,
    import.meta.url,
  );
  const data = gunzipSync(readFileSync(pack));

  // The pinned Devanagari packs begin with a text config followed by the LSTM.
  // Comment out two removed legacy options in the public copy only. Keep offsets
  // and model data intact. Stop on a new format so an upgrade gets reviewed.
  const start = Number(data.readBigInt64LE(4));
  const end = Number(data.readBigInt64LE(4 + 17 * 8));
  if (data.readInt32LE(0) !== 24 || start !== 196 || end <= start || end > 4096)
    throw Error("Review the OCR pack layout for " + lang);
  const config = data.subarray(start, end);
  for (const key of [
    "classify_misfit_junk_penalty",
    "merge_fragments_in_matrix",
  ]) {
    const line = config.indexOf("\n" + key + " ");
    if (line < 0) throw Error("Review the OCR pack settings for " + lang);
    config[line + 1] = "#".charCodeAt(0);
  }
  writeFileSync(
    new URL("../public/ocr/" + name, import.meta.url),
    gzipSync(data),
  );
}
