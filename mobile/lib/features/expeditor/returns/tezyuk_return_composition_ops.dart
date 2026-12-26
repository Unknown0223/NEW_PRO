part of 'tezyuk_return_composition.dart';

mixin _TezyukReturnCompositionOps on _TezyukReturnCompositionHost {
  void _setQty(
    List<Map<String, dynamic>> rows,
    int id,
    double v, {
    required bool sale,
  }) {
    if (widget.kind == TezyukReturnKind.toliq) return;
    final p = findReturnProduct(rows, id);
    final max = (p?['max_qty'] as num?)?.toDouble() ?? 0;
    setState(() {
      if (sale) {
        _saleQty[id] = v.clamp(0, max).toDouble();
      } else {
        _bonusQty[id] = v.clamp(0, max).toDouble();
      }
    });
  }

  void _setCash(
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
        final fill = fullReturnStartFill(maxQty: max, price: price);
        _writeLine(id, fill.qty, fill.cash, sale: sale);
        return;
      }
      final split = partialReturnFromCash(
        qty: sale ? (_saleQty[id] ?? 0) : (_bonusQty[id] ?? 0),
        cash: sale ? (_saleCash[id] ?? 0) : (_bonusCash[id] ?? 0),
        newCash: v,
        maxQty: max,
        price: price,
      );
      _writeLine(id, split.qty, split.cash, sale: sale);
    });
  }

  Future<void> _setMode(int id, bool sum, {required bool bonus}) async {
    if (widget.kind == TezyukReturnKind.toliq) return;
    if (sum && !_sumNotice && bonus) {
      _sumNotice = true;
      await showTezyukBonusSumNotice(context, full: false);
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
      if (widget.kind == TezyukReturnKind.toliq || sumMode) {
        final fill = fullReturnStartFill(maxQty: max, price: price);
        if (widget.kind == TezyukReturnKind.toliq) {
          _writeLine(id, fill.qty, fill.cash, sale: sale);
          if (sale) {
            _saleSumMode[id] = true;
          } else {
            _bonusSumMode[id] = true;
          }
        } else {
          final split = partialReturnFromCash(
            qty: sale ? (_saleQty[id] ?? 0) : (_bonusQty[id] ?? 0),
            cash: sale ? (_saleCash[id] ?? 0) : (_bonusCash[id] ?? 0),
            newCash: max * price,
            maxQty: max,
            price: price,
          );
          _writeLine(id, split.qty, split.cash, sale: sale);
        }
      } else {
        final cash = sale ? (_saleCash[id] ?? 0) : (_bonusCash[id] ?? 0);
        final addable = price > 0
            ? ((max * price - cash) / price)
                .floorToDouble()
                .clamp(0, max)
                .toDouble()
            : max;
        _writeLine(id, addable, cash, sale: sale);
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
        return;
      }
      ids[id] = tid;
      names[id] = '${picked['name'] ?? ''}';
      final full = widget.kind == TezyukReturnKind.toliq;
      final fill = peresortReturnFill(
        qty: full ? 0 : (sale ? (_saleQty[id] ?? 0) : (_bonusQty[id] ?? 0)),
        cash: full ? 0 : (sale ? (_saleCash[id] ?? 0) : (_bonusCash[id] ?? 0)),
        maxQty: (p['max_qty'] as num?)?.toDouble() ?? 0,
        price: (p['price'] as num?)?.toDouble() ?? 0,
        sumMode: sale ? _saleSumMode[id] == true : _bonusSumMode[id] == true,
        full: full,
      );
      _writeLine(id, fill.qty, fill.cash, sale: sale);
      if (sale) {
        _saleSumMode[id] = fill.sumMode;
      } else {
        _bonusSumMode[id] = fill.sumMode;
      }
    });
  }

  void _writeLine(int id, double qty, double cash, {required bool sale}) {
    if (sale) {
      _saleQty[id] = qty;
      _saleCash[id] = cash;
    } else {
      _bonusQty[id] = qty;
      _bonusCash[id] = cash;
    }
  }

  Future<void> _takePhoto() async {
    final shot = await ImagePicker().pickImage(source: ImageSource.camera);
    if (shot != null && mounted) {
      setState(() => _photoTaken = true);
      _toast(expeditorLabel('Фото сделано', 'Foto olindi'));
    }
  }

  Future<void> _confirm(
    ReturnCatalog cat,
    double saleSum,
    int pct,
    double skidka,
    double bonusCash,
    double debt,
    double grand,
  ) async {
    setState(() => _busy = true);
    final live = {..._salePeresort, ..._bonusPeresort};
    final ok = await submitTezyukReturn(
      ref: ref,
      context: context,
      kind: widget.kind,
      orderId: widget.orderId,
      clientName: widget.clientName,
      orderNo: widget.orderNo,
      cat: cat,
      saleQtyIn: _saleQty,
      saleCash: _saleCash,
      bonusQty: _bonusQty,
      bonusCashMap: _bonusCash,
      peresort: live,
      peresortName: {..._salePeresortName, ..._bonusPeresortName},
      reason: _reason,
      note: _note.text,
      saleSum: saleSum,
      pct: pct,
      skidka: skidka,
      bonusCash: bonusCash,
      debt: debt,
      grand: grand,
      toast: _toast,
      onUndoPeresort: (id, sale) {
        setState(() {
          if (sale) {
            _salePeresort.remove(id);
            _salePeresortName.remove(id);
          } else {
            _bonusPeresort.remove(id);
            _bonusPeresortName.remove(id);
          }
          live
            ..clear()
            ..addAll(_salePeresort)
            ..addAll(_bonusPeresort);
        });
      },
    );
    if (mounted) setState(() => _busy = false);
    if (ok) widget.onDone();
  }
}
