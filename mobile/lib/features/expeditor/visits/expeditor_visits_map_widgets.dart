import 'package:flutter/material.dart';

import '../../../core/map/route_map_stop.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/ui/agent_ui.dart';
import '../../../core/ui/agent_ui_extended.dart';

class ExpeditorMapStatsBar extends StatelessWidget {
  final int visited;
  final int total;
  final int shown;

  const ExpeditorMapStatsBar({
    super.key,
    required this.visited,
    required this.total,
    required this.shown,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      color: AppColors.surface,
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 14),
      child: Row(
        children: [
          Expanded(child: _statBox('Посещено', '$visited/$total')),
          const SizedBox(width: 10),
          Expanded(child: _statBox('Показано на карте', '$shown/$total')),
        ],
      ),
    );
  }

  Widget _statBox(String label, String value) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: AppColors.background,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label,
                style: AppTypography.caption
                    .copyWith(color: AppColors.textMuted),),
            const SizedBox(height: 4),
            Text(value,
                style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.expeditorAccent,),),
          ],
        ),
      );
}

class ExpeditorMapLocatingChip extends StatelessWidget {
  const ExpeditorMapLocatingChip({super.key});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(20),
      elevation: 2,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 14,
              height: 14,
              child: CircularProgressIndicator(
                  strokeWidth: 2, color: AppColors.expeditorAccent,),
            ),
            const SizedBox(width: 8),
            Text('Геолокация…',
                style: AppTypography.caption
                    .copyWith(color: AppColors.textSecondary),),
          ],
        ),
      ),
    );
  }
}

class ExpeditorMapFab extends StatelessWidget {
  final IconData icon;
  final VoidCallback? onTap;

  const ExpeditorMapFab({super.key, required this.icon, this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surface,
      borderRadius: BorderRadius.circular(10),
      elevation: 2,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: SizedBox(
          width: 44,
          height: 44,
          child: Icon(icon, color: AppColors.expeditorAccent),
        ),
      ),
    );
  }
}

class ExpeditorMapStopSheet extends StatelessWidget {
  final RouteMapStop stop;
  final Map<String, dynamic>? row;
  final VoidCallback? onDetails;
  final Future<void> Function() onRoute;

  const ExpeditorMapStopSheet({
    super.key,
    required this.stop,
    required this.row,
    required this.onDetails,
    required this.onRoute,
  });

  @override
  Widget build(BuildContext context) {
    final reason = row?['visit_reason']?.toString();
    final taskLabel = row?['task_label']?.toString();
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(height: 2),
            const AgentSheetHandle(),
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: AppColors.surfaceVariant,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.storefront_outlined,
                      color: AppColors.textSecondary, size: 22,),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(stop.name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 15, fontWeight: FontWeight.w800,),),
                      const SizedBox(height: 2),
                      Text(
                          'Причина визита:${reason != null && reason.isNotEmpty ? ' $reason' : ''}',
                          style: AppTypography.caption
                              .copyWith(color: AppColors.textMuted),),
                      if (taskLabel != null && taskLabel.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 4,),
                          decoration: BoxDecoration(
                            color: AppColors.expeditorAccent
                                .withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(taskLabel,
                              style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.expeditorAccent,),),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.expeditorAccent,
                      side: const BorderSide(color: AppColors.expeditorAccent),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    onPressed: () => onRoute(),
                    icon: const Icon(Icons.directions, size: 18),
                    label: const Text('Маршрут'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.expeditorAccent,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    onPressed: onDetails,
                    child: const Text('Подробно',
                        style: TextStyle(fontWeight: FontWeight.w700),),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
