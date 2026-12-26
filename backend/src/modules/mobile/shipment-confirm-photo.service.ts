import { Readable } from "node:stream";
import { storagePut } from "../../lib/storage.service";
import { decodeBase64Image, MAX_IMAGE_BYTES } from "./mobile-face.shared";

/** Otgruzka tasdiqlash fotosi — S3/lokal; `photo_key` qaytaradi. */
export async function uploadShipmentConfirmPhoto(input: {
  tenantId: number;
  userId: number;
  documentId: string;
  imageBase64: string;
}): Promise<{ photo_key: string; bytes: number }> {
  const { buf, contentType } = decodeBase64Image(input.imageBase64);
  const ext = contentType.includes("png") ? "png" : "jpg";
  const safeDoc = input.documentId.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64) || "doc";
  const filename = `${input.userId}-${Date.now()}.${ext}`;
  const put = await storagePut(
    `tenants/${input.tenantId}/shipment-confirm/${safeDoc}`,
    filename,
    Readable.from(buf),
    contentType,
    MAX_IMAGE_BYTES
  );
  return { photo_key: put.key, bytes: put.bytes };
}
