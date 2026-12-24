/// Stitch qaytarish turlari — har biri alohida sahifa.
enum TezyukReturnKind { poZakaz, toliq, qisman }

extension TezyukReturnKindX on TezyukReturnKind {
  String get route {
    switch (this) {
      case TezyukReturnKind.poZakaz:
        return '/exp-return-by-order';
      case TezyukReturnKind.toliq:
        return '/exp-return-full';
      case TezyukReturnKind.qisman:
        return '/returns';
    }
  }
}
