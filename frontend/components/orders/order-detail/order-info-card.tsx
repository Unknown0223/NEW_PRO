"use client";

import { OrderPromoAlertIcon } from "@/components/orders/discount-alert-icon";
import type { OrderDetailRow } from "@/components/orders/order-detail-view";
import { Button } from "@/components/ui/button";
import { bonusAlertLabel } from "@/lib/bonus-alert";
import { discountAlertLabel } from "@/lib/discount-alert";
import { formatAppDateTimeShort } from "@/lib/app-timezone";
import {
  orderDetailAgentName,
  orderDetailBonusModeLabel,
  orderDetailDiscountModeLabel,
  orderDetailPriceTypeName
} from "@/lib/order-detail-display-labels";
import { orderHasPromoAlert, orderPromoAlertTitle } from "@/lib/order-alert";
import type { PriceTypeEntryLike } from "@/lib/price-type-label";
import {
  Banknote,
  Calendar,
  CalendarCheck,
  Gift,
  MapPin,
  MessageSquare,
  Network,
  Package,
  Pencil,
  Percent,
  Tag,
  Truck,
  User
} from "lucide-react";
import { CopyableText } from "./copyable-text";
import { formatOrderDetailDateOnly } from "./format-datetime";
import { InfoRow, InfoValueBox, OrderDetailCard } from "./info-row";

function shortDt(iso: string | null | undefined): string {
  const s = formatAppDateTimeShort(iso);
  return s || "—";
}

