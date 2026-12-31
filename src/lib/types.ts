export type UserRole = "admin" | "customer";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  memberId?: string;
}

export type MembershipStatus =
  | "active"
  | "expiring_soon"
  | "grace_period"
  | "expired"
  | "frozen";

export type PaymentMode = "UPI" | "Card" | "Cash" | "Bank Transfer";

export interface Member {
  id: string;
  code: string;
  name: string;
  email: string;
  phone: string;
  gender: "Male" | "Female" | "Other";
  dob: string;
  emergencyContact: string;
  emergencyPhone: string;
  healthDeclaration: string;
  healthSigned: boolean;
  kycDoc: string;
  faceRegistered: boolean;
  biometricConsent: boolean;
  packageId: string;
  packageName: string;
  startDate: string;
  expiryDate: string;
  status: MembershipStatus;
  totalFee: number;
  amountPaid: number;
  balanceDue: number;
  lateFee: number;
  lateFeeWaived: boolean;
  lateFeeWaiveReason?: string;
  lastCheckIn?: string;
  daysAbsent: number;
  freezeRequested?: boolean;
  freezeReason?: string;
  freezeDays?: number;
  notes?: string;
  assignedTrainer?: string;
  ptSessionsLeft: number;
  massageSessionsLeft: number;
  physioSessionsLeft: number;
  steamSessionsLeft: number;
  notifyWhatsApp: boolean;
  notifySMS: boolean;
  notifyEmail: boolean;
}

export interface GymPackage {
  id: string;
  name: string;
  durationMonths: number;
  price: number;
  gstPercent: number;
  description: string;
  freezeLimitDays: number;
  transferable: boolean;
  includedClasses: string[];
  popular?: boolean;
  active: boolean;
}

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  invoiceNo: string;
  memberId: string;
  memberName: string;
  purpose: string;
  amount: number;
  gstAmount: number;
  mode: PaymentMode;
  reference: string;
  date: string;
  loggedBy: string;
  status: "completed" | "refunded";
  notes?: string;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  category:
    | "Rent"
    | "Utilities"
    | "Staff Salaries"
    | "Trainer Commissions"
    | "Equipment & AMC"
    | "Marketing & Ads"
    | "Supplements / COGS"
    | "Housekeeping"
    | "Software & Admin"
    | "Petty Cash";
  vendor: string;
  description: string;
  amount: number;
  gstPaid: number;
  mode: PaymentMode;
  billRef: string;
  loggedBy: string;
  status: "approved" | "pending";
}

export interface ClassSession {
  id: string;
  name: "Zumba" | "Yoga" | "CrossFit";
  title: string;
  instructor: string;
  day: string;
  time: string;
  studio: string;
  capacity: number;
  bookedMemberIds: string[];
  waitlistMemberIds: string[];
}

export interface ServiceSlot {
  id: string;
  service: "Personal Training" | "Massage" | "Physiotherapy" | "Steam";
  specialist: string;
  room: string;
  date: string;
  time: string;
  durationMin: number;
  price: number;
  bookedByMemberId?: string;
  bookedByName?: string;
  status: "available" | "booked" | "completed";
}

export interface StaffMember {
  id: string;
  name: string;
  role: "Owner" | "Manager" | "Receptionist" | "Accountant" | "Trainer" | "Physiotherapist";
  email: string;
  phone: string;
  shift: "Morning (6 AM - 2 PM)" | "Evening (2 PM - 10 PM)" | "Full Day (9 AM - 6 PM)";
  baseSalary: number;
  commissionEarned: number;
  attendancePercent: number;
  presentToday: boolean;
  lastCheckIn?: string;
  status: "active" | "on_leave";
}

export interface AttendanceRecord {
  id: string;
  memberId: string;
  memberName: string;
  date: string;
  time: string;
  method: "Face Check-In" | "QR Code" | "Manual Desk";
  status: "allowed" | "alert_override" | "blocked";
  note?: string;
}

export interface CheckinAlert {
  id: string;
  memberId: string;
  memberName: string;
  time: string;
  severity: "red" | "amber";
  reason: string;
  resolved: boolean;
  resolution?: string;
}

export interface NotificationLog {
  id: string;
  date: string;
  channel: "Email" | "WhatsApp" | "SMS";
  recipient: string;
  recipientEmail?: string;
  type:
    | "Expiry Reminder"
    | "Payment Receipt"
    | "Late Fee Notice"
    | "Birthday Wish"
    | "Holiday Notice"
    | "Offer Broadcast"
    | "Freeze Update"
    | "Win-Back Offer"
    | "Test Email"
    | "Payslip";
  subject: string;
  body: string;
  htmlBody?: string;
  messageId?: string;
  error?: string;
  status: "sent" | "delivered" | "queued" | "simulated" | "failed";
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromName: string;
  fromEmail: string;
  enabled: boolean;
}

export interface BiometricConfig {
  serviceUrl: string;
  apiKey: string;
  matchThreshold: number;
  requireLiveness: boolean;
  cooldownMinutes: number;
}

export interface StaffAttendanceLog {
  id: string;
  staffId: string;
  staffName: string;
  role: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  method: "Biometric Face" | "PIN" | "Manual Desk";
  status: "present" | "late" | "half_day" | "absent";
  hoursWorked?: number;
  confidence?: number;
}

export interface PayrollRun {
  id: string;
  month: string;
  processedAt: string;
  totalBase: number;
  totalCommissions: number;
  netPayout: number;
  staffCount: number;
  expenseId: string;
  status: "paid" | "draft";
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  module: "Auth" | "Members" | "Billing" | "Expenses" | "Biometrics" | "Email" | "Staff" | "Settings";
  details: string;
}

export interface GymNotice {
  id: string;
  title: string;
  message: string;
  category: "Holiday" | "Offer" | "Update" | "Maintenance";
  date: string;
  active: boolean;
}

export interface CallLogEntry {
  id: string;
  memberId: string;
  memberName: string;
  date: string;
  outcome:
    | "Reached - Coming Back"
    | "Travelling / Busy"
    | "Freeze Requested"
    | "Injury / Health"
    | "No Answer"
    | "Callback Scheduled";
  note: string;
  staffName: string;
}

export interface AutomationRule {
  id: string;
  label: string;
  trigger: string;
  channels: ("WhatsApp" | "SMS" | "Email")[];
  enabled: boolean;
  lastRun?: string;
}

export interface GymState {
  members: Member[];
  packages: GymPackage[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  classes: ClassSession[];
  serviceSlots: ServiceSlot[];
  staff: StaffMember[];
  attendance: AttendanceRecord[];
  alerts: CheckinAlert[];
  notifications: NotificationLog[];
  notices: GymNotice[];
  callLogs: CallLogEntry[];
  automationRules: AutomationRule[];
  staffAttendanceLogs?: StaffAttendanceLog[];
  payrollRuns?: PayrollRun[];
  auditLogs?: AuditLogEntry[];
  smtpConfig?: SmtpConfig;
  biometricConfig?: BiometricConfig;
  lateFeeSettings: {
    graceDays: number;
    flatFee: number;
    dailyFee: number;
    autoApply: boolean;
  };
}
