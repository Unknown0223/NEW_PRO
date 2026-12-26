import { describe, expect, it } from "vitest";
import { yandexClientRouteUrl } from "../src/modules/orders/order-nakladnoy-client-route-qr.pure";

describe("nakladnoy client route QR", () => {
  it("builds a Yandex auto-route URL from client GPS", () => {
    expect(yandexClientRouteUrl(40.782145, 72.344215)).toBe(
      "https://yandex.ru/maps/?rtext=~40.782145,72.344215&rtt=auto"
    );
  });

  it("returns null when coordinates are missing or invalid", () => {
    expect(yandexClientRouteUrl(null, 72)).toBeNull();
    expect(yandexClientRouteUrl(40, null)).toBeNull();
    expect(yandexClientRouteUrl(undefined, undefined)).toBeNull();
    expect(yandexClientRouteUrl(Number.NaN, 72)).toBeNull();
    expect(yandexClientRouteUrl(91, 72)).toBeNull();
    expect(yandexClientRouteUrl(40, 181)).toBeNull();
  });
});
