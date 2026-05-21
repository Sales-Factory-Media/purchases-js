import type { CheckoutRendererArgs } from "@revenuecat/purchases-js";
import { useEffect, useMemo, useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";

type StripeElementsConfiguration = {
  mode: "payment" | "setup";
  payment_method_types: string[];
  setup_future_usage: "off_session" | "on_session";
  amount?: number;
  currency?: string;
};

type GatewayParams = {
  stripe_account_id?: string;
  publishable_api_key?: string;
  elements_configuration?: StripeElementsConfiguration;
};

type StripeBillingParams = {
  client_secret: string;
  publishable_api_key: string;
  stripe_account_id: string;
  environment: string;
};

type CheckoutStartResponse = {
  operation_session_id: string;
  gateway_params?: GatewayParams;
  stripe_billing_params?: StripeBillingParams | null;
};

const FEATURES = [
  "Full access to all features",
  "Cancel anytime — no commitment",
  "Secure, encrypted billing",
];

export default function CustomCheckout(props: CheckoutRendererArgs) {
  const {
    rcPackage,
    purchaseOption,
    customerEmail,
    purchaseOperationHelper,
    selectedLocale,
    onError,
    appUserId,
    paywallId,
    metadata,
    workflowPurchaseContext,
  } = props;

  const [startResponse, setStartResponse] =
    useState<CheckoutStartResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [stripePromise, setStripePromise] =
    useState<Promise<Stripe | null> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = (await purchaseOperationHelper.checkoutStart({
          appUserId,
          productId: rcPackage.webBillingProduct.identifier,
          purchaseOption,
          presentedOfferingContext:
            rcPackage.webBillingProduct.presentedOfferingContext,
          workflowPurchaseContext,
          paywallId,
          customerEmail,
          metadata,
          locale: selectedLocale,
        })) as unknown as CheckoutStartResponse;
        if (cancelled) return;
        setStartResponse(response);

        const publishable =
          response.gateway_params?.publishable_api_key ??
          response.stripe_billing_params?.publishable_api_key;
        const accountId =
          response.gateway_params?.stripe_account_id ??
          response.stripe_billing_params?.stripe_account_id;
        if (!publishable) {
          setErrorMessage("No Stripe publishable key returned.");
          return;
        }
        setStripePromise(
          loadStripe(
            publishable,
            accountId ? { stripeAccount: accountId } : undefined,
          ),
        );
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(err instanceof Error ? err.message : String(err));
        onError(err as never);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line

  const elementsOptions = useMemo(() => {
    if (!startResponse) return null;
    if (startResponse.stripe_billing_params?.client_secret) {
      return {
        clientSecret: startResponse.stripe_billing_params.client_secret,
      };
    }
    const cfg = startResponse.gateway_params?.elements_configuration;
    if (cfg) {
      return {
        mode: cfg.mode,
        amount: cfg.amount,
        currency: cfg.currency,
        paymentMethodTypes: cfg.payment_method_types,
        setupFutureUsage: cfg.setup_future_usage,
      };
    }
    return null;
  }, [startResponse]);

  const product = rcPackage.webBillingProduct;
  const intro = product.introPricePhase;
  const hasTrial = !!intro;
  const regularPrice = product.price?.formattedPrice ?? "";
  const trialPrice = intro?.price?.formattedPrice ?? "";
  const trialPeriod = intro?.period
    ? `${intro.period.number} ${intro.period.unit}${
        intro.period.number === 1 ? "" : "s"
      }`
    : "";
  const renewalPeriodLabel = product.period
    ? `${product.period.number} ${product.period.unit}${
        product.period.number === 1 ? "" : "s"
      }`
    : "";
  const ctaLabel = hasTrial
    ? `Get access — Just ${trialPrice} today`
    : `Get access — ${regularPrice}`;

  return (
    <section style={styles.section}>
      <div style={styles.card}>
        {hasTrial && <div style={styles.limitedBadge}>LIMITED OFFER</div>}

        <h2 style={styles.title}>{product.title}</h2>

        <div style={styles.priceCard}>
          <div style={styles.priceRow}>
            <span style={styles.dueLabel}>Due today</span>
            <span style={styles.priceValues}>
              {hasTrial && (
                <span style={styles.priceStrike}>{regularPrice}</span>
              )}
              <span style={styles.priceAccent}>
                {hasTrial ? trialPrice : regularPrice}
              </span>
            </span>
          </div>
          <div style={styles.acceptRow}>
            <span style={styles.acceptLabel}>WE ACCEPT</span>
            <span style={styles.acceptLogos}>
              <CardLogo label="VISA" />
              <CardLogo label="MC" />
              <CardLogo label="AMEX" />
              <CardLogo label="Pay" />
              <CardLogo label="G Pay" />
            </span>
          </div>
        </div>

        {hasTrial && (
          <div style={styles.trialBanner}>
            <div style={styles.trialShield}>🛡️</div>
            <div>
              <strong>
                {trialPeriod} trial — just {trialPrice}.
              </strong>{" "}
              Cancel anytime in one click.
            </div>
          </div>
        )}

        <div style={styles.stripeWrap}>
          <div style={styles.secureBar}>
            🔒 Secure payment by <strong>Stripe</strong>
          </div>
          <div style={styles.elementsArea}>
            {!startResponse && !errorMessage && (
              <div style={styles.loading}>Loading payment form…</div>
            )}
            {errorMessage && (
              <div style={styles.error}>Error: {errorMessage}</div>
            )}
            {startResponse && stripePromise && elementsOptions && (
              <Elements
                stripe={stripePromise}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                options={elementsOptions as any}
              >
                <PaymentForm
                  ctaLabel={ctaLabel}
                  initialEmail={customerEmail}
                  selectedLocale={selectedLocale}
                  purchaseOperationHelper={purchaseOperationHelper}
                  onFinished={props.onFinished}
                  onError={onError}
                  hasPreCreatedClientSecret={
                    !!startResponse.stripe_billing_params?.client_secret
                  }
                  hasTrial={hasTrial}
                  trialPeriod={trialPeriod}
                  regularPrice={regularPrice}
                  renewalPeriodLabel={renewalPeriodLabel}
                />
              </Elements>
            )}
          </div>
        </div>

        <div style={styles.trustRow}>
          🔒 256-bit SSL · Powered by Stripe · Cancel any time
        </div>

        <ul style={styles.featureList}>
          {FEATURES.map((f) => (
            <li key={f} style={styles.featureItem}>
              <span style={styles.featureCheck}>✓</span> {f}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function PaymentForm({
  ctaLabel,
  initialEmail,
  selectedLocale,
  purchaseOperationHelper,
  onFinished,
  onError,
  hasPreCreatedClientSecret,
  hasTrial,
  trialPeriod,
  regularPrice,
  renewalPeriodLabel,
}: {
  ctaLabel: string;
  initialEmail: string | undefined;
  selectedLocale: string;
  purchaseOperationHelper: CheckoutRendererArgs["purchaseOperationHelper"];
  onFinished: CheckoutRendererArgs["onFinished"];
  onError: CheckoutRendererArgs["onError"];
  hasPreCreatedClientSecret: boolean;
  hasTrial: boolean;
  trialPeriod: string;
  regularPrice: string;
  renewalPeriodLabel: string;
}) {
  const stripe = useStripe();
  const elements = useElements();

  const [email, setEmail] = useState(initialEmail ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const showEmailInput = !initialEmail;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    if (!email) {
      setErrorMessage("Please enter your email");
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) throw submitError;

      const completeResponse = await purchaseOperationHelper.checkoutComplete(
        email,
        selectedLocale,
      );
      const clientSecret = (
        completeResponse as { gateway_params?: { client_secret?: string } }
      ).gateway_params?.client_secret;

      const confirmArgs: Record<string, unknown> = {
        elements,
        confirmParams: { return_url: window.location.href },
        redirect: "if_required",
      };
      if (!hasPreCreatedClientSecret) {
        if (!clientSecret) {
          throw new Error("No client_secret returned from checkoutComplete");
        }
        confirmArgs.clientSecret = clientSecret;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error: confirmError } = await stripe.confirmPayment(
        confirmArgs as never,
      );
      if (confirmError) throw confirmError;

      const operationResult =
        await purchaseOperationHelper.pollCurrentPurchaseForCompletion();
      onFinished(operationResult);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
      setSubmitting(false);
      onError(err as never);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {showEmailInput && (
        <label style={styles.label}>
          <span style={styles.labelText}>Email</span>
          <input
            type="email"
            value={email}
            onChange={(ev) => setEmail(ev.target.value)}
            style={styles.input}
            required
          />
        </label>
      )}

      <div style={{ marginBottom: 16 }}>
        <PaymentElement />
      </div>

      {hasTrial && (
        <div style={styles.trialDisclaimer}>
          By starting your trial, you agree that after {trialPeriod} your
          subscription will renew at {regularPrice} every {renewalPeriodLabel}.
          Cancel any time.
        </div>
      )}

      {errorMessage && <div style={styles.error}>{errorMessage}</div>}

      <button type="submit" disabled={!stripe || submitting} style={styles.cta}>
        {submitting ? "Processing…" : ctaLabel}
      </button>
    </form>
  );
}

function CardLogo({ label }: { label: string }) {
  return <span style={styles.cardLogo}>{label}</span>;
}

const styles: Record<string, React.CSSProperties> = {
  section: {
    display: "flex",
    justifyContent: "center",
    padding: "32px 12px",
    fontFamily: "system-ui, sans-serif",
  },
  card: {
    background: "white",
    borderRadius: 16,
    padding: "clamp(16px, 4vw, 32px)",
    maxWidth: 480,
    width: "100%",
    boxSizing: "border-box",
    boxShadow: "0 8px 24px rgba(0,0,0,0.06)",
  },
  limitedBadge: {
    display: "inline-block",
    padding: "4px 10px",
    background: "#ecfdf5",
    color: "#047857",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: 1,
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 700,
    textAlign: "center",
    margin: "0 0 8px 0",
    color: "#111827",
    lineHeight: 1.3,
  },
  priceCard: {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    overflow: "hidden",
    marginTop: 16,
    marginBottom: 16,
  },
  priceRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 16px",
    background: "#fafafa",
    borderBottom: "1px solid #e5e7eb",
  },
  dueLabel: { fontWeight: 600, color: "#111827" },
  priceValues: { display: "flex", alignItems: "baseline", gap: 8 },
  priceStrike: {
    textDecoration: "line-through",
    color: "#9ca3af",
    fontSize: 14,
  },
  priceAccent: { color: "#6366f1", fontSize: 20, fontWeight: 700 },
  acceptRow: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    padding: "10px 14px",
    fontSize: 12,
  },
  acceptLabel: {
    color: "#6b7280",
    letterSpacing: 1,
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  acceptLogos: {
    display: "flex",
    gap: 4,
    flexWrap: "wrap",
  },
  cardLogo: {
    background: "#f3f4f6",
    border: "1px solid #e5e7eb",
    borderRadius: 4,
    padding: "2px 5px",
    fontSize: 9,
    fontWeight: 700,
    color: "#374151",
    whiteSpace: "nowrap",
  },
  trialBanner: {
    display: "flex",
    gap: 12,
    alignItems: "flex-start",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: 10,
    padding: "12px 14px",
    fontSize: 13,
    color: "#065f46",
    marginBottom: 16,
  },
  trialShield: { fontSize: 18, lineHeight: "20px" },
  stripeWrap: {
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 16,
  },
  secureBar: {
    padding: "10px 14px",
    background: "#f9fafb",
    fontSize: 12,
    color: "#374151",
    borderBottom: "1px solid #e5e7eb",
  },
  elementsArea: { padding: 16 },
  loading: { color: "#6b7280", fontSize: 14 },
  error: {
    color: "#dc2626",
    fontSize: 13,
    marginTop: 8,
    marginBottom: 8,
  },
  label: { display: "block", marginBottom: 16 },
  labelText: {
    display: "block",
    fontSize: 13,
    marginBottom: 6,
    color: "#374151",
    fontWeight: 500,
  },
  input: {
    width: "100%",
    padding: "10px 12px",
    border: "1px solid #d1d5db",
    borderRadius: 6,
    fontSize: 14,
    boxSizing: "border-box",
  },
  authDisclaimer: {
    fontSize: 11,
    color: "#6b7280",
    marginTop: 0,
    marginBottom: 12,
    lineHeight: 1.5,
  },
  trialDisclaimer: {
    background: "#f5f3ff",
    border: "1px solid #ddd6fe",
    borderRadius: 8,
    padding: "10px 12px",
    fontSize: 12,
    color: "#4c1d95",
    marginBottom: 16,
    lineHeight: 1.5,
  },
  cta: {
    width: "100%",
    padding: "14px 16px",
    background: "#6366f1",
    color: "white",
    border: 0,
    borderRadius: 10,
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 15,
  },
  trustRow: {
    textAlign: "center",
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 20,
  },
  featureList: {
    listStyle: "none",
    padding: 0,
    margin: 0,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  featureItem: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 13,
    color: "#374151",
  },
  featureCheck: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 18,
    height: 18,
    borderRadius: 999,
    background: "#dcfce7",
    color: "#16a34a",
    fontSize: 11,
    fontWeight: 700,
  },
};
