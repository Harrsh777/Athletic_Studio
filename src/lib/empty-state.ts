import { GymState } from "./types";

/**
 * Clean empty database state — zero hardcoded/demo records.
 * All data is loaded from and persisted to Supabase.
 */
export function createEmptyState(): GymState {
  return {
    members: [],
    packages: [],
    payments: [],
    expenses: [],
    classes: [],
    serviceSlots: [],
    staff: [],
    attendance: [],
    alerts: [],
    notifications: [],
    notices: [],
    callLogs: [],
    automationRules: [],
    staffAttendanceLogs: [],
    payrollRuns: [],
    auditLogs: [],
    lateFeeSettings: {
      graceDays: 5,
      flatFee: 250,
      dailyFee: 50,
      autoApply: true,
    },
  };
}
