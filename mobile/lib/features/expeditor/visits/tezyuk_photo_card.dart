import 'package:flutter/material.dart';

import '../../../core/api/mobile_api.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'expeditor_photo_tiles.dart';
import 'tezyuk_client_detail_sections.dart';

/// Stitch `photoCard` — «Foto otchot» + bugungi rasmlar.
class TezyukPhotoCard extends StatelessWidget {
  final int clientId;
  final List<ClientPhotoReport> photos;
  final bool loading;
  final bool busy;
  final bool visitStarted;
  final VoidCallback onAdd;
  final ValueChanged<ClientPhotoReport> onView;
  final ValueChanged<ClientPhotoReport> onReplace;
  final ValueChanged<ClientPhotoReport> onDelete;

  const TezyukPhotoCard({
    super.key,
    required this.clientId,
    required this.photos,
    required this.loading,
    required this.busy,
    required this.visitStarted,
    required this.onAdd,
    required this.onView,
    required this.onReplace,
    required this.onDelete,
  });

  String get _status {
    if (photos.isNotEmpty) {
      return visitStarted
          ? expeditorLabel(
              'Фотоотчёт сохранён • Теперь отметьте статус',
              'Foto otchot saqlandi • Endi holatni belgilang',
            )
          : expeditorLabel('Фотоотчёт сохранён', 'Foto otchot saqlandi');
    }
    return visitStarted
        ? expeditorLabel(
            'Сфотографируйте витрину магазина',
            'Do\'kon peshtaxtasi rasmini oling',
          )
        : expeditorLabel('Сначала начните визит', 'Avval tashrifni boshlang');
  }

  @override
  Widget build(BuildContext context) {
    final saved = photos.isNotEmpty;
    return TzLockableCard(
      locked: !visitStarted && !saved,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: TzColors.secondaryContainer,
                  borderRadius: BorderRadius.circular(TzRadius.md),
                ),
                child: const Icon(
                  Icons.photo_camera_outlined,
                  size: 22,
                  color: TzColors.secondary,
                ),
              ),
              const SizedBox(width: TzSpace.md),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      expeditorLabel('Фотоотчёт', 'Foto otchot'),
                      style: TzText.titleMd,
                    ),
                    Text(
                      _status,
                      style: TzText.bodySm
                          .copyWith(color: TzColors.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TzSpace.sm),
              _button(saved),
            ],
          ),
          if (loading) ...[
            const SizedBox(height: TzSpace.md),
            const Center(
              child: SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: TzColors.primary,
                ),
              ),
            ),
          ] else if (saved) ...[
            const SizedBox(height: TzSpace.md),
            SizedBox(
              height: 96,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                itemCount: photos.length,
                separatorBuilder: (_, __) => const SizedBox(width: TzSpace.sm),
                itemBuilder: (_, i) {
                  final p = photos[i];
                  return SizedBox(
                    width: 96,
                    child: ExpeditorPhotoTile(
                      clientId: clientId,
                      photo: p,
                      onView: () => onView(p),
                      onReplace: () => onReplace(p),
                      onDelete: () => onDelete(p),
                    ),
                  );
                },
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _button(bool saved) {
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(TzRadius.md),
      side: saved
          ? BorderSide.none
          : const BorderSide(color: TzColors.outlineVariant),
    );
    final fg = saved ? TzColors.onSuccessContainer : TzColors.primary;
    return Material(
      color: saved ? TzColors.successContainer : TzColors.surfaceLowest,
      shape: shape,
      child: InkWell(
        onTap: busy ? null : onAdd,
        customBorder: shape,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: busy
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: TzColors.primary,
                  ),
                )
              : Text(
                  saved
                      ? expeditorLabel('Фото сохранено ✓', 'Foto saqlandi ✓')
                      : expeditorLabel('Сделать фото', 'Foto olish'),
                  style: TzText.labelMd.copyWith(color: fg),
                ),
        ),
      ),
    );
  }
}
