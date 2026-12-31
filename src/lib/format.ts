import { MembershipStatus } from "./types";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function daysBetween(startIso: string, endIso: string): number {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const diff = e.getTime() - s.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function getDaysRemaining(expiryIso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(expiryIso);
  expiry.setHours(0, 0, 0, 0);
  return Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

export function nowTimeLabel(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function addMonthsISO(dateIso: string, months: number): string {
  const d = new Date(dateIso);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split("T")[0];
}

export function getStatusBadge(status: MembershipStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "active":
      return {
        label: "Active",
        classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "expiring_soon":
      return {
        label: "Expiring Soon",
        classes: "bg-amber-50 text-amber-700 border-amber-200",
      };
    case "grace_period":
      return {
        label: "Grace Period",
        classes: "bg-orange-50 text-orange-700 border-orange-200",
      };
    case "expired":
      return {
        label: "Expired",
        classes: "bg-rose-50 text-rose-700 border-rose-200",
      };
    case "frozen":
      return {
        label: "Frozen",
        classes: "bg-sky-50 text-sky-700 border-sky-200",
      };
  }
}

export function nextInvoiceNo(count: number): string {
  const padded = String(count + 1).padStart(4, "0");
  return `IPF/26-27/${padded}`;
}

export function nextReceiptNo(count: number): string {
  const padded = String(count + 1).padStart(4, "0");
  return `RCPT-${padded}`;
}
