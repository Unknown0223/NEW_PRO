"""
SALEC AI — intent dataset generatori (to'liq tizim boyicha).

Barcha intentlar uchun o'zbek/rus namunalarini yaratadi:
  1. Qo'lda yozilgan paraphrase shablonlari (intent katalogi asosida)
  2. Typo augmentatsiya (tirnoq/klaviatura xatolari)
  3. Sinonim almashinuvi
  4. Salbiy namunalar (domaindan tashqari savollar → help.capabilities)

Ishga tushirish:
  .venv/bin/python generate_dataset.py
Chiqish: data/train.jsonl, data/val.jsonl, data/test.jsonl
"""
from __future__ import annotations

import json
import random
import re
from pathlib import Path

SEED = 42
rng = random.Random(SEED)

DATA_DIR = Path(__file__).parent / "data"

# ──────────────────────────────────────────────────────────────────────
# Har bir intent uchun paraphrase shablonlari (uz + ru).
# {n} = raqam, {s} = SKU, {d} = sana, {q} = ism (keyinchalik almashtiriladi)
# ──────────────────────────────────────────────────────────────────────

TEMPLATES: dict[str, list[str]] = {
    "overview": [
        "umumiy holat", "umumiy ma'lumot", "hamma narsa qanday", "barchasi qanday",
        "kompaniya ahvoli", "bugungi umumiy holat", "nima bo'layapti",
        "общая картина", "сводка по всему", "что происходит", "общее состояние",
        "покажи всё", "обзор компании",
    ],
    "dashboard.stats": [
        "bugungi ko'rsatkichlar", "asosiy ko'rsatkichlar", "dashboard och",
        "bugungi holat", "statistika bugun", "kpi bugun",
        "статистика за сегодня", "покажи статистику", "показатели", "дашборд",
    ],
    "dashboard.finance": [
        "moliyaviy dashboard", "finans ko'rsatkichlari", "moliya holati",
        "moliyaviy umumiy holat", "финансовый дашборд", "финансовые показатели",
        "покажи финансы",
    ],
    "sales.summary": [
        "bugun savdo qancha bo'ldi", "savdo qancha", "tushum qancha",
        "oxirgi kun savdo", "savdo natijasi", "qancha sotildi",
        "сколько продаж", "выручка за сегодня", "сумма продаж", "оборот",
        "продажи за период", "savdo hisoboti",
    ],
    "sales.trend": [
        "savdo dinamikasi", "kunlik savdo grafigi", "savdo trendi",
        "tushum dinamikasi", "динамика продаж", "график продаж", "по дням",
    ],
    "sales.by_agent": [
        "agentlar savdo", "qaysi agent ko'p sotdi", "agent bo'yicha savdo",
        "sotuvchilar natijasi", "продажи по агентам", "результаты агентов",
        "кто больше продал",
    ],
    "sales.by_product": [
        "top mahsulotlar", "qaysi mahsulot ko'p sotilgan", "mahsulotlar savdosi",
        "eng ko'p sotilgan tovarlar", "топ товаров", "продажи товаров",
        "самые продаваемые товары",
    ],
    "sales.by_client": [
        "mijozlar savdosi", "qaysi mijoz ko'p olgan", "mijoz bo'yicha savdo",
        "продажи по клиентам", "самые активные клиенты", "клиентский оборот",
    ],
    "payments.list": [
        "to'lovlar ro'yxati", "oxirgi kun to'lovlar", "to'lovlar qancha",
        "kassa to'lovlar", "tushgan to'lovlar", "показать платежи",
        "список платежей", "оплаты за период", "какие поступления",
    ],
    "orders.list": [
        "buyurtmalar ro'yxati", "barcha buyurtmalar", "oxirgi buyurtmalar",
        "buyurtma ro'yxatini ko'rsat", "заказы", "покажи заказы",
        "список заказов", "недавние заказы",
    ],
    "orders.detail": [
        "buyurtma tafsilotlari", "buyurtma #{n} haqida", "buyurtma #{n} tafsilotlari",
        "buyurtma raqami {n} kimdan", "заказ #{n} детали", "подробности заказа #{n}",
        "информация по заказу {n}",
    ],
    "returns.list": [
        "qaytimlar ro'yxati", "ovoz qaytarishlar", "vozvratlar",
        "qaytarilgan buyurtmalar", "возвраты", "покажи возвраты", "список возвратов",
    ],
    "returns.detail": [
        "qaytarish tafsilotlari", "qaytarish #{n} haqida", "vozvrat #{n} detali",
        "подробности возврата #{n}", "информация по возврату {n}",
    ],
    "consignment.list": [
        "konsignatsiya qarzlari", "qarz omborda", "konsignatsiya hisoboti",
        "agent qarzlari", "консигнационная задолженность", "долги консигнации",
        "покажи консигнацию",
    ],
    "branch.stats": [
        "filial statistikasi", "filial bo'yicha savdo", "filial natijalari",
        "branch statistika", "статистика по филиалам", "показатели филиала",
    ],
    "tabel.list": [
        "tabel", "ish kunlari", "tabel ro'yxati", "oylik tabel",
        "табель за месяц", "покажи табель", "график работы", "рабочие дни",
    ],
    "tabel.marks": [
        "tabel marks", "tabel belgilari", "kirib chiqish belgilari",
        "отметки табеля", "tabel izlari", "покажи отметки",
    ],
    "reports.visits": [
        "bozori ziyoratlar", "ziyoratlar hisoboti", "mijoz ziyoratlari",
        "по визитам", "визиты агента", "покажи визиты",
    ],
    "kpi.plan": [
        "kpi plan-rasto", "kpi bajarish", "plan va fakt", "kpi natijasi",
        "план и факт", "выполнение плана", "покажи kpi",
    ],
    "stock.transfer": [
        "ombor transfer", "ombordan omborga o'tkazish", "mahsulot ko'chirish",
        "перемещение между складами", "трансфер склада", "перемещение товаров",
    ],
    "price.matrix": [
        "narx matritsasi", "narxlar ro'yxati", "barcha narxlar",
        "цены всех товаров", "матрица цен", "прайс лист", "narxlar jadvali",
    ],
    "inventory.turnover": [
        "ombor aylanishi", "sotuv aylanishi", "ombor hisoboti",
        "складской оборот", "оборот товаров", "покажи оборот склада",
    ],
    "price.as-of": [
        "narx bo'yicha sana", "shu sanadagi narx", "narx tarixi",
        "цена на дату", "какая цена была", "narx o'tmishi",
    ],
    "finance.receivables": [
        "qarzdorlar kimlar", "qarzlar ro'yxati", "kim qarzli",
        "задолженность", "должники", "покажи долг", "кто должен",
    ],
    "finance.cashflow": [
        "pul oqimi", "kassa oqimi", "kirim chiqim", "pul harakati",
        "движение денег", "денежный поток", "кассовый поток",
    ],
    "finance.pnl": [
        "foyda zarar", "sof foyda", "rentabellik", "pnl hisoboti",
        "прибыль убыток", "рентабельность", "покажи прибыль",
    ],
    "finance.expenses_summary": [
        "xarajatlar jami", "umumiy xarajat", "rasxod jami",
        "итог расходов", "сумма расходов", "покажи итог расходов",
    ],
    "finance.expenses": [
        "xarajatlar ro'yxati", "rasxodlar", "qanday xarajatlar",
        "список расходов", "покажи расходы", "расходы за период",
    ],
    "finance.cash_desks": [
        "kassa qoldig'i", "kassalar", "naqd qoldiq", "kassa hisobi",
        "остаток в кассе", "покажи кассы", "сальдо кассы",
    ],
    "clients.list": [
        "mijozlar ro'yxati", "barcha mijozlar", "mijozlar qidiruv",
        "клиенты", "покажи клиентов", "список клиентов", "база клиентов",
    ],
    "products.list": [
        "mahsulotlar ro'yxati", "mahsulotlar katalogi", "tovarlar ro'yxati",
        "товары", "покажи товары", "список товаров", "каталог товаров",
    ],
    "stock.balances": [
        "ombordagi qoldiq", "ombor qoldig'i", "qoldiq nechta",
        "складские остатки", "остатки на складе", "покажи остатки",
    ],
    "staff.list": [
        "xodimlar ro'yxati", "barcha xodimlar", "sotuvchilar ro'yxati",
        "сотрудники", "покажи сотрудников", "список сотрудников", "персонал",
    ],
    "tasks.list": [
        "vazifalar ro'yxati", "barcha vazifalar", "topshiriqlar",
        "задачи", "покажи задачи", "список задач",
    ],
    "payroll.list": [
        "ish haqi shu oy", "maosh hisobi", "ish haq qancha",
        "зарплата за месяц", "начисление зарплаты", "покажи зарплату",
        "оклад сотрудников",
    ],
    "help.capabilities": [
        "nima qila olasan", "yordam", "yordam ber", "qanday ishlaydi",
        "imkoniyatlaring nima", "salom", "assalomu alaykum", "hello",
        "привет", "помощь", "что умеешь", "здравствуйте", "как тебя использовать",
        "nima qilish mumkin",
    ],
    "write.set_price": [
        "SKU-001 narxini {n} qil", "{s} narxini o'zgartir", "narxni {n} so'm qil",
        "yangi narx belgila {s} uchun", "чange price {s}", "установи цену {n} на {s}",
        "изменить цену товара {s}", "narxni yangila {s}",
    ],
    "write.create_employee": [
        "yangi agent qo'sh: {q}", "yangi xodim qo'sh {q}", "xodim qo'sh {q} login bilan",
        "добавить сотрудника {q}", "назначь нового агента {q}", "operators qo'sh: {q}",
    ],
    "write.update_employee": [
        "xodimni blokla {n}", "agentni faolsizlantir {n}", "xodimni o'zgartir {n}",
        "заблокировать агента {n}", "деактивировать сотрудника {n}",
        "faollashtir xodim {n}",
    ],
    "write.create_client": [
        "yangi mijoz qo'sh: {q}", "mijoz qo'sh {q} telefon bilan", "klient qo'sh: {q}",
        "добавить клиента {q}", "новый клиент {q}", "mijoz yarat {q}",
    ],
    "write.update_client": [
        "mijozni o'zgartir {q}", "klient ma'lumotini yangila {q}",
        "изменить клиента {q}", "обновить данные клиента {q}",
    ],
    "write.create_product": [
        "yangi mahsulot qo'sh {s}", "mahsulot qo'sh: {q}", "tovar qo'sh {s}",
        "добавить товар {s}", "новый товар {q}", "mahsulot yarat {q}",
    ],
    "write.update_settings": [
        "kompaniya nomini o'zgartir", "sozlamani o'zgartir", "kompaniya sozlamasini yangila",
        "название компании изменить", "изменить настройки компании", "sozlama qil",
    ],
    "write.create_task": [
        "vazifa ber: {q}", "vazifa qo'sh {q}", "topshiriq ber: {q}",
        "поставить задачу {q}", "создай задачу {q}", "vazifa yarat {q}",
        "vazifa: skladga ombor kelganini tekshir", "vazifa: qarzlarni eslat",
        "vazifa: mijozga qo'ng'iroq qil", "topshiriq: ertalabki hisobotni tayyorla",
        "задача: проверить остатки склада", "задача: позвонить клиенту",
        "vazifa ber: mahsulot yetkazishni kuzat",
    ],
    "write.update_product": [
        "mahsulotni yangila {s}", "{s} ni o'zgartir", "tovarni tahrirla {s}",
        "обновить товар {s}", "изменить товар {s}", "mahsulotni tahrirla {s} nomini",
    ],
    "write.order_status": [
        "buyurtma #{n} holatini tasdiqlandi qil", "buyurtma holatini o'zgartir",
        "zakaz status tasdiqlandi", "заказ #{n} подтверди", "изменить статус заказа {n}",
        "buyurtma #{n} ni bekor qil",
    ],
}

