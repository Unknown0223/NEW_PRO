import 'package:flutter_test/flutter_test.dart';
import 'package:salesdoc_mobile/core/sync/photo_flush_gate.dart';

void main() {
  test('second flush waits and does not run beside the first', () async {
    final gate = PhotoFlushGate();
    var running = 0;
    var maxRunning = 0;
    var calls = 0;

    Future<int> work() async {
      calls++;
      running++;
      if (running > maxRunning) maxRunning = running;
      await Future<void>.delayed(const Duration(milliseconds: 40));
      running--;
      return calls;
    }

    final first = gate.run(work);
    final second = gate.run(work);
    final results = await Future.wait([first, second]);

    expect(maxRunning, 1);
    expect(calls, 2);
    expect(results, [1, 2]);
  });

  test('two flushes upload one pending photo once', () async {
    final gate = PhotoFlushGate();
    final pending = <int>[7];
    final sent = <int>[];

    Future<int> flushOnce() {
      return gate.run(() async {
        final rows = List<int>.from(pending);
        var uploaded = 0;
        for (final id in rows) {
          await Future<void>.delayed(const Duration(milliseconds: 20));
          sent.add(id);
          pending.remove(id);
          uploaded++;
        }
        return uploaded;
      });
    }

    final results = await Future.wait([flushOnce(), flushOnce()]);

    expect(sent, [7]);
    expect(results.fold<int>(0, (sum, n) => sum + n), 1);
  });
}
