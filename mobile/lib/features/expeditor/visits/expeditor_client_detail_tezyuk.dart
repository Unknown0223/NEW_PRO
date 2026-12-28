import 'package:flutter/material.dart';

import '../../../core/ui/client_photo_thumb.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'tezyuk_client_detail_sections.dart';
import 'tezyuk_client_steps.dart';
import 'tezyuk_visits_chrome.dart';

/// Stitch `mijoz_va_vizit_tafsiloti` — mijoz / vizit kartasi.
class ExpeditorClientDetailTezyukView extends StatelessWidget {
  final String name;
  final String? address;
  final String? photoUrl;
  final String? rowStatus;
  final bool readOnly;
  final bool started;
  final bool starting;
  final String elapsed;
  final double balance;
  final int stepIndex;
  final VoidCallback onCall;
  final VoidCallback onLocation;
  final VoidCallback onStart;
  final VoidCallback onFinish;
  final VoidCallback onCancel;
  final Widget photoSection;
  final Widget? orderCard;

  const ExpeditorClientDetailTezyukView({
    super.key,
    required this.name,
    required this.address,
    required this.photoUrl,
    required this.rowStatus,
    required this.readOnly,
    required this.started,
    required this.starting,
    required this.elapsed,
    required this.balance,
    required this.stepIndex,
    required this.onCall,
    required this.onLocation,
    required this.onStart,
    required this.onFinish,
    required this.onCancel,
    required this.photoSection,
    required this.orderCard,
  });

  Widget _sessionPill() {
    if (readOnly) {
      final s = (rowStatus ?? '').toLowerCase();
      final returned = s == 'returned';
      return TzStatusPill(
        text: s == 'delivered'
            ? expeditorLabel('Доставлено', 'Yetkazildi')
            : returned
                ? expeditorLabel('Возвращено', 'Qaytarildi')
                : expeditorLabel('Завершено', 'Yakunlandi'),
        background: returned ? TzColors.errorContainer : TzColors.successContainer,
        foreground:
            returned ? TzColors.onErrorContainer : TzColors.onSuccessContainer,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      );
    }
    return started
        ? TzStatusPill(
            text: expeditorLabel('Сеанс активен', 'Seans faol'),
            background: TzColors.successContainer,
            foreground: TzColors.onSuccessContainer,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          )
        : TzStatusPill(
            text: expeditorLabel('Ожидает', 'Kutilmoqda'),
            background: TzColors.warningContainer,
            foreground: TzColors.onWarningContainer,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          );
  }

  @override
  Widget build(BuildContext context) {
    final addr = address?.trim() ?? '';
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: TzPageHeader(
        leading: TzIconBox(
          icon: Icons.arrow_back,
          tooltip: expeditorLabel('Назад', 'Orqaga'),
          onTap: () => Navigator.of(context).maybePop(),
        ),
        thumb: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(TzRadius.md),
            border: Border.all(color: TzColors.outlineVariant),
          ),
          child: ClientPhotoThumb(
            source: photoUrl,
            size: 42,
            radius: TzRadius.md - 1,
          ),
        ),
        title: name,
        subtitle: addr.isEmpty ? null : tzHeaderSubtitle(addr),
        trailing: _sessionPill(),
      ),
      body: ListView(
        padding: const EdgeInsets.all(TzSpace.page),
        children: [
          TezyukClientSteps(activeIndex: stepIndex),
          const SizedBox(height: TzSpace.lg),
          TzClientSessionCard(
            balance: balance,
            onCall: onCall,
            onLocation: onLocation,
            readOnly: readOnly,
            started: started,
            starting: starting,
            elapsed: elapsed,
            onStart: onStart,
          ),
          const SizedBox(height: TzSpace.lg),
          photoSection,
          if (orderCard != null) ...[
            const SizedBox(height: TzSpace.lg),
            orderCard!,
          ],
        ],
      ),
      bottomNavigationBar: readOnly
          ? null
          : TzVisitFinishBar(
              started: started,
              onFinish: onFinish,
              onCancel: onCancel,
            ),
    );
  }
}
