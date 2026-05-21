import type * as svelte from "svelte";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mount } from "svelte";
import { Purchases } from "../main";
import { defaultHttpConfig } from "../entities/http-config";
import { testApiKey, testUserId } from "./base.purchases_test";
import { createMonthlyPackageMock } from "./mocks/offering-mock-provider";
import type { Offering } from "../entities/offerings";

/**
 * Contract tests for the fork-only `checkoutRenderer` hook and the
 * `onPurchaseClicked` override on `presentPaywall`.
 *
 * These tests pin the contract we rely on across upstream rebases. If
 * upstream refactors `src/main.ts`, one of these will fail and pinpoint
 * exactly where to re-apply our patch.
 */

vi.mock("svelte", async (importOriginal) => {
  const actual = await importOriginal<typeof svelte>();
  return {
    ...actual,
    mount: vi.fn(),
    unmount: vi.fn(),
  };
});

type PaywallProps = {
  onPurchaseClicked: (packageId: string) => void;
};

const createOfferingWithPaywall = (): Offering => {
  const monthlyPackage = createMonthlyPackageMock();
  return {
    identifier: "paywall-offering-id",
    serverDescription: "paywall offering",
    metadata: null,
    packagesById: { [monthlyPackage.identifier]: monthlyPackage },
    availablePackages: [monthlyPackage],
    lifetime: null,
    annual: null,
    sixMonth: null,
    threeMonth: null,
    twoMonth: null,
    monthly: monthlyPackage,
    weekly: null,
    paywallComponents: {
      id: "paywall-public-id",
      default_locale: "en_US",
      components_localizations: { en_US: {} },
    } as unknown as Offering["paywallComponents"],
    uiConfig: {} as Offering["uiConfig"],
  };
};

beforeEach(() => {
  vi.mocked(mount).mockClear();
  if (Purchases.isConfigured()) Purchases.getSharedInstance().close();
});

afterEach(() => {
  if (Purchases.isConfigured()) Purchases.getSharedInstance().close();
});

describe("checkoutRenderer (Web Billing)", () => {
  test("is called instead of mounting the Svelte UI when configured", async () => {
    const renderer = vi.fn(() => () => {});

    const purchases = Purchases.configure({
      apiKey: testApiKey,
      appUserId: testUserId,
      httpConfig: defaultHttpConfig,
      checkoutRenderer: renderer,
    });

    const offerings = await purchases.getOfferings();
    const pkg = offerings.current?.availablePackages[0];
    expect(pkg).toBeTruthy();

    await Promise.race([
      purchases.purchase({ rcPackage: pkg! }),
      new Promise((r) => setTimeout(r, 50)),
    ]);

    expect(renderer).toHaveBeenCalledTimes(1);
    expect(vi.mocked(mount)).not.toHaveBeenCalled();
    const args = renderer.mock.calls[0][0];
    expect(args.kind).toBe("web-billing");
    expect(args.target).toBeInstanceOf(HTMLElement);
    expect(args.rcPackage).toBeTruthy();
    expect(typeof args.onFinished).toBe("function");
    expect(typeof args.onError).toBe("function");
    expect(typeof args.onClose).toBe("function");
    expect(args.purchaseOperationHelper).toBeTruthy();
    expect(args.eventsTracker).toBeTruthy();
  });

  test("falls back to Svelte mount when no renderer is configured", async () => {
    const purchases = Purchases.configure({
      apiKey: testApiKey,
      appUserId: testUserId,
      httpConfig: defaultHttpConfig,
    });

    const offerings = await purchases.getOfferings();
    const pkg = offerings.current?.availablePackages[0];

    await Promise.race([
      purchases.purchase({ rcPackage: pkg! }),
      new Promise((r) => setTimeout(r, 50)),
    ]);

    expect(vi.mocked(mount)).toHaveBeenCalledTimes(1);
  });

  test("renderer's unmount fn is invoked when onClose is called", async () => {
    const unmount = vi.fn();
    const renderer = vi.fn(() => unmount);

    const purchases = Purchases.configure({
      apiKey: testApiKey,
      appUserId: testUserId,
      httpConfig: defaultHttpConfig,
      checkoutRenderer: renderer,
    });

    const offerings = await purchases.getOfferings();
    const pkg = offerings.current?.availablePackages[0];

    const purchasePromise = purchases.purchase({ rcPackage: pkg! });
    await new Promise((r) => setTimeout(r, 10));

    const args = renderer.mock.calls[0][0];
    args.onClose?.();

    await expect(purchasePromise).rejects.toBeTruthy();
    expect(unmount).toHaveBeenCalledTimes(1);
  });
});

describe("presentPaywall onPurchaseClicked override", () => {
  test("user override fires; built-in purchase flow is bypassed", async () => {
    const onPurchaseClicked = vi.fn();
    const renderer = vi.fn(() => () => {});

    const purchases = Purchases.configure({
      apiKey: testApiKey,
      appUserId: testUserId,
      httpConfig: defaultHttpConfig,
      checkoutRenderer: renderer,
    });

    const offering = createOfferingWithPaywall();
    const pkg = offering.availablePackages[0];
    const target = document.createElement("div");
    document.body.appendChild(target);

    const paywallPromise = purchases.presentPaywall({
      offering,
      htmlTarget: target,
      onPurchaseClicked,
    });
    // Swallow — we don't drive it to completion.
    paywallPromise.catch(() => {});

    await new Promise((r) => setTimeout(r, 50));

    expect(vi.mocked(mount)).toHaveBeenCalled();
    const props = vi.mocked(mount).mock.calls[0]![1].props as PaywallProps;

    // Simulate a paywall package click.
    props.onPurchaseClicked(pkg!.identifier);

    expect(onPurchaseClicked).toHaveBeenCalledTimes(1);
    expect(onPurchaseClicked.mock.calls[0][0].identifier).toBe(pkg!.identifier);
    // Built-in purchase flow must NOT have started.
    expect(renderer).not.toHaveBeenCalled();

    document.body.removeChild(target);
  });
});
