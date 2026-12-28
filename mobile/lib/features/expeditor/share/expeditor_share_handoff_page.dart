import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:permission_handler/permission_handler.dart';

import '../../../core/api/expeditor_share_api.dart';
import '../../../core/auth/app_lock.dart';
import '../../../core/auth/session.dart';
import '../../../core/camera/photo_service.dart'
    show PhotoCaptureException, photoServiceProvider;
import '../shared/tezyuk_expeditor_chrome.dart';
import '../shared/tezyuk_stitch.dart';
import 'share_models.dart';
import 'share_stitch_widgets.dart';

/// Stitch `ulashish_yuk_topshirish_va_foto`.
class ExpeditorShareHandoffPage extends ConsumerStatefulWidget {
  final int requestId;
  const ExpeditorShareHandoffPage({super.key, required this.requestId});

  @override
  ConsumerState<ExpeditorShareHandoffPage> createState() =>
      _ExpeditorShareHandoffPageState();
}

class _ExpeditorShareHandoffPageState
    extends ConsumerState<ExpeditorShareHandoffPage> {
  static const _maxMeters = 150.0;

  bool _busy = false;
  String? _error;
  String? _photoKey;
  ShareDetail? _detail;
  Position? _pos;
  bool _gpsFailed = false;
  bool _locationMismatch = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadDetail();
      _locate();
    });
  }

  Future<void> _loadDetail() async {
    try {
      final d = await loadShareDetail(ref, widget.requestId);
      if (mounted) setState(() => _detail = d);
    } catch (_) {}
  }

  Future<void> _locate() async {
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      final pos = await Geolocator.getCurrentPosition();
      if (mounted) setState(() => _pos = pos);
    } catch (_) {
      if (mounted) setState(() => _gpsFailed = true);
    }
  }

  String get _myParty =>
      (_detail?.isReceiver ?? false) ? 'receiver' : 'sender';
  String get _otherParty => _myParty == 'sender' ? 'receiver' : 'sender';

  Future<void> _capturePhoto() async {
    setState(() {
      _error = null;
      _busy = true;
    });
    try {
      final cam = await Permission.camera.request();
      if (!cam.isGranted) {
        setState(() => _error = expeditorLabel('Нужен доступ к камере', 'Kamera ruxsati kerak'));
        return;
      }
      final photo = await withAppLockSuppressed(
        ref,
        () => ref.read(photoServiceProvider).takePhoto(),
      );
      if (photo == null) return;
      final bytes = await File(photo.filePath).readAsBytes();
      final slug = ref.read(sessionProvider).tenantSlug ?? '';
      final b64 = base64Encode(bytes);
      final key = await ref.read(expeditorShareApiProvider).uploadHandoffPhoto(
            slug,
            widget.requestId,
            imageBase64: b64,
          );
      setState(() => _photoKey = key);
    } on PhotoCaptureException catch (e) {
      setState(() => _error = e.message);
    } catch (e) {
      setState(() => _error = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submit() async {
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    final photo = _photoKey;
    if (photo == null || photo.isEmpty) {
      setState(() => _error = expeditorLabel(
            'Сначала сделайте фото камерой',
            'Avval kamera orqali foto oling',
          ),);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
      _locationMismatch = false;
    });
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      final pos = await Geolocator.getCurrentPosition();
      if (mounted) setState(() => _pos = pos);
      await ref.read(expeditorShareApiProvider).handoff(
            slug,
            widget.requestId,
            lat: pos.latitude,
            lng: pos.longitude,
            photoKey: photo,
          );
      if (!mounted) return;
      context.go('/exp-share/${widget.requestId}');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _locationMismatch = '$e'.contains('SHARE_NOT_SAME_LOCATION');
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  double? get _distance {
    final p = _pos;
    final other = _detail?.handoffOf(_otherParty);
    if (p == null || other?.lat == null || other?.lng == null) return null;
    return Geolocator.distanceBetween(
      p.latitude,
      p.longitude,
      other!.lat!,
      other.lng!,
    );
  }

  Widget _stepTitle(IconData icon, String text) => ShareStepTitle(icon, text);

  Widget _gpsCard() {
    final dist = _distance;
    final far = _locationMismatch || (dist != null && dist > _maxMeters);
    final SharePill pill;
    if (_pos == null) {
      pill = _gpsFailed
          ? SharePill(expeditorLabel('Нет GPS', 'GPS yo\'q'),
              bg: TzColors.errorContainer, fg: TzColors.onErrorContainer,)
          : SharePill(expeditorLabel('Определяется', 'Aniqlanmoqda'),
              bg: TzColors.surfaceContainer, fg: TzColors.onSurfaceVariant,);
    } else {
      final m = dist == null ? '' : ' • ${dist.round()}m';
      pill = far
          ? SharePill('${dist?.round() ?? '—'}m',
              bg: TzColors.errorContainer, fg: TzColors.onErrorContainer,)
          : SharePill('OK$m',
              bg: TzColors.successContainer, fg: TzColors.onSuccessContainer,);
    }
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: shareCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: _stepTitle(
                  Icons.my_location,
                  expeditorLabel('1. GPS-локация (~150м)', '1. GPS lokatsiya (~150m)'),
                ),
              ),
              pill,
            ],
          ),
          if (far) ...[
            const SizedBox(height: TzSpace.sm),
            ShareBanner(
              icon: Icons.wrong_location_outlined,
              iconSize: 18,
              padding: 10,
              radius: TzRadius.md,
              text: expeditorLabel(
                'Вы не в одной локации',
                'Bir lokatsiyada emassiz',
              ),
              bg: TzColors.errorContainer,
              fg: TzColors.onErrorContainer,
            ),
          ],
        ],
      ),
    );
  }

  Widget _photoTile({required String party}) {
    final mine = party == _myParty;
    final ok = (mine && (_photoKey ?? '').isNotEmpty) ||
        (_detail?.handoffOf(party)?.hasPhoto ?? false);
    final who = party == 'sender'
        ? expeditorLabel('Отдающий', 'Beruvchi')
        : expeditorLabel('Получающий', 'Oluvchi');
    final String label;
    final IconData icon;
    if (ok) {
      label = expeditorLabel('$who фото: OK', '$who foto: OK');
      icon = Icons.check_circle;
    } else if (mine) {
      label = expeditorLabel('$who: сделать фото', '$who foto olish');
      icon = Icons.add_a_photo_outlined;
    } else {
      label = expeditorLabel('$who фото: ожидается', '$who foto kutilmoqda');
      icon = Icons.hourglass_empty;
    }
    final fg = ok ? TzColors.onSuccessContainer : TzColors.onSurface;
    return Material(
      color: ok ? TzColors.successContainer : TzColors.surfaceLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(TzRadius.md),
        side: BorderSide(color: ok ? TzColors.success : TzColors.outline),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(TzRadius.md),
        onTap: mine && !_busy ? _capturePhoto : null,
        child: Padding(
          padding: const EdgeInsets.all(TzSpace.md),
          child: Column(
            children: [
              Icon(
                icon,
                size: 24,
                color: ok || !mine ? fg : TzColors.primary,
              ),
              const SizedBox(height: 6),
              Text(
                label,
                textAlign: TextAlign.center,
                style: TzText.labelSm.copyWith(color: fg),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _photoCard() {
    final mineOk = (_photoKey ?? '').isNotEmpty ||
        (_detail?.handoffOf(_myParty)?.hasPhoto ?? false);
    final otherOk = _detail?.handoffOf(_otherParty)?.hasPhoto ?? false;
    final done = (mineOk ? 1 : 0) + (otherOk ? 1 : 0);
    final complete = done == 2;
    return Container(
      padding: const EdgeInsets.all(TzSpace.lg),
      decoration: shareCard(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: _stepTitle(
                  Icons.photo_camera_outlined,
                  expeditorLabel('2. Фотоотчёт', '2. Foto otchyot'),
                ),
              ),
              SharePill(
                expeditorLabel('$done / 2 фото', '$done / 2 foto'),
                bg: complete ? TzColors.successContainer : TzColors.warningContainer,
                fg: complete
                    ? TzColors.onSuccessContainer
                    : TzColors.onWarningContainer,
              ),
            ],
          ),
          if (!mineOk) ...[
            const SizedBox(height: TzSpace.md),
            ShareBanner(
              icon: Icons.warning_amber_rounded,
              iconSize: 18,
              padding: 10,
              radius: TzRadius.md,
              text: expeditorLabel(
                'Нет фотоотчёта — запрос не завершён',
                'Foto otchyot yo\'q — so\'rov to\'liq emas',
              ),
              bg: TzColors.warningContainer,
              fg: TzColors.onWarningContainer,
            ),
          ],
          const SizedBox(height: TzSpace.md),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(child: _photoTile(party: 'sender')),
              const SizedBox(width: TzSpace.sm),
              Expanded(child: _photoTile(party: 'receiver')),
            ],
          ),
        ],
      ),
    );
  }

  Widget _confirmCard() => ShareStepTitle(
        Icons.verified_outlined,
        expeditorLabel(
          '3. Подтверждение обеих сторон',
          '3. Ikkala tomon tasdiqlashi',
        ),
        subtitle: expeditorLabel(
          'После подтверждения заказы станут активными',
          'Tasdiqlangandan so\'ng zakazlar faollashadi',
        ),
        card: true,
      );

  @override
  Widget build(BuildContext context) {
    final d = _detail;
    final code = shareRequestCode(widget.requestId);
    final pill = shareStatusColors(d?.status ?? 'yuk_kutilmoqda');
    return Scaffold(
      backgroundColor: TzColors.background,
      appBar: ShareHeader(
        title: expeditorLabel('Передача груза', 'Yuk topshirish'),
        subtitle: d == null
            ? expeditorLabel('Запрос #$code', 'So\'rov #$code')
            : expeditorLabel(
                'Запрос #$code • заказов: ${d.orders.where((o) => o.accepted).length}',
                'So\'rov #$code • ${d.orders.where((o) => o.accepted).length} ta zakaz',
              ),
        trailing: d == null
            ? null
            : SharePill(shareStatusLabel(d.status), bg: pill.bg, fg: pill.fg),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          TzSpace.page,
          TzSpace.lg,
          TzSpace.page,
          TzSpace.xl,
        ),
        children: [
          _gpsCard(),
          const SizedBox(height: TzSpace.md),
          _photoCard(),
          const SizedBox(height: TzSpace.md),
          _confirmCard(),
          if (_error != null && !_locationMismatch) ...[
            const SizedBox(height: TzSpace.md),
            Text(_error!, style: TzText.bodySm.copyWith(color: TzColors.error)),
          ],
        ],
      ),
      bottomNavigationBar: ShareBottomBar(
        child: ShareButton(
          label: expeditorLabel('Подтвердить передачу', 'Topshirishni tasdiqlash'),
          expanded: true,
          onPressed: _busy || (_photoKey ?? '').isEmpty ? null : _submit,
        ),
      ),
    );
  }
}
