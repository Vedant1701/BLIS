import type { Worker } from "tesseract.js";
import type { PDFPageProxy } from "pdfjs-dist";
import type { Entry } from "./documents";

export const languages = { eng: "English", hin: "हिन्दी", mar: "मराठी" };
export type ScanLanguage = keyof typeof languages;
export type ScanOptions = {
  language: ScanLanguage;
  signal: AbortSignal;
  progress: (text: string) => void;
};

function bounded(width: number, height: number, maxScale: number) {
  const scale = Math.min(
    maxScale,
    2600 / Math.max(width, height),
    Math.sqrt(4_000_000 / (width * height)),
  );
  if (!Number.isFinite(scale) || Math.min(width, height) * scale < 16)
    throw Error("OCR needs a readable image with a normal aspect ratio.");
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  return { canvas, scale };
}

export async function renderScan(page: PDFPageProxy) {
  const { width, height } = page.getViewport({ scale: 1 });
  const { canvas, scale } = bounded(width, height, 2.5);
  await page.render({ canvas, viewport: page.getViewport({ scale }) }).promise;
  return canvas;
}

export async function imageScan(file: File) {
  const bitmap = await createImageBitmap(file);
  try {
    const { canvas } = bounded(bitmap.width, bitmap.height, 1.5);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

export function scanner({ language, signal, progress }: ScanOptions) {
  let worker: Worker | undefined;
  let count = 0;
  async function recognize(
    canvas: HTMLCanvasElement,
    source: string,
  ): Promise<Entry> {
    if (++count > 10)
      throw Error(
        "OCR supports up to 10 scanned pages. Split this PDF into smaller files.",
      );
    signal.throwIfAborted();
    progress("Reading " + source.toLowerCase() + " on this device…");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop: () => void = () => {};
    try {
      const cancelled = new Promise<never>((_, reject) => {
        stop = () => reject(Error("OCR cancelled."));
        signal.addEventListener("abort", stop, { once: true });
        timer = setTimeout(
          () => reject(Error("OCR timed out. Try a smaller, clearer scan.")),
          90000,
        );
      });
      if (!worker) {
        const { createWorker } = await import("tesseract.js");
        const base = location.origin + "/ocr";
        const pending = createWorker(language, 1, {
          workerPath: base + "/worker.min.js",
          workerBlobURL: false,
          corePath: base,
          langPath: base,
          cacheMethod: "none",
          errorHandler: () => progress("OCR could not read this scan."),
        });
        try {
          worker = await Promise.race([pending, cancelled]);
        } catch (e) {
          void pending.then((w) => w.terminate()).catch(() => {});
          throw e;
        }
      }
      const { data } = await Promise.race([
        worker.recognize(canvas),
        cancelled,
      ]);
      return {
        source: source + " · OCR",
        text: data.text.trim(),
        confidence: Math.round(data.confidence),
      };
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("OCR")) throw e;
      throw Error(
        "OCR could not start or read this file. Check local language assets and try a clearer scan.",
      );
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      canvas.width = canvas.height = 0;
    }
  }
  return {
    recognize,
    close: async () => {
      await worker?.terminate();
    },
  };
}
