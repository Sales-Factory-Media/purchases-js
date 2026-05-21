import type { Package, PurchaseMetadata, PurchaseOption } from "./offerings";
import type { BrandingInfoResponse } from "../networking/responses/branding-response";
import type { IEventsTracker } from "../behavioural-events/events-tracker";
import type {
  OperationSessionSuccessfulResult,
  PurchaseFlowError,
  PurchaseOperationHelper,
} from "../helpers/purchase-operation-helper";
import type { WorkflowPurchaseContext } from "./purchase-params";

/**
 * Which built-in checkout flow the custom renderer is replacing.
 * Lets a single renderer branch if it wants different UI per gateway.
 * @public
 */
export type CheckoutRendererKind = "web-billing" | "stripe-checkout" | "paddle";

/**
 * Arguments passed to a {@link CheckoutRenderer}. These are the same values
 * that the built-in Svelte checkout components receive, so a custom renderer
 * can drive the same purchase flow end-to-end.
 * @public
 */
export interface CheckoutRendererArgs {
  kind: CheckoutRendererKind;
  target: HTMLElement;
  isInElement: boolean;
  appUserId: string;
  rcPackage: Package;
  purchaseOption: PurchaseOption;
  customerEmail: string | undefined;
  metadata: PurchaseMetadata | undefined;
  brandingInfo: BrandingInfoResponse | null;
  purchaseOperationHelper: PurchaseOperationHelper;
  eventsTracker: IEventsTracker;
  selectedLocale: string;
  defaultLocale: string;
  paywallId?: string;
  workflowPurchaseContext?: WorkflowPurchaseContext;
  skipSuccessPage: boolean;
  termsAndConditionsUrl?: string;
  onFinished: (operationResult: OperationSessionSuccessfulResult) => void;
  onError: (error: PurchaseFlowError) => void;
  onClose: (() => void) | undefined;
}

/**
 * A function that takes over rendering of the checkout UI.
 *
 * Return an unmount function — the SDK calls it when the purchase flow ends
 * (success, error, or close). The renderer is responsible for driving the
 * purchase via `purchaseOperationHelper.checkoutStart/Complete` and Stripe/Paddle
 * SDKs directly, then calling `onFinished` / `onError` / `onClose`.
 *
 * @public
 */
export type CheckoutRenderer = (args: CheckoutRendererArgs) => () => void;
