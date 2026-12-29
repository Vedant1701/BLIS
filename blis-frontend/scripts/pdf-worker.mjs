import { copyFileSync, mkdirSync } from "node:fs";
const copy = (module, target) => copyFileSync(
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
for (const lang of ["eng", "hin", "mar"]) {
  const name = lang + ".traineddata.gz";
  copy("@tesseract.js-data/" + lang + "/4.0.0_best_int/" + name, "ocr/" + name);
}
