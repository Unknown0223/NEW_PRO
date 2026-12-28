import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../expeditor_providers.dart';

/// Kassir qaytargan to'lovlar keshini yangilab turadi.
class ExpeditorReturnedPaymentsPoller extends ConsumerStatefulWidget {
  final Widget child;
  const ExpeditorReturnedPaymentsPoller({super.key, required this.child});

  @override
  ConsumerState<ExpeditorReturnedPaymentsPoller> createState() =>
      _ExpeditorReturnedPaymentsPollerState();
}

class _ExpeditorReturnedPaymentsPollerState
    extends ConsumerState<ExpeditorReturnedPaymentsPoller>
    with WidgetsBindingObserver {
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _poll = Timer.periodic(const Duration(seconds: 15), (_) {
      if (mounted) _refresh();
    });
  }

  @override
  void dispose() {
    _poll?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _refresh();
  }

  void _refresh() {
    ref.invalidate(expeditorReturnedPaymentsProvider);
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(expeditorReturnedPaymentsProvider);
    return widget.child;
  }
}
