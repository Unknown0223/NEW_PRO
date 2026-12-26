import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import 'ai_chat_logic.dart';
import 'ai_models.dart';

class AiTurnBubble extends StatelessWidget {
  final AiChatTurn turn;
  final bool busy;
  final VoidCallback? onConfirm;
  final VoidCallback? onCancel;

  const AiTurnBubble({
    super.key,
    required this.turn,
    required this.busy,
    this.onConfirm,
    this.onCancel,
  });

  @override
  Widget build(BuildContext context) {
    final mine = turn.role == 'user';
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width * 0.92,
        ),
        child: Container(
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: mine ? AppColors.primarySoft : AppColors.surface,
            borderRadius: BorderRadius.circular(14),
          ),
          child: mine
              ? Text(
                  turn.text,
                  style: const TextStyle(color: AppColors.textPrimary),
                )
              : _AssistantBody(
                  turn: turn,
                  busy: busy,
                  onConfirm: onConfirm,
                  onCancel: onCancel,
                ),
        ),
      ),
    );
  }
}

class _AssistantBody extends StatelessWidget {
  final AiChatTurn turn;
  final bool busy;
  final VoidCallback? onConfirm;
  final VoidCallback? onCancel;

  const _AssistantBody({
    required this.turn,
    required this.busy,
    this.onConfirm,
    this.onCancel,
  });

  @override
  Widget build(BuildContext context) {
    final answer = turn.answer;
    if (answer == null) {
      return Text(turn.text);
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (answer.title.isNotEmpty)
          Text(
            answer.title,
            style: const TextStyle(
              fontWeight: FontWeight.w800,
              color: AppColors.textTitle,
            ),
          ),
        for (final line in [...answer.summary, ...answer.lines])
          if (line.trim().isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Text(line),
            ),
        for (final group in answer.groups) _GroupTable(table: group),
        for (final denied in answer.denied)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text(
              denied.reason.isEmpty ? 'Ruxsat yo‘q' : denied.reason,
              style: const TextStyle(color: AppColors.error),
            ),
          ),
        if (answer.actions.isNotEmpty &&
            answer.denied.isEmpty &&
            turn.resolved == null)
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: Wrap(
              spacing: 8,
              children: [
                FilledButton(
                  onPressed: busy ? null : onConfirm,
                  child: const Text('Tasdiqlash'),
                ),
                OutlinedButton(
                  onPressed: busy ? null : onCancel,
                  child: const Text('Bekor qilish'),
                ),
              ],
            ),
          ),
        if (turn.resolved == 'done')
          const Padding(
            padding: EdgeInsets.only(top: 8),
            child: Text('Tasdiqlandi'),
          ),
        if (turn.resolved == 'cancelled')
          const Padding(
            padding: EdgeInsets.only(top: 8),
            child: Text('Bekor qilindi'),
          ),
      ],
    );
  }
}

class _GroupTable extends StatelessWidget {
  final AiTable table;
  const _GroupTable({required this.table});

  @override
  Widget build(BuildContext context) {
    if (table.rows.isEmpty) {
      final name = table.title.trim().isEmpty ? 'Jadval' : table.title.trim();
      return Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Text('«$name» bo‘yicha yozuv topilmadi.'),
      );
    }
    final columns = table.columns.map(aiDisplayColumn).toList();
    if (columns.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Text(table.summary.isEmpty ? table.title : table.summary),
      );
    }
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: DataTable(
          columns: [
            for (final col in columns) DataColumn(label: Text(col)),
          ],
          rows: [
            for (final row in table.rows)
              DataRow(
                cells: [
                  for (var i = 0; i < columns.length; i++)
                    DataCell(Text(i < row.length ? row[i] : '')),
                ],
              ),
          ],
        ),
      ),
    );
  }
}
