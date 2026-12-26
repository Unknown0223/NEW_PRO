import type { FastifyReply, FastifyRequest } from "fastify";
import { sendApiError } from "../../lib/api-error";

/** createStaff yuz xatolarini HTTP ga map qiladi. true = javob yuborildi. */
export function replyStaffCreateFaceError(
  reply: FastifyReply,
  request: FastifyRequest,
  msg: string
): boolean {
  if (msg === "FACE_ENROLLMENT_REQUIRED") {
    void sendApiError(
      reply,
      request,
      400,
      "FaceEnrollmentRequired",
      "Без эталонного лица карточку нельзя сохранить."
    );
    return true;
  }
  if (msg === "FACE_NOT_DETECTED" || msg === "FACE_IMAGE_BLANK") {
    void sendApiError(
      reply,
      request,
      400,
      msg,
      "На фото лицо не найдено. Загрузите чёткое селфи."
    );
    return true;
  }
  return false;
}
