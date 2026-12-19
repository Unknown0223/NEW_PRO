import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth/session.dart';
import 'ai_access.dart';

class AiEntryButton extends ConsumerWidget {
  const AiEntryButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionProvider);
    final allowed = aiCanOpenChat(
      role: session.user?.role ?? '',
      permissionKeys: session.permissions.keys,
    );
    if (!allowed) return const SizedBox.shrink();
    return IconButton(
      icon: const Icon(Icons.smart_toy_outlined),
      tooltip: 'AI Yordamchi',
      onPressed: () => context.push('/assistant'),
    );
  }
}
