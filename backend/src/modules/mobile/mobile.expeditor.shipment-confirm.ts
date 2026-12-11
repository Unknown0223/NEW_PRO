/**
 * Otgruzka nakladnoyini tasdiqlash — picking → delivering + Face ID/foto.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { updateOrderStatus } from "../orders/domain/order.lifecycle";
import { getMobileExpeditorShipmentDocumentDetail } from "./mobile.expeditor.workflow.reload";

export type ConfirmShipmentDocumentInput = {
  biometric_confirmed?: boolean;
  photo_key?: string | null;
};

export async function confirmMobileExpeditorShipmentDocument(
  tenantId: number,
  expeditorUserId: number,
  documentId: string,
  attestation: ConfirmShipmentDocumentInput = {}
) {
  const detail = await getMobileExpeditorShipmentDocumentDetail(tenantId, expeditorUserId, documentId);
  if (detail.doc_type !== "shipping") throw new Error("BAD_DOC_TYPE");
  if (detail.status !== "waiting_confirmation") throw new Error("ALREADY_CONFIRMED");

  const { loadExpeditorMobileConfig } = await import("./mobile.expeditor.orders.service");
  const cfg = await loadExpeditorMobileConfig(tenantId, expeditorUserId);
  const {
    assertShipmentConfirmAttestation,
    assertShipmentConfirmPhotoKeyOwned,
    normalizeShipmentConfirmPhotoKey
  } = await import("./shipment-confirm-attestation.pure");
  const photoKey = normalizeShipmentConfirmPhotoKey(attestation.photo_key);
  assertShipmentConfirmAttestation({
    fingerprintRequired: cfg.expeditor?.fingerprint_required_for_shipment_confirm === true,
    photoRequired: cfg.expeditor?.photo_required_for_shipment_confirm === true,
    biometricConfirmed: attestation.biometric_confirmed === true,
    photoKey
  });
  assertShipmentConfirmPhotoKeyOwned(tenantId, photoKey);

  const pickingIds = await prisma.order.findMany({
    where: {
      tenant_id: tenantId,
      expeditor_user_id: expeditorUserId,
      id: { in: detail.order_ids },
      status: "picking"
    },
    select: { id: true }
  });

  for (const o of pickingIds) {
    await updateOrderStatus(tenantId, o.id, "delivering", expeditorUserId, "expeditor");
    if (photoKey || attestation.biometric_confirmed === true) {
      await prisma.orderChangeLog.create({
        data: {
          order_id: o.id,
          user_id: expeditorUserId,
          action: "shipment_confirm_attestation",
          payload: {
            biometric_confirmed: attestation.biometric_confirmed === true,
            ...(photoKey ? { photo_key: photoKey } : {})
          } as Prisma.InputJsonValue
        }
      });
    }
  }

  return { id: documentId, confirmed_count: pickingIds.length, photo_key: photoKey };
}
