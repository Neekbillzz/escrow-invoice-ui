import { useEffect, useRef, useState, useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  Clock,
  Lock,
  CheckCircle2,
  CreditCard,
  Unlock,
  FileText,
  History,
  ExternalLink,
} from "lucide-react";
import apiClient from "../api/client";

const STATUS_META = {
  PENDING: {
    label: "Pending Payment",
    badge: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    icon: Clock,
  },
  IN_ESCROW: {
    label: "Held in Escrow",
    badge: "bg-sky-500/10 text-sky-300 border-sky-500/30",
    icon: Lock,
  },
  RELEASED: {
    label: "Released",
    badge: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
    icon: CheckCircle2,
  },
  PAID: {
    label: "Paid",
    badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    icon: CheckCircle2,
  },
};

function formatCurrency(nairaValue) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(Number(nairaValue) || 0);
}

export default function InvoiceDetailPage() {
  const { id } = useParams();

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [checkoutUrl, setCheckoutUrl] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const [paymentRef, setPaymentRef] = useState("");
  const autoVerifiedRef = useRef(false);
  const [copied, setCopied] = useState(false);

  const fetchInvoice = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get(`/invoices/${id}`);
      setInvoice(data.invoice || data);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to load invoice details.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  const handleVerifyPayment = useCallback(
    async (refOverride, { isAuto = false } = {}) => {
      const targetRef = (refOverride || paymentRef || "").trim();
      if (!targetRef) {
        setError("No payment reference found to verify.");
        return;
      }

      setActionLoading(true);
      if (!isAuto) {
        setError("");
        setSuccessMsg("");
      }

      try {
        const { data } = await apiClient.post(
          `/payments/verify/${encodeURIComponent(targetRef)}`,
        );

        if (data?.invoice) {
          setInvoice(data.invoice);
        } else {
          await fetchInvoice();
        }

        setPaymentRef(targetRef);
        setSuccessMsg(
          data?.message ||
            (data?.alreadyProcessed
              ? "Payment was already verified."
              : "Payment verified successfully!"),
        );

        if (searchParams.get("reference") || searchParams.get("trxref")) {
          setSearchParams({}, { replace: true });
        }
      } catch (err) {
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            (isAuto
              ? "Payment completed, but verification needs a retry."
              : "Failed to verify payment."),
        );
      } finally {
        setActionLoading(false);
      }
    },
    [paymentRef, searchParams, setSearchParams, fetchInvoice],
  );

  useEffect(() => {
    let active = true;
    const urlRef = searchParams.get("reference") || searchParams.get("trxref");

    (async () => {
      try {
        const { data } = await apiClient.get(`/invoices/${id}`);
        if (!active) return;
        let inv = data.invoice || data;
        setInvoice(inv);

        const logs = inv.logs || inv.auditLogs || [];
        const initLogs = logs.filter(
          (l) => l.eventType === "payment.initialized",
        );
        const lastInitLog =
          initLogs.length > 0 ? initLogs[initLogs.length - 1] : null;

        const logRef =
          lastInitLog?.paystackRef ||
          lastInitLog?.rawPayload?.reference ||
          lastInitLog?.reference ||
          "";
        const latestRef = urlRef || logRef;
        setPaymentRef(latestRef);

        if (urlRef && !autoVerifiedRef.current && inv.status === "PENDING") {
          autoVerifiedRef.current = true;
          if (!active) return;
          await handleVerifyPayment(urlRef, { isAuto: true });
        }
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to load invoice details.",
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, searchParams, setSearchParams]);

  const handlePaystackInit = async () => {
    setActionLoading(true);
    setError("");
    setSuccessMsg("");
    try {
      const { data } = await apiClient.post(`/payments/initialize/${id}`);

      const authUrl =
        data.authorization_url ||
        data.authorizationUrl ||
        data.checkoutUrl ||
        data.data?.authorization_url ||
        data.data?.authorizationUrl;

      if (authUrl) {
        setCheckoutUrl(authUrl);
        setSuccessMsg("Paystack checkout initialized.");
        window.open(authUrl, "_blank", "noopener,noreferrer");
      } else {
        setSuccessMsg("Payment initialized.");
      }
      await fetchInvoice();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to initialize Paystack payment.",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleReleaseEscrow = async () => {
    setActionLoading(true);
    setError("");
    setSuccessMsg("");
    try {
      await apiClient.post(`/payments/release/${id}`);
      setSuccessMsg("Escrow funds have been released!");
      await fetchInvoice();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to release escrow funds.",
      );

      const updatedInv = err.response?.data?.invoice;
      if (updatedInv) {
        setInvoice(updatedInv.invoice || updatedInv);
      } else {
        await fetchInvoice();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const formatAuditEvent = (log) => {
    if (log.action || log.event || log.message) {
      return log.action || log.event || log.message;
    }

    switch (log.eventType) {
      case "payment.succeeded":
        return "Payment confirmed";
      case "escrow.released":
        return "Escrow funds released";
      default:
        return log.eventType || "Audit event";
    }
  };

  const handleCopyPaymentLink = async () => {
    if (!invoice?.reference) return;

    const paymentUrl = `${window.location.origin}/pay/${encodeURIComponent(
      invoice.reference,
    )}`;

    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for environments where navigator.clipboard is restricted
      const input = document.createElement("input");
      input.value = paymentUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-sm">
        Loading invoice details...
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 p-8">
        <div className="max-w-3xl mx-auto space-y-4">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {error || "Invoice not found."}
          </div>
        </div>
      </div>
    );
  }

  const statusInfo = STATUS_META[invoice.status] || STATUS_META.PENDING;
  const StatusIcon = statusInfo.icon;
  const totalNaira =
    typeof invoice.totalNaira === "number"
      ? invoice.totalNaira
      : (invoice.totalKobo || 0) / 100;

  const lineItems = invoice.items || [];
  const auditLogs = invoice.logs || invoice.auditLogs || [];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6 min-w-0">
        {/* Top Nav */}
        <div className="flex items-center justify-between">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>

          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border ${statusInfo.badge}`}
          >
            <StatusIcon className="w-3.5 h-3.5" />
            {statusInfo.label}
          </span>
        </div>

        {/* Alerts */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between gap-4">
            <span>{successMsg}</span>
            {checkoutUrl && (
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold underline shrink-0"
              >
                Open Paystack
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Main Invoice Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-800">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <FileText className="w-3.5 h-3.5" />
                <span>{invoice.reference || invoice.id}</span>
                {invoice.isEscrow && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
                    <ShieldCheck className="w-3 h-3" />
                    Escrow Protected
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-semibold text-white">
                {invoice.title || invoice.clientName}
              </h1>
              <p className="text-sm text-slate-400">
                Billed to{" "}
                <span className="text-slate-200">{invoice.clientName}</span> (
                {invoice.clientEmail})
              </p>
            </div>

            <div className="sm:text-right">
              <span className="text-xs text-slate-400 block">Total Amount</span>
              <span className="text-3xl font-semibold font-mono text-white">
                {formatCurrency(totalNaira)}
              </span>
            </div>
          </div>

          {/* Line Items Table */}
          <div>
            <h2 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
              Line Items
            </h2>
            <div className="border border-slate-800 rounded-xl overflow-x-auto w-full">
              <table className="w-full min-w-[480px] text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-950/70 border-b border-slate-800 text-xs text-slate-400">
                    <th className="py-3 px2.5 sm:px-4">Description</th>
                    <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">
                      Qty
                    </th>
                    <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">
                      Unit Price
                    </th>
                    <th className="py-3 px-2.5 sm:px-4 text-right whitespace-nowrap">
                      Subtotal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {lineItems.map((item, index) => {
                    const unitNaira =
                      typeof item.unitPriceNaira === "number"
                        ? item.unitPriceNaira
                        : typeof item.unitPrice === "number"
                          ? item.unitPrice
                          : (item.unitPriceKobo || 0) / 100;
                    const quantity = item.quantity ?? 1;
                    const subtotal = unitNaira * (item.quantity || 1);

                    return (
                      <tr key={item.id || index}>
                        <td className="py-3 px:2.5 sm:px-4 text-slate-200">
                          {item.description}
                        </td>
                        <td className="py-3 px-2.5 sm:px-4 text-right text-slate-300 whitespace-nowrap">
                          {item.quantity}
                        </td>
                        <td className="py-3 px-2.5 sm:px-4 text-right font-mono text-slate-300 whitespace-nowrap">
                          {formatCurrency(unitNaira)}
                        </td>
                        <td className="py-3 px-2.5 sm:px-4 text-right font-mono text-slate-300 whitespace-nowrap">
                          {formatCurrency(subtotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Primary Lifecycle Actions */}
          <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-400 max-w-md">
              {invoice.status === "PENDING" &&
                "Initialize a Paystack payment link for your client to fund this invoice."}
              {invoice.status === "IN_ESCROW" &&
                "Funds are locked in escrow. Release them once the milestone is delivered."}
              {invoice.status === "RELEASED" &&
                "This invoice has been paid and escrow funds have been released."}
              {invoice.status === "PAID" &&
                "This invoice has been paid directly via Paystack."}
            </p>

            <div className="flex items-center gap-3">
              {invoice.status === "PENDING" && (
                <>
                  <button
                    onClick={handlePaystackInit}
                    disabled={actionLoading}
                    className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm rounded-xl inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    {actionLoading ? "Processing..." : "Pay with Paystack"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyPaymentLink}
                    className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-medium transition"
                  >
                    {copied ? "Copied Link!" : "Copy Payment Link"}
                  </button>

                  {paymentRef && (
                    <button
                      type="button"
                      onClick={() => handleVerifyPayment(paymentRef)}
                      disabled={actionLoading}
                      className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-50 text-slate-100 font-medium text-sm rounded-xl inline-flex items-center gap-2 transition cursor-pointer"
                    >
                      {actionLoading ? "Verifying..." : "Verify Payment"}
                    </button>
                  )}
                </>
              )}

              {invoice?.status === "IN_ESCROW" && (
                <button
                  onClick={handleReleaseEscrow}
                  disabled={actionLoading}
                  className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-sm rounded-xl inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <Unlock className="w-4 h-4" />
                  {actionLoading ? "Releasing..." : "Release Escrow Funds"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Audit Log Timeline */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="flex items-center gap-2 mb-5">
            <History className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-semibold text-white">
              Audit Log Timeline
            </h2>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">
              No audit events recorded for this invoice yet.
            </p>
          ) : (
            <ol className="relative border-l border-slate-800 ml-2 space-y-5">
              {auditLogs.map((log, idx) => (
                <li key={log.id || idx} className="ml-5">
                  <span className="absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full bg-emerald-500/80 border-2 border-slate-900" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-200">
                      {formatAuditEvent(log)}
                    </span>
                    {log.createdAt && (
                      <span className="text-xs text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {log.details && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      {log.details}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
