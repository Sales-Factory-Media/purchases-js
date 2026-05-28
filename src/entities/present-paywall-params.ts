import type { Offering, Package } from "./offerings";
import type {
  CompleteWorkflowNavigateArgs,
  CustomVariables,
} from "@revenuecat/purchases-ui-js";

export type { CompleteWorkflowNavigateArgs };

/**
 * Parameters for the {@link Purchases.presentPaywall} method.
 * @public
 */
export interface PresentPaywallParams {
  /**
   * The identifier of the offering to fetch the paywall for.
   * Can be a string identifier or one of the predefined keywords.
   */
  readonly offering?: Offering;

  /**
   * The target element where the paywall will be rendered.
   * The paywall will create a full-screen overlay if null.
   */
  readonly htmlTarget?: HTMLElement;

  /**
   * The target element where the checkout flow will be rendered.
   * The checkout flow will create a full-screen overlay if null.
   */
  readonly purchaseHtmlTarget?: HTMLElement;

  /**
   * The email of the customer starting the purchase.
   * If passed the checkout flow will not ask for it to the customer.
   */
  readonly customerEmail?: string;

  /**
   * Callback to be called when the paywall tries to navigate to an external URL.
   */
  readonly onNavigateToUrl?: (url: string) => void;

  /**
   * Called when the paywall uses a complete_workflow button (exit URL).
   * If omitted, the SDK opens the URL: new tab for `external_browser`, same tab for
   * `in_app_browser` / `deep_link`.
   * @internal
   */
  readonly onCompleteWorkflowNavigate?: (
    args: CompleteWorkflowNavigateArgs,
  ) => void | Promise<void>;

  /**
   * Callback to be called when the paywall tries to navigate back.
   *
   * Example:
   * ```ts
   * onBack: (closePaywall) => {
   *   // You may want to keep the paywall open while showing a confirmation
   *   // modal or logging analytics, then close it if the user confirms.
   *   // If you want the back action to dismiss the paywall immediately,
   *   // call closePaywall() right away.
   *   closePaywall();
   * }
   * ```
   */
  readonly onBack?: (closePaywall: () => void) => void;

  /**
   * Callback to be called when the paywall tries to visit the customer center.
   */
  readonly onVisitCustomerCenter?: () => void;

  /**
   * Callback called when an error that won't close the paywall occurs.
   * For example, a retryable error during the purchase process.
   */
  readonly onPurchaseError?: (error: Error) => void;

  /**
   * The locale to use for the paywall and the checkout flow.
   */
  readonly selectedLocale?: string;

  /**
   * Whether to hide back buttons in the paywall. Defaults to false.
   */
  readonly hideBackButtons?: boolean;

  /**
   * Optional override for the paywall's purchase click handler. When provided,
   * the SDK does NOT start its built-in purchase flow on click — the caller is
   * expected to drive purchase initiation themselves (e.g. to scroll to a
   * pre-mounted checkout, or to swap the selected package in their own UI).
   *
   * The paywall remains mounted; the returned `Promise` from `presentPaywall`
   * stays pending until the caller closes the paywall via `onBack` or until
   * a separate `purchase()` call resolves.
   */
  readonly onPurchaseClicked?: (rcPackage: Package) => void;

  /**
   * Called when the user selects a different package in the paywall (before
   * clicking the purchase CTA). Useful for keeping a pre-mounted checkout
   * in sync with the highlighted plan.
   *
   * Fires once with the initial default package when the paywall mounts,
   * then again on each selection change. Wired via the same reactive Svelte
   * action that keeps the Apple Pay / Google Pay wallet button in sync, so
   * it requires the paywall layout to include a wallet button slot. RC's
   * paywall builder requires at least one button to save the paywall, so
   * this is satisfied for any production paywall configuration.
   */
  readonly onSelectedPackageChanged?: (rcPackage: Package) => void;

  /**
   * Custom variables to pass to the paywall at runtime, overriding defaults set
   * in the RevenueCat dashboard.
   *
   * Variables must be defined in the dashboard first. Reference them in paywall
   * text using the `custom.` prefix (e.g. `{{ custom.player_name }}`).
   *
   * @example
   * ```ts
   * presentPaywall({
   *   customVariables: {
   *     player_name: CustomVariableValue.string('Ada'),
   *     level: CustomVariableValue.number(42),
   *     is_premium: CustomVariableValue.boolean(true),
   *   },
   * });
   * ```
   */
  readonly customVariables?: CustomVariables;
}
