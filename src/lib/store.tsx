"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  GymState,
  Member,
  PaymentMode,
  ExpenseRecord,
  GymPackage,
  StaffMember,
  NotificationLog,
  GymNotice,
  CallLogEntry,
  AuthUser,
  ServiceSlot,
} from "./types";
import { createEmptyState } from "./empty-state";
import {
  addMonthsISO,
  nextInvoiceNo,
  nextReceiptNo,
  nowTimeLabel,
  todayISO,
} from "./format";
import { clearSession, getSession, saveSession } from "./auth";

const STORAGE_KEY = "ironpulse_gym_db_v1";

export interface DbStatusInfo {
  backend: "supabase" | "local_fallback";
  supabaseConfigured: boolean;
  supabaseConnected: boolean;
  migrationNeeded: boolean;
  error?: string;
}

interface GymContextValue {
  state: GymState;
  hydrated: boolean;
  dbStatus: DbStatusInfo | null;
  user: AuthUser | null;
  authReady: boolean;
  toast: string | null;
  showToast: (msg: string) => void;
  login: (user: AuthUser) => void;
  logout: () => void;
  resetDemoData: () => void;

  // Member actions
  addMember: (payload: {
    name: string;
    email: string;
    phone: string;
    gender: "Male" | "Female" | "Other";
    dob: string;
    emergencyContact: string;
    emergencyPhone: string;
    healthDeclaration: string;
    kycDoc: string;
    biometricConsent: boolean;
    faceRegistered: boolean;
    packageId: string;
    startDate: string;
    initialPayment: number;
    paymentMode: PaymentMode;
    reference: string;
  }) => void;
  toggleFreezeMember: (memberId: string, reason?: string, days?: number) => void;
  requestFreeze: (memberId: string, reason: string, days: number) => void;
  renewMember: (memberId: string, packageId: string, mode: PaymentMode, paidAmount: number) => void;
  waiveLateFee: (memberId: string, reason: string) => void;
  applyDailyLateFeeCheck: () => void;
  updateMemberPrefs: (
    memberId: string,
    updates: Partial<Pick<Member, "emergencyContact" | "emergencyPhone" | "biometricConsent" | "notifyWhatsApp" | "notifySMS" | "notifyEmail">>
  ) => void;

  // Billing & P&L
  logPayment: (payload: {
    memberId: string;
    amount: number;
    mode: PaymentMode;
    purpose: string;
    reference: string;
    notes?: string;
    loggedBy: string;
  }) => void;
  addExpense: (payload: Omit<ExpenseRecord, "id" | "status">) => void;

  // Packages
  addPackage: (pkg: Omit<GymPackage, "id">) => void;

  // Attendance & Alerts
  checkInMember: (memberId: string, method: "Face Check-In" | "QR Code" | "Manual Desk", allowOverride?: boolean) => void;
  resolveAlert: (alertId: string, resolution: string) => void;

  // Classes & Services
  toggleClassBooking: (classId: string, memberId: string) => void;
  bookServiceSlot: (slotId: string, memberId: string) => void;
  cancelServiceSlot: (slotId: string) => void;

  // Staff
  toggleStaffAttendance: (staffId: string) => void;
  addStaff: (member: Omit<StaffMember, "id" | "presentToday" | "attendancePercent" | "commissionEarned">) => void;

  // Notifications & Automation
  sendNotification: (payload: Omit<NotificationLog, "id" | "date" | "status">) => void;
  sendEmailReal: (payload: {
    to: string;
    toName?: string;
    subject: string;
    body: string;
    type?: NotificationLog["type"];
    ctaLabel?: string;
    ctaUrl?: string;
  }) => Promise<{ ok: boolean; status: string; error?: string }>;
  refreshFromServer: () => Promise<void>;
  toggleAutomationRule: (ruleId: string) => void;
  addNotice: (notice: Omit<GymNotice, "id" | "date" | "active">) => void;
  deleteNotice: (noticeId: string) => void;

  // Expenses & Payroll
  toggleExpenseApproval: (expenseId: string) => void;
  deleteExpense: (expenseId: string) => void;
  runPayrollToExpense: (monthLabel: string) => void;
  checkOutStaff: (staffId: string) => void;

