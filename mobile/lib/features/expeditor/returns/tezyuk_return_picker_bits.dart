import 'package:flutter/material.dart';

import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnDrop extends StatelessWidget {
  final VoidCallback? onTap;
  final bool open;
  final Widget child;
  const TezyukReturnDrop({
    super.key,
    required this.onTap,
    required this.open,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: TezyukReturnTokens.surfaceLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: TezyukReturnTokens.outlineVariant),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Row(
            children: [
              Expanded(child: child),
              if (onTap != null)
                Icon(
                  open ? Icons.expand_less : Icons.expand_more,
                  color: TezyukReturnTokens.onSurfaceVariant,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class TezyukReturnSearch extends StatelessWidget {
  final String hint;
  final ValueChanged<String> onChanged;
  const TezyukReturnSearch({
    super.key,
    required this.hint,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return TextField(
      onChanged: onChanged,
      decoration: InputDecoration(
        prefixIcon: const Icon(Icons.search, size: 18),
        hintText: hint,
        isDense: true,
        filled: true,
        fillColor: TezyukReturnTokens.surfaceLow,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: TezyukReturnTokens.outlineVariant),
        ),
      ),
    );
  }
}

class TezyukReturnPickCard extends StatelessWidget {
  final bool selected;
  final VoidCallback onTap;
  final Widget child;
  const TezyukReturnPickCard({
    super.key,
    required this.selected,
    required this.onTap,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Material(
        color: selected
            ? TezyukReturnTokens.primary.withValues(alpha: 0.12)
            : TezyukReturnTokens.surfaceLow,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(
            color: selected
                ? TezyukReturnTokens.primary
                : TezyukReturnTokens.outlineVariant,
          ),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Padding(padding: const EdgeInsets.all(10), child: child),
        ),
      ),
    );
  }
}

class TezyukReturnAvatar extends StatelessWidget {
  final String name;
  final double size;
  const TezyukReturnAvatar({super.key, required this.name, this.size = 40});

  @override
  Widget build(BuildContext context) {
    final letter = name.trim().isEmpty ? '?' : name.trim()[0].toUpperCase();
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: TezyukReturnTokens.secondaryContainer,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TezyukReturnTokens.outlineVariant),
      ),
      child: Text(
        letter,
        style: const TextStyle(
          fontWeight: FontWeight.w700,
          color: TezyukReturnTokens.primary,
        ),
      ),
    );
  }
}

class TezyukReturnBadge extends StatelessWidget {
  final String text;
  const TezyukReturnBadge(this.text, {super.key});

  @override
  Widget build(BuildContext context) {
    final debt = text.startsWith(expeditorLabel('Долг', 'Qarz'));
    return Container(
      margin: const EdgeInsets.only(right: 6),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: debt
            ? TezyukReturnTokens.errorContainer
            : TezyukReturnTokens.successContainer,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: debt
              ? TezyukReturnTokens.onErrorContainer
              : TezyukReturnTokens.onSuccessContainer,
        ),
      ),
    );
  }
}

class TezyukReturnMagnet extends StatelessWidget {
  final VoidCallback? onTap;
  const TezyukReturnMagnet({super.key, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: 32,
        height: 32,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: TezyukReturnTokens.primaryContainer,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: TezyukReturnTokens.primary.withValues(alpha: 0.3),
          ),
        ),
        child: const CustomPaint(
          size: Size(18, 18),
          painter: _MagnetPainter(),
        ),
      ),
    );
  }
}

class TezyukReturnSumField extends StatefulWidget {
  final double cash;
  final bool enabled;
  final ValueChanged<double> onCash;
  const TezyukReturnSumField({
    super.key,
    required this.cash,
    required this.enabled,
    required this.onCash,
  });

  @override
  State<TezyukReturnSumField> createState() => _TezyukReturnSumFieldState();
}

class _TezyukReturnSumFieldState extends State<TezyukReturnSumField> {
  late final TextEditingController _c;
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _c = TextEditingController(
      text: widget.cash > 0 ? widget.cash.round().toString() : '',
    );
  }

  @override
  void didUpdateWidget(covariant TezyukReturnSumField oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_focus.hasFocus && oldWidget.cash != widget.cash) {
      _c.text = widget.cash > 0 ? widget.cash.round().toString() : '';
    }
  }

  @override
  void dispose() {
    _c.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: _c,
      focusNode: _focus,
      enabled: widget.enabled,
      keyboardType: TextInputType.number,
      textAlign: TextAlign.right,
      decoration: InputDecoration(
        isDense: true,
        hintText: expeditorLabel('Сумма', 'Summa'),
      ),
      onChanged: (v) =>
          widget.onCash(double.tryParse(v.replaceAll(' ', '')) ?? 0),
    );
  }
}

class TezyukReturnEmpty extends StatelessWidget {
  final String text;
  const TezyukReturnEmpty(this.text, {super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: TezyukReturnTokens.surfaceLow,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: TezyukReturnTokens.outlineVariant),
      ),
      child: Text(
        text,
        textAlign: TextAlign.center,
        style: const TextStyle(color: TezyukReturnTokens.onSurfaceVariant),
      ),
    );
  }
}

class _MagnetPainter extends CustomPainter {
  const _MagnetPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = TezyukReturnTokens.onPrimaryContainer
      ..style = PaintingStyle.fill;
    canvas.save();
    canvas.scale(size.width / 24, size.height / 24);
    final body = Path()
      ..moveTo(5, 12)
      ..lineTo(5, 7)
      ..lineTo(9, 7)
      ..lineTo(9, 12)
      ..arcToPoint(
        const Offset(15, 12),
        radius: const Radius.circular(3),
        clockwise: false,
      )
      ..lineTo(15, 7)
      ..lineTo(19, 7)
      ..lineTo(19, 12)
      ..arcToPoint(
        const Offset(5, 12),
        radius: const Radius.circular(7),
      )
      ..close();
    canvas.drawPath(body, paint);
    paint.color = TezyukReturnTokens.onPrimaryContainer.withValues(alpha: 0.5);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(5, 3, 4, 2.8),
        const Radius.circular(0.8),
      ),
      paint,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(15, 3, 4, 2.8),
        const Radius.circular(0.8),
      ),
      paint,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
