# Agent foto local-first Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agent rasmi olingach telefonda darhol saqlanadi va ko‘rinadi; sinxron bo‘lgach veb dashboard foto tahlili yangilanadi; videodagi qolgan 6–12 bandlar tuzatiladi.

**Architecture:** `captureAndUploadPhotoReport` va `replacePhotoReport` avval `PhotoReportQueue.enqueue` qiladi va UI ga manfiy id qaytaradi. Server POST faqat `PhotoReportQueue.flush` orqali, fonda. Mijoz kartasi avval SQLite pending ni chizadi. Veb snapshot va foto feed fokusda yangilanadi.

**Tech Stack:** Flutter/Dart, Riverpod, sqflite, Next.js, Vitest, Flutter test.
**Spec:** `docs/superpowers/specs/2026-12-12-agent-photo-local-first-design.md`

## Global Constraints

- Mavjud `PhotoReportQueue`, manfiy id, `MediaImage` lokal fayl.
- `captureAndUploadPhotoReport` chaqiruvchilari: mijoz kartasi, vizit, buyurtma. Bitta oqim.
- Telefonda yuborilmagan rasm veb dashboardga chiqmaydi.
- Tanlov yorlig‘i: faqat nom. Qidiruvda kod qoladi.
- UI matnlari ruscha.
- Yangi kod `audit:max-loc` (≤400). `client_detail_screen.dart` (1514) va `client_photo_report_flow.dart` (582) legacy; ularga yangi mantiq qo‘shilmaydi, yordamchi faylga chiqariladi.
- Commit faqat foydalanuvchi so‘rasa.
- Tekshiruv: `flutter test` (mobile), `npm run lint:errors --prefix frontend`, `npm run typecheck --prefix frontend`, `cd backend && npx tsc -p tsconfig.json --noEmit`, `npm run audit:max-loc`.

## Review Focus

- Internet yo‘q: rasm baribir lokalda, karta spinnerda qolmaydi, hisoblagich ≥1.
- Flush muvaffaqiyatsiz: rasm navbatda, karta lokal faylni ko‘rsatadi, dashboard o‘zgarmaydi.
- Flush muvaffaqiyatli: pending kamayadi, karta server rasmini oladi, dashboard fokusda yangi sonni ko‘rsatadi.
- Kartani qayta ochish, server sekin: pending rasm birinchi kadrda bor.
- «Мои заказы» oldin 01.12 da qolgan: sahifa ochilganda bugungi ish kuni sanasi.

---

## File map

