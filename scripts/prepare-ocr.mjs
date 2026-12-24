import { mkdir, copyFile } from "node:fs/promises";
import { resolve } from "node:path";
const directory = resolve("public/ocr");
await mkdir(directory, { recursive: true });
for (const language of ["por", "eng"]) {
  await copyFile(
    resolve("node_modules/@tesseract.js-data", language, "4.0.0_best_int", language + ".traineddata.gz"),
    resolve(directory, language + ".traineddata.gz"),
  );
}

for (const core of ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"]) {
  await copyFile(resolve("node_modules/tesseract.js-core",core),resolve(directory,core));
}
