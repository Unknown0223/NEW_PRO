import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

/// Overlay / push sahifa: stack bo‘lsa pop, aks holda asosiy tabga.
void popOrGoHome(BuildContext context) {
  if (context.canPop()) {
    context.pop();
    return;
  }
  context.go('/home');
}

/// Material AppBar leading — `Icons.arrow_back` + [popOrGoHome].
Widget appBarBackLeading(BuildContext context) {
  return IconButton(
    icon: const Icon(Icons.arrow_back),
    tooltip: MaterialLocalizations.of(context).backButtonTooltip,
    onPressed: () => popOrGoHome(context),
  );
}
