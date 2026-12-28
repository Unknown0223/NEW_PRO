/** Bot tenanti o‘zgarsa, eski chat holati boshqa tenant client_id sini ko‘rsatmasin. */
export function tgChatNeedsTenantReset(storedTenantId: number, botTenantId: number): boolean {
  return storedTenantId !== botTenantId;
}
