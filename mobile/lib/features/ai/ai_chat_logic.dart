import 'ai_models.dart';

class AiChatTurn {
  final String role;
  final String text;
  final AiAnswer? answer;
  final String? resolved;

  const AiChatTurn({
    required this.role,
    required this.text,
    this.answer,
    this.resolved,
  });

  factory AiChatTurn.user(String text) => AiChatTurn(role: 'user', text: text);

  factory AiChatTurn.assistant({
    required AiAnswer answer,
    String? resolved,
  }) {
    return AiChatTurn(
      role: 'assistant',
      text: aiAnswerFallbackText(answer),
      answer: answer,
      resolved: resolved,
    );
  }

  AiChatTurn copyWith({String? resolved}) {
    return AiChatTurn(
      role: role,
      text: text,
      answer: answer,
      resolved: resolved ?? this.resolved,
    );
  }
}

String aiAnswerFallbackText(AiAnswer answer) {
  return [answer.title, ...answer.summary, ...answer.lines]
      .map((s) => s.trim())
      .where((s) => s.isNotEmpty)
      .join('\n');
}

bool aiConfirmFailed(AiAnswer answer) {
  if (answer.denied.isNotEmpty) return true;
  final title = answer.title.trim();
  return title == 'Xatolik' || title == 'Ruxsat yo‘q' || title == "Ruxsat yo'q";
}

bool aiHasPendingConfirm(List<AiChatTurn> turns) {
  for (final turn in turns) {
    if (turn.role != 'assistant' || turn.answer == null) continue;
    if (turn.resolved != null) continue;
    final answer = turn.answer!;
    if (answer.denied.isNotEmpty) continue;
    if (answer.actions.any((a) => a.kind == 'confirm' && a.token.isNotEmpty)) {
      return true;
    }
  }
  return false;
}

String aiDisplayColumn(String column) {
  final text = column.trim();
  if (text.isEmpty) return text;
  final rawKey = RegExp(r'^[a-z][a-z0-9]*(?:[._][a-z0-9]+)+$');
  final snake = RegExp(r'^[a-z]+(?:_[a-z0-9]+)+$');
  if (rawKey.hasMatch(text) || snake.hasMatch(text)) return 'Ko‘rsatkich';
  return text;
}