export function OrderInfoCard({
  data,
  requestTypeLabel,
  priceTypeEntries,
  canOperate,
  commentDraft,
  onCommentChange,
  onCommentSave,
  commentSaving,
  commentSaveError
}: {
  data: OrderDetailRow;
  requestTypeLabel?: string | null;
  priceTypeEntries?: PriceTypeEntryLike[] | null;
  canOperate: boolean;
  commentDraft: string;
  onCommentChange: (v: string) => void;
  onCommentSave: () => void;
  commentSaving: boolean;
  commentSaveError: string | null;
}) {
  const gpsText =
    data.client_gps_text?.trim() ||
    (data.client_latitude != null && data.client_longitude != null
      ? `${data.client_latitude}, ${data.client_longitude}`
      : null);
  const mapHref = gpsText
    ? `https://maps.google.com/?q=${encodeURIComponent(gpsText)}`
    : null;

  const savedComment = (data.comment ?? "").trim();
  const draftTrimmed = commentDraft.trim();
  const commentDirty = draftTrimmed !== savedComment;
  const showCommentSave =
    canOperate && data.status !== "cancelled" && commentDirty && draftTrimmed.length > 0;

  const priceTypeName = orderDetailPriceTypeName(data, priceTypeEntries);
  const discountMode = orderDetailDiscountModeLabel(data);
  const bonusMode = orderDetailBonusModeLabel(data);
  const agentName = orderDetailAgentName(data);
  const expeditor = (data.expeditor_display ?? data.expeditors ?? "").trim() || "—";
  const warehouse = (data.warehouse_name ?? "").trim() || "—";
  const createdLabel = (data.created_by ?? "").trim();
  const tradeDir = data.agent_trade_direction?.trim() || "—";
  const canEditComment = canOperate && data.status !== "cancelled";

  return (
    <OrderDetailCard title="Информация о заявке" className="min-w-0">
      <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2 xl:gap-x-6">
        <div className="space-y-1.5">
          <InfoRow icon={User} label="Агент">
            <CopyableText text={agentName === "—" ? null : agentName} />
          </InfoRow>
          <InfoRow icon={Truck} label="Экспедитор">
            <CopyableText text={expeditor === "—" ? null : expeditor} />
          </InfoRow>
          <InfoRow icon={Package} label="Склад">
            <div className="min-w-0 text-right">
              <CopyableText text={warehouse === "—" ? null : warehouse} />
              {data.warehouse_block_name?.trim() ? (
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  Блок: {data.warehouse_block_name}
                </span>
              ) : null}
            </div>
          </InfoRow>
          <InfoRow icon={Network} label="Направление">
            <InfoValueBox>
              <span className="font-medium">{tradeDir}</span>
            </InfoValueBox>
          </InfoRow>
          <InfoRow icon={Tag} label="Тип цены">
            <InfoValueBox>
              <span className="font-medium">{priceTypeName}</span>
            </InfoValueBox>
          </InfoRow>
          <InfoRow icon={Percent} label="Скидка">
            <InfoValueBox>
              <span className="font-medium">{discountMode}</span>
              {data.discount_alert ? (
                <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                  {discountAlertLabel(data.discount_alert)}
                </p>
              ) : null}
            </InfoValueBox>
          </InfoRow>
          <InfoRow icon={Gift} label="Бонус">
            <InfoValueBox>
              <span className="font-medium">{bonusMode}</span>
              {data.bonus_alert ? (
                <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                  {bonusAlertLabel(data.bonus_alert)}
                </p>
              ) : null}
            </InfoValueBox>
          </InfoRow>
          {requestTypeLabel ? (
            <InfoRow icon={Tag} label="Тип заявки">
              <InfoValueBox align="start">{requestTypeLabel}</InfoValueBox>
            </InfoRow>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <InfoRow icon={Calendar} label="Дата создания">
            <InfoValueBox>{shortDt(data.created_at)}</InfoValueBox>
          </InfoRow>
          <InfoRow icon={CalendarCheck} label="Дата отгрузки">
            <InfoValueBox>{shortDt(data.shipped_at)}</InfoValueBox>
          </InfoRow>
          <InfoRow icon={Calendar} label="Дата возврата">
            <InfoValueBox>{data.returned_at ? shortDt(data.returned_at) : "—"}</InfoValueBox>
          </InfoRow>
          <InfoRow icon={Banknote} label="Консигнация">
            <InfoValueBox>
              {data.is_consignment ? (
                <span className="font-medium text-[var(--salec-color-action-primary)]">
                  Да
                  {data.consignment_due_date
                    ? ` · ${formatOrderDetailDateOnly(data.consignment_due_date)}`
                    : ""}
                </span>
              ) : (
                <span className="text-muted-foreground">Нет</span>
              )}
            </InfoValueBox>
          </InfoRow>
          <InfoRow icon={Pencil} label="Создано">
            <CopyableText text={createdLabel || null} />
          </InfoRow>
          <InfoRow icon={MapPin} label="Локация">
            {gpsText ? (
              <div className="flex min-w-0 items-center gap-1">
                <CopyableText text={gpsText} mono accent="teal" />
                {mapHref ? (
                  <a
                    href={mapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-soft-success)] dark:hover:bg-[var(--salec-color-soft-success)]/40"
                    title="Открыть на карте"
                  >
                    <MapPin className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </div>
            ) : (
              <InfoValueBox>0, 0</InfoValueBox>
            )}
          </InfoRow>
          {data.expected_ship_date ? (
            <InfoRow icon={Calendar} label="План отгрузки">
              <InfoValueBox>{shortDt(data.expected_ship_date)}</InfoValueBox>
            </InfoRow>
          ) : null}
          <InfoRow icon={MessageSquare} label="Комментарий">
            {canEditComment ? (
              <button
                type="button"
                className="inline-flex size-7 items-center justify-center rounded-md text-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-soft-success)] dark:hover:bg-[var(--salec-color-soft-success)]/40"
                title="Редактировать комментарий"
                onClick={() => {
                  const el = document.getElementById("order-detail-comment");
                  el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  (el as HTMLTextAreaElement | null)?.focus();
                }}
              >
                <Pencil className="size-3.5" aria-hidden />
              </button>
            ) : (
              <InfoValueBox align="start" className="max-w-[12rem] truncate">
                {savedComment || "—"}
              </InfoValueBox>
            )}
          </InfoRow>
        </div>

        <div className="md:col-span-2" id="order-detail-comment-wrap">
          {orderHasPromoAlert(data.discount_alert, data.bonus_alert) ? (
            <div className="mb-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
              <OrderPromoAlertIcon
                discountAlert={data.discount_alert}
                bonusAlert={data.bonus_alert}
                size={14}
                className="mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{orderPromoAlertTitle(data.discount_alert, data.bonus_alert)}</p>
                {data.bonus_alert && data.discount_alert ? (
                  <div className="mt-0.5 space-y-0.5 opacity-90">
                    <p>
                      <span className="font-medium">Бонус: </span>
                      {bonusAlertLabel(data.bonus_alert)}
                    </p>
                    <p>
                      <span className="font-medium">Скидка: </span>
                      {discountAlertLabel(data.discount_alert)}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
          {canEditComment ? (
            <div className="space-y-1.5">
              <textarea
                id="order-detail-comment"
                className="min-h-[56px] w-full resize-none rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--salec-color-soft-success)_40%,transparent)]"
                value={commentDraft}
                onChange={(e) => onCommentChange(e.target.value)}
                maxLength={4000}
                disabled={commentSaving}
                placeholder="Комментарий…"
              />
              {commentSaveError ? (
                <p className="text-xs text-destructive" role="alert">
                  {commentSaveError}
                </p>
              ) : null}
              {showCommentSave ? (
                <Button
                  type="button"
                  size="sm"
                  className="h-8 bg-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-action-primary-hover)]"
                  disabled={commentSaving}
                  onClick={onCommentSave}
                >
                  {commentSaving ? "Сохранение…" : "Сохранить"}
                </Button>
              ) : null}
            </div>
          ) : savedComment ? (
            <p className="whitespace-pre-wrap rounded-md bg-muted/40 px-2.5 py-1.5 text-sm">{savedComment}</p>
          ) : null}
        </div>
      </div>
    </OrderDetailCard>
  );
}