| File | Role |
|------|------|
| Create `mobile/lib/core/sync/photo_report_local_first.dart` | enqueue keyin darhol qaytish; flush chaqiruvi |
| Create `mobile/lib/features/agent/clients/client_photo_card_state.dart` | pending-first merge; spinner qoidasi |
| Create `mobile/lib/features/agent/home/home_orders_sum.dart` | dashboard yo‘qligida lokal summa; aniq format |
| Create `mobile/lib/features/agent/orders/orders_page_date.dart` | sahifa ochilganda bugungi sana |
| Create `mobile/lib/core/ui/agent_toast_layout.dart` | toast tepasi: status + app bar ostida |
| Create `mobile/lib/core/ui/visit_outlet_label.dart` | vizit qatori yorlig‘i, kodsiz |
| Modify `mobile/lib/features/agent/clients/client_photo_report_flow.dart` | POST o‘rniga local-first |
| Modify `mobile/lib/features/agent/clients/client_detail_screen.dart` | pending-first; strip spinner yo‘q; Позвонить/Локация; gapless thumb |
| Modify `mobile/lib/core/api/media_url.dart` | `gaplessPlayback: true` lokal `Image.file` |
| Modify `mobile/lib/core/ui/agent_ui.dart` | `showAgentToast` yangi margin |
| Modify `mobile/lib/core/ui/agent_visit_ui.dart` | kodni yorliqdan olib tashlash |
| Modify `mobile/lib/features/agent/home/agent_home_page.dart` | summa helper |
| Modify `mobile/lib/features/agent/orders/agent_orders_page.dart` | ochilganda bugun; date picker `locale: ru` |
| Modify `mobile/lib/main.dart` | localizations + locale |
| Modify `mobile/pubspec.yaml` | `flutter_localizations` SDK |
| Modify `frontend/components/dashboard/dashboard-home.tsx` | snapshot `STALE.live`, `refetchOnWindowFocus: true` |
| Modify `frontend/components/dashboard/supervisor/pro/supervisor-photo-pro-page.tsx` | feed xuddi shu |
| Modify `frontend/components/dashboard/supervisor/supervisor-photo-report-modal.tsx` | modal xuddi shu |
| Test `mobile/test/unit/photo_report_local_first_test.dart` | qaytish POST kutmaydi |
| Test `mobile/test/unit/client_photo_card_state_test.dart` | pending-first, spinner |
| Test `mobile/test/unit/home_orders_sum_test.dart` | 0 sakrash, aniq summa |
| Test `mobile/test/unit/orders_page_date_test.dart` | ochilish sanasi |
| Test `mobile/test/unit/agent_toast_layout_test.dart` | toast header ostida |
| Test `mobile/test/unit/visit_outlet_label_test.dart` | kod yo‘q |
| Test `frontend/tests/dashboard-photo-stale.contract.test.ts` | live + focus refetch |

Flush qarori (spec builder): capture dan keyin to‘g‘ridan-to‘g‘ri `PhotoReportQueue.flush`. Sync engine shart emas. Dashboard qarori: `STALE.live` va `refetchOnWindowFocus: true`.

---

### Task 1: Local-first saqlash

**Files:**
- Create: `mobile/lib/core/sync/photo_report_local_first.dart`
- Modify: `mobile/lib/features/agent/clients/client_photo_report_flow.dart`
- Test: `mobile/test/unit/photo_report_local_first_test.dart`

**Interfaces:**
- Consumes: `PhotoReportQueue.enqueue`, `PhotoReportQueue.flush`, `ClientPhotoReport`
- Produces:
  - `Future<ClientPhotoReport?> savePhotoReportLocalFirst({required Future<ClientPhotoReport?> Function() enqueue, required void Function() startFlush})`
  - `void startPhotoReportFlushInBackground({required MobileApi api, required String slug, PhotoConfig? photoConfig, VoidCallback? onDone})`

- [ ] **Step 1: Write the failing test**

```dart
test('returns queued row without waiting for flush', () async {
  var flushStarted = false;
  final queued = ClientPhotoReport(id: -3, imageUrl: r'C:\p\a.jpg', createdAt: '2026-12-12T12:00:00.000Z');
  final started = DateTime.now();
  final row = await savePhotoReportLocalFirst(
    enqueue: () async => queued,
    startFlush: () {
      flushStarted = true;
    },
  );
  expect(row?.id, -3);
  expect(flushStarted, isTrue);
  expect(DateTime.now().difference(started).inMilliseconds, lessThan(200));
});

test('does not start flush when enqueue returns null', () async {
  var flushStarted = false;
  final row = await savePhotoReportLocalFirst(
    enqueue: () async => null,
    startFlush: () => flushStarted = true,
  );
  expect(row, isNull);
  expect(flushStarted, isFalse);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/unit/photo_report_local_first_test.dart`
Expected: FAIL, `savePhotoReportLocalFirst` topilmaydi.

- [ ] **Step 3: Implement helpers and switch capture/replace**

`savePhotoReportLocalFirst` enqueue ni kutadi, null bo‘lsa flush chaqirmaydi, aks holda `startFlush()` ni `unawaited` qilmasdan sinxron chaqiradi (flush o‘zi async, UI kutmaydi) va queued qatorni qaytaradi.

`startPhotoReportFlushInBackground` `PhotoReportQueue.flush` ni chaqiradi, tugagach `onDone`.

