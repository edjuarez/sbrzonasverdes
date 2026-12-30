export const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
];

export const VIDEO_TYPES = ["video/mp4", "video/webm"];

export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

export const IMAGE_ACCEPT = IMAGE_TYPES.join(",");
export const VIDEO_ACCEPT = VIDEO_TYPES.join(",");
export const MEDIA_ACCEPT = [...IMAGE_TYPES, ...VIDEO_TYPES].join(",");

export function validateImageFile(file: File) {
  if (!IMAGE_TYPES.includes(file.type)) {
    return "Formato no permitido. Usá JPG, PNG, WebP, AVIF o GIF.";
  }

  if (file.size === 0) {
    return "El archivo está vacío.";
  }

  if (file.size > IMAGE_MAX_BYTES) {
    return "La imagen supera el máximo de 10 MB.";
  }

  return null;
}

export function validateWorkMediaFile(file: File) {
  if (IMAGE_TYPES.includes(file.type)) {
    return validateImageFile(file);
  }

  if (VIDEO_TYPES.includes(file.type)) {
    if (file.size === 0) {
      return "El archivo está vacío.";
    }

    if (file.size > VIDEO_MAX_BYTES) {
      return "El video supera el máximo de 50 MB.";
    }

    return null;
  }

  return "Formato no permitido. Usá JPG, PNG, WebP, AVIF, GIF, MP4 o WebM.";
}
