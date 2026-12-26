import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/ai_api.dart';
import '../../core/api/api_exceptions.dart';
import '../../core/auth/session.dart';
import 'ai_access.dart';
import 'ai_chat_logic.dart';
import 'ai_errors.dart';
import 'ai_models.dart';

class AiChatState {
  final List<AiChatTurn> turns;
  final List<AiExample> examples;
  final bool busy;
  final bool loadingExamples;
  final String error;
  final bool chatAllowed;

  const AiChatState({
    this.turns = const [],
    this.examples = const [],
    this.busy = false,
    this.loadingExamples = true,
    this.error = '',
    this.chatAllowed = false,
  });

  bool get pendingConfirm => aiHasPendingConfirm(turns);

  AiChatState copyWith({
    List<AiChatTurn>? turns,
    List<AiExample>? examples,
    bool? busy,
    bool? loadingExamples,
    String? error,
    bool? chatAllowed,
  }) {
    return AiChatState(
      turns: turns ?? this.turns,
      examples: examples ?? this.examples,
      busy: busy ?? this.busy,
      loadingExamples: loadingExamples ?? this.loadingExamples,
      error: error ?? this.error,
      chatAllowed: chatAllowed ?? this.chatAllowed,
    );
  }
}

class AiChatController extends StateNotifier<AiChatState> {
  AiChatController(this._ref) : super(const AiChatState());

  final Ref _ref;

  String? get _slug => _ref.read(sessionProvider).tenantSlug;

  bool get _localAllowed {
    final session = _ref.read(sessionProvider);
    return aiCanOpenChat(
      role: session.user?.role ?? '',
      permissionKeys: session.permissions.keys,
    );
  }

  Future<void> bootstrap() async {
    final slug = _slug;
    if (slug == null || slug.isEmpty) {
      state = state.copyWith(
        chatAllowed: false,
        loadingExamples: false,
        error: 'Kompaniya kodi yo‘q.',
      );
      return;
    }
    if (!_localAllowed) {
      state = state.copyWith(chatAllowed: false, loadingExamples: false);
      return;
    }
    state = state.copyWith(loadingExamples: true, error: '', chatAllowed: true);
    try {
      final api = _ref.read(aiApiProvider);
      final allowed = await api.chatAllowed(slug);
      if (!allowed) {
        state = state.copyWith(
          chatAllowed: false,
          loadingExamples: false,
          examples: const [],
        );
        return;
      }
      final examples = await api.examples(slug);
      state = state.copyWith(
        chatAllowed: true,
        loadingExamples: false,
        examples: examples,
      );
    } on ApiException catch (e) {
      state = state.copyWith(
        loadingExamples: false,
        error: aiAskError(
          status: e.statusCode,
          network: e is NetworkException,
        ),
      );
    } catch (_) {
      state = state.copyWith(
        loadingExamples: false,
        error: aiAskError(),
      );
    }
  }

  Future<void> ask(String raw) async {
    final text = raw.trim();
    final slug = _slug;
    if (text.isEmpty || slug == null || state.busy || state.pendingConfirm) {
      return;
    }
    if (!state.chatAllowed) return;
    state = state.copyWith(
      busy: true,
      error: '',
      turns: [...state.turns, AiChatTurn.user(text)],
    );
    try {
      final answer = await _ref.read(aiApiProvider).ask(slug, text);
      state = state.copyWith(
        busy: false,
        turns: [...state.turns, AiChatTurn.assistant(answer: answer)],
      );
    } on ApiException catch (e) {
      state = state.copyWith(
        busy: false,
        error: aiAskError(
          status: e.statusCode,
          network: e is NetworkException,
        ),
      );
    } catch (_) {
      state = state.copyWith(busy: false, error: aiAskError());
    }
  }

  Future<void> confirm(int index, AiAction action) async {
    final slug = _slug;
    if (slug == null || state.busy) return;
    if (index < 0 || index >= state.turns.length) return;
    state = state.copyWith(busy: true, error: '');
    try {
      final answer = await _ref.read(aiApiProvider).confirm(slug, action.token);
      final failed = aiConfirmFailed(answer);
      final turns = [...state.turns];
      turns[index] = turns[index].copyWith(resolved: failed ? null : 'done');
      if (!failed) {
        turns.add(AiChatTurn.assistant(answer: answer));
      }
      state = state.copyWith(
        busy: false,
        turns: turns,
        error: failed ? aiAnswerErrorText(answer) : '',
      );
    } on ApiException catch (e) {
      state = state.copyWith(
        busy: false,
        error: aiConfirmError(
          status: e.statusCode,
          network: e is NetworkException,
        ),
      );
    } catch (_) {
      state = state.copyWith(busy: false, error: aiConfirmError());
    }
  }

  void cancel(int index) {
    if (index < 0 || index >= state.turns.length) return;
    final turns = [...state.turns];
    turns[index] = turns[index].copyWith(resolved: 'cancelled');
    state = state.copyWith(turns: turns, error: '');
  }
}

String aiAnswerErrorText(AiAnswer answer) {
  final text = aiAnswerFallbackText(answer);
  return text.isEmpty
      ? 'Tasdiqlash bajarilmadi. Qaytadan urinib ko‘ring.'
      : text;
}

final aiChatControllerProvider =
    StateNotifierProvider.autoDispose<AiChatController, AiChatState>((ref) {
  return AiChatController(ref);
});
