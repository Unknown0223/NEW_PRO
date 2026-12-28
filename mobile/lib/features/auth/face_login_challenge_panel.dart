import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/api/api_exceptions.dart';
import '../../core/api/auth_api.dart';
import '../../core/theme/app_colors.dart';
import '../attendance/liveness_live_screen.dart';
import 'auth_provider.dart';

class FaceLoginChallengePanel extends ConsumerStatefulWidget {
  const FaceLoginChallengePanel({super.key});

  @override
  ConsumerState<FaceLoginChallengePanel> createState() => _FaceLoginChallengePanelState();
}

class _FaceLoginChallengePanelState extends ConsumerState<FaceLoginChallengePanel> {
  bool _busy = false;
  String? _error;

  Future<void> _run() async {
    final challenge = ref.read(authStateProvider.notifier).pendingFaceChallenge;
    if (challenge == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      if (!challenge.hasReference) {
        final picked = await ImagePicker().pickImage(
          source: ImageSource.camera,
          maxWidth: 720,
          imageQuality: 85,
        );
        if (picked == null) {
          setState(() => _busy = false);
          return;
        }
        final bytes = await File(picked.path).readAsBytes();
        await ref.read(authApiProvider).uploadFaceLoginReference(
              challengeToken: challenge.token,
              imageBase64: base64Encode(bytes),
            );
      }
      if (!mounted) return;
      final live = await LivenessLiveScreen.open(
        context,
        directions: challenge.directionsCount == 8 ? 8 : 4,
        presetSequence: challenge.directions,
      );
      if (live == null) {
        setState(() => _busy = false);
        return;
      }
      await ref.read(authStateProvider.notifier).completeFaceLogin(
            imageBase64: live.selfieBase64,
            livenessSteps: live.steps,
          );
    } catch (e) {
      final msg = e is ApiException ? e.message : '$e';
      if (mounted) setState(() => _error = msg);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Text(
            'Подтвердите лицо',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          const Text(
            'Пароль принят. Чтобы войти, пройдите проверку лица.',
            textAlign: TextAlign.center,
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(_error!, style: const TextStyle(color: AppColors.error)),
          ],
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy ? null : _run,
            child: Text(_busy ? 'Проверка…' : 'Открыть камеру'),
          ),
          TextButton(
            onPressed: _busy
                ? null
                : () => ref.read(authStateProvider.notifier).cancelFaceLogin(),
            child: const Text('Отмена'),
          ),
        ],
      ),
    );
  }
}