# Domaindan tashqari salbiy namunalar (→ help.capabilities)
NEGATIVES = [
    "ob-havo qanday", "kun nechida", "futbol natijalari", "sevimli filming nima",
    "2 + 2 nechchi", "poyezd kechikyaptimi", "kitchen recipes", "what is the weather",
    "какая погода", "расскажи анекдот", "напиши стих", "который час",
    "men dasturchiman", "python qanday o'rganaman", "bitcoin narxi qancha",
    "yozuvchi kim", "tarix haqida ayt", "musiqa tinglaylik",
]

# Ism / SKU / raqam qoliplari
NAMES = ["Aziz", "Karimov", "O'zbekiston MMC", "Aliyev", "Dilshod", "Nodira", "Toshkent Savdo"]
SKUS = ["SKU-001", "SKU-1234", "T-42", "ABC-99", "M-2026", "P-100"]

# Sinonimlar (qidiruv/almashtirish uchun)
SYNONYMS = [
    ("savdo", "sotuv"), ("mijoz", "klient"), ("xodim", "sotuvchi"),
    ("ombor", "sklad"), ("narx", "qiymat"), ("buyurtma", "zakaz"),
    ("qarz", "dolg"), ("to'lov", "oplata"), ("ro'yxat", "spisok"),
    ("ko'rsat", "pokaji"), ("qancha", "skolko"), ("bugun", "segodnya"),
    ("hafta", "nedelya"), ("oy", "mesyac"),
]


