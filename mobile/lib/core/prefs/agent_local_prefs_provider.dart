import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/expeditor/shared/tezyuk_expeditor_chrome.dart';
import 'agent_local_prefs.dart';

final agentLocalPrefsProvider =
    AsyncNotifierProvider<AgentLocalPrefsNotifier, AgentLocalPrefs>(AgentLocalPrefsNotifier.new);

class AgentLocalPrefsNotifier extends AsyncNotifier<AgentLocalPrefs> {
  @override
  Future<AgentLocalPrefs> build() async {
    final prefs = await AgentLocalPrefs.load();
    setExpeditorUiLocale(prefs.locale);
    return prefs;
  }

  Future<void> setPrefs(AgentLocalPrefs Function(AgentLocalPrefs current) fn) async {
    final current = state.valueOrNull ?? const AgentLocalPrefs();
    final next = fn(current);
    await next.save();
    setExpeditorUiLocale(next.locale);
    state = AsyncData(next);
  }

  Future<void> reload() async {
    state = const AsyncLoading();
    final prefs = await AgentLocalPrefs.load();
    setExpeditorUiLocale(prefs.locale);
    state = AsyncData(prefs);
  }
}
