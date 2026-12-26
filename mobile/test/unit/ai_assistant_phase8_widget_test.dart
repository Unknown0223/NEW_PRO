import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/ai/ai_chat_logic.dart';
import 'package:salesdoc_mobile/features/ai/ai_confirm_sheet.dart';
import 'package:salesdoc_mobile/features/ai/ai_message_widgets.dart';
import 'package:salesdoc_mobile/features/ai/ai_models.dart';

void main() {
  testWidgets('write preview shows confirm sheet actions', (tester) async {
    const action = AiAction(
      kind: 'confirm',
      tool: 'write.set_price',
      token: 'tok',
      title: 'Narxni o‘zgartirish',
      summary: 'Eski narx → yangi narx',
      columns: ['Maydon', 'Qiymat'],
      rows: [
        ['Narx', '150000'],
      ],
      expiresAt: '',
    );

    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => showAiConfirmSheet(context, action),
              child: const Text('Ochish'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('Ochish'));
    await tester.pumpAndSettle();

    expect(find.text('Narxni o‘zgartirish'), findsOneWidget);
    expect(find.text('Eski narx → yangi narx'), findsOneWidget);
    expect(find.text('Tasdiqlash'), findsOneWidget);
    expect(find.text('Bekor qilish'), findsOneWidget);
  });

  testWidgets('assistant preview bubble offers confirm', (tester) async {
    final answer = parseAiAnswer({
      'title': 'Preview',
      'summary': ['Narx o‘zgaradi'],
      'actions': [
        {
          'kind': 'confirm',
          'tool': 'write.set_price',
          'token': 'tok',
          'title': 'Narx',
          'summary': 'x',
          'columns': <String>[],
          'rows': <List<String>>[],
          'expiresAt': '',
        },
      ],
    });

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AiTurnBubble(
            turn: AiChatTurn.assistant(answer: answer),
            busy: false,
            onConfirm: () {},
            onCancel: () {},
          ),
        ),
      ),
    );

    expect(find.text('Preview'), findsOneWidget);
    expect(find.text('Tasdiqlash'), findsOneWidget);
    expect(find.text('Bekor qilish'), findsOneWidget);
  });
}
