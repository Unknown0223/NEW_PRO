import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import 'ai_chat_logic.dart';
import 'ai_models.dart';

Future<bool> showAiConfirmSheet(BuildContext context, AiAction action) async {
  final result = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (ctx) {
      return SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                action.title.isEmpty ? 'Tasdiqlash' : action.title,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textTitle,
                ),
              ),
              if (action.summary.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text(
                  action.summary,
                  style: const TextStyle(color: AppColors.textSecondary),
                ),
              ],
              if (action.rows.isNotEmpty) ...[
                const SizedBox(height: 12),
                _ConfirmTable(action: action),
              ],
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(ctx, false),
                      child: const Text('Bekor qilish'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FilledButton(
                      onPressed: () => Navigator.pop(ctx, true),
                      child: const Text('Tasdiqlash'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      );
    },
  );
  return result == true;
}

class _ConfirmTable extends StatelessWidget {
  final AiAction action;
  const _ConfirmTable({required this.action});

  @override
  Widget build(BuildContext context) {
    final columns = action.columns.map(aiDisplayColumn).toList();
    if (columns.isEmpty) return const SizedBox.shrink();
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: DataTable(
        columns: [
          for (final col in columns) DataColumn(label: Text(col)),
        ],
        rows: [
          for (final row in action.rows)
            DataRow(
              cells: [
                for (var i = 0; i < columns.length; i++)
                  DataCell(Text(i < row.length ? row[i] : '')),
              ],
            ),
        ],
      ),
    );
  }
}
