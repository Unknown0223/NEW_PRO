import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnFooter extends StatelessWidget {
  final TezyukReturnKind kind;
  final TextEditingController note;
  final bool photoTaken;
  final bool busy;
  final VoidCallback onPhoto;
  final VoidCallback onConfirm;

  const TezyukReturnFooter({
    super.key,
    required this.kind,
    required this.note,
    required this.photoTaken,
    required this.busy,
    required this.onPhoto,
    required this.onConfirm,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          expeditorLabel('Комментарий (необязательно)', 'Izoh (ixtiyoriy)'),
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: TezyukReturnTokens.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 4),
        TextField(
          controller: note,
          decoration: InputDecoration(
            hintText: kind == TezyukReturnKind.toliq
                ? expeditorLabel(
                    'Например: причина полного возврата...',
                    'Masalan: To\'liq qaytarish sababi...',
                  )
                : expeditorLabel(
                    'Например: порвана упаковка...',
                    'Masalan: Qadoq yirtilgan...',
                  ),
            filled: true,
            fillColor: TezyukReturnTokens.surfaceLowest,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(
                color: TezyukReturnTokens.outlineVariant,
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: busy ? null : onPhoto,
          style: OutlinedButton.styleFrom(
            foregroundColor: TezyukReturnTokens.primary,
            backgroundColor: TezyukReturnTokens.surfaceLow,
            minimumSize: const Size.fromHeight(44),
            side: const BorderSide(color: TezyukReturnTokens.outlineVariant),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
          icon: const Icon(Icons.photo_camera, size: 18),
          label: Text(
            photoTaken
                ? expeditorLabel('Фото сделано', 'Foto olindi')
                : expeditorLabel('Фотоотчёт', 'Foto otchot'),
          ),
        ),
        const SizedBox(height: 8),
        FilledButton.icon(
          onPressed: busy ? null : onConfirm,
          style: FilledButton.styleFrom(
            backgroundColor: kind == TezyukReturnKind.toliq
                ? TezyukReturnTokens.error
                : TezyukReturnTokens.primary,
            minimumSize: const Size.fromHeight(48),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
            ),
          ),
          icon: const Icon(Icons.face),
          label: Text(
            kind == TezyukReturnKind.toliq
                ? expeditorLabel(
                    'Подтвердить полный возврат',
                    'To\'liq vozvratni tasdiqlash',
                  )
                : expeditorLabel(
                    'Подтвердить Face ID',
                    'Face ID bilan tasdiqlash',
                  ),
          ),
        ),
      ],
    );
  }
}
