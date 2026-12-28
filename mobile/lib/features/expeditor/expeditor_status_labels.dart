import 'shared/tezyuk_expeditor_chrome.dart';

/// Ekspeditor buyurtma holati — foydalanuvchiga ko'rinadigan matn.
String expeditorStatusLabel(String status) {
  switch (status.trim().toLowerCase()) {
    case 'new':
      return expeditorLabel('Новый', 'Yangi');
    case 'confirmed':
      return expeditorLabel('Подтверждён', 'Tasdiqlangan');
    case 'picking':
      return expeditorLabel('Комплектация', 'Yig\'ilmoqda');
    case 'delivering':
      return expeditorLabel('В доставке', 'Yetkazilmoqda');
    case 'delivered':
      return expeditorLabel('Доставлено', 'Yetkazildi');
    case 'returned':
      return expeditorLabel('Возврат', 'Qaytarildi');
    case 'cancelled':
      return expeditorLabel('Отменён', 'Bekor qilindi');
    default:
      return status;
  }
}

String expeditorReturnReasonLabel(String code) {
  switch (code) {
    case 'defective':
      return expeditorLabel('Брак', 'Nuqsonli mahsulot');
    case 'wrong':
      return expeditorLabel('Неверный товар', 'Noto\'g\'ri mahsulot');
    case 'excess':
      return expeditorLabel('Излишек', 'Ortiqcha');
    case 'other':
      return expeditorLabel('Другое', 'Boshqa');
    default:
      return code;
  }
}

/// To'lov arizasi holati (web tasdiqlashdan oldin/ keyin).
String expeditorPaymentWorkflowLabel(String status) {
  switch (status.trim().toLowerCase()) {
    case 'pending_confirmation':
      return expeditorLabel('Ожидает подтверждения', 'Tasdiqlanmoqda');
    case 'confirmed':
      return expeditorLabel('Подтверждено', 'Tasdiqlandi');
    case 'rejected':
      return expeditorLabel('Отклонено', 'Rad etildi');
    case 'deleted':
      return expeditorLabel('Отменено', 'Bekor qilindi');
    default:
      return status;
  }
}

bool expeditorPaymentIsPending(String status) =>
    status.trim().toLowerCase() == 'pending_confirmation';
