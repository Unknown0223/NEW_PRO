import 'package:flutter/material.dart';

import '../theme/generated/salec_tokens.dart';
import 'salec_button.dart';

enum SalecStateKind { loading, empty, error, forbidden }

/// Shared loading / empty / error / forbidden presentation (ACL unchanged).
class SalecStateView extends StatelessWidget {
  const SalecStateView._({
    required this.kind,
    this.title,
    this.description,
    this.actionLabel,
    this.onAction,
  });

  const SalecStateView.loading({String? title})
      : this._(kind: SalecStateKind.loading, title: title);

  const SalecStateView.empty({
    String title = 'Нет данных',
    String? description,
    String? actionLabel,
    VoidCallback? onAction,
  }) : this._(
          kind: SalecStateKind.empty,
          title: title,
          description: description,
          actionLabel: actionLabel,
          onAction: onAction,
        );

  const SalecStateView.error({
    String title = 'Не удалось загрузить',
    String? description,
    String? actionLabel,
    VoidCallback? onAction,
  }) : this._(
          kind: SalecStateKind.error,
          title: title,
          description: description,
          actionLabel: actionLabel,
          onAction: onAction,
        );

  const SalecStateView.forbidden({
    String title = 'Нет доступа',
    String description =
        'У вас нет прав для просмотра этого раздела. Обратитесь к администратору, если доступ нужен.',
    String? actionLabel,
    VoidCallback? onAction,
  }) : this._(
          kind: SalecStateKind.forbidden,
          title: title,
          description: description,
          actionLabel: actionLabel,
          onAction: onAction,
        );

  final SalecStateKind kind;
  final String? title;
  final String? description;
  final String? actionLabel;
  final VoidCallback? onAction;

  Key get _key {
    switch (kind) {
      case SalecStateKind.loading:
        return const ValueKey('salec-state-loading');
      case SalecStateKind.empty:
        return const ValueKey('salec-state-empty');
      case SalecStateKind.error:
        return const ValueKey('salec-state-error');
      case SalecStateKind.forbidden:
        return const ValueKey('salec-state-forbidden');
    }
  }

  @override
  Widget build(BuildContext context) {
    if (kind == SalecStateKind.loading) {
      return KeyedSubtree(
        key: _key,
        child: const Center(
          child: CircularProgressIndicator(color: SalecTokens.actionPrimary),
        ),
      );
    }

    return KeyedSubtree(
      key: _key,
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (title != null)
              Text(
                title!,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: SalecTokens.textPrimary,
                ),
              ),
            if (description != null) ...[
              const SizedBox(height: 8),
              Text(
                description!,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 14,
                  color: SalecTokens.textSecondary,
                ),
              ),
            ],
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: 16),
              SalecButton(onPressed: onAction, child: Text(actionLabel!)),
            ],
          ],
        ),
      ),
    );
  }
}
