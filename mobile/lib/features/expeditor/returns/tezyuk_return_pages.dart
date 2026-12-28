import 'package:flutter/material.dart';

import '../../../core/config/app_product.dart';
import 'expeditor_return_by_order_page.dart';
import 'expeditor_returns_page.dart';
import 'tezyuk_return_flow_page.dart';
import 'tezyuk_return_kind.dart';

/// Stitch `qaytarishlar`.
class ExpeditorQaytarishlarPage extends StatelessWidget {
  final int? initialClientId;
  final int? initialOrderId;
  final String? initialClientName;
  const ExpeditorQaytarishlarPage({
    super.key,
    this.initialClientId,
    this.initialOrderId,
    this.initialClientName,
  });

  @override
  Widget build(BuildContext context) {
    if (!useTezyukExpeditorUi) return const ExpeditorReturnsPage();
    return TezyukReturnFlowPage(
      kind: TezyukReturnKind.qisman,
      initialClientId: initialClientId,
      initialOrderId: initialOrderId,
      initialClientName: initialClientName,
    );
  }
}

/// Stitch `po_zakaz_qaytarish`.
class ExpeditorPoZakazPage extends StatelessWidget {
  final int? initialClientId;
  final int? initialOrderId;
  final String? initialClientName;
  const ExpeditorPoZakazPage({
    super.key,
    this.initialClientId,
    this.initialOrderId,
    this.initialClientName,
  });

  @override
  Widget build(BuildContext context) {
    if (!useTezyukExpeditorUi) {
      return ExpeditorReturnByOrderPage(
        initialClientId: initialClientId,
        initialOrderId: initialOrderId,
      );
    }
    return TezyukReturnFlowPage(
      kind: TezyukReturnKind.poZakaz,
      initialClientId: initialClientId,
      initialOrderId: initialOrderId,
      initialClientName: initialClientName,
    );
  }
}

/// Stitch `to_liq_vozvrat`.
class ExpeditorToliqVozvratPage extends StatelessWidget {
  final int? initialClientId;
  final int? initialOrderId;
  final String? initialClientName;
  const ExpeditorToliqVozvratPage({
    super.key,
    this.initialClientId,
    this.initialOrderId,
    this.initialClientName,
  });

  @override
  Widget build(BuildContext context) {
    if (!useTezyukExpeditorUi) {
      return ExpeditorReturnByOrderPage(
        initialClientId: initialClientId,
        initialOrderId: initialOrderId,
      );
    }
    return TezyukReturnFlowPage(
      kind: TezyukReturnKind.toliq,
      initialClientId: initialClientId,
      initialOrderId: initialOrderId,
      initialClientName: initialClientName,
    );
  }
}
