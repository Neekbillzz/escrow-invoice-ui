import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Plus,
  LogOut,
  FileText,
  Clock,
  Lock,
  CheckCircle2,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import apiClient from "../api/client";
import { useAuth } from "../context/AuthContext";

const STATUS_STYLES = {
  PENDING: {
    label: "Pending Payment",
    badge: "bg-amber-500/10 text-amber-300 border-amber-500/30",
    icon: Clock,
  },
  IN_ESCROW: {
    label: "In Escrow",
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

function formatNaira(invoice) {
  const naira =
    typeof invoice.totalNaira === "number"
      ? invoice.totalNaira
      : (invoice.totalKobo || 0) / 100;

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(naira);
}

export default function DashboardPage() {
  const [invoices, setInvoices] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.get("/invoices");
      const list = Array.isArray(data) ? data : data.invoices || [];
      setInvoices(list);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to load invoices.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInvoices = async () => {
      setLoading(true);
      setError("");
      try {
        const { data } = await apiClient.get("/invoices");
        if (!active) return;
        const list = Array.isArray(data) ? data : data.invoices || [];
        setInvoices(list);
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.error ||
            err.response?.data?.message ||
            "Failed to load invoices.",
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInvoices();

    return () => {
      active = false;
    };
  }, []);

  const sumByStatus = (status) =>
    invoices
      .filter((inv) => {
        if (!status) return true;
        return Array.isArray(status)
          ? status.includes(inv.status)
          : inv.status === status;
      })

      .reduce((acc, inv) => {
        const val =
          typeof inv.totalNaira === "number"
            ? inv.totalNaira
            : (inv.totalKobo || 0) / 100;
        return acc + val;
      }, 0);

  const filteredInvoices =
    filter === "ALL"
      ? invoices
      : filter === "RELEASED"
        ? invoices.filter(
            (inv) => inv.status === "RELEASED" || inv.status === "PAID",
          )
        : invoices.filter((inv) => inv.status === filter);

  const formatSummaryCurrency = (amount) =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 0,
    }).format(amount);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-white">
                EscrowPay
              </span>
              {user?.businessName && (
                <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                  {user.businessName}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/invoices/new"
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm rounded-xl flex items-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              New Invoice
            </Link>
            <button
              onClick={logout}
              title="Log out"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
              <span>PENDING PAYMENT</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-semibold text-white">
              {formatSummaryCurrency(sumByStatus("PENDING"))}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {invoices.filter((i) => i.status === "PENDING").length} unpaid
              invoice(s)
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
              <span>HELD IN ESCROW</span>
              <Lock className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-2xl font-semibold text-sky-300">
              {formatSummaryCurrency(sumByStatus("IN_ESCROW"))}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {invoices.filter((i) => i.status === "IN_ESCROW").length} active
              milestone(s)
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium mb-2">
              <span>PAID & RELEASED</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-semibold text-emerald-400">
              {formatSummaryCurrency(sumByStatus(["RELEASED", "PAID"]))}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {
                invoices.filter(
                  (i) => i.status === "RELEASED" || i.status === "PAID",
                ).length
              }{" "}
              completed invoice(s)
            </p>
          </div>
        </div>

        {/* Filter Bar + Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
            {["ALL", "PENDING", "IN_ESCROW", "RELEASED"].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition cursor-pointer ${
                  filter === tab
                    ? "bg-slate-800 text-white shadow"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab === "ALL" ? "All Invoices" : STATUS_STYLES[tab].label}
              </button>
            ))}
          </div>

          <button
            onClick={fetchInvoices}
            disabled={loading}
            className="px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {error}
          </div>
        )}

        {/* Invoices Table / Empty State */}
        {loading ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
            Loading invoices...
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-base font-medium text-white">
              No invoices found
            </h3>
            <p className="text-sm text-slate-400 max-w-sm mx-auto">
              Create an invoice to generate a Paystack payment link and track
              escrow milestones.
            </p>
            <Link
              to="/invoices/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm rounded-xl transition"
            >
              <Plus className="w-4 h-4" />
              Create First Invoice
            </Link>
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 uppercase tracking-wider">
                    <th className="py-3.5 px-5">Client / Title</th>
                    <th className="py-3.5 px-5">Mode</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Amount</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-sm">
                  {filteredInvoices.map((invoice) => {
                    const statusInfo =
                      STATUS_STYLES[invoice.status] || STATUS_STYLES.PENDING;
                    const StatusIcon = statusInfo.icon;

                    return (
                      <tr
                        key={invoice.id}
                        onClick={() => navigate(`/invoices/${invoice.id}`)}
                        className="hover:bg-slate-800/40 transition cursor-pointer"
                      >
                        <td className="py-4 px-5">
                          <div className="font-medium text-white">
                            {invoice.clientName ||
                              invoice.title ||
                              "Untitled Invoice"}
                          </div>
                          <div className="text-xs text-slate-400">
                            {invoice.clientEmail || invoice.id.slice(0, 8)}
                          </div>
                        </td>
                        <td className="py-4 px-5">
                          <span
                            className={`text-xs px-2.5 py-1 rounded-full border ${
                              invoice.isEscrow
                                ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/30"
                                : "bg-slate-800 text-slate-300 border-slate-700"
                            }`}
                          >
                            {invoice.isEscrow ? "Escrow Protected" : "Direct"}
                          </span>
                        </td>
                        <td className="py-4 px-5">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${statusInfo.badge}`}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right font-mono font-medium text-white">
                          {formatNaira(invoice)}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300">
                            View
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
