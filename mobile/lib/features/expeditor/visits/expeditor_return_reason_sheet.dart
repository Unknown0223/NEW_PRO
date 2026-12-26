import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/ui/agent_ui.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
/// «Причина возврата» — qaytarish sababini tanlash oynasi.
/// `required` bo'lsa — sabab kiritmasdan tasdiqlab bo'lmaydi.
class ExpeditorReturnReasonSheet extends StatefulWidget {
  final bool required;
  const ExpeditorReturnReasonSheet({super.key, required this.required});

  @override
  State<ExpeditorReturnReasonSheet> createState() => ExpeditorReturnReasonSheetState();
}

class ExpeditorReturnReasonSheetState extends State<ExpeditorReturnReasonSheet> {
  List<String> get _presets => [
        expeditorLabel('Клиент отказался', 'Mijoz rad etdi'),
        expeditorLabel('Брак / повреждение товара', 'Nuqsonli / shikastlangan'),
        expeditorLabel('Неверный товар', 'Noto\'g\'ri mahsulot'),
        expeditorLabel('Истёк срок годности', 'Muddati o\'tgan'),
        expeditorLabel('Нет денег у клиента', 'Mijozda pul yo\'q'),
      ];

  String? _selected;
  final _customCtrl = TextEditingController();

  @override
  void dispose() {
    _customCtrl.dispose();
    super.dispose();
  }

  String get _effectiveReason {
    if (_selected == '__other__') return _customCtrl.text.trim();
    return _selected ?? '';
  }

  bool get _canConfirm {
    if (!widget.required) return true;
    return _effectiveReason.isNotEmpty;
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding:
          EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const AgentSheetHandle(),
              const SizedBox(height: 6),
              Stack(
                alignment: Alignment.center,
                children: [
                  Text(expeditorLabel('Причина возврата', 'Qaytarish sababi'),
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w800,),),
                  Align(
                    alignment: Alignment.centerRight,
                    child: IconButton(
                      icon: const Icon(Icons.close, color: AppColors.textMuted),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                widget.required
                    ? expeditorLabel(
                        'Выберите причину возврата заказа (обязательно).',
                        'Qaytarish sababini tanlang (majburiy).',
                      )
                    : expeditorLabel(
                        'Выберите причину возврата заказа (необязательно).',
                        'Qaytarish sababini tanlang (ixtiyoriy).',
                      ),
                style: AppTypography.caption.copyWith(color: AppColors.textMuted),
              ),
              const SizedBox(height: 8),
              Flexible(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final r in _presets)
                        RadioListTile<String>(
                          value: r,
                          groupValue: _selected,
                          onChanged: (v) => setState(() => _selected = v),
                          activeColor: AppColors.error,
                          contentPadding: EdgeInsets.zero,
                          dense: true,
                          title: Text(r),
                        ),
                      RadioListTile<String>(
                        value: '__other__',
                        groupValue: _selected,
                        onChanged: (v) => setState(() => _selected = v),
                        activeColor: AppColors.error,
                        contentPadding: EdgeInsets.zero,
                        dense: true,
                        title: Text(expeditorLabel('Другое', 'Boshqa')),
                      ),
                      if (_selected == '__other__')
                        Padding(
                          padding: const EdgeInsets.only(top: 4, bottom: 4),
                          child: TextField(
                            controller: _customCtrl,
                            autofocus: true,
                            maxLines: 2,
                            onChanged: (_) => setState(() {}),
                            decoration: InputDecoration(
                              hintText: expeditorLabel(
                                'Укажите причину',
                                'Sababni yozing',
                              ),
                              border: OutlineInputBorder(
                                  borderRadius: BorderRadius.circular(10),),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: const BorderSide(
                                    color: AppColors.error, width: 1.5,),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: FilledButton.tonal(
                      style: FilledButton.styleFrom(
                        backgroundColor: AppColors.surfaceVariant,
                        foregroundColor: AppColors.textSecondary,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      onPressed: () => Navigator.pop(context),
                      child: Text(expeditorLabel('Отмена', 'Bekor qilish'),
                          style: const TextStyle(fontWeight: FontWeight.w700),),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: AppColors.error,
                        disabledBackgroundColor: AppColors.surfaceVariant,
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                      onPressed: _canConfirm
                          ? () => Navigator.pop(context, _effectiveReason)
                          : null,
                      child: Text(
                          expeditorLabel('Оформить возврат', 'Qaytarishni rasmiylashtirish'),
                          style: const TextStyle(fontWeight: FontWeight.w700),),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
