import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { getReportMediaMimeType } from "@/lib/report-media";

const REPORT_MEDIA_BUCKET = "report-media";

function getFileExtension(file: File): string {
  const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (extension) return extension;

  const mimeType = getReportMediaMimeType(file);
  const mimeExtensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/heif": "heif",
    "image/avif": "avif",
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
    "video/3gpp": "3gp",
  };
  return mimeExtensions[mimeType] ?? "media";
}

async function getAuthenticatedClient(): Promise<{ client: SupabaseClient; userId: string }> {
  const client = createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error) throw new Error(`Impossible de vérifier la session Supabase : ${error.message}`);
  if (!user) throw new Error("Connectez-vous avec un compte Supabase pour envoyer des médias dans le stockage privé.");
  return { client, userId: user.id };
}

export async function uploadReportMedia(reportId: string, files: File[]): Promise<string[]> {
  const { client, userId } = await getAuthenticatedClient();
  const uploadedPaths: string[] = [];

  try {
    for (const [index, file] of files.entries()) {
      const path = `${userId}/${reportId}/${index}-${crypto.randomUUID()}.${getFileExtension(file)}`;
      const { error } = await client.storage.from(REPORT_MEDIA_BUCKET).upload(path, file, {
        contentType: getReportMediaMimeType(file),
        upsert: false,
      });

      if (error) throw new Error(error.message);
      uploadedPaths.push(path);
    }
  } catch (error) {
    if (uploadedPaths.length > 0) {
      const { error: cleanupError } = await client.storage.from(REPORT_MEDIA_BUCKET).remove(uploadedPaths);
      if (cleanupError) {
        throw new Error(
          `L’envoi a échoué et le nettoyage des fichiers partiels a également échoué : ${cleanupError.message}`,
        );
      }
    }
    const reason = error instanceof Error ? error.message : "erreur inconnue";
    throw new Error(`Impossible d’envoyer les médias dans Supabase Storage : ${reason}`);
  }

  return uploadedPaths;
}
