/// Mobil AI chat: faqat agent va supervayzer, `assistant.chat.view` bilan.
const aiAssistantChatPermission = 'assistant.chat.view';

bool aiCanOpenChat({
  required String role,
  required Set<String> permissionKeys,
}) {
  if (role != 'agent' && role != 'supervisor') return false;
  return permissionKeys.contains(aiAssistantChatPermission);
}
