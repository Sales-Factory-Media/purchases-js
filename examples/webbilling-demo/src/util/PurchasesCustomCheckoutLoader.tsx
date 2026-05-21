import {
  type CheckoutRenderer,
  type CustomerInfo,
  type Offering,
  Purchases,
} from "@revenuecat/purchases-js";
import type { LoaderFunction } from "react-router-dom";
import { redirect } from "react-router-dom";
import { createRoot, type Root } from "react-dom/client";
import CustomCheckout from "../components/CustomCheckout";
import { apiKey } from "./PurchasesLoader";

type LoaderData = {
  purchases: Purchases;
  customerInfo: CustomerInfo;
  offering: Offering;
};

const customCheckoutRenderer: CheckoutRenderer = (args) => {
  let root: Root | null = createRoot(args.target);
  root.render(<CustomCheckout {...args} />);

  return () => {
    if (root) {
      root.unmount();
      root = null;
    }
  };
};

export const loadPurchasesWithCustomCheckout: LoaderFunction<
  LoaderData
> = async ({ params }) => {
  const appUserId = params["app_user_id"];
  if (!appUserId) {
    throw redirect("/");
  }

  try {
    if (!Purchases.isConfigured()) {
      Purchases.configure({
        apiKey,
        appUserId,
        checkoutRenderer: customCheckoutRenderer,
      });
    } else {
      await Purchases.getSharedInstance().changeUser(appUserId);
    }

    const purchases = Purchases.getSharedInstance();
    const [customerInfo, offerings] = await Promise.all([
      purchases.getCustomerInfo(),
      purchases.getOfferings(),
    ]);

    return {
      purchases,
      customerInfo,
      offering: offerings.current as Offering,
    };
  } catch (error) {
    console.error(error);
    throw redirect("/");
  }
};