`captureAndUploadPhotoReport`: siqishdan keyin POST yo‘q. `enqueue` + `savePhotoReportLocalFirst`. Flush `ref.read(mobileApiProvider)` va slug bilan. Muvaffaqiyat toasti: `Foto saqlandi`. `replacePhotoReport` ham shu yo‘l; eski pending yangi enqueue dan keyin o‘chadi; eski server id o‘chirish flush muvaffaqiyatidan keyin, xato bo‘lsa eski qator qoladi.

- [ ] **Step 4: Run test to verify it passes**

Run: `flutter test test/unit/photo_report_local_first_test.dart`
Expected: PASS

---

### Task 2: Karta pending-first

**Files:**
- Create: `mobile/lib/features/agent/clients/client_photo_card_state.dart`
- Modify: `mobile/lib/features/agent/clients/client_detail_screen.dart`
- Test: `mobile/test/unit/client_photo_card_state_test.dart`

**Interfaces:**
- Consumes: `mergeServerAndPendingPhotoReports`, `photoReportsForToday`, `ClientPhotoReport`
- Produces:
  - `List<ClientPhotoReport> clientCardPhotosPendingFirst({required List<ClientPhotoReport> pending, required List<ClientPhotoReport> server})`
  - `bool clientPhotoStripShowsSpinner({required bool photosLoading, required bool photosEmpty, required bool capturing})`

- [ ] **Step 1: Write the failing test**

```dart
test('pending photo is visible before server list arrives', () {
  final pending = [
    ClientPhotoReport(id: -1, imageUrl: r'C:\p\a.jpg', createdAt: DateTime.now().toUtc().toIso8601String()),
  ];
  final shown = clientCardPhotosPendingFirst(pending: pending, server: const []);
  expect(shown.single.id, -1);
});

test('strip spinner only when empty and loading, never while capturing', () {
  expect(clientPhotoStripShowsSpinner(photosLoading: true, photosEmpty: true, capturing: false), isTrue);
  expect(clientPhotoStripShowsSpinner(photosLoading: true, photosEmpty: false, capturing: false), isFalse);
  expect(clientPhotoStripShowsSpinner(photosLoading: false, photosEmpty: true, capturing: true), isFalse);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `flutter test test/unit/client_photo_card_state_test.dart`
Expected: FAIL, funksiyalar yo‘q.

- [ ] **Step 3: Implement and wire client detail**

`_loadPhotos`: avval `getPendingPhotoReports` + `pendingPhotoReportsForClient`, `setState` pending bilan, keyin server. Server xato bo‘lsa pending qoladi.

Build: `_photoUploading` stripni almashtirmaydi. Spinner faqat `clientPhotoStripShowsSpinner`. Capture dan keyin `pendingPhotoCountProvider` va `homeStatsProvider` invalidate. Flush `onDone` da `_loadPhotos` va yana invalidate.

- [ ] **Step 4: Run tests**

Run: `flutter test test/unit/client_photo_card_state_test.dart test/unit/pending_photo_report_map_test.dart`
Expected: PASS

---

### Task 3: Bosh sahifa summasi va buyurtmalar sanasi

**Files:**
- Create: `mobile/lib/features/agent/home/home_orders_sum.dart`
- Create: `mobile/lib/features/agent/orders/orders_page_date.dart`
- Modify: `mobile/lib/features/agent/home/agent_home_page.dart`
- Modify: `mobile/lib/features/agent/orders/agent_orders_page.dart`
- Test: `mobile/test/unit/home_orders_sum_test.dart`
- Test: `mobile/test/unit/orders_page_date_test.dart`

**Interfaces:**
- Produces:
  - `double homeOrdersSumValue({required double? dashboardSum, required double localTodaySum})`
  - `String homeOrdersSumLabel(double value)` — `formatMoneySpaced`
  - `String ordersHistoryDateOnPageOpen(DateTime workRegionNow)`

- [ ] **Step 1: Write the failing tests**

```dart
test('uses local today sum while dashboard is missing', () {
  expect(homeOrdersSumValue(dashboardSum: null, localTodaySum: 2154000), 2154000);
});

