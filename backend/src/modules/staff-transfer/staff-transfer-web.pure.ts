import { isWebPanelDeniedRole } from "../../lib/tenant-user-roles";

export type WebCredentialUser = {
  login: string;
  password_hash: string;
  must_change_password: boolean;
};

/** Mobil → veb: login bo'sh bo'lsa kerak; parol faqat hash yo'q yoki almashtirish shart bo'lsa. */
export function webCredentialsNeeded(
  fromRole: string,
  toRole: string,
  user: WebCredentialUser
): { login: boolean; password: boolean } {
  if (!isWebPanelDeniedRole(fromRole) || isWebPanelDeniedRole(toRole)) {
    return { login: false, password: false };
  }
  return {
    login: !user.login.trim(),
    password: !user.password_hash.trim() || user.must_change_password
  };
}
