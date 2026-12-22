class AiTable {
  final String title;
  final String summary;
  final List<String> columns;
  final List<List<String>> rows;

  const AiTable({
    required this.title,
    required this.summary,
    required this.columns,
    required this.rows,
  });
}

class AiAction {
  final String kind;
  final String tool;
  final String token;
  final String title;
  final String summary;
  final List<String> columns;
  final List<List<String>> rows;
  final String expiresAt;

  const AiAction({
    required this.kind,
    required this.tool,
    required this.token,
    required this.title,
    required this.summary,
    required this.columns,
    required this.rows,
    required this.expiresAt,
  });
}

class AiDenied {
  final String tool;
  final String reason;
  const AiDenied({required this.tool, required this.reason});
}

class AiAnswer {
  final String title;
  final String intent;
  final List<String> summary;
  final List<String> lines;
  final List<AiTable> groups;
  final List<AiAction> actions;
  final List<AiDenied> denied;

  const AiAnswer({
    required this.title,
    required this.intent,
    required this.summary,
    required this.lines,
    required this.groups,
    required this.actions,
    required this.denied,
  });
}

class AiExample {
  final String question;
  final String hint;
  const AiExample({required this.question, required this.hint});
}

Map<String, dynamic> _asMap(dynamic value) {
  if (value is Map<String, dynamic>) return value;
  if (value is Map) return Map<String, dynamic>.from(value);
  return <String, dynamic>{};
}

List<String> _stringList(dynamic value) {
  if (value is! List) return const [];
  return value.map((e) => e?.toString() ?? '').toList();
}

List<List<String>> _rowList(dynamic value) {
  if (value is! List) return const [];
  return value.map((row) {
    if (row is! List) return <String>[row?.toString() ?? ''];
    return row.map((cell) => cell?.toString() ?? '').toList();
  }).toList();
}

AiTable _parseTable(dynamic raw) {
  final m = _asMap(raw);
  return AiTable(
    title: m['title']?.toString() ?? '',
    summary: m['summary']?.toString() ?? '',
    columns: _stringList(m['columns']),
    rows: _rowList(m['rows']),
  );
}

AiAction _parseAction(dynamic raw) {
  final m = _asMap(raw);
  return AiAction(
    kind: m['kind']?.toString() ?? 'confirm',
    tool: m['tool']?.toString() ?? '',
    token: m['token']?.toString() ?? '',
    title: m['title']?.toString() ?? '',
    summary: m['summary']?.toString() ?? '',
    columns: _stringList(m['columns']),
    rows: _rowList(m['rows']),
    expiresAt: m['expiresAt']?.toString() ?? '',
  );
}

AiDenied _parseDenied(dynamic raw) {
  final m = _asMap(raw);
  return AiDenied(
    tool: m['tool']?.toString() ?? '',
    reason: m['reason']?.toString() ?? '',
  );
}

AiAnswer parseAiAnswer(dynamic raw) {
  final m = _asMap(raw);
  final groups = m['groups'];
  final actions = m['actions'];
  final denied = m['denied'];
  return AiAnswer(
    title: m['title']?.toString() ?? '',
    intent: m['intent']?.toString() ?? '',
    summary: _stringList(m['summary']),
    lines: _stringList(m['lines']),
    groups: groups is List ? groups.map(_parseTable).toList() : const [],
    actions: actions is List ? actions.map(_parseAction).toList() : const [],
    denied: denied is List ? denied.map(_parseDenied).toList() : const [],
  );
}

List<AiExample> parseAiExamples(dynamic raw) {
  final m = _asMap(raw);
  final list = m['examples'];
  if (list is! List) return const [];
  return list
      .map((item) {
        if (item is String) return AiExample(question: item, hint: '');
        final row = _asMap(item);
        return AiExample(
          question: row['question']?.toString() ?? '',
          hint: row['hint']?.toString() ?? '',
        );
      })
      .where((e) => e.question.trim().isNotEmpty)
      .toList();
}
