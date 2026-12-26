import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/ui/agent_ui.dart';
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import 'tezyuk_return_bonus.dart';
import 'tezyuk_return_footer.dart';
import 'tezyuk_return_form.pure.dart';
import 'tezyuk_return_submit.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_products.dart';
import 'tezyuk_return_sheets.dart';
import 'tezyuk_return_summary.dart';
import 'tezyuk_return_tokens.dart';

part 'tezyuk_return_composition_ops.dart';

class TezyukReturnComposition extends ConsumerStatefulWidget {
  final TezyukReturnKind kind;
  final int orderId;
  final String clientName;
  final String orderNo;
  final ValueChanged<double> onBalance;
  final VoidCallback onDone;

  const TezyukReturnComposition({
    super.key,
    required this.kind,
    required this.orderId,
    required this.clientName,
    required this.orderNo,
    required this.onBalance,
    required this.onDone,
  });

  @override
  ConsumerState<TezyukReturnComposition> createState() =>
      _TezyukReturnCompositionState();
}

abstract class _TezyukReturnCompositionHost
    extends ConsumerState<TezyukReturnComposition> {
  final _saleQty = <int, double>{};
  final _saleCash = <int, double>{};
  final _bonusQty = <int, double>{};
  final _bonusCash = <int, double>{};
  final _saleSumMode = <int, bool>{};
  final _bonusSumMode = <int, bool>{};
  final _salePeresort = <int, int>{};
  final _bonusPeresort = <int, int>{};
  final _salePeresortName = <int, String>{};
  final _bonusPeresortName = <int, String>{};
  Map<int, List<Map<String, dynamic>>> _peresortOpts = {};
  int _openCat = 0;
  String _reason = 'Nuqsonli';
  final _note = TextEditingController();
  bool _busy = false;
  bool _photoTaken = false;
  bool _sumNotice = false;
  bool _filledFull = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  void _toast(String msg, {Color color = TezyukReturnTokens.warning}) {
    if (!mounted) return;
    showAgentToast(context, msg, accentColor: color);
  }
}