def fill(template: str) -> str:
    """Qolipni tasodifiy qiymatlar bilan to'ldiradi."""
    out = template
    out = out.replace("{n}", str(rng.choice([3, 7, 12, 42, 99, 100, 123, 1001])))
    out = out.replace("{s}", rng.choice(SKUS))
    out = out.replace("{q}", rng.choice(NAMES))
    out = out.replace("{d}", rng.choice(["2026-11-01", "15.11.2026", "12 dekabr"]))
    return out


def typo(text: str) -> str:
    """Bitta tasodifiy typos qo'shadi (klaviatura qo'shni / almashtirish / o'chirish)."""
    if len(text) < 4:
        return text
    i = rng.randrange(len(text))
    ch = text[i]
    kind = rng.choice(["swap", "drop", "dup", "adjacent"])
    if kind == "swap" and i + 1 < len(text):
        return text[:i] + text[i + 1] + text[i] + text[i + 2:]
    if kind == "drop":
        return text[:i] + text[i + 1:]
    if kind == "dup":
        return text[:i] + ch + text[i:]
    # adjacent → qo'shni harf bilan almashtirish (klaviatura)
    rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
    for row in rows:
        if ch in row:
            j = row.index(ch)
            alt = row[max(0, j - 1)] if rng.random() < 0.5 else row[min(len(row) - 1, j + 1)]
            return text[:i] + alt + text[i + 1 :]
    return text


