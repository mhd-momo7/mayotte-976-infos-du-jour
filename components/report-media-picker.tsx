"use client";

import { useEffect, useState } from "react";
import { Camera, Trash2, Video } from "lucide-react";
import { getReportMediaMimeType } from "@/lib/report-media";

const MAX_PHOTOS = 4;
const MAX_VIDEO_COUNT = 1;
const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_TOTAL_SIZE = 60 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
]);
const SUPPORTED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/3gpp",
]);

type Preview = {
  file: File;
  url: string;
};

type ReportMediaPickerProps = {
  files: File[];
  onChange: (files: File[]) => void;
  onError: (message: string | null) => void;
};

export function ReportMediaPicker({ files, onChange, onError }: ReportMediaPickerProps) {
  const [previews, setPreviews] = useState<Preview[]>([]);

  useEffect(() => {
    const nextPreviews = files.map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPreviews(nextPreviews);
    return () => nextPreviews.forEach(({ url }) => URL.revokeObjectURL(url));
  }, [files]);

  function addFiles(selectedFiles: File[], mediaType: "image" | "video") {
    onError(null);
    if (selectedFiles.length === 0) return;

    const existingCount = files.filter((file) => file.type.startsWith(`${mediaType}/`)).length;
    const maxCount = mediaType === "image" ? MAX_PHOTOS : MAX_VIDEO_COUNT;
    if (existingCount + selectedFiles.length > maxCount) {
      onError(mediaType === "image" ? `Vous pouvez joindre jusqu’à ${MAX_PHOTOS} photos.` : "Une seule vidéo peut être jointe.");
      return;
    }

    const invalidFile = selectedFiles.find((file) => {
      const maxSize = mediaType === "image" ? MAX_PHOTO_SIZE : MAX_VIDEO_SIZE;
      const supportedTypes = mediaType === "image" ? SUPPORTED_IMAGE_TYPES : SUPPORTED_VIDEO_TYPES;
      return !supportedTypes.has(getReportMediaMimeType(file)) || file.size > maxSize;
    });
    if (invalidFile) {
      onError(mediaType === "image"
        ? "Format photo non pris en charge ou fichier supérieur à 10 Mo. Formats acceptés : JPEG, PNG, WebP, HEIC, HEIF et AVIF."
        : "Format vidéo non pris en charge ou fichier supérieur à 50 Mo. Formats acceptés : MP4, MOV, WebM et 3GP.");
      return;
    }

    const nextFiles = [...files, ...selectedFiles];
    if (nextFiles.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_SIZE) {
      onError("La taille totale des pièces jointes ne peut pas dépasser 60 Mo.");
      return;
    }

    onChange(nextFiles);
  }

  function removeFile(fileToRemove: File) {
    onError(null);
    onChange(files.filter((file) => file !== fileToRemove));
  }

  return (
    <div className="report-media-picker">
      <div className="media-row">
        <label className="secondary-button media-picker-button">
          <Camera size={17} aria-hidden="true" />
          <span>Choisir des photos</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
            multiple
            onChange={(event) => {
              addFiles(Array.from(event.currentTarget.files ?? []), "image");
              event.currentTarget.value = "";
            }}
          />
        </label>
        <label className="secondary-button media-picker-button">
          <Video size={17} aria-hidden="true" />
          <span>Choisir une vidéo</span>
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/3gpp"
            onChange={(event) => {
              addFiles(Array.from(event.currentTarget.files ?? []), "video");
              event.currentTarget.value = "";
            }}
          />
        </label>
      </div>
      <p className="muted small">Jusqu’à 4 photos et 1 vidéo · 10 Mo par photo · 50 Mo par vidéo · 60 Mo au total.</p>

      {previews.length > 0 && (
        <div className="media-preview-grid" aria-label="Aperçu des pièces jointes">
          {previews.map(({ file, url }, index) => (
            <article className="media-preview" key={`${file.name}-${file.lastModified}-${file.size}-${index}`}>
              {getReportMediaMimeType(file).startsWith("image/") ? (
                <img src={url} alt={`Aperçu : ${file.name}`} />
              ) : (
                <video src={url} controls playsInline preload="metadata">
                  Votre navigateur ne peut pas lire cet aperçu vidéo.
                </video>
              )}
              <div className="media-preview-caption">
                <span title={file.name}>{file.name}</span>
                <button type="button" className="media-remove-button" onClick={() => removeFile(file)} aria-label={`Retirer ${file.name}`}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