  // Growth CRM
  logCallOutcome: (entry: Omit<CallLogEntry, "id" | "date">) => void;
}

const GymContext = createContext<GymContextValue | null>(null);

export function GymProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GymState>(() => createEmptyState());
  const [hydrated, setHydrated] = useState(false);
  const [dbStatus, setDbStatus] = useState<DbStatusInfo | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const refreshFromServer = useCallback(async () => {
    try {
      const res = await fetch("/api/db", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.state) {
          setState(data.state as GymState);
        }
        if (data?.dbStatus) {
          setDbStatus(data.dbStatus as DbStatusInfo);
        }
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [dbRes, meRes] = await Promise.all([
          fetch("/api/db", { cache: "no-store" }),
          fetch("/api/auth/me", { cache: "no-store" }),
        ]);
        if (active && dbRes.ok) {
          const data = await dbRes.json();
          if (data?.state) {
            setState(data.state as GymState);
          }
          if (data?.dbStatus) {
            setDbStatus(data.dbStatus as DbStatusInfo);
          }
        }
        if (active && meRes.ok) {
          const meData = await meRes.json();
          if (meData?.user) {
            setUser(meData.user as AuthUser);
            saveSession(meData.user as AuthUser);
          } else {
            const existing = getSession();
            setUser(existing);
          }
        } else if (active) {
          setUser(getSession());
        }
      } catch {
        if (active) {
          setUser(getSession());
        }
      } finally {
        if (active) {
          setHydrated(true);
          setAuthReady(true);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((updater: (prev: GymState) => GymState) => {
    setState((prev) => {
      const next = updater(prev);
      void fetch("/api/db", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: next }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.dbStatus) setDbStatus(data.dbStatus as DbStatusInfo);
        })
        .catch(() => {});
      return next;
    });
  }, []);

  const login = useCallback((u: AuthUser) => {
    saveSession(u);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    void fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  }, []);

  const resetDemoData = useCallback(() => {
    void fetch("/api/db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    })
      .then((r) => r.json())
      .then((data) => {
        const fresh = (data?.state as GymState) || createEmptyState();
        if (typeof window !== "undefined") {
          localStorage.removeItem(STORAGE_KEY);
        }
        setState(fresh);
        if (data?.dbStatus) setDbStatus(data.dbStatus as DbStatusInfo);
        showToast("Database cleared to empty state.");
      })
      .catch(() => {
        setState(createEmptyState());
        showToast("Database reset failed.");
      });
  }, [showToast]);

  const addMember: GymContextValue["addMember"] = useCallback(
    (payload) => {
      persist((prev) => {
        const pkg = prev.packages.find((p) => p.id === payload.packageId) ?? prev.packages[0];
        const durationMonths = pkg ? pkg.durationMonths : 1;
        const gstPercent = pkg ? pkg.gstPercent : 18;
        const basePrice = pkg ? pkg.price : Math.round((payload.initialPayment || 0) / (1 + gstPercent / 100));
        const totalWithGst = pkg
          ? Math.round(pkg.price * (1 + pkg.gstPercent / 100))
          : Math.max(0, Math.round(payload.initialPayment || 0));
        const gstAmount = Math.max(0, totalWithGst - basePrice);
        const paid = Math.min(Math.max(0, payload.initialPayment || 0), totalWithGst);
        const balanceDue = Math.max(0, totalWithGst - paid);
        const expiryDate = addMonthsISO(payload.startDate, durationMonths);
        const memberId = `mem-${Date.now()}`;
        const code = `IPF-${101 + prev.members.length}`;
        const packageName = pkg ? pkg.name : "Custom Plan";

        const newMember: Member = {
          id: memberId,
          code,
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          gender: payload.gender,
          dob: payload.dob,
          emergencyContact: payload.emergencyContact,
          emergencyPhone: payload.emergencyPhone,
          healthDeclaration: payload.healthDeclaration || "Cleared to exercise.",
          healthSigned: true,
          kycDoc: payload.kycDoc || "ID Proof Pending",
          faceRegistered: payload.faceRegistered && payload.biometricConsent,
          biometricConsent: payload.biometricConsent,
          packageId: pkg?.id ?? "",
          packageName,
          startDate: payload.startDate,
          expiryDate,
          status: "active",
          totalFee: totalWithGst,
          amountPaid: paid,
          balanceDue,
          lateFee: 0,
          lateFeeWaived: false,
          daysAbsent: 0,
          ptSessionsLeft: durationMonths >= 6 ? 2 : 0,
          massageSessionsLeft: durationMonths >= 12 ? 2 : 0,
          physioSessionsLeft: durationMonths >= 6 ? 1 : 0,
          steamSessionsLeft: durationMonths >= 4 ? 2 : 0,
          notifyWhatsApp: true,
          notifySMS: true,
          notifyEmail: true,
        };

        const invNo = nextInvoiceNo(prev.payments.length);
        const rcptNo = nextReceiptNo(prev.payments.length);
        const newPayments = paid > 0
          ? [
              {
                id: `pay-${Date.now()}`,
                receiptNo: rcptNo,
                invoiceNo: invNo,
                memberId,
                memberName: payload.name,
                purpose: `${packageName} (${balanceDue > 0 ? "Part Payment" : "Full"})`,
                amount: paid,
                gstAmount: totalWithGst > 0 ? Math.round((paid / totalWithGst) * gstAmount) : 0,
                mode: payload.paymentMode,
                reference: payload.reference || `${payload.paymentMode}-${Math.floor(1000 + Math.random() * 9000)}`,
                date: todayISO(),
                loggedBy: user?.name || "Admin",
                status: "completed" as const,
              },
              ...prev.payments,
            ]
          : prev.payments;

        const welcomeNotif: NotificationLog = {
          id: `not-${Date.now()}`,
          date: todayISO(),
          channel: "Email",
          recipient: payload.name,
          recipientEmail: payload.email,
          type: "Payment Receipt",
          subject: `Welcome — Invoice ${invNo}`,
          body: `Hi ${payload.name}, your ${packageName} is active until ${expiryDate}.`,
          status: "sent",
        };

        return {
          ...prev,
          members: [newMember, ...prev.members],
          payments: newPayments,
          notifications: [welcomeNotif, ...prev.notifications],
        };
      });
      showToast(`Member "${payload.name}" added${payload.initialPayment > 0 ? " & invoice generated" : ""}.`);
    },
    [persist, showToast, user?.name]
  );

  const logPayment: GymContextValue["logPayment"] = useCallback(
    (payload) => {
      persist((prev) => {
        const member = prev.members.find((m) => m.id === payload.memberId);
        if (!member) return prev;
        const rcptNo = nextReceiptNo(prev.payments.length);
        const invNo = nextInvoiceNo(prev.payments.length);
        const gstAmount = Math.round(payload.amount - payload.amount / 1.18);

        const newPayment = {
          id: `pay-${Date.now()}`,
          receiptNo: rcptNo,
          invoiceNo: invNo,
          memberId: member.id,
          memberName: member.name,
          purpose: payload.purpose,
          amount: payload.amount,
          gstAmount,
          mode: payload.mode,
          reference: payload.reference || `${payload.mode}-${Math.floor(100000 + Math.random() * 900000)}`,
          date: todayISO(),
          loggedBy: payload.loggedBy,
          status: "completed" as const,
          notes: payload.notes,
        };

        const updatedMembers = prev.members.map((m) => {
          if (m.id !== member.id) return m;
          const totalOwed = m.balanceDue + (m.lateFeeWaived ? 0 : m.lateFee);
          const remainingAfterPay = Math.max(0, totalOwed - payload.amount);
          const paidLateFeeFirst = Math.max(0, m.lateFee - Math.max(0, payload.amount - m.balanceDue));
          const newBalance = Math.max(0, m.balanceDue - payload.amount);
          return {
            ...m,
            amountPaid: m.amountPaid + payload.amount,
            balanceDue: newBalance,
            lateFee: remainingAfterPay === 0 ? 0 : paidLateFeeFirst,
            status: remainingAfterPay === 0 && (m.status === "grace_period" || m.status === "expired")
              ? ("active" as const)
              : m.status,
          };
        });

        const receiptEmail: NotificationLog = {
          id: `not-${Date.now()}`,
          date: todayISO(),
          channel: "Email",
          recipient: member.name,
          recipientEmail: member.email,
          type: "Payment Receipt",
          subject: `Payment Received — ${rcptNo}`,
          body: `Received ₹${payload.amount.toLocaleString("en-IN")} via ${payload.mode} for ${payload.purpose}. Invoice: ${invNo}.`,
          status: "delivered",
        };

        return {
          ...prev,
          members: updatedMembers,
          payments: [newPayment, ...prev.payments],
          notifications: [receiptEmail, ...prev.notifications],
        };
      });
      showToast(`Payment of ₹${payload.amount.toLocaleString("en-IN")} logged (${payload.mode}).`);
    },
    [persist, showToast]
  );

  const addExpense: GymContextValue["addExpense"] = useCallback(
    (payload) => {
      persist((prev) => ({
        ...prev,
        expenses: [
          {
            ...payload,
            id: `exp-${Date.now()}`,
            status: "approved",
          },
          ...prev.expenses,
        ],
      }));
      showToast(`Expense logged under ${payload.category}.`);
    },
    [persist, showToast]
  );

  const toggleFreezeMember = useCallback(
    (memberId: string, reason = "Admin freeze", days = 14) => {
      persist((prev) => ({
        ...prev,
        members: prev.members.map((m) => {
          if (m.id !== memberId) return m;
          if (m.status === "frozen") {
            return {
              ...m,
              status: "active",
              freezeRequested: false,
              freezeReason: undefined,
            };
          }
          const newExpiry = new Date(m.expiryDate);
          newExpiry.setDate(newExpiry.getDate() + days);
          return {
            ...m,
            status: "frozen",
            freezeRequested: false,
            freezeReason: reason,
            freezeDays: days,
            expiryDate: newExpiry.toISOString().split("T")[0],
          };
        }),
      }));
      showToast("Membership freeze status updated & synced to Customer Portal.");
    },
    [persist, showToast]
  );

  const requestFreeze = useCallback(
    (memberId: string, reason: string, days: number) => {
      persist((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId
            ? { ...m, freezeRequested: true, freezeReason: reason, freezeDays: days }
            : m
        ),
        notifications: [
          {
            id: `not-${Date.now()}`,
            date: todayISO(),
            channel: "Email",
            recipient: "Admin Desk",
            type: "Freeze Update",
            subject: `Freeze Request (${days} days)`,
            body: `Member requested a ${days}-day freeze. Reason: ${reason}`,
            status: "sent",
          },
          ...prev.notifications,
        ],
      }));
      showToast("Freeze request sent to Admin Portal for approval.");
    },
    [persist, showToast]
  );

  const renewMember = useCallback(
    (memberId: string, packageId: string, mode: PaymentMode, paidAmount: number) => {
      persist((prev) => {
        const pkg = prev.packages.find((p) => p.id === packageId);
        const member = prev.members.find((m) => m.id === memberId);
        if (!pkg || !member) return prev;
        const total = Math.round(pkg.price * (1 + pkg.gstPercent / 100));
        const baseDate = member.expiryDate > todayISO() ? member.expiryDate : todayISO();
        const newExpiry = addMonthsISO(baseDate, pkg.durationMonths);
        const invNo = nextInvoiceNo(prev.payments.length);
        const rcptNo = nextReceiptNo(prev.payments.length);

        return {
          ...prev,
          members: prev.members.map((m) =>
            m.id === memberId
              ? {
                  ...m,
                  packageId: pkg.id,
                  packageName: pkg.name,
                  expiryDate: newExpiry,
                  status: "active",
                  totalFee: total,
                  amountPaid: m.amountPaid + paidAmount,
                  balanceDue: Math.max(0, total - paidAmount),
                  lateFee: 0,
                  lateFeeWaived: false,
                }
              : m
          ),
          payments: [
            {
              id: `pay-${Date.now()}`,
              receiptNo: rcptNo,
              invoiceNo: invNo,
              memberId: member.id,
              memberName: member.name,
              purpose: `Renewal: ${pkg.name}`,
              amount: paidAmount,
              gstAmount: Math.round(paidAmount - paidAmount / 1.18),
              mode,
              reference: `${mode}-REN-${Math.floor(1000 + Math.random() * 9000)}`,
              date: todayISO(),
              loggedBy: "Self / Portal",
              status: "completed",
            },
            ...prev.payments,
          ],
        };
      });
      showToast("Membership renewed! Expiry date extended immediately.");
    },
    [persist, showToast]
  );

  const waiveLateFee = useCallback(
    (memberId: string, reason: string) => {
      persist((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                lateFeeWaived: true,
                lateFee: 0,
                lateFeeWaiveReason: reason,
              }
            : m
        ),
      }));
      showToast("Late fee waived by Owner (reason saved in audit note).");
    },
    [persist, showToast]
  );

  const applyDailyLateFeeCheck = useCallback(() => {
    persist((prev) => {
      const fee = prev.lateFeeSettings.flatFee;
      const updatedMembers = prev.members.map((m) => {
        if (m.balanceDue > 0 && (m.status === "grace_period" || m.status === "expired") && m.lateFee === 0 && !m.lateFeeWaived) {
          return { ...m, lateFee: fee };
        }
        return m;
      });
      return { ...prev, members: updatedMembers };
    });
    showToast("Daily expiry & late fee check completed.");
  }, [persist, showToast]);

  const updateMemberPrefs: GymContextValue["updateMemberPrefs"] = useCallback(
    (memberId, updates) => {
      persist((prev) => ({
        ...prev,
        members: prev.members.map((m) => (m.id === memberId ? { ...m, ...updates } : m)),
      }));
      showToast("Profile preferences saved.");
    },
    [persist, showToast]
  );

  const addPackage = useCallback(
    (pkg: Omit<GymPackage, "id">) => {
      persist((prev) => ({
        ...prev,
        packages: [...prev.packages, { ...pkg, id: `pkg-${Date.now()}` }],
      }));
      showToast(`Package "${pkg.name}" added.`);
    },
    [persist, showToast]
  );

  const checkInMember = useCallback(
    (memberId: string, method: "Face Check-In" | "QR Code" | "Manual Desk", allowOverride = false) => {
      let msg = "";
      persist((prev) => {
        const m = prev.members.find((x) => x.id === memberId);
        if (!m) return prev;
        const isIssue = m.status === "expired" || m.status === "grace_period" || m.status === "frozen";
        const time = nowTimeLabel();
        const attStatus = !isIssue ? "allowed" : allowOverride ? "alert_override" : "blocked";

        const newAlerts = isIssue && !allowOverride
          ? [
              {
                id: `alrt-${Date.now()}`,
                memberId: m.id,
                memberName: m.name,
                time: `${time} (Just now)`,
                severity: m.status === "expired" || m.status === "grace_period" ? ("red" as const) : ("amber" as const),
                reason:
                  m.status === "frozen"
                    ? "Member is currently Frozen"
                    : `Status: ${m.status.replace("_", " ")} — ₹${m.balanceDue + m.lateFee} pending`,
                resolved: false,
              },
              ...prev.alerts,
            ]
          : prev.alerts;

        msg = isIssue && !allowOverride
          ? `ALERT triggered at reception for ${m.name}!`
          : `Welcome in, ${m.name}! Attendance marked (${method}).`;

        return {
          ...prev,
          attendance: [
            {
              id: `att-${Date.now()}`,
              memberId: m.id,
              memberName: m.name,
              date: todayISO(),
              time,
              method,
              status: attStatus,
              note: allowOverride ? "Desk override approved" : undefined,
            },
            ...prev.attendance,
          ],
          alerts: newAlerts,
          members: prev.members.map((x) =>
            x.id === memberId && attStatus !== "blocked"
              ? { ...x, lastCheckIn: todayISO(), daysAbsent: 0 }
              : x
          ),
        };
      });
      if (msg) showToast(msg);
    },
    [persist, showToast]
  );

  const resolveAlert = useCallback(
    (alertId: string, resolution: string) => {
      persist((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) =>
          a.id === alertId ? { ...a, resolved: true, resolution } : a
        ),
      }));
      showToast("Alert resolved.");
    },
    [persist, showToast]
  );

  const toggleClassBooking = useCallback(
    (classId: string, memberId: string) => {
      let msg = "";
      persist((prev) => ({
        ...prev,
        classes: prev.classes.map((c) => {
          if (c.id !== classId) return c;
          const isBooked = c.bookedMemberIds.includes(memberId);
          const isWaitlisted = c.waitlistMemberIds.includes(memberId);

          if (isBooked) {
            const nextBooked = c.bookedMemberIds.filter((id) => id !== memberId);
            const [promoted, ...restWait] = c.waitlistMemberIds;
            if (promoted) {
              nextBooked.push(promoted);
              msg = "Cancelled. Next member on waitlist auto-promoted!";
            } else {
              msg = `Cancelled seat in ${c.title}.`;
            }
            return { ...c, bookedMemberIds: nextBooked, waitlistMemberIds: restWait };
          }
          if (isWaitlisted) {
            msg = `Removed from ${c.title} waitlist.`;
            return {
              ...c,
              waitlistMemberIds: c.waitlistMemberIds.filter((id) => id !== memberId),
            };
          }
          if (c.bookedMemberIds.length < c.capacity) {
            msg = `Booked ${c.title}!`;
            return { ...c, bookedMemberIds: [...c.bookedMemberIds, memberId] };
          }
          msg = `Class full — added to ${c.title} waitlist.`;
          return { ...c, waitlistMemberIds: [...c.waitlistMemberIds, memberId] };
        }),
      }));
      if (msg) showToast(msg);
    },
    [persist, showToast]
  );

  const bookServiceSlot = useCallback(
    (slotId: string, memberId: string) => {
      persist((prev) => {
        const member = prev.members.find((m) => m.id === memberId);
        const slot = prev.serviceSlots.find((s) => s.id === slotId);
        if (!member || !slot || slot.status !== "available") return prev;

        const fieldMap: Record<ServiceSlot["service"], keyof Pick<Member, "ptSessionsLeft" | "massageSessionsLeft" | "physioSessionsLeft" | "steamSessionsLeft">> = {
          "Personal Training": "ptSessionsLeft",
          Massage: "massageSessionsLeft",
          Physiotherapy: "physioSessionsLeft",
          Steam: "steamSessionsLeft",
        };
        const creditKey = fieldMap[slot.service];

        return {
          ...prev,
          serviceSlots: prev.serviceSlots.map((s) =>
            s.id === slotId
              ? { ...s, status: "booked", bookedByMemberId: member.id, bookedByName: member.name }
              : s
          ),
          members: prev.members.map((m) =>
            m.id === memberId
              ? { ...m, [creditKey]: Math.max(0, m[creditKey] - 1) }
              : m
          ),
        };
      });
      showToast("Service slot booked & session pack counted down!");
    },
    [persist, showToast]
  );

  const cancelServiceSlot = useCallback(
    (slotId: string) => {
      persist((prev) => {
        const slot = prev.serviceSlots.find((s) => s.id === slotId);
        if (!slot || !slot.bookedByMemberId) return prev;
        const fieldMap: Record<ServiceSlot["service"], keyof Pick<Member, "ptSessionsLeft" | "massageSessionsLeft" | "physioSessionsLeft" | "steamSessionsLeft">> = {
          "Personal Training": "ptSessionsLeft",
          Massage: "massageSessionsLeft",
          Physiotherapy: "physioSessionsLeft",
          Steam: "steamSessionsLeft",
        };
        const creditKey = fieldMap[slot.service];
        return {
          ...prev,
          serviceSlots: prev.serviceSlots.map((s) =>
            s.id === slotId
              ? { ...s, status: "available", bookedByMemberId: undefined, bookedByName: undefined }
              : s
          ),
          members: prev.members.map((m) =>
            m.id === slot.bookedByMemberId
              ? { ...m, [creditKey]: m[creditKey] + 1 }
              : m
          ),
        };
      });
      showToast("Service slot cancelled & session credit restored.");
    },
    [persist, showToast]
  );

  const toggleStaffAttendance = useCallback(
    (staffId: string) => {
      persist((prev) => {
        const target = prev.staff.find((s) => s.id === staffId);
        if (!target) return prev;
        const markingPresent = !target.presentToday;
        const time = nowTimeLabel();
        const today = todayISO();
        const logs = prev.staffAttendanceLogs || [];
        const updatedLogs = markingPresent
          ? [
              {
                id: `satt-${Date.now()}`,
                staffId: target.id,
                staffName: target.name,
                role: target.role,
                date: today,
                checkInTime: time,
                method: "Manual Desk" as const,
                status: "present" as const,
              },
              ...logs,
            ]
          : logs.map((l) =>
              l.staffId === staffId && l.date === today && !l.checkOutTime
                ? { ...l, checkOutTime: time }
                : l
            );

        return {
          ...prev,
          staff: prev.staff.map((s) =>
            s.id === staffId
              ? {
                  ...s,
                  presentToday: markingPresent,
                  lastCheckIn: markingPresent ? time : s.lastCheckIn,
                }
              : s
          ),
          staffAttendanceLogs: updatedLogs,
        };
      });
      showToast("Staff attendance updated & logged.");
    },
    [persist, showToast]
  );

  const checkOutStaff = useCallback(
    (staffId: string) => {
      const time = nowTimeLabel();
      const today = todayISO();
      persist((prev) => ({
        ...prev,
        staff: prev.staff.map((s) =>
          s.id === staffId ? { ...s, presentToday: false } : s
        ),
        staffAttendanceLogs: (prev.staffAttendanceLogs || []).map((l) =>
          l.staffId === staffId && l.date === today && !l.checkOutTime
            ? { ...l, checkOutTime: time, hoursWorked: 8 }
            : l
        ),
      }));
      showToast(`Check-out recorded (${time}).`);
    },
    [persist, showToast]
  );

  const toggleExpenseApproval = useCallback(
    (expenseId: string) => {
      persist((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === expenseId
            ? { ...e, status: e.status === "approved" ? "pending" : "approved" }
            : e
        ),
      }));
      showToast("Expense approval status updated.");
    },
    [persist, showToast]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      persist((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expenseId),
      }));
      showToast("Expense removed.");
    },
    [persist, showToast]
  );

  const runPayrollToExpense = useCallback(
    (monthLabel: string) => {
      persist((prev) => {
        const totalBase = prev.staff.reduce((sum, s) => sum + s.baseSalary, 0);
        const totalCommissions = prev.staff.reduce((sum, s) => sum + s.commissionEarned, 0);
        const netPayout = totalBase + totalCommissions;
        const expenseId = `exp-pay-${Date.now()}`;

        return {
          ...prev,
          expenses: [
            {
              id: expenseId,
              date: todayISO(),
              category: "Staff Salaries",
              vendor: `Payroll (${monthLabel})`,
              description: `Base ${totalBase} + Commissions ${totalCommissions} across ${prev.staff.length} staff`,
              amount: netPayout,
              gstPaid: 0,
              mode: "Bank Transfer",
              billRef: `PAY-${monthLabel.replace(/\s+/g, "-").toUpperCase()}`,
              loggedBy: user?.name || "Admin",
              status: "approved",
            },
            ...prev.expenses,
          ],
          payrollRuns: [
            {
              id: `pr-${Date.now()}`,
              month: monthLabel,
              processedAt: todayISO(),
              totalBase,
              totalCommissions,
              netPayout,
              staffCount: prev.staff.length,
              expenseId,
              status: "paid",
            },
            ...(prev.payrollRuns || []),
          ],
        };
      });
      showToast(`Payroll for ${monthLabel} posted directly to P&L Expenses!`);
    },
    [persist, showToast]
  );

  const sendEmailReal: GymContextValue["sendEmailReal"] = useCallback(
    async (payload) => {
      try {
        const res = await fetch("/api/email/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: payload.to,
            toName: payload.toName,
            subject: payload.subject,
            body: payload.body,
            type: payload.type || "Offer Broadcast",
            ctaLabel: payload.ctaLabel,
            ctaUrl: payload.ctaUrl,
            actor: user?.name || "Admin",
          }),
        });
        const data = await res.json();
        await refreshFromServer();
        const status = data?.result?.status || (res.ok ? "sent" : "failed");
        if (status === "sent") {
          showToast(`Email sent via SMTP to ${payload.to}!`);
        } else if (status === "simulated") {
          showToast(`Email queued & previewed in Outbox (configure SMTP for live delivery).`);
        } else {
          showToast(`Email failed: ${data?.result?.error || data?.error || "Check SMTP config"}`);
        }
        return { ok: Boolean(data?.ok), status, error: data?.result?.error || data?.error };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Network error";
        showToast(`Email error: ${msg}`);
        return { ok: false, status: "failed", error: msg };
      }
    },
    [refreshFromServer, showToast, user?.name]
  );

  const addStaff: GymContextValue["addStaff"] = useCallback(
    (member) => {
      persist((prev) => ({
        ...prev,
        staff: [
          ...prev.staff,
          {
            ...member,
            id: `stf-${Date.now()}`,
            presentToday: true,
            lastCheckIn: nowTimeLabel(),
            attendancePercent: 100,
            commissionEarned: 0,
          },
        ],
      }));
      showToast(`Staff member "${member.name}" added.`);
    },
    [persist, showToast]
  );

  const sendNotification = useCallback(
    (payload: Omit<NotificationLog, "id" | "date" | "status">) => {
      persist((prev) => ({
        ...prev,
        notifications: [
          {
            ...payload,
            id: `not-${Date.now()}`,
            date: todayISO(),
            status: "delivered",
          },
          ...prev.notifications,
        ],
      }));
      showToast(`${payload.channel} sent to ${payload.recipient} (logged in Email/Automation Infra).`);
    },
    [persist, showToast]
  );

  const toggleAutomationRule = useCallback(
    (ruleId: string) => {
      persist((prev) => ({
        ...prev,
        automationRules: prev.automationRules.map((r) =>
          r.id === ruleId ? { ...r, enabled: !r.enabled } : r
        ),
      }));
    },
    [persist]
  );

  const addNotice = useCallback(
    (notice: Omit<GymNotice, "id" | "date" | "active">) => {
      persist((prev) => ({
        ...prev,
        notices: [
          { ...notice, id: `ntc-${Date.now()}`, date: todayISO(), active: true },
          ...prev.notices,
        ],
      }));
      showToast("Notice published to Customer Portal!");
    },
    [persist, showToast]
  );

  const deleteNotice = useCallback(
    (noticeId: string) => {
      persist((prev) => ({
        ...prev,
        notices: prev.notices.filter((n) => n.id !== noticeId),
      }));
      showToast("Notice removed.");
    },
    [persist, showToast]
  );

  const logCallOutcome = useCallback(
    (entry: Omit<CallLogEntry, "id" | "date">) => {
      persist((prev) => ({
        ...prev,
        callLogs: [
          { ...entry, id: `call-${Date.now()}`, date: todayISO() },
          ...prev.callLogs,
        ],
      }));
      showToast(`Call outcome logged for ${entry.memberName}.`);
    },
    [persist, showToast]
  );

  return (
    <GymContext.Provider
      value={{
        state,
        hydrated,
        dbStatus,
        user,
        authReady,
        toast,
        showToast,
        login,
        logout,
        resetDemoData,
        addMember,
        toggleFreezeMember,
        requestFreeze,
        renewMember,
        waiveLateFee,
        applyDailyLateFeeCheck,
        updateMemberPrefs,
        logPayment,
        addExpense,
        addPackage,
        checkInMember,
        resolveAlert,
        toggleClassBooking,
        bookServiceSlot,
        cancelServiceSlot,
        toggleStaffAttendance,
        addStaff,
        sendNotification,
        sendEmailReal,
        refreshFromServer,
        toggleAutomationRule,
        addNotice,
        deleteNotice,
        toggleExpenseApproval,
        deleteExpense,
        runPayrollToExpense,
        checkOutStaff,
        logCallOutcome,
      }}
    >
      {children}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[100] flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </GymContext.Provider>
  );
}

export function useGym() {
  const ctx = useContext(GymContext);
  if (!ctx) {
    throw new Error("useGym must be used within GymProvider");
  }
  return ctx;
}
