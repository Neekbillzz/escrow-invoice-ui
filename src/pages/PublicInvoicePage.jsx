import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import apiClient from "../api/client"; 

const STATUS_CONFIG = {
  PENDING: {
    label: "Pending Payment",
    badgeClass: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  },
  IN_ESCROW: {
    label: "Held in Escrow",
    badgeClass: "bg-indigo-500/10 text-indigo-300 border-indigo-500/30",
  },
  PAID: {
    label: "Paid",
    badgeClass: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  },
  RELEASED: {
    label: "Released",
    badgeClass: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  },
};

function formatNaira(amountNaira, totalKobo) {
  const value =
    typeof amountNaira === "number" ? amountNaira : (totalKobo || 0) / 100;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(value);
}

export default function PublicInvoicePage() {
  const { reference } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fetchPublicInvoice = useCallback(async () => {
    if (!reference) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get(
        `/invoices/public/${encodeURIComponent(reference)}`,
      );
      setInvoice(data.invoice || data);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Could not load this invoice.",
      );
    } finally {
      setLoading(false);
    }
  }, [reference]);

  useEffect(() => {
    let active = true;

    const loadAndVerify = async () => {
      if (!reference) return;
      setLoading(true);
      setError("");

      const callbackRef =
        searchParams.get("reference") || searchParams.get("trxref");

      try {
        if (callbackRef) {
          setVerifying(true);
          await apiClient.post(
            `/payments/verify/${encodeURIComponent(callbackRef)}`,
          );
          if (!active) return;
          setNotice("Payment verified successfully.");
          setSearchParams({}, { replace: true });
        }

        const { data } = await apiClient.get(
          `/invoices/public/${encodeURIComponent(reference)}`,
        );
        if (!active) return;
        setInvoice(data.invoice || data);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to load or verify invoice payment.",
        );
      } finally {
        if (active) {
          setVerifying(false);
          setLoading(false);
        }
      }
    };

    loadAndVerify();

    return () => {
      active = false;
    };
  }, [reference, searchParams, setSearchParams]);

  const handlePayNow = async () => {
    if (!invoice?.id) return;
    setPaying(true);
    setError("");
    try {
      const { data } = await apiClient.post(
        `/payments/initialize/${invoice.id}`,
      );
      const authUrl =
        data?.authorization_url ||
        data?.data?.authorization_url ||
        data?.payment?.authorization_url;

      if (!authUrl) {
        throw new Error("Paystack checkout link was not returned.");
      }

      window.location.href = authUrl;
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Unable to start payment.",
      );
      setPaying(false);
    }
  };
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <p className="text-sm text-slate-400">
          {verifying ? "Verifying your payment..." : "Loading invoice..."}
        </p>
      </div>
    );
  }

  if (error && !invoice) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <h1 className="text-lg font-semibold text-white">
            Invoice Unavailable
          </h1>
          <p className="text-sm text-rose-400">{error}</p>
          <button
            type="button"
            onClick={fetchPublicInvoice}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const statusMeta = STATUS_CONFIG[invoice?.status] || {
    label: invoice?.status || "Pending",
    badgeClass: "bg-slate-800 text-slate-300 border-slate-700",
  };

  const items = Array.isArray(invoice?.items) ? invoice.items : [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-10 px-4">
      <div className="max-w-2xl mx-auto rounded-2xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 space-y-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
              {invoice.reference}
            </p>
            <h1 className="text-2xl font-bold text-white">{invoice.title}</h1>
            <p className="text-sm text-slate-400">
              Billed to{" "}
              <span className="text-slate-200 font-medium">
                {invoice.clientName}
              </span>{" "}
              ({invoice.clientEmail})
            </p>
            {invoice.user?.businessName && (
              <p className="text-xs text-slate-400">
                From: {invoice.user.businessName}
              </p>
            )}
          </div>

          <div className="text-right space-y-2">
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
            <div>
              <p className="text-xs text-slate-400">Total Amount</p>
              <p className="text-xl font-bold text-white">
                {formatNaira(invoice.totalNaira, invoice.totalKobo)}
              </p>
            </div>
          </div>
        </div>

        {notice && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            {notice}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-300">
          {invoice.isEscrow
            ? "Escrow Protected: Your payment is held safely in escrow until delivery/milestone confirmation."
            : "Direct Payment: Funds settle directly for this invoice upon successful payment."}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <th className="py-2.5 pr-4">Description</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Unit Price</th>
                <th className="py-2.5 pl-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {items.map((item) => (
                <tr key={item.id || item.description}>
                  <td className="py-3 pr-4 text-slate-100">
                    {item.description}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300">
                    {item.quantity}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-300">
                    {formatNaira(item.unitPriceNaira, item.unitPriceKobo)}
                  </td>
                  <td className="py-3 pl-3 text-right font-medium text-white">
                    {formatNaira(item.lineTotalNaira, item.lineTotalKobo)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-400 max-w-md">
            {invoice.status === "PENDING" &&
              "Click Pay with Paystack to complete payment securely."}
            {invoice.status === "IN_ESCROW" &&
              "This invoice has been funded and is currently held in escrow."}
            {invoice.status === "PAID" &&
              "This invoice has been paid directly."}
            {invoice.status === "RELEASED" &&
              "This invoice is completed and funds have been released."}
          </p>

          <div className="flex items-center gap-3">
            {invoice.status === "PENDING" && (
              <button
                type="button"
                onClick={handlePayNow}
                disabled={paying}
                className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition"
              >
                {paying ? "Redirecting to Paystack..." : "Pay with Paystack"}
              </button>
            )}

            <Link
              to="/login"
              className="text-xs text-slate-400 hover:text-slate-200 underline underline-offset-4"
            >
              Creator Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