class _TezyukReturnCompositionState extends _TezyukReturnCompositionHost
    with _TezyukReturnCompositionOps {
  @override
  Widget build(BuildContext context) {
    final async = ref.watch(expeditorReturnCompositionProvider(widget.orderId));
    return async.when(
      loading: () => const Padding(
        padding: EdgeInsets.all(16),
        child: Center(
          child: CircularProgressIndicator(color: TezyukReturnTokens.primary),
        ),
      ),
      error: (e, _) => Text('$e'),
      data: _form,
    );
  }

  Widget _form(Map<String, dynamic> data) {
    final items = ((data['items'] as List?) ?? const [])
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
    final cat = splitReturnCatalog(items);
    _peresortOpts = {};
    ((data['peresort'] as Map?) ?? const {}).forEach((k, v) {
      final pid = int.tryParse(k.toString());
      if (pid == null) return;
      _peresortOpts[pid] = ((v as List?) ?? const [])
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
    });
    widget.onBalance((data['client_balance'] as num?)?.toDouble() ?? 0);
    if (widget.kind == TezyukReturnKind.toliq && !_filledFull) {
      applyFullReturnStartFill(
        rows: cat.sale,
        qty: _saleQty,
        cash: _saleCash,
        sumMode: _saleSumMode,
      );
      applyFullReturnStartFill(
        rows: cat.bonus,
        qty: _bonusQty,
        cash: _bonusCash,
        sumMode: _bonusSumMode,
      );
      _filledFull = true;
    }
    final paidValue = (data['paid_value'] as num?)?.toDouble() ?? 0;
    final discount =
        ((data['order'] as Map?)?['discount_sum'] as num?)?.toDouble() ?? 0;
    final pct = orderDiscountPct(discountSum: discount, paidValue: paidValue);
    var saleQty = 0.0;
    var saleSum = 0.0;
    for (final p in cat.sale) {
      final id = p['product_id'] as int;
      final price = (p['price'] as num?)?.toDouble() ?? 0;
      saleQty += returnLineQty(_saleQty[id] ?? 0, _saleCash[id] ?? 0, price);
      saleSum += (_saleQty[id] ?? 0) * price + (_saleCash[id] ?? 0);
    }
    var bonusQty = 0.0;
    var bonusCash = 0.0;
    var bonusMaxCash = 0.0;
    var bonusGotCash = 0.0;
    for (final p in cat.bonus) {
      final id = p['product_id'] as int;
      final price = (p['price'] as num?)?.toDouble() ?? 0;
      final max = (p['max_qty'] as num?)?.toDouble() ?? 0;
      bonusQty += returnLineQty(_bonusQty[id] ?? 0, _bonusCash[id] ?? 0, price);
      bonusCash += _bonusCash[id] ?? 0;
      bonusMaxCash += max * price;
      bonusGotCash += (_bonusQty[id] ?? 0) * price + (_bonusCash[id] ?? 0);
    }
    final skidka = pct > 0 ? (saleSum * pct / 100) : 0.0;
    final debt = (bonusMaxCash - bonusGotCash).clamp(0, bonusMaxCash);
    final bonusCashForGrand =
        widget.kind == TezyukReturnKind.toliq ? 0.0 : bonusCash;
    final grand =
        (saleSum - skidka + bonusCashForGrand).clamp(0, double.infinity);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TezyukReturnProducts(
          kind: widget.kind,
          products: cat.sale,
          qty: _saleQty,
          cash: _saleCash,
          sumMode: _saleSumMode,
          peresortName: _salePeresortName,
          openCat: _openCat,
          busy: _busy,
          onOpenCat: (i) => setState(() => _openCat = i),
          onQty: (id, v) => _setQty(cat.sale, id, v, sale: true),
          onCash: (id, v) => _setCash(cat.sale, id, v, sale: true),
          onMode: (id, sum) => _setMode(id, sum, bonus: false),
          onMagnet: (id) => _magnet(cat.sale, id, sale: true),
          onPeresort: (p) => _pickPeresort(p, sale: true),
          onUndoPeresort: (id) => setState(() {
            _salePeresort.remove(id);
            _salePeresortName.remove(id);
          }),
        ),
        const SizedBox(height: 10),
        TezyukReturnBonusSection(
          kind: widget.kind,
          items: cat.bonus,
          qty: _bonusQty,
          cash: _bonusCash,
          sumMode: _bonusSumMode,
          peresortName: _bonusPeresortName,
          busy: _busy,
          onQty: (id, v) => _setQty(cat.bonus, id, v, sale: false),
          onCash: (id, v) => _setCash(cat.bonus, id, v, sale: false),
          onMode: (id, sum) => _setMode(id, sum, bonus: true),
          onMagnet: (id) => _magnet(cat.bonus, id, sale: false),
          onPeresort: (p) => _pickPeresort(p, sale: false),
          onUndoPeresort: (id) => setState(() {
            _bonusPeresort.remove(id);
            _bonusPeresortName.remove(id);
          }),
        ),
        const SizedBox(height: 10),
        TezyukReturnSkidka(pct: pct, amount: skidka.toDouble()),
        const SizedBox(height: 10),
        TezyukReturnTotals(
          saleQty: saleQty,
          sale: saleSum,
          skidkaPct: pct,
          skidka: skidka.toDouble(),
          bonusQty: bonusQty,
          bonusCash: bonusCashForGrand,
          debt: widget.kind == TezyukReturnKind.toliq ? 0 : debt.toDouble(),
          grand: grand.toDouble(),
        ),
        const SizedBox(height: 10),
        TezyukReturnReasons(
          reason: _reason,
          busy: _busy,
          onSelect: (v) => setState(() => _reason = v),
        ),
        const SizedBox(height: 8),
        TezyukReturnFooter(
          kind: widget.kind,
          note: _note,
          photoTaken: _photoTaken,
          busy: _busy,
          onPhoto: _takePhoto,
          onConfirm: () => _confirm(
            cat,
            saleSum,
            pct,
            skidka.toDouble(),
            bonusCashForGrand,
            debt.toDouble(),
            grand.toDouble(),
          ),
        ),
      ],
    );
  }
}
