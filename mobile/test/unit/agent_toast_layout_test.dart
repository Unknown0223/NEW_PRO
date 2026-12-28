import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/ui/agent_toast_layout.dart';

void main() {
  test('toast sits below status bar and toolbar', () {
    expect(agentToastTopOffset(statusBar: 24, toolbarHeight: 56), 88);
  });
}
