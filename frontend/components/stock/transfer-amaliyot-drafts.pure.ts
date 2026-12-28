export type TransferLineDraft = {
  qty: string;
  block: string;
  batch_no: string;
  line_comment: string;
};

export type TransferPayloadLine = {
  product_id: number;
  qty: number;
  batch_no: string | null;
  comment: string | null;
};

export function parseTransferQty(s: string): number {
  const n = Number.parseFloat(String(s).trim().replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function collectTransferPayloadLines(
  drafts: Record<number, TransferLineDraft>
): TransferPayloadLine[] {
  const lines: TransferPayloadLine[] = [];
  const ids = Object.keys(drafts)
    .map((k) => Number.parseInt(k, 10))
    .filter((id) => Number.isFinite(id) && id > 0)
    .sort((a, b) => a - b);
  for (const productId of ids) {
    const d = drafts[productId];
    if (!d) continue;
    const qty = parseTransferQty(d.qty);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    lines.push({
      product_id: productId,
      qty,
      batch_no: d.batch_no.trim() || null,
      comment: d.line_comment.trim() || null
    });
  }
  return lines;
}

export function summarizeTransferDrafts(
  drafts: Record<number, TransferLineDraft>
): { linesWithQty: number; sumQty: number } {
  let linesWithQty = 0;
  let sumQty = 0;
  for (const d of Object.values(drafts)) {
    const q = parseTransferQty(d.qty);
    if (Number.isFinite(q) && q > 0) {
      linesWithQty += 1;
      sumQty += q;
    }
  }
  return { linesWithQty, sumQty };
}

export function findTransferStockOverflow(
  lines: { product_id: number; qty: number }[],
  availableByProductId: Map<number, number>,
  eps = 1e-6
): { product_id: number; qty: number; available: number } | null {
  for (const line of lines) {
    const available = availableByProductId.get(line.product_id) ?? 0;
    if (line.qty > available + eps) {
      return { product_id: line.product_id, qty: line.qty, available };
    }
  }
  return null;
}