test('label is spaced full amount not 2.2M', () {
  expect(homeOrdersSumLabel(2154000), '2 154 000');
});

test('page open date is work-region today', () {
  expect(ordersHistoryDateOnPageOpen(DateTime(2026, 12, 12, 17, 15)), '2026-12-12');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `flutter test test/unit/home_orders_sum_test.dart test/unit/orders_page_date_test.dart`
Expected: FAIL

- [ ] **Step 3: Implement**

Home: lokal bugungi summa `AppDatabase().getOrders()` + `toWorkRegionFromIso` + `total`/`total_sum`. Dashboard kelgach dashboard qiymati. Label `homeOrdersSumLabel`. `_formatSum` shu kartada ishlatilmaydi.

`AgentOrdersPage.initState`: `ordersHistoryDateProvider` ni `ordersHistoryDateOnPageOpen(workRegionNow())` ga qo‘yadi.

`showDatePicker(..., locale: const Locale('ru'))`.

- [ ] **Step 4: Run tests**

Run: `flutter test test/unit/home_orders_sum_test.dart test/unit/orders_page_date_test.dart`
Expected: PASS. Label aniq `formatMoneySpaced(2154000)` natijasiga mos kelishi kerak; agar format boshqacha bo‘lsa, kutilgan satr `formatMoneySpaced` dan olinadi, `2.2M` bo‘lmasligi assert qilinadi.

---

### Task 4: Til, toast, vizit yorlig‘i, thumbnail

**Files:**
- Create: `mobile/lib/core/ui/agent_toast_layout.dart`
- Create: `mobile/lib/core/ui/visit_outlet_label.dart`
- Modify: `mobile/pubspec.yaml`
- Modify: `mobile/lib/main.dart`
- Modify: `mobile/lib/core/ui/agent_ui.dart`
- Modify: `mobile/lib/core/ui/agent_visit_ui.dart`
- Modify: `mobile/lib/features/agent/clients/client_detail_screen.dart`
- Modify: `mobile/lib/core/api/media_url.dart`
- Test: `mobile/test/unit/agent_toast_layout_test.dart`
- Test: `mobile/test/unit/visit_outlet_label_test.dart`

**Interfaces:**
- Produces:
  - `double agentToastTopOffset({required double statusBar, required double toolbarHeight})` → `statusBar + toolbarHeight + 8`
  - `String visitOutletSecondaryLabel({String? visitDays})` — kod yo‘q
  - `String startVisitSecondaryLabel()` → `S.noOrderToday`

- [ ] **Step 1: Write the failing tests**

```dart
test('toast sits below status bar and toolbar', () {
  expect(agentToastTopOffset(statusBar: 24, toolbarHeight: 56), 88);
});

test('visit secondary label has no client code', () {
  expect(visitOutletSecondaryLabel(visitDays: 'Пн'), isNot(contains('g2_')));
  expect(visitOutletSecondaryLabel(visitDays: 'Пн'), 'Пн');
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `flutter test test/unit/agent_toast_layout_test.dart test/unit/visit_outlet_label_test.dart`
Expected: FAIL

- [ ] **Step 3: Implement**

`pubspec.yaml` dependencies:

```yaml
  flutter_localizations:
    sdk: flutter
```

`main.dart` `MaterialApp.router`:

```dart
locale: const Locale('ru'),
supportedLocales: const [Locale('ru'), Locale('uz')],
localizationsDelegates: const [
  GlobalMaterialLocalizations.delegate,
  GlobalWidgetsLocalizations.delegate,
  GlobalCupertinoLocalizations.delegate,
],
```

Mijoz kartasi tugmalari: `Позвонить`, `Локация`.

`showAgentToast`: floating snackbar `margin` tepadan `agentToastTopOffset`. Hozirgi `bottomMargin` hiylasi olib tashlanadi.

`AgentVisitOutletCard`: `Text(code)` olib tashlanadi, `visitDays` qoladi. `StartVisitClientTile` subtitle: faqat `S.noOrderToday`.

`MediaImage` lokal `Image.file`: `gaplessPlayback: true`. `_PhotoReportThumb` ham shu.

`flutter pub get` `mobile` ichida.

- [ ] **Step 4: Run tests**

Run: `flutter test test/unit/agent_toast_layout_test.dart test/unit/visit_outlet_label_test.dart`
Expected: PASS

---

### Task 5: Dashboard yangilanishi

**Files:**
- Modify: `frontend/components/dashboard/dashboard-home.tsx:119-124`
- Modify: `frontend/components/dashboard/supervisor/pro/supervisor-photo-pro-page.tsx:88-92`
- Modify: `frontend/components/dashboard/supervisor/supervisor-photo-report-modal.tsx` (`staleTime: STALE.report`)
- Test: `frontend/tests/dashboard-photo-stale.contract.test.ts`

**Interfaces:**
- Consumes: `STALE.live` (`20 * 1000`)
- Produces: snapshot, photo feed, photo modal queries with `staleTime: STALE.live` and `refetchOnWindowFocus: true`

- [ ] **Step 1: Write the failing contract test**

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..");

function src(rel: string) {
  return readFileSync(join(root, rel), "utf8");
}

describe("dashboard photo queries refresh after sync", () => {
  it("supervisor snapshot uses live stale and window focus", () => {
    const text = src("components/dashboard/dashboard-home.tsx");
    expect(text).toContain("staleTime: STALE.live");
    expect(text).toContain("refetchOnWindowFocus: true");
  });

  it("photo feed uses live stale and window focus", () => {
    const text = src("components/dashboard/supervisor/pro/supervisor-photo-pro-page.tsx");
    expect(text).toContain("staleTime: STALE.live");
    expect(text).toContain("refetchOnWindowFocus: true");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test --prefix frontend -- tests/dashboard-photo-stale.contract.test.ts`
Expected: FAIL, hozir `STALE.report` va `refetchOnWindowFocus: false`.

- [ ] **Step 3: Update the three query sites**

Faqat foto bilan bog‘liq so‘rovlar. Boshqa dashboard so‘rovlari o‘zgarmaydi.

- [ ] **Step 4: Run test**

Run: `npm run test --prefix frontend -- tests/dashboard-photo-stale.contract.test.ts`
Expected: PASS

- [ ] **Step 5: Frontend gates**

Run: `npm run lint:errors --prefix frontend`
Run: `npm run typecheck --prefix frontend`
Expected: exit 0

---

### Task 6: To‘liq tekshiruv

**Files:** none new

- [ ] **Step 1: Mobile tests**

Run: `flutter test` in `mobile`
Expected: PASS. Oldindan qizil testlar bo‘lsa, nomini hisobotda yoz.

- [ ] **Step 2: Backend types**

Run: `cd backend && npx tsc -p tsconfig.json --noEmit`
Expected: exit 0. Backend o‘zgarmasa ham gate shu.

- [ ] **Step 3: File size**

Run: `npm run audit:max-loc`
Expected: yangi fayllar ≤400; legacy allowlist buzilmagan.

- [ ] **Step 4: Review Focus tests**

Internet yo‘q / flush fail: Task 1 testlari `enqueue` null va flush chaqirilmasligi; Task 2 pending server bo‘shligida ko‘rinishi.
Qayta ochish: Task 2 pending-first.
Sana: Task 3.
Dashboard fokus: Task 5.

---

## Self-review

- Spec maqsadlari Task 1–5 da bor. Unsynced foto vebga chiqmaydi.
- Review Focus testlari Task 1, 2, 3, 5 da.
- Commit qadamlari yo‘q.