/// Bir vaqtda faqat bitta foto flush. Ikkinchi chaqiriq birinchisini kutadi,
/// keyin o‘z navbatini yuboradi — bir xil rasm ikki marta ketmasin.
class PhotoFlushGate {
  Future<void> _tail = Future<void>.value();

  Future<T> run<T>(Future<T> Function() action) {
    final previous = _tail;
    late final Future<T> current;
    current = previous.catchError((_) {}).then((_) => action());
    _tail = current.then((_) {}, onError: (_) {});
    return current;
  }
}
