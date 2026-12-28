import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/features/ai/ai_access.dart';
import 'package:salesdoc_mobile/features/ai/ai_chat_logic.dart';
import 'package:salesdoc_mobile/features/ai/ai_errors.dart';
import 'package:salesdoc_mobile/features/ai/ai_models.dart';
import 'package:salesdoc_mobile/features/agent/shell/agent_menu_config.dart';
import 'package:salesdoc_mobile/routing/role_guard.dart';

void main() {
  group('aiCanOpenChat', () {
    test('agent with chat permission can open', () {
      expect(
        aiCanOpenChat(role: 'agent', permissionKeys: {'assistant.chat.view'}),
        isTrue,
      );
    });

    test('supervisor with chat permission can open', () {
      expect(
        aiCanOpenChat(
          role: 'supervisor',
          permissionKeys: {'assistant.chat.view'},
        ),
        isTrue,
      );
    });

    test('agent without chat permission cannot open', () {
      expect(
        aiCanOpenChat(role: 'agent', permissionKeys: {'orders.zakaz.view'}),
        isFalse,
      );
    });

    test('expeditor cannot open even with chat permission', () {
      expect(
        aiCanOpenChat(
          role: 'expeditor',
          permissionKeys: {'assistant.chat.view'},
        ),
        isFalse,
      );
    });
  });

  group('role guard /assistant', () {
    test('agent and supervisor may open assistant', () {
      expect(roleGuardLocation('agent', '/assistant'), isNull);
      expect(roleGuardLocation('supervisor', '/assistant'), isNull);
    });

    test('expeditor and cashier cannot open assistant', () {
      expect(roleGuardLocation('expeditor', '/assistant'), '/home');
      expect(roleGuardLocation('cashier', '/assistant'), '/home');
    });
  });

  group('agent menu', () {
    test('drawer lists AI Yordamchi', () {
      final labels = agentMenuItems(null).map((e) => e.label).toList();
      expect(labels, contains('AI Yordamchi'));
      final item =
          agentMenuItems(null).firstWhere((e) => e.route == '/assistant');
      expect(item.soon, isFalse);
    });
  });

  group('parseAiAnswer', () {
    test('reads title summary table and confirm action', () {
      final answer = parseAiAnswer({
        'title': 'Savdo',
        'intent': 'sales.summary',
        'summary': ['Umumiy: 10'],
        'lines': <String>[],
        'groups': [
          {
            'title': 'Savdo',
            'summary': '1 kun',
            'columns': ['Sana', 'Summa'],
            'rows': [
              ['19.12', '10'],
            ],
          },
        ],
        'actions': [
          {
            'kind': 'confirm',
            'tool': 'write.set_price',
            'token': 'tok-1',
            'title': 'Narx',
            'summary': 'Eski → yangi',
            'columns': ['SKU', 'Narx'],
            'rows': [
              ['A', '150000'],
            ],
            'expiresAt': '2026-12-19T12:00:00.000Z',
          },
        ],
        'denied': [
          {'tool': 'finance.pnl', 'reason': 'Ruxsat yo‘q'},
        ],
      });
      expect(answer.title, 'Savdo');
      expect(answer.summary, ['Umumiy: 10']);
      expect(answer.groups, hasLength(1));
      expect(answer.groups.first.rows.first, ['19.12', '10']);
      expect(answer.actions, hasLength(1));
      expect(answer.actions.first.token, 'tok-1');
      expect(answer.denied.first.reason, 'Ruxsat yo‘q');
    });

    test('empty payload still yields empty lists', () {
      final answer = parseAiAnswer(<String, dynamic>{});
      expect(answer.title, '');
      expect(answer.summary, isEmpty);
      expect(answer.actions, isEmpty);
    });
  });

  group('parseAiExamples', () {
    test('reads question and hint', () {
      final rows = parseAiExamples({
        'examples': [
          {'question': 'Bugungi savdo', 'hint': 'Savdo'},
        ],
      });
      expect(rows, hasLength(1));
      expect(rows.first.question, 'Bugungi savdo');
      expect(rows.first.hint, 'Savdo');
    });
  });

  group('chat logic', () {
    test('pending confirm blocks a new question', () {
      final pending = parseAiAnswer({
        'title': 'Preview',
        'actions': [
          {
            'kind': 'confirm',
            'tool': 'write.set_price',
            'token': 't',
            'title': 'Narx',
            'summary': 'x',
            'columns': <String>[],
            'rows': <List<String>>[],
            'expiresAt': '',
          },
        ],
      });
      expect(
        aiHasPendingConfirm([
          AiChatTurn.assistant(answer: pending),
        ]),
        isTrue,
      );
      expect(
        aiHasPendingConfirm([
          AiChatTurn.assistant(answer: pending, resolved: 'done'),
        ]),
        isFalse,
      );
    });

    test('denied preview is not pending confirm', () {
      final denied = parseAiAnswer({
        'title': 'Ruxsat yo‘q',
        'actions': [
          {
            'kind': 'confirm',
            'tool': 'write.set_price',
            'token': 't',
            'title': 'Narx',
            'summary': 'x',
            'columns': <String>[],
            'rows': <List<String>>[],
            'expiresAt': '',
          },
        ],
        'denied': [
          {'tool': 'write.set_price', 'reason': 'Ruxsat yo‘q'},
        ],
      });
      expect(
        aiHasPendingConfirm([AiChatTurn.assistant(answer: denied)]),
        isFalse,
      );
    });

    test('confirm error title is treated as failed', () {
      expect(aiConfirmFailed(parseAiAnswer({'title': 'Xatolik'})), isTrue);
      expect(aiConfirmFailed(parseAiAnswer({'title': 'Bajarildi'})), isFalse);
    });

    test('fallback text joins title summary and lines', () {
      final text = aiAnswerFallbackText(
        parseAiAnswer({
          'title': 'Savdo',
          'summary': ['10 so‘m'],
          'lines': ['ok'],
        }),
      );
      expect(text, contains('Savdo'));
      expect(text, contains('10 so‘m'));
    });
  });

  group('errors', () {
    test('ask errors are Uzbek', () {
      expect(aiAskError(network: true), contains('Serverga ulanib'));
      expect(aiAskError(status: 401), contains('Sessiya'));
      expect(aiAskError(status: 403), contains('ruxsat'));
      expect(aiAskError(status: 429), contains('ko‘p so‘rov'));
      expect(aiAskError(status: 503), contains('o‘chirilgan'));
    });

    test('confirm errors are Uzbek', () {
      expect(aiConfirmError(status: 409), contains('token'));
      expect(aiConfirmError(status: 410), contains('token'));
      expect(aiConfirmError(network: true), contains('Serverga ulanib'));
    });
  });
}
