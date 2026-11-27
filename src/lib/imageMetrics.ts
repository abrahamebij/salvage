import type { ImageMetrics } from "../types";

/** Initial defaults. They are tuned against the evaluation set, not guessed per photo. */
export const SHARPNESS_BLURRY_BELOW = 40;
export const SHARPNESS_SHARP_ABOVE = 120;
export const MIN_SHORT_SIDE_PX = 400;

export function levelFromSharpness(sharpness: number): ImageMetrics["level"] {
  if (sharpness < SHARPNESS_BLURRY_BELOW) return "blurry";
  if (sharpness > SHARPNESS_SHARP_ABOVE) return "sharp";
  return "ok";
}

/** Variance of a 4-neighbour Laplacian over a greyscale buffer. Pure, so it can be tested. */
export function laplacianVariance(
  gray: Float32Array,
  w: number,
  h: number,
): number {
  if (w < 3 || h < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap =
        gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      n++;
    }
  }
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

export async function computeImageMetrics(file: File): Promise<ImageMetrics> {
  const bmp = await loadBitmap(file);
  const width = bmp.width;
  const height = bmp.height;
  const scale = Math.min(1, 512 / width);
  const w = Math.max(3, Math.round(width * scale));
  const h = Math.max(3, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Could not read the image in this browser.");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    gray[i] =
      0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  const sharpness = laplacianVariance(gray, w, h);
  return { width, height, sharpness, level: levelFromSharpness(sharpness) };
}

/** Downscales to at most 1024 px on the long side and re-encodes as JPEG (PNG and JPEG are the only on-device inputs). */
export async function encodePhotoForModel(
  file: File,
): Promise<{ mimeType: "image/jpeg"; data: string }> {
  const bmp = await loadBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read the image in this browser.");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob: Blob = await new Promise((res, rej) =>
    canvas.toBlob(
      (b) => (b ? res(b) : rej(new Error("Could not encode the photo."))),
      "image/jpeg",
      0.85,
    ),
  );
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) {
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  return { mimeType: "image/jpeg", data: btoa(bin) };
}
