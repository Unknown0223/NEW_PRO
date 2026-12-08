import type { DirectionBalanceCard } from "./client-balance-ledger.types";

const NO_DIRECTION = "Без направления";

function dirKey(id: number | null): string {
  return id == null ? "null" : String(id);
}

function assignedDirectionId(
  id: number | null,
  target: { id: number; name: string } | null
): number | null {
  return id == null && target ? target.id : id;
}

/** Yo‘nalishsiz qoldiq hozircha POMPI kartasiga qo‘shiladi. Hujjatdagi yo‘nalish o‘zgarmaydi. */
export function buildLedgerDirectionCardsFromParts(
  parts: {
    directions: Array<{ trade_direction_id: number | null; direction_name: string }>;
    debts: Array<{ trade_direction_id: number | null; amount: string }>;
    payments: Array<{ trade_direction_id: number | null; amount: string }>;
  },
  unassignedDirection: { id: number; name: string } | null = null
): DirectionBalanceCard[] {
  const byKey = new Map<string, DirectionBalanceCard>();

  const ensure = (id: number | null, name?: string) => {
    const k = dirKey(id);
    let card = byKey.get(k);
    if (!card) {
      card = {
        trade_direction_id: id,
        direction_name: (name ?? "").trim() || (id == null ? NO_DIRECTION : `Направление #${id}`),
        remaining_on_orders: "0",
        payment_by_type: [],
        ledger_general_debt_total: "0",
        ledger_general_payment_total: "0"
      };
      byKey.set(k, card);
    } else if (name?.trim() && card.direction_name.startsWith("Направление #")) {
      card.direction_name = name.trim();
    }
    return card;
  };

  for (const d of parts.directions) {
    const id = assignedDirectionId(d.trade_direction_id, unassignedDirection);
    const name =
      d.trade_direction_id == null && unassignedDirection
        ? unassignedDirection.name
        : d.direction_name;
    ensure(id, name);
  }

  const add = (raw: string, delta: string): string => {
    const a = Number(raw) || 0;
    const b = Number(delta) || 0;
    return String(a + b);
  };

  for (const row of parts.debts) {
    const card = ensure(assignedDirectionId(row.trade_direction_id, unassignedDirection));
    card.ledger_general_debt_total = add(card.ledger_general_debt_total, row.amount);
    card.remaining_on_orders = add(card.remaining_on_orders, row.amount);
  }
  for (const row of parts.payments) {
    const card = ensure(assignedDirectionId(row.trade_direction_id, unassignedDirection));
    card.ledger_general_payment_total = add(card.ledger_general_payment_total, row.amount);
  }

  return Array.from(byKey.values())
    .map((card) => {
      if (card.payment_by_type.length > 0) return card;
      const net =
        (Number(card.ledger_general_payment_total) || 0) -
        (Number(card.ledger_general_debt_total) || 0);
      if (Math.abs(net) < 0.009) return card;
      return {
        ...card,
        payment_by_type: [{ label: "Наличные", amount: String(net) }]
      };
    })
    .sort((a, b) => {
      const an = a.direction_name.trim();
      const bn = b.direction_name.trim();
      if (a.trade_direction_id == null && b.trade_direction_id != null) return 1;
      if (a.trade_direction_id != null && b.trade_direction_id == null) return -1;
      return an.localeCompare(bn, "ru", { sensitivity: "base" });
    });
}
