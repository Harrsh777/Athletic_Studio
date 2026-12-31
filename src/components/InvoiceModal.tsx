"use client";

import React from "react";
import { X, Printer, CheckCircle2, Dumbbell } from "lucide-react";
import { PaymentRecord } from "@/lib/types";
import { formatINR } from "@/lib/format";

export function InvoiceModal({
  payment,
  onClose,
}: {
  payment: PaymentRecord | null;
  onClose: () => void;
}) {
  if (!payment) return null;

  const baseAmount = payment.amount - payment.gstAmount;
  const cgst = Math.round(payment.gstAmount / 2);
  const sgst = payment.gstAmount - cgst;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50 no-print">
          <span className="text-sm font-semibold text-slate-700">
            GST Tax Invoice Preview
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 transition"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-emerald-400">
                  <Dumbbell className="h-4 w-4" />
                </div>
                <span className="text-lg font-bold text-slate-900">
                  IronPulse Fitness &amp; Wellness
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Indiranagar 100ft Rd, Bengaluru • GSTIN: 29ABCDE1234F1Z5
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs font-semibold uppercase text-slate-400">
                Tax Invoice
              </div>
              <div className="text-sm font-bold text-slate-900 font-mono">
                {payment.invoiceNo}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Date: {payment.date}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 border border-slate-100 p-4 text-xs">
            <div>
              <div className="font-semibold text-slate-400 uppercase mb-1">Billed To</div>
              <div className="text-sm font-bold text-slate-900">{payment.memberName}</div>
              <div className="text-slate-500 mt-0.5">Receipt: {payment.receiptNo}</div>
            </div>
            <div className="text-right">
              <div className="font-semibold text-slate-400 uppercase mb-1">Payment Details</div>
              <div className="font-semibold text-slate-800">{payment.mode}</div>
              <div className="text-slate-500 font-mono mt-0.5">{payment.reference}</div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Description</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                <tr>
                  <td className="px-4 py-3 text-slate-800 font-medium">
                    {payment.purpose}
                    <div className="text-xs text-slate-400">SAC Code: 999723 (Fitness Services)</div>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-900">
                    {formatINR(baseAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-500">CGST (9%)</td>
                  <td className="px-4 py-2 text-right text-slate-600">{formatINR(cgst)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 text-slate-500">SGST (9%)</td>
                  <td className="px-4 py-2 text-right text-slate-600">{formatINR(sgst)}</td>
                </tr>
              </tbody>
              <tfoot className="bg-slate-900 text-white">
                <tr>
                  <td className="px-4 py-3 font-semibold">Total Paid</td>
                  <td className="px-4 py-3 text-right text-base font-bold">
                    {formatINR(payment.amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 font-semibold">
              <CheckCircle2 className="h-4 w-4" /> Paid &amp; Verified ({payment.loggedBy})
            </span>
            <span>Computer-generated GST invoice</span>
          </div>
        </div>
      </div>
    </div>
  );
}