def synonym_swap(text: str) -> str:
    out = text
    for a, b in SYNONYMS:
        if rng.random() < 0.5:
            if re.search(rf"\b{re.escape(a)}", out):
                out = re.sub(rf"\b{re.escape(a)}", b, out, count=1)
            elif re.search(rf"\b{re.escape(b)}", out):
                out = re.sub(rf"\b{re.escape(b)}", a, out, count=1)
    return out


# Shablonlarga qo‘shimcha variantlar (avtomatik ko‘paytirish)
PREFIXES = ["", "pokaji ", "ko'rsat ", "chop et ", "покажи ", "дай ", "bizga "]
SUFFIXES = ["", " hozir", " bizga", " ro'yxatini", " batafsil"]


def variants(template: str) -> list[str]:
    """Bitta shablon → bir necha uslubiy variant (prefix × suffix)."""
    out = [template]
    for p in PREFIXES:
        if p and not template.startswith(p):
            out.append(p + template)
    for s in SUFFIXES:
        if s and not template.endswith(s.strip()):
            out.append(template + s)
    return out


def build_examples() -> list[dict]:
    rows: list[dict] = []
    # 1) Shablonlar + uslubiy variantlar
    for intent, templates in TEMPLATES.items():
        for t in templates:
            for v in variants(t):
                rows.append({"text": fill(v), "intent": intent})
    # 2) Augmentatsiya — typo ×2, synonym ×2, qisqartirish ×1
    base = list(rows)
    for row in base:
        for _ in range(2):
            rows.append({"text": typo(row["text"]), "intent": row["intent"]})
        for _ in range(3):
            swapped = synonym_swap(row["text"])
            if swapped != row["text"]:
                rows.append({"text": swapped, "intent": row["intent"]})
        # Qisqa variant (so‘zlardan birini tashlash) ×2
        for _ in range(2):
            words = row["text"].split()
            if len(words) > 2:
                drop = rng.randrange(len(words))
                short = " ".join(w for i, w in enumerate(words) if i != drop)
                rows.append({"text": short, "intent": row["intent"]})
    # 3) Salbiy namunalar
    for text in NEGATIVES:
        rows.append({"text": text, "intent": "help.capabilities"})
        rows.append({"text": typo(text), "intent": "help.capabilities"})
        rows.append({"text": typo(text), "intent": "help.capabilities"})
    rng.shuffle(rows)
    return rows


def stratified_split(rows: list[dict]) -> tuple[list[dict], list[dict], list[dict]]:
    """Intent bo‘yicha 80/10/10 — har bir splitda barcha intentlar borligi kafolatlanadi."""
    by_intent: dict[str, list[dict]] = {}
    for row in rows:
        by_intent.setdefault(row["intent"], []).append(row)
    train: list[dict] = []
    val: list[dict] = []
    test: list[dict] = []
    for intent, items in sorted(by_intent.items()):
        rng.shuffle(items)
        n = len(items)
        if n >= 5:
            n_val = max(1, round(n * 0.12))
            n_test = max(1, round(n * 0.12))
            val.extend(items[:n_val])
            test.extend(items[n_val : n_val + n_test])
            train.extend(items[n_val + n_test :])
        else:
            train.extend(items)
    rng.shuffle(train)
    rng.shuffle(val)
    rng.shuffle(test)
    return train, val, test


def main() -> None:
    import sys

    sys.path.insert(0, str(Path(__file__).parent))
    rows = build_examples()
    train, val, test = stratified_split(rows)
    splits = {"train": train, "val": val, "test": test}
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    for name, part in splits.items():
        path = DATA_DIR / f"{name}.jsonl"
        with path.open("w", encoding="utf-8") as f:
            for row in part:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
        # Intent qamrovi
        intents = {r["intent"] for r in part}
        print(f"{path.name}: {len(part)} namuna, {len(intents)} intent")


if __name__ == "__main__":
    main()
