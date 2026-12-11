/**
 * Qarzdorlik 2025 → Перечисление + konsignatsiya + comment «Qarzdorlik 2025».
 *
 * npx tsx scripts/repair-qarzdorlik-2025.ts [--apply]
 */
import { prisma } from "../src/config/database";
import {
  SALESDOC_PERECHISLENIYE_PAYMENT_ID,
  SALESDOC_PERECHISLENIYE_PAYMENT_NAME
} from "../src/modules/payments/salesdoc-price-type-aliases.pure";

const TENANT = 1;
const APPLY = process.argv.includes("--apply");
const COMMENT = "Qarzdorlik 2025";

async function main() {
  const orderWhere = {
    tenant_id: TENANT,
    OR: [
      { price_type: "Qarzdorlik 2025" },
      { price_type: "d0_2" },
      { price_type: { equals: "Консигнация_4", mode: "insensitive" as const } }
    ]
  };

  const before = await prisma.order.groupBy({
    by: ["payment_method_ref", "is_consignment", "comment", "price_type"],
    where: orderWhere,
    _count: true
  });

  const needFix = await prisma.order.count({
    where: {
      ...orderWhere,
      NOT: {
        AND: [
          { payment_method_ref: SALESDOC_PERECHISLENIYE_PAYMENT_ID },
          { is_consignment: true },
          { comment: COMMENT },
          { price_type: "Qarzdorlik 2025" }
        ]
      }
    }
  });

  const payNeed = await prisma.payment.count({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      OR: [
        { payment_type: { contains: "Qarzdorlik", mode: "insensitive" } },
        { payment_type: "d0_2" },
        {
          AND: [
            { payment_type: SALESDOC_PERECHISLENIYE_PAYMENT_NAME },
            { NOT: { note: COMMENT } }
          ]
        }
      ]
    }
  });

  console.log(
    JSON.stringify(
      {
        apply: APPLY,
        order_groups_before: before.length,
        orders_need_fix: needFix,
        payments_need_fix: payNeed
      },
      null,
      2
    )
  );

  if (!APPLY) return;

  const orders = await prisma.order.updateMany({
    where: orderWhere,
    data: {
      price_type: "Qarzdorlik 2025",
      payment_method_ref: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
      is_consignment: true,
      comment: COMMENT
    }
  });

  // To‘lovlar: tip Qarzdorlik / d0_2 → Перечисление + note
  const paysByType = await prisma.payment.updateMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      OR: [
        { payment_type: { contains: "Qarzdorlik", mode: "insensitive" } },
        { payment_type: "d0_2" },
        { payment_type: { equals: "Консигнация_4", mode: "insensitive" } }
      ]
    },
    data: {
      payment_type: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
      note: COMMENT
    }
  });

  // Перечисление + Qarzdorlik izi bor, lekin note aniq matn emas
  const paysNote = await prisma.payment.updateMany({
    where: {
      tenant_id: TENANT,
      deleted_at: null,
      payment_type: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
      OR: [
        { note: { contains: "Qarzdorlik", mode: "insensitive" } },
        { note: { equals: "Консигнация_4", mode: "insensitive" } },
        { note: "d0_2" }
      ],
      NOT: { note: COMMENT }
    },
    data: { note: COMMENT }
  });

  const left = await prisma.order.count({
    where: {
      ...orderWhere,
      NOT: {
        AND: [
          { payment_method_ref: SALESDOC_PERECHISLENIYE_PAYMENT_ID },
          { is_consignment: true },
          { comment: COMMENT },
          { price_type: "Qarzdorlik 2025" }
        ]
      }
    }
  });

  console.log(
    JSON.stringify(
      {
        orders_updated: orders.count,
        payments_type_updated: paysByType.count,
        payments_note_updated: paysNote.count,
        orders_still_bad: left
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
