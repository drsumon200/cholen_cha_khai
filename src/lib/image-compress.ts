export interface CompressedImageResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

export interface CompressImageOptions {
  maxDimension?: number;
  targetMaxBytes?: number;
  qualities?: number[];
}

const DEFAULT_MAX_DIMENSION = 1280;
const DEFAULT_TARGET_MAX_BYTES = 250 * 1024; // 250 KB target
const DEFAULT_QUALITIES = [0.78, 0.66, 0.54, 0.42];

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image"));
    };
    img.src = objectUrl;
  });
}

export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const targetMaxBytes = options.targetMaxBytes ?? DEFAULT_TARGET_MAX_BYTES;
  const qualities = options.qualities ?? DEFAULT_QUALITIES;

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
  const width = Math.max(1, Math.round(srcWidth * scale));
  const height = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is not available");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  // Prefer WebP for best compression; fall back to JPEG if WebP isn't supported
  let bestBlob: Blob | null = null;
  let chosenMime = "image/webp";

  for (const q of qualities) {
    const webpBlob = await canvasToBlob(canvas, "image/webp", q);
    if (webpBlob && webpBlob.type === "image/webp") {
      bestBlob = webpBlob;
      chosenMime = "image/webp";
      if (webpBlob.size <= targetMaxBytes) break;
    } else {
      const jpegBlob = await canvasToBlob(canvas, "image/jpeg", q);
      if (jpegBlob) {
        bestBlob = jpegBlob;
        chosenMime = "image/jpeg";
        if (jpegBlob.size <= targetMaxBytes) break;
      }
    }
  }

  if (!bestBlob) {
    return {
      file,
      originalSize: file.size,
      compressedSize: file.size,
      width: srcWidth,
      height: srcHeight,
    };
  }

  // Only replace if the compressed output is actually smaller (or resized)
  if (bestBlob.size >= file.size && scale === 1) {
    return {
      file,
      originalSize: file.size,
      compressedSize: file.size,
      width: srcWidth,
      height: srcHeight,
    };
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
  const ext = chosenMime === "image/webp" ? "webp" : "jpg";
  const compressedFile = new File([bestBlob], `${baseName}.${ext}`, {
    type: chosenMime,
    lastModified: Date.now(),
  });

  return {
    file: compressedFile,
    originalSize: file.size,
    compressedSize: compressedFile.size,
    width,
    height,
  };
}
