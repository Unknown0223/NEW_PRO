import { Prisma } from "@prisma/client";

/**
 * Отчётный SQL: если импорт записал количество в `bonus_sum`, сумма = 0.
 * Если в бонусных строках есть деньги — берём их.
 */
export const SQL_ORDER_BONUS_SUM = Prisma.sql`(
  COALESCE(
    NULLIF((
      SELECT SUM(oi.total) FROM order_items oi
      WHERE oi.order_id = o.id AND oi.is_bonus = true
    ), 0),
    CASE
      WHEN COALESCE(o.bonus_sum, 0) > 0
        AND COALESCE(o.bonus_sum, 0) = COALESCE((
          SELECT SUM(oi.qty) FROM order_items oi
          WHERE oi.order_id = o.id AND oi.is_bonus = true
        ), 0)
        THEN 0
      ELSE COALESCE(o.bonus_sum, 0)
    END
  )
)`;
