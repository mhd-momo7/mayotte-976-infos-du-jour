const MIME_TYPES_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  avif: "image/avif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  "3gp": "video/3gpp",
};

export function getReportMediaMimeType(file: File): string {
  const fileType = file.type.toLowerCase();
  if (fileType.startsWith("image/") || fileType.startsWith("video/")) return fileType;

  const extension = file.name.split(".").pop()?.toLowerCase();
  return extension ? MIME_TYPES_BY_EXTENSION[extension] ?? fileType : fileType;
}
