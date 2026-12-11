"use client";

/**
 * 403 moslashuv wrapper — HttpStatusScreen (router) ustida.
 * Sahifa: /forbidden — faqat 403. ACL o‘zgarmaydi.
 */
import { HttpStatusScreen } from "@/components/errors/http-status-screen";
import type { ErrorPageProps } from "@/components/errors/ErrorPage";

export { LockedBrandArt } from "@/components/errors/LockedBrandArt";

export type Forbidden403Props = Omit<
  ErrorPageProps,
  "code" | "resource" | "onRetry" | "onRequestAccess" | "onLogin" | "onHome" | "onBack" | "loginHref" | "homeHref"
> & {
  deniedPage?: string;
  homePath?: string;
  onRefresh?: () => void | Promise<unknown>;
  onRequestAccess?: () => void | Promise<unknown>;
  /** Call-site compat; HttpStatusScreen owns back navigation. */
  onBack?: () => void;
};

export function Forbidden403({
  deniedPage,
  homePath = "/dashboard",
  onRefresh,
  onRequestAccess,
  onBack: _onBack,
  ...props
}: Forbidden403Props) {
  void _onBack;
  return (
    <div data-slot="forbidden-403" data-state="forbidden">
      <HttpStatusScreen
        {...props}
        code={403}
        resource={deniedPage}
        homePath={homePath}
        onRetry={
          onRefresh
            ? async () => {
                await onRefresh();
              }
            : undefined
        }
        onRequestAccess={
          onRequestAccess
            ? () => {
                void onRequestAccess();
              }
            : undefined
        }
      />
    </div>
  );
}
