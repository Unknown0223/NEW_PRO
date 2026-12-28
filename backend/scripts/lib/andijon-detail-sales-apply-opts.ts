export type ApplyStats = {
  ordersCreated: number;
  ordersSkippedExisting: number;
  ordersSkippedNoClient: number;
  orderLines: number;
  bonusLines: number;
  consignmentOrders: number;
  paymentsCreated: number;
  paymentsSkippedExisting: number;
  paymentsTimestampsRepaired: number;
  paymentsSkippedNoClient: number;
  paymentsSkippedNoAmount: number;
  missingProducts: number;
  missingAgents: number;
  missingExpeditors: number;
  orderIdLinked: number;
};

export type ApplyBranchOpts = {
  dryRun?: boolean;
  warehouseCode?: string;
  cashNameContains?: string;
  agentCodePrefix?: string;
  expeditorBranchContains?: string;
  /** Mavjud zakaz qidiruvi (masalan nm_ yoki d0_) */
  orderNumberStartsWith?: string;
};

export function emptyApplyStats(): ApplyStats {
  return {
    ordersCreated: 0,
    ordersSkippedExisting: 0,
    ordersSkippedNoClient: 0,
    orderLines: 0,
    bonusLines: 0,
    consignmentOrders: 0,
    paymentsCreated: 0,
    paymentsSkippedExisting: 0,
    paymentsTimestampsRepaired: 0,
    paymentsSkippedNoClient: 0,
    paymentsSkippedNoAmount: 0,
    missingProducts: 0,
    missingAgents: 0,
    missingExpeditors: 0,
    orderIdLinked: 0
  };
}

export function roundMoney2(n: number): number {
  return Math.round(n * 100) / 100;
}
