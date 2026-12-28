String aiAskError({int? status, bool network = false}) {
  if (network) return 'Serverga ulanib bo‘lmadi. Qayta urinib ko‘ring.';
  if (status == 401) return 'Sessiya tugagan. Qayta kiring.';
  if (status == 403) return 'Bu savol uchun ruxsat yo‘q.';
  if (status == 429) return 'Juda ko‘p so‘rov. Biroz kuting.';
  if (status == 503) return 'Yordamchi hozir o‘chirilgan.';
  return 'Javob olinmadi. Qayta urinib ko‘ring.';
}

String aiConfirmError({int? status, bool network = false}) {
  if (network) return 'Serverga ulanib bo‘lmadi. Qayta urinib ko‘ring.';
  if (status == 401) return 'Sessiya tugagan. Qayta kiring.';
  if (status == 403) return 'Bu amal uchun ruxsat yo‘q.';
  if (status == 409 || status == 410) {
    return 'Tasdiqlash tokeni ishlatilgan yoki muddati tugagan.';
  }
  return 'Tasdiqlash bajarilmadi. Qaytadan urinib ko‘ring.';
}
