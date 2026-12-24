import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/media_url.dart';
import '../../../core/api/mobile_api.dart';
import '../../../core/auth/session.dart';
import '../../../core/theme/app_colors.dart';

class ExpeditorPhotoTile extends ConsumerStatefulWidget {
  final int clientId;
  final ClientPhotoReport photo;
  final VoidCallback onView;
  final VoidCallback onReplace;
  final VoidCallback onDelete;

  const ExpeditorPhotoTile({
    super.key,
    required this.clientId,
    required this.photo,
    required this.onView,
    required this.onReplace,
    required this.onDelete,
  });

  @override
  ConsumerState<ExpeditorPhotoTile> createState() => ExpeditorPhotoTileState();
}

class ExpeditorPhotoTileState extends ConsumerState<ExpeditorPhotoTile> {
  String? _imageUrl;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _sync();
  }

  @override
  void didUpdateWidget(covariant ExpeditorPhotoTile oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.photo.id != widget.photo.id) _sync();
  }

  void _sync() {
    final inline = widget.photo.imageUrl.trim();
    if (inline.isNotEmpty) {
      setState(() => _imageUrl = inline);
      return;
    }
    unawaited(_fetch());
  }

  Future<void> _fetch() async {
    if (_loading) return;
    setState(() => _loading = true);
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    try {
      final row = await ref
          .read(mobileApiProvider)
          .getClientPhotoReport(slug, widget.clientId, widget.photo.id);
      if (mounted) {
        setState(() {
          _imageUrl = row.imageUrl.trim().isNotEmpty ? row.imageUrl : null;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasImage = (_imageUrl ?? '').trim().isNotEmpty;
    return Card(
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Material(
            color: AppColors.surfaceVariant,
            child: InkWell(
              onTap: hasImage ? widget.onView : null,
              child: _loading
                  ? const Center(
                      child: CircularProgressIndicator(strokeWidth: 2),)
                  : hasImage
                      ? MediaImage(
                          source: _imageUrl!,
                          width: double.infinity,
                          height: double.infinity,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => const Center(
                              child: Icon(Icons.broken_image_outlined,
                                  size: 32,),),
                        )
                      : const Center(
                          child: Icon(Icons.image_not_supported_outlined,
                              size: 32,),),
            ),
          ),
          Positioned(
            right: 6,
            top: 6,
            child: _IconBtn(
              icon: Icons.cameraswitch_outlined,
              color: const Color(0xFF0F766E),
              onTap: widget.onReplace,
            ),
          ),
          Positioned(
            right: 6,
            bottom: 6,
            child: _IconBtn(
              icon: Icons.delete_outline,
              color: AppColors.error,
              onTap: widget.onDelete,
            ),
          ),
        ],
      ),
    );
  }
}

class _IconBtn extends StatelessWidget {
  final IconData icon;
  final Color color;
  final VoidCallback onTap;
  const _IconBtn(
      {required this.icon, required this.color, required this.onTap,});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white.withValues(alpha: 0.94),
      shape: const CircleBorder(),
      elevation: 2,
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: Icon(icon, color: color, size: 18),
        ),
      ),
    );
  }
}

class ExpeditorPhotoFullscreen extends ConsumerStatefulWidget {
  final int clientId;
  final ClientPhotoReport photo;
  const ExpeditorPhotoFullscreen({super.key, required this.clientId, required this.photo});

  @override
  ConsumerState<ExpeditorPhotoFullscreen> createState() => ExpeditorPhotoFullscreenState();
}

class ExpeditorPhotoFullscreenState extends ConsumerState<ExpeditorPhotoFullscreen> {
  String? _imageUrl;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    final inline = widget.photo.imageUrl.trim();
    if (inline.isNotEmpty) {
      _imageUrl = inline;
    } else {
      unawaited(_fetch());
    }
  }

  Future<void> _fetch() async {
    setState(() => _loading = true);
    final slug = ref.read(sessionProvider).tenantSlug ?? '';
    if (slug.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    try {
      final row = await ref
          .read(mobileApiProvider)
          .getClientPhotoReport(slug, widget.clientId, widget.photo.id);
      if (mounted) {
        setState(() {
          _imageUrl = row.imageUrl.trim().isNotEmpty ? row.imageUrl : null;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasImage = (_imageUrl ?? '').trim().isNotEmpty;
    return Dialog(
      backgroundColor: Colors.transparent,
      insetPadding: const EdgeInsets.all(12),
      child: Stack(
        children: [
          Center(
            child: _loading
                ? const CircularProgressIndicator(color: Colors.white)
                : hasImage
                    ? InteractiveViewer(
                        maxScale: 4,
                        child: MediaImage(source: _imageUrl!, fit: BoxFit.contain),
                      )
                    : const Icon(Icons.broken_image_outlined,
                        color: Colors.white, size: 48,),
          ),
          Positioned(
            right: 0,
            top: 0,
            child: IconButton(
              icon: const Icon(Icons.close, color: Colors.white, size: 28),
              onPressed: () => Navigator.pop(context),
            ),
          ),
        ],
      ),
    );
  }
}
