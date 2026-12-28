import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import 'ai_chat_controller.dart';
import 'ai_confirm_sheet.dart';
import 'ai_message_widgets.dart';
import 'ai_models.dart';

class AiChatPage extends ConsumerStatefulWidget {
  const AiChatPage({super.key});

  @override
  ConsumerState<AiChatPage> createState() => _AiChatPageState();
}

class _AiChatPageState extends ConsumerState<AiChatPage> {
  final _input = TextEditingController();
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(aiChatControllerProvider.notifier).bootstrap();
    });
  }

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send([String? preset]) async {
    final text = (preset ?? _input.text).trim();
    if (text.isEmpty) return;
    _input.clear();
    await ref.read(aiChatControllerProvider.notifier).ask(text);
    _jumpBottom();
  }

  void _jumpBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scroll.hasClients) return;
      _scroll.animateTo(
        _scroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
      );
    });
  }

  Future<void> _confirm(int index, AiAction action) async {
    final ok = await showAiConfirmSheet(context, action);
    if (!mounted) return;
    if (ok) {
      await ref.read(aiChatControllerProvider.notifier).confirm(index, action);
    }
    _jumpBottom();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(aiChatControllerProvider);
    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        title: const Text('AI Yordamchi'),
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.textTitle,
      ),
      body: Column(
        children: [
          if (!state.chatAllowed && !state.loadingExamples)
            const Expanded(
              child: Center(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'AI Yordamchi uchun ruxsat yo‘q.',
                    textAlign: TextAlign.center,
                  ),
                ),
              ),
            )
          else ...[
            Expanded(child: _thread(state)),
            if (state.error.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: Text(
                  state.error,
                  style: const TextStyle(color: AppColors.error),
                ),
              ),
            if (state.pendingConfirm)
              const Padding(
                padding: EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: Text('Avval yozishni tasdiqlang yoki bekor qiling.'),
              ),
            _composer(state),
          ],
        ],
      ),
    );
  }

  Widget _thread(AiChatState state) {
    if (state.turns.isEmpty) {
      return ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Savolingizni yozing. Masalan: bugungi savdo.',
            style: TextStyle(color: AppColors.textSecondary),
          ),
          const SizedBox(height: 12),
          if (state.loadingExamples) const LinearProgressIndicator(),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final example in state.examples)
                ActionChip(
                  label: Text(example.question),
                  onPressed: state.busy ? null : () => _send(example.question),
                ),
            ],
          ),
        ],
      );
    }
    return ListView.builder(
      controller: _scroll,
      padding: const EdgeInsets.all(16),
      itemCount: state.turns.length + (state.busy ? 1 : 0),
      itemBuilder: (context, index) {
        if (index >= state.turns.length) {
          return const Padding(
            padding: EdgeInsets.symmetric(vertical: 8),
            child: Text('Javob kutilmoqda…'),
          );
        }
        final turn = state.turns[index];
        final action = turn.answer?.actions.isNotEmpty == true
            ? turn.answer!.actions.first
            : null;
        return AiTurnBubble(
          turn: turn,
          busy: state.busy,
          onConfirm: action == null ? null : () => _confirm(index, action),
          onCancel: () =>
              ref.read(aiChatControllerProvider.notifier).cancel(index),
        );
      },
    );
  }

  Widget _composer(AiChatState state) {
    final locked = state.busy || state.pendingConfirm || !state.chatAllowed;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        child: Row(
          children: [
            Expanded(
              child: TextField(
                controller: _input,
                enabled: !locked,
                minLines: 1,
                maxLines: 4,
                textInputAction: TextInputAction.send,
                onSubmitted: locked ? null : (_) => _send(),
                decoration: const InputDecoration(
                  hintText: 'Savol yozing',
                  filled: true,
                  fillColor: AppColors.surface,
                  border: OutlineInputBorder(),
                ),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filled(
              onPressed: locked ? null : _send,
              icon: const Icon(Icons.send),
              tooltip: 'Yuborish',
            ),
          ],
        ),
      ),
    );
  }
}
