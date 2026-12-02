import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, ShieldCheck, Send } from "lucide-react";
import apiClient from "../api/client";

export default function CreateInvoicePage() {
  const navigate = useNavigate();

  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [title, setTitle] = useState("");
  const [isEscrow, setIsEscrow] = useState(true);
  const [items, setItems] = useState([
    { description: "", quantity: 1, unitPriceNaira: "" },
  ]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { description: "", quantity: 1, unitPriceNaira: "" },
    ]);
  };

  const removeItem = (index) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateItem = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  };

  const totalNaira = items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPriceNaira) || 0;
    return sum + qty * price;
  }, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const formattedItems = items.map((item) => ({
        description: item.description.trim(),
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPriceNaira),
      }));

      const payload = {
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        title: title.trim() || undefined,
        isEscrow,
        items: formattedItems,
      };

      const { data } = await apiClient.post("/invoices", payload);
      const created = data.invoice || data;
      if (created?.id) {
        navigate(`/invoices/${created.id}`);
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Failed to create invoice. Check your fields and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-white">
              Create New Invoice
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Add line items and choose whether funds are held in escrow until
              milestone completion.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Client & Project Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Client Name
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g. Zenith Logistics Ltd"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Client Email (for Paystack Receipt)
                </label>
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="client@company.com"
                  className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Invoice Title / Project Reference
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 5kVA Hybrid Inverter Installation - Phase 1"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Escrow Protection Toggle */}
            <div
              onClick={() => setIsEscrow((prev) => !prev)}
              className={`p-4 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                isEscrow
                  ? "bg-emerald-500/10 border-emerald-500/30"
                  : "bg-slate-950 border-slate-800"
              }`}
            >
              <div className="flex items-center gap-3">
                <ShieldCheck
                  className={`w-5 h-5 ${
                    isEscrow ? "text-emerald-400" : "text-slate-500"
                  }`}
                />
                <div>
                  <p className="text-sm font-medium text-white">
                    Escrow Milestone Protection
                  </p>
                  <p className="text-xs text-slate-400">
                    {isEscrow
                      ? "Payment is held safely in escrow until work is approved and released."
                      : "Direct invoice payment without escrow hold."}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isEscrow}
                onChange={() => {}}
                className="w-4 h-4 accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Dynamic Line Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
                  Line Items
                </label>
                <button
                  type="button"
                  onClick={addItem}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Item
                </button>
              </div>

              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2.5 items-center bg-slate-950 p-3 rounded-xl border border-slate-800"
                  >
                    <div className="col-span-12 sm:col-span-6">
                      <input
                        type="text"
                        required
                        value={item.description}
                        onChange={(e) =>
                          updateItem(idx, "description", e.target.value)
                        }
                        placeholder="Item or milestone description"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <input
                        type="number"
                        min="1"
                        required
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(idx, "quantity", e.target.value)
                        }
                        placeholder="Qty"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3">
                      <input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={item.unitPriceNaira}
                        onChange={(e) =>
                          updateItem(idx, "unitPriceNaira", e.target.value)
                        }
                        placeholder="Unit Price (₦)"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        disabled={items.length === 1}
                        className="p-2 text-slate-500 hover:text-rose-400 disabled:opacity-30 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Total & Submit */}
            <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs text-slate-400 block">
                  Total Invoice Amount
                </span>
                <span className="text-2xl font-semibold font-mono text-white">
                  {new Intl.NumberFormat("en-NG", {
                    style: "currency",
                    currency: "NGN",
                  }).format(totalNaira)}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm rounded-xl inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {loading ? "Creating..." : "Create Invoice"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
