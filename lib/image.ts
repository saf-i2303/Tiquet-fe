/**
 * Utilitas banner sisi klien: validasi dan kompresi sebelum dikirim ke
 * `POST /organizer/events/:id/banner`.
 */

export const BANNER_MAX_BYTES = 5 * 1024 * 1024;
export const BANNER_ACCEPT = "image/jpeg,image/png,image/webp";

const BANNER_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const BANNER_MAX_WIDTH = 1600;
const COMPRESS_THRESHOLD_BYTES = 900 * 1024;

/** Mengembalikan pesan error, atau null bila file valid. */
export function validateBannerFile(file: File): string | null {
  if (!BANNER_MIME_TYPES.has(file.type)) {
    return "Format banner harus JPEG, PNG, atau WebP.";
  }
  if (file.size < 1) return "Berkas banner kosong.";
  if (file.size > BANNER_MAX_BYTES) return "Ukuran banner maksimal 5 MiB.";
  return null;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal membaca berkas gambar."));
    };
    image.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Perkecil banner ke maksimal 1600px dan kompres ke WebP/JPEG.
 * File asli dikembalikan bila gambar sudah kecil atau browser tidak mendukung
 * canvas, sehingga alur upload tetap berjalan.
 */
export async function prepareBannerFile(file: File): Promise<File> {
  const validationError = validateBannerFile(file);
  if (validationError) throw new Error(validationError);
  if (typeof document === "undefined") return file;

  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    return file;
  }

  const needsResize = image.naturalWidth > BANNER_MAX_WIDTH;
  const needsCompression = file.size > COMPRESS_THRESHOLD_BYTES;
  if (!needsResize && !needsCompression) return file;

  const scale = Math.min(1, BANNER_MAX_WIDTH / image.naturalWidth);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.drawImage(image, 0, 0, width, height);

  let blob = await canvasToBlob(canvas, "image/webp", 0.85);
  if (!blob) blob = await canvasToBlob(canvas, "image/jpeg", 0.85);
  if (blob && blob.size > BANNER_MAX_BYTES) {
    blob = await canvasToBlob(canvas, "image/webp", 0.7);
  }
  if (!blob || blob.size > BANNER_MAX_BYTES) {
    throw new Error(
      "Banner masih melebihi 5 MiB setelah dikompresi. Pilih gambar lain.",
    );
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "banner";
  const extension = blob.type === "image/png" ? "png" : "webp";
  return new File([blob], `${baseName}.${extension}`, {
    type: blob.type || "image/webp",
    lastModified: Date.now(),
  });
}
