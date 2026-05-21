import type {
  PurchaseResult,
  Purchases,
  Offering,
  Package,
} from "@revenuecat/purchases-js";
import { useEffect, useRef } from "react";
import { useLoaderData, useNavigate } from "react-router-dom";

type LoaderData = {
  purchases: Purchases;
  offering: Offering;
};

export default function CustomCheckoutPage() {
  const { purchases, offering } = useLoaderData() as LoaderData;
  const navigate = useNavigate();
  const startedRef = useRef(false);

  // Render RC's paywall at the top. Override click to scroll instead of
  // opening a modal — the checkout below is already mounted.
  useEffect(() => {
    const paywallTarget = document.getElementById("paywall");
    if (!offering || !paywallTarget || paywallTarget.innerHTML !== "") return;
    purchases
      .presentPaywall({
        offering,
        htmlTarget: paywallTarget,
        onPurchaseClicked: () => {
          document
            .getElementById("checkout-target")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        },
      })
      .catch((err: unknown) => console.log("paywall error:", err));
  }, [offering, purchases]);

  // Pre-load the checkout below with the default package.
  useEffect(() => {
    if (startedRef.current) return;
    const checkoutTarget = document.getElementById("checkout-target");
    if (!offering || !checkoutTarget) return;

    const defaultPackage: Package | undefined = offering.availablePackages[0];
    if (!defaultPackage) return;

    startedRef.current = true;
    purchases
      .purchase({
        rcPackage: defaultPackage,
        purchaseOption:
          defaultPackage.webBillingProduct.defaultSubscriptionOption,
        htmlTarget: checkoutTarget,
      })
      .then((result: PurchaseResult) => {
        console.log("checkout purchase result:", result);
        const redeemQuery = result.redemptionInfo?.redeemUrl
          ? `?redeem_url=${result.redemptionInfo.redeemUrl}`
          : "";
        navigate(`/success/${purchases.getAppUserId()}${redeemQuery}`);
      })
      .catch((err: unknown) => console.log("checkout error:", err));
  }, [offering, purchases, navigate]);

  if (!offering) return <>No offering found.</>;
  return (
    <div style={{ background: "#f5f5f7", minHeight: "100vh" }}>
      <div
        id="paywall"
        style={{ maxWidth: 480, margin: "0 auto", width: "100%" }}
      />
      <div id="checkout-target" />
    </div>
  );
}
