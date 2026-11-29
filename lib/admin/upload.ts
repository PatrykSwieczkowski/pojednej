import { getUploadUrl } from "@/app/admin/actions";

export const MAX_WIDTH = 1920;

export async function toWebp(file: File, maxWidth = MAX_WIDTH, quality = 0.86): Promise<Blob> {
  if (file.type === "image/svg+xml" || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxWidth / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export const WATERMARK_STRIP = 0.12;

export async function cropBottom(file: File, ratio = WATERMARK_STRIP): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const height = Math.round(bitmap.height * (1 - ratio));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, bitmap.width, height, 0, 0, bitmap.width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    return blob ? new File([blob], file.name, { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Wybierz plik graficzny (JPG, PNG, WebP).");
  if (file.size > 15 * 1024 * 1024) throw new Error("Plik jest za duży. Limit to 15 MB.");
  const target = await getUploadUrl();
  if (!target.ok) throw new Error(target.error);
  const blob = await toWebp(file);
  const response = await fetch(target.data, {
    method: "POST",
    headers: { "Content-Type": blob.type || file.type },
    body: blob,
  });
  if (!response.ok) throw new Error("Nie udało się wgrać pliku. Spróbuj ponownie.");
  const { storageId } = (await response.json()) as { storageId: string };
  return storageId;
}
