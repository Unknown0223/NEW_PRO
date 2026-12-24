import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/mobile_api.dart';
import '../../../core/auth/session.dart';
import '../../../core/config/app_product.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/ui/agent_ui.dart';
import '../../agent/clients/client_photo_report_flow.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import 'expeditor_photo_flow.dart';
import 'expeditor_photo_tiles.dart';
import 'tezyuk_photo_card.dart';

/// Ekspeditor — mijoz fotohisoboti (agentnikidek). Vizit kartasi ichida
/// gorizontal karusel: rasm olish (kamera), ko'rish, almashtirish, o'chirish.
class ExpeditorPhotoSection extends ConsumerStatefulWidget {
  final int clientId;
  final bool visitStarted;
  final ValueChanged<int>? onTodayCountChanged;

  const ExpeditorPhotoSection({
    super.key,
    required this.clientId,
    this.visitStarted = false,
    this.onTodayCountChanged,
  });

  @override
  ConsumerState<ExpeditorPhotoSection> createState() =>
      _ExpeditorPhotoSectionState();
}

class _ExpeditorPhotoSectionState extends ConsumerState<ExpeditorPhotoSection> {
  List<ClientPhotoReport> _photos = const [];
  bool _loading = true;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    try {
      final rows =
          await ref.read(mobileApiProvider).getClientPhotoReports(slug, widget.clientId);
      if (mounted) {
        setState(() => _photos = rows);
        widget.onTodayCountChanged?.call(rows.where(_isToday).length);
      }
    } catch (_) {
      // jim — bo'sh holatda ko'rinadi
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _toast(String msg, {Color color = AppColors.warning}) {
    if (!mounted) return;
    showAgentToast(context, msg, accentColor: color);
  }

  Future<void> _add() async {
    if (_busy) return;
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    setState(() => _busy = true);
    try {
      final res = await captureAndUploadExpeditorPhoto(
        context: context,
        ref: ref,
        slug: slug,
        clientId: widget.clientId,
      );
      if (res != null) {
        _toast(
          expeditorLabel('Фото добавлено', 'Foto qo\'shildi'),
          color: AppColors.success,
        );
        await _load();
      }
    } catch (e) {
      _toast(expeditorLabel('Ошибка: $e', 'Xatolik: $e'), color: AppColors.error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _replace(ClientPhotoReport photo) async {
    if (_busy) return;
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    setState(() => _busy = true);
    try {
      final res = await replaceExpeditorPhoto(
        context: context,
        ref: ref,
        slug: slug,
        clientId: widget.clientId,
        existing: photo,
      );
      if (res != null) {
        _toast(
          expeditorLabel('Фото заменено', 'Foto almashtirildi'),
          color: AppColors.success,
        );
        await _load();
      }
    } catch (e) {
      _toast(expeditorLabel('Ошибка: $e', 'Xatolik: $e'), color: AppColors.error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete(ClientPhotoReport photo) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(expeditorLabel('Удалить фото?', 'Foto o\'chirilsinmi?')),
        content: Text(
          expeditorLabel(
            'Это действие нельзя отменить.',
            'Bu amalni bekor qilib bo\'lmaydi.',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(expeditorLabel('Отмена', 'Bekor qilish')),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: TextButton.styleFrom(foregroundColor: AppColors.error),
            child: Text(expeditorLabel('Удалить', 'O\'chirish')),
          ),
        ],
      ),
    );
    if (ok != true) return;
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) return;
    try {
      await ref
          .read(mobileApiProvider)
          .deleteClientPhotoReport(slug, widget.clientId, photo.id);
      _toast(
        expeditorLabel('Фото удалено', 'Foto o\'chirildi'),
        color: AppColors.success,
      );
      await _load();
    } catch (e) {
      _toast(expeditorLabel('Ошибка: $e', 'Xatolik: $e'), color: AppColors.error);
    }
  }

  void _view(ClientPhotoReport photo) {
    showDialog<void>(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.92),
      builder: (_) =>
          ExpeditorPhotoFullscreen(clientId: widget.clientId, photo: photo),
    );
  }

  /// Foto faqat olingan ish kuni (work region) da ko'rinadi.
  bool _isToday(ClientPhotoReport p) {
    return photoReportsForToday([p]).isNotEmpty;
  }

  @override
  Widget build(BuildContext context) {
    if (useTezyukExpeditorUi) {
      return TezyukPhotoCard(
        clientId: widget.clientId,
        photos: _photos.where(_isToday).toList(growable: false),
        loading: _loading,
        busy: _busy,
        visitStarted: widget.visitStarted,
        onAdd: _add,
        onView: _view,
        onReplace: _replace,
        onDelete: _delete,
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(Icons.photo_camera_outlined,
                size: 18, color: AppColors.expeditorAccent,),
            const SizedBox(width: 6),
            Text(expeditorLabel('Фотоотчёт', 'Foto otchot'),
                style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.expeditorAccent,),),
            const Spacer(),
            if (_busy)
              const SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                    strokeWidth: 2, color: AppColors.expeditorAccent,),
              ),
          ],
        ),
        const SizedBox(height: 6),
        Container(height: 2, width: 64, color: AppColors.expeditorAccent),
        const SizedBox(height: 10),
        if (_loading)
          const SizedBox(
            height: 60,
            child: Center(
                child: CircularProgressIndicator(
                    color: AppColors.expeditorAccent,),),
          )
        else
          SizedBox(
            height: 200,
            child: Builder(
              builder: (context) {
                final visiblePhotos =
                    _photos.where(_isToday).toList(growable: false);
                return ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: visiblePhotos.length + 1,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (context, index) {
                    if (index == visiblePhotos.length) return _addTile();
                    final p = visiblePhotos[index];
                    return SizedBox(
                      width: 150,
                      child: ExpeditorPhotoTile(
                        clientId: widget.clientId,
                        photo: p,
                        onView: () => _view(p),
                        onReplace: () => _replace(p),
                        onDelete: () => _delete(p),
                      ),
                    );
                  },
                );
              },
            ),
          ),
      ],
    );
  }

  Widget _addTile() {
    return SizedBox(
      width: 120,
      child: Material(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(12),
        child: InkWell(
          onTap: _busy ? null : _add,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.expeditorAccent),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.add_a_photo_outlined,
                    size: 28, color: AppColors.expeditorAccent,),
                const SizedBox(height: 8),
                Text(
                    _photos.isEmpty
                        ? expeditorLabel('Добавить', 'Qo\'shish')
                        : expeditorLabel('Ещё фото', 'Yana foto'),
                    style: AppTypography.bodySmall.copyWith(
                        color: AppColors.expeditorAccent,
                        fontWeight: FontWeight.w700,),),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
