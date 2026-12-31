-- Gym Management System — Initial Supabase Schema
-- Run this in your Supabase SQL Editor if tables do not exist yet.

create table if not exists public.gym_packages (
  id text primary key,
  name text not null,
  duration_months integer not null,
  price numeric not null default 0,
  gst_percent numeric not null default 18,
  description text default '',
  freeze_limit_days integer not null default 0,
  transferable boolean not null default false,
  included_classes jsonb not null default '[]'::jsonb,
  popular boolean default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_members (
  id text primary key,
  code text not null,
  name text not null,
  email text not null,
  phone text not null,
  gender text not null default 'Other',
  dob text default '',
  emergency_contact text default '',
  emergency_phone text default '',
  health_declaration text default '',
  health_signed boolean not null default false,
  kyc_doc text default '',
  face_registered boolean not null default false,
  biometric_consent boolean not null default false,
  package_id text default '',
  package_name text default '',
  start_date text not null,
  expiry_date text not null,
  status text not null default 'active',
  total_fee numeric not null default 0,
  amount_paid numeric not null default 0,
  balance_due numeric not null default 0,
  late_fee numeric not null default 0,
  late_fee_waived boolean not null default false,
  late_fee_waive_reason text,
  last_check_in text,
  days_absent integer not null default 0,
  freeze_requested boolean default false,
  freeze_reason text,
  freeze_days integer,
  notes text,
  assigned_trainer text,
  pt_sessions_left integer not null default 0,
  massage_sessions_left integer not null default 0,
  physio_sessions_left integer not null default 0,
  steam_sessions_left integer not null default 0,
  notify_whatsapp boolean not null default true,
  notify_sms boolean not null default true,
  notify_email boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_staff (
  id text primary key,
  name text not null,
  role text not null,
  email text not null unique,
  phone text not null default '',
  shift text not null default 'Morning (6 AM - 2 PM)',
  base_salary numeric not null default 0,
  commission_earned numeric not null default 0,
  attendance_percent numeric not null default 0,
  present_today boolean not null default false,
  last_check_in text,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.gym_payments (
  id text primary key,
  receipt_no text not null,
  invoice_no text not null,
  member_id text not null,
  member_name text not null,
  purpose text not null,
  amount numeric not null default 0,
  gst_amount numeric not null default 0,
  mode text not null,
  reference text default '',
  date text not null,
  logged_by text default '',
  status text not null default 'completed',
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_expenses (
  id text primary key,
  date text not null,
  category text not null,
  vendor text not null default '',
  description text not null default '',
  amount numeric not null default 0,
  gst_paid numeric not null default 0,
  mode text not null,
  bill_ref text default '',
  logged_by text default '',
  status text not null default 'approved',
  created_at timestamptz not null default now()
);

create table if not exists public.gym_classes (
  id text primary key,
  name text not null,
  title text not null,
  instructor text not null,
  day text not null,
  time text not null,
  studio text not null,
  capacity integer not null default 20,
  booked_member_ids jsonb not null default '[]'::jsonb,
  waitlist_member_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_service_slots (
  id text primary key,
  service text not null,
  specialist text not null,
  room text not null,
  date text not null,
  time text not null,
  duration_min integer not null default 60,
  price numeric not null default 0,
  booked_by_member_id text,
  booked_by_name text,
  status text not null default 'available',
  created_at timestamptz not null default now()
);

create table if not exists public.gym_attendance (
  id text primary key,
  member_id text not null,
  member_name text not null,
  date text not null,
  time text not null,
  method text not null,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_staff_attendance (
  id text primary key,
  staff_id text not null,
  staff_name text not null,
  role text not null,
  date text not null,
  check_in_time text not null,
  check_out_time text,
  check_in_at timestamptz not null default now(),
  check_out_at timestamptz,
  method text not null default 'Biometric Face',
  status text not null default 'present',
  hours_worked numeric,
  confidence numeric,
  late_minutes integer not null default 0,
  created_at timestamptz not null default now(),
  unique (staff_id, date)
);

create table if not exists public.gym_checkin_alerts (
  id text primary key,
  member_id text not null,
  member_name text not null,
  time text not null,
  severity text not null,
  reason text not null,
  resolved boolean not null default false,
  resolution text,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_notifications (
  id text primary key,
  date text not null,
  channel text not null,
  recipient text not null,
  recipient_email text,
  type text not null,
  subject text not null,
  body text not null,
  html_body text,
  message_id text,
  error text,
  status text not null default 'queued',
  created_at timestamptz not null default now()
);

create table if not exists public.gym_notices (
  id text primary key,
  title text not null,
  message text not null,
  category text not null,
  date text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gym_call_logs (
  id text primary key,
  member_id text not null,
  member_name text not null,
  date text not null,
  outcome text not null,
  note text not null default '',
  staff_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.gym_automation_rules (
  id text primary key,
  label text not null,
  trigger text not null,
  channels jsonb not null default '["Email"]'::jsonb,
  enabled boolean not null default true,
  last_run text
);

create table if not exists public.gym_payroll_runs (
  id text primary key,
  month text not null,
  processed_at text not null,
  total_base numeric not null default 0,
  total_commissions numeric not null default 0,
  net_payout numeric not null default 0,
  staff_count integer not null default 0,
  expense_id text default '',
  status text not null default 'paid',
  created_at timestamptz not null default now()
);

create table if not exists public.gym_audit_logs (
  id text primary key,
  timestamp timestamptz not null default now(),
  actor text not null,
  action text not null,
  module text not null,
  details text not null default ''
);

create table if not exists public.gym_biometric_templates (
  person_id text not null,
  person_type text not null check (person_type in ('member', 'staff')),
  name text not null,
  embeddings jsonb not null default '[]'::jsonb,
  model_name text not null default 'arcface-w600k_r50',
  enrolled_at timestamptz not null default now(),
  primary key (person_id, person_type)
);

-- Single-row app state & config store (syncs cleanly with Next.js API routes)
create table if not exists public.gym_app_store (
  id text primary key default 'primary',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
