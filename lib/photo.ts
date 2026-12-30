// Photo preparation for the public report form.
// Browser side: decode, scale to at most 1280 px, redraw through a canvas (which
// drops EXIF data such as GPS), encode as JPEG and lower the quality and size
// until the data URL is at most 300,000 characters.

export const MAX_SIDE = 1280;
export const MAX_DATA_URL = 300000;

const SCALES = [1, 0.8, 0.64, 0.5, 0.4, 0.3, 0.2];
const QUALITIES = [0.85, 0.7, 0.55, 0.4];

// Scale so the long side is at most MAX_SIDE, times an extra factor.
export function fitSize(width: number, height: number, extra = 1) {
  const k = Math.min(1, MAX_SIDE / Math.max(width, height)) * extra;
  return {
    width: Math.max(1, Math.round(width * k)),
    height: Math.max(1, Math.round(height * k)),
  };
}

// Tries the best quality first, lowers the quality, then the size. Returns the
// first data URL within the limit, or null if nothing fits.
export function encodeUnderLimit(
  encode: (scale: number, quality: number) => string,
  limit = MAX_DATA_URL,
): string | null {
  for (const scale of SCALES) {
    for (const quality of QUALITIES) {
      const url = encode(scale, quality);
      if (url.length <= limit) return url;
    }
  }
  return null;
}

export class PhotoError extends Error {}

export async function preparePhoto(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    // "from-image" applies the EXIF rotation before EXIF is dropped.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError(
      "This file could not be read as a photo. Try a JPEG or PNG, or send the report without a photo.",
    );
  }
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PhotoError("Your browser cannot process photos.");
    const url = encodeUnderLimit((scale, quality) => {
      const { width, height } = fitSize(bitmap.width, bitmap.height, scale);
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = "#fff"; // JPEG has no transparency
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      return canvas.toDataURL("image/jpeg", quality);
    });
    if (!url || !url.startsWith("data:image/jpeg;base64,")) {
      throw new PhotoError(
        "This photo is too detailed to shrink enough. Try another photo, or send the report without one.",
      );
    }
    return url;
  } finally {
    bitmap.close();
  }
}
