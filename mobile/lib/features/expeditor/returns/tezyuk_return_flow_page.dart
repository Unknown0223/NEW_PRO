import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../agent/orders/order_create_models.dart' show formatMoneySpaced;
import '../expeditor_providers.dart';
import '../shared/tezyuk_expeditor_chrome.dart';
import 'expeditor_return_clients.pure.dart';
import 'tezyuk_return_chrome.dart';
import 'tezyuk_return_hero.dart';
import 'tezyuk_return_composition.dart';
import 'tezyuk_return_kind.dart';
import 'tezyuk_return_pickers.dart';
import 'tezyuk_return_tokens.dart';

class TezyukReturnFlowPage extends ConsumerStatefulWidget {
  final TezyukReturnKind kind;
  final int? initialClientId;
  final int? initialOrderId;
  final String? initialClientName;

  const TezyukReturnFlowPage({
    super.key,
    required this.kind,
    this.initialClientId,
    this.initialOrderId,
    this.initialClientName,
  });

  bool get lockClient => initialClientId != null;

  @override
  ConsumerState<TezyukReturnFlowPage> createState() =>
      _TezyukReturnFlowPageState();
}

class _TezyukReturnFlowPageState extends ConsumerState<TezyukReturnFlowPage> {
  late TezyukReturnKind _kind;
  int _slideDir = 1;
  int? _clientId;
  int? _orderId;
  bool _clientOpen = false;
  bool _orderOpen = false;
  String _clientQuery = '';
  String _orderQuery = '';
  double _clientBalance = 0;
  bool _balanceReady = false;
  int _formEpoch = 0;

  @override
  void initState() {
    super.initState();
    _kind = widget.kind;
    _clientId = widget.initialClientId;
    _orderId = widget.initialOrderId;
  }

