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

class _TezyukReturnCompositionState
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
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || _filledFull) return;
        setState(() {
          for (final p in cat.sale) {
            _saleQty[p['product_id'] as int] =
                (p['max_qty'] as num?)?.toDouble() ?? 0;
          }
          for (final p in cat.bonus) {
            _bonusQty[p['product_id'] as int] =
                (p['max_qty'] as num?)?.toDouble() ?? 0;
          }
          _filledFull = true;
        });
      });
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
      saleQty += _saleQty[id] ?? 0;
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
      bonusQty += _bonusQty[id] ?? 0;
      bonusCash += _bonusCash[id] ?? 0;
      bonusMaxCash += max * price;
      bonusGotCash += (_bonusQty[id] ?? 0) * price + (_bonusCash[id] ?? 0);
    }
    final skidka = pct > 0 ? (saleSum * pct / 100) : 0.0;
    final debt = (bonusMaxCash - bonusGotCash).clamp(0, bonusMaxCash);
    final grand = (saleSum - skidka + bonusCash).clamp(0, double.infinity);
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
          bonusCash: bonusCash,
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
            bonusCash,
            debt.toDouble(),
            grand.toDouble(),
          ),
        ),
      ],
    );
  }

  void _setQty(
    List<Map<String, dynamic>> rows,
    int id,
    double v, {
    required bool sale,
  }) {
    final p = findReturnProduct(rows, id);
    final max = (p?['max_qty'] as num?)?.toDouble() ?? 0;
    final price = (p?['price'] as num?)?.toDouble() ?? 0;
    setState(() {
      if (widget.kind == TezyukReturnKind.toliq) {
        final split = fullReturnSplit(maxQty: max, qty: v, price: price);
        if (sale) {
          _saleQty[id] = split.qty;
          _saleCash[id] = split.cash;
        } else {
          _bonusQty[id] = split.qty;
          _bonusCash[id] = split.cash;
        }
      } else if (sale) {
        _saleQty[id] = v.clamp(0, max).toDouble();
      } else {
        _bonusQty[id] = v.clamp(0, max).toDouble();
      }
    });
  }

  void _setCash(List<Map<String, dynamic>> rows, int id, double v, {required bool sale}) {
    final p = findReturnProduct(rows, id);
    final max = (p?['max_qty'] as num?)?.toDouble() ?? 0;
    final price = (p?['price'] as num?)?.toDouble() ?? 0;
    setState(() {
      if (widget.kind == TezyukReturnKind.toliq && price > 0) {
        final maxTotal = max * price;
        final n = v.clamp(0, maxTotal).toDouble();
        final newQty = ((maxTotal - n) / price).floorToDouble().clamp(0, max).toDouble();
        final exact = (maxTotal - newQty * price).clamp(0, maxTotal).toDouble();
        if (sale) {
          _saleQty[id] = newQty;
          _saleCash[id] = exact;
        } else {
          _bonusQty[id] = newQty;
          _bonusCash[id] = exact;
        }
        return;
      }
      final qty = sale ? (_saleQty[id] ?? 0) : (_bonusQty[id] ?? 0);
      final cap = ((max - qty).clamp(0, max) * price).toDouble();
      if (sale) {
        _saleCash[id] = v.clamp(0, cap).toDouble();
      } else {
        _bonusCash[id] = v.clamp(0, cap).toDouble();
      }
    });
  }

  Future<void> _setMode(int id, bool sum, {required bool bonus}) async {
    if (sum && !_sumNotice && (bonus || widget.kind == TezyukReturnKind.toliq)) {
      _sumNotice = true;
      await showTezyukBonusSumNotice(
        context,
        full: widget.kind == TezyukReturnKind.toliq,
      );
    }
    if (!mounted) return;
    setState(() {
      if (bonus) {
        _bonusSumMode[id] = sum;
      } else {
        _saleSumMode[id] = sum;
      }
    });
  }

  void _magnet(List<Map<String, dynamic>> rows, int id, {required bool sale}) {
    final p = findReturnProduct(rows, id);
    final max = (p?['max_qty'] as num?)?.toDouble() ?? 0;
    final price = (p?['price'] as num?)?.toDouble() ?? 0;
    final sumMode = sale ? _saleSumMode[id] == true : _bonusSumMode[id] == true;
    setState(() {
      if (sumMode) {
        if (widget.kind == TezyukReturnKind.toliq) {
          if (sale) {
            _saleQty[id] = 0;
            _saleCash[id] = max * price;
          } else {
            _bonusQty[id] = 0;
            _bonusCash[id] = max * price;
          }
        } else {
          final qty = sale ? (_saleQty[id] ?? 0) : (_bonusQty[id] ?? 0);
          final cash = ((max - qty).clamp(0, max) * price).toDouble();
          if (sale) {
            _saleCash[id] = cash;
          } else {
            _bonusCash[id] = cash;
          }
        }
      } else if (widget.kind == TezyukReturnKind.toliq) {
        if (sale) {
          _saleQty[id] = max;
          _saleCash[id] = 0;
        } else {
          _bonusQty[id] = max;
          _bonusCash[id] = 0;
        }
      } else {
        final cash = sale ? (_saleCash[id] ?? 0) : (_bonusCash[id] ?? 0);
        final addable = price > 0
            ? ((max * price - cash) / price).floorToDouble().clamp(0, max).toDouble()
            : max;
        if (sale) {
          _saleQty[id] = addable;
        } else {
          _bonusQty[id] = addable;
        }
      }
    });
  }

  Future<void> _pickPeresort(
    Map<String, dynamic> p, {
    required bool sale,
  }) async {
    final id = p['product_id'] as int;
    final opts = _peresortOpts[id] ?? const [];
    if (opts.isEmpty) {
      _toast(
        expeditorLabel(
          'Для этого товара нет пересорта',
          'Bu mahsulot uchun peresort yo\'q',
        ),
      );
      return;
    }
    final picked = await showTezyukPeresortSheet(
      context: context,
      originName: '${p['name'] ?? ''}',
      options: opts,
      selectedId: sale ? _salePeresort[id] : _bonusPeresort[id],
    );
    if (picked == null || !mounted) return;
    final tid = (picked['id'] as num?)?.toInt() ?? 0;
    setState(() {
      final ids = sale ? _salePeresort : _bonusPeresort;
      final names = sale ? _salePeresortName : _bonusPeresortName;
      if (tid <= 0) {
        ids.remove(id);
        names.remove(id);
      } else {
        ids[id] = tid;
        names[id] = '${picked['name'] ?? ''}';
      }
    });
  }

  Future<void> _takePhoto() async {
    final shot = await ImagePicker().pickImage(source: ImageSource.camera);
    if (shot != null && mounted) {
      setState(() => _photoTaken = true);
      _toast(expeditorLabel('Фото сделано', 'Foto olindi'));
    }
  }

  Future<void> _confirm(ReturnCatalog cat, double saleSum, int pct, double skidka, double bonusCash, double debt, double grand) async {
    setState(() => _busy = true);
    final live = {..._salePeresort, ..._bonusPeresort};
    final ok = await submitTezyukReturn(ref: ref, context: context, kind: widget.kind, orderId: widget.orderId, clientName: widget.clientName, orderNo: widget.orderNo, cat: cat, saleQtyIn: _saleQty, saleCash: _saleCash, bonusQty: _bonusQty, bonusCashMap: _bonusCash, peresort: live, peresortName: {..._salePeresortName, ..._bonusPeresortName}, reason: _reason, note: _note.text, saleSum: saleSum, pct: pct, skidka: skidka, bonusCash: bonusCash, debt: debt, grand: grand, toast: _toast, onUndoPeresort: (id, sale) { setState(() { if (sale) { _salePeresort.remove(id); _salePeresortName.remove(id); } else { _bonusPeresort.remove(id); _bonusPeresortName.remove(id); } live..clear()..addAll(_salePeresort)..addAll(_bonusPeresort); }); });
    if (mounted) setState(() => _busy = false);
    if (ok) widget.onDone();
  }
}