  @override
  void didUpdateWidget(covariant TezyukReturnFlowPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.kind != widget.kind) {
      _slideDir = widget.kind.index >= _kind.index ? 1 : -1;
      _kind = widget.kind;
    }
  }

  void _selectKind(TezyukReturnKind next) {
    if (next == _kind) return;
    setState(() {
      _slideDir = next.index > _kind.index ? 1 : -1;
      _kind = next;
      _clientOpen = false;
      _orderOpen = false;
      _formEpoch++;
    });
  }

  @override
  Widget build(BuildContext context) {
    final ordersAsync = ref.watch(
      expeditorReturnByOrderOrdersProvider(
        widget.lockClient ? widget.initialClientId : null,
      ),
    );
    return Scaffold(
      backgroundColor: TezyukReturnTokens.background,
      appBar: _header(),
      body: ordersAsync.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: TezyukReturnTokens.primary),
        ),
        error: (e, _) => Center(child: Text('$e')),
        data: (data) {
          final orders = ((data['orders'] as List?) ?? const [])
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
          return _body(orders);
        },
      ),
    );
  }

  PreferredSizeWidget _header() {
    switch (_kind) {
      case TezyukReturnKind.poZakaz:
        return TezyukReturnHeader(
          title: expeditorLabel('Возврат по заказу', 'Po zakaz qaytarish'),
          subtitle: expeditorLabel('Выбор из заказа', 'Zakaz ichidan tanlash'),
          badge: expeditorLabel('1-й тип', '1-tur'),
        );
      case TezyukReturnKind.toliq:
        return TezyukReturnHeader(
          title: expeditorLabel('Полный возврат', 'To\'liq vozvrat'),
          subtitle: expeditorLabel(
            'Возврат всего заказа',
            'Butun zakazni qaytarish',
          ),
          badge: expeditorLabel('2-й тип', '2-tur'),
          badgeBg: TezyukReturnTokens.errorContainer,
          badgeFg: TezyukReturnTokens.onErrorContainer,
        );
      case TezyukReturnKind.qisman:
        return TezyukReturnHeader(
          title: expeditorLabel('Возвраты', 'Qaytarishlar'),
          subtitle: expeditorLabel(
            'Частичный возврат из продажи',
            'Savdodan qisman qaytarish',
          ),
          trailing: TextButton.icon(
            onPressed: () => setState(() {
              _orderId = null;
              _balanceReady = false;
              _formEpoch++;
            }),
            icon: const Icon(Icons.add, color: Colors.white, size: 18),
            label: Text(
              expeditorLabel('Новый', 'Yangi'),
              style: const TextStyle(color: Colors.white),
            ),
            style: TextButton.styleFrom(
              backgroundColor: TezyukReturnTokens.primary,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              minimumSize: const Size(0, 36),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(999),
              ),
            ),
          ),
        );
    }
  }

  Widget _body(List<Map<String, dynamic>> orders) {
    var clientId = _clientId;
    if (_orderId != null && clientId == null) {
      for (final o in orders) {
        if ((o['id'] as num?)?.toInt() == _orderId) {
          clientId = (o['client_id'] as num?)?.toInt();
        }
      }
    }
    final clients = groupReturnClients(orders);
    ReturnClientOption? selectedClient;
    if (widget.lockClient) {
      clientId = widget.initialClientId;
      selectedClient = lockedReturnClient(
        clients,
        clientId!,
        fallbackName: widget.initialClientName ?? '',
      );
    } else {
      for (final c in clients) {
        if (c.id == clientId) selectedClient = c;
      }
    }
    final clientOrders = clientId == null
        ? <Map<String, dynamic>>[]
        : ordersForReturnClient(orders, clientId);
    Map<String, dynamic>? selectedOrder;
    for (final o in clientOrders) {
      if ((o['id'] as num?)?.toInt() == _orderId) selectedOrder = o;
    }
    final badge = !_balanceReady
        ? null
        : (_clientBalance < 0
            ? '${expeditorLabel('Долг', 'Qarz')}: ${formatMoneySpaced(_clientBalance.abs())}'
            : (selectedClient != null
                ? expeditorLabel('Активен', 'Faol')
                : null));

    final slideContent = KeyedSubtree(
      key: ValueKey(_kind),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_kind == TezyukReturnKind.toliq && selectedOrder != null)
            TezyukReturnFullHero(
              order: selectedOrder,
              clientName: selectedClient?.name ?? '',
              composition: _orderId == null
                  ? null
                  : ref
                      .watch(expeditorReturnCompositionProvider(_orderId!))
                      .valueOrNull,
            ),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: TezyukReturnTokens.surfaceLowest,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: TezyukReturnTokens.outlineVariant),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_kind == TezyukReturnKind.qisman)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            expeditorLabel(
                              'Частичный возврат (из продажи)',
                              'Qisman qaytarish (Savdodan)',
                            ),
                            style: const TextStyle(
                              fontWeight: FontWeight.w600,
                              fontSize: 16,
                            ),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: TezyukReturnTokens.secondaryContainer,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            expeditorLabel('3-й тип', '3-tur'),
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: TezyukReturnTokens.onSecondaryContainer,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                TezyukReturnClientPicker(
                  clients: clients,
                  selected: selectedClient,
                  open: _clientOpen,
                  query: _clientQuery,
                  badge: badge,
                  locked: widget.lockClient,
                  onQuery: (v) => setState(() => _clientQuery = v),
                  onToggle: () => setState(() {
                    _clientOpen = !_clientOpen;
                    _orderOpen = false;
                  }),
                  onSelect: (c) => setState(() {
                    _clientId = c.id;
                    _clientOpen = false;
                    _orderId = null;
                    _clientBalance = 0;
                    _balanceReady = false;
                    _formEpoch++;
                  }),
                ),
                const SizedBox(height: 12),
                TezyukReturnOrderPicker(
                  clientName: selectedClient?.name ?? '',
                  orders: clientOrders,
                  selected: selectedOrder,
                  open: _orderOpen,
                  query: _orderQuery,
                  onQuery: (v) => setState(() => _orderQuery = v),
                  onToggle: () => setState(() {
                    _orderOpen = !_orderOpen;
                    _clientOpen = false;
                  }),
                  onSelect: (o) => setState(() {
                    _clientId = clientId;
                    _orderId = (o['id'] as num?)?.toInt();
                    _orderOpen = false;
                    _clientBalance = 0;
                    _balanceReady = false;
                    _formEpoch++;
                  }),
                ),
                if (_orderId != null) ...[
                  const SizedBox(height: 12),
                  TezyukReturnComposition(
                    key: ValueKey('$_kind-$_orderId-$_formEpoch'),
                    kind: _kind,
                    orderId: _orderId!,
                    clientName: selectedClient?.name ?? '',
                    orderNo: '${selectedOrder?['number'] ?? _orderId}',
                    onBalance: (v) {
                      if (_clientBalance != v || !_balanceReady) {
                        WidgetsBinding.instance.addPostFrameCallback((_) {
                          if (mounted) {
                            setState(() {
                              _clientBalance = v;
                              _balanceReady = true;
                            });
                          }
                        });
                      }
                    },
                    onDone: () => setState(() {
                      _orderId = null;
                      _balanceReady = false;
                      _formEpoch++;
                    }),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
      children: [
        TezyukReturnTypeTabs(current: _kind, onSelect: _selectKind),
        const SizedBox(height: 12),
        ClipRect(
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 380),
            reverseDuration: const Duration(milliseconds: 300),
            switchInCurve: Curves.easeOutCubic,
            switchOutCurve: Curves.easeInCubic,
            layoutBuilder: (currentChild, previousChildren) => Stack(
              alignment: Alignment.topCenter,
              children: [
                ...previousChildren,
                if (currentChild != null) currentChild,
              ],
            ),
            transitionBuilder: (child, animation) {
              final isIncoming = child.key == ValueKey(_kind);
              final begin = Offset(
                isIncoming ? _slideDir * 0.24 : -_slideDir * 0.24,
                0,
              );
              return SlideTransition(
                position: Tween<Offset>(
                  begin: begin,
                  end: Offset.zero,
                ).animate(animation),
                child: FadeTransition(opacity: animation, child: child),
              );
            },
            child: slideContent,
          ),
        ),
      ],
    );
  }

}
