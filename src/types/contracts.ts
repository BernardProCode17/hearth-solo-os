/**
 * Keepwell OS — Solo OS | Data contracts
 *
 * Mirrors `supabase/migrations/001_initial_schema.sql` and `CONTRACTS.md`.
 * Every table is owned by a single user and scoped by RLS (`auth.uid() = user_id`).
 *
 * Shared contract rule: never rename tables, columns, or enums without
 * updating CONTRACTS.md and this file first.
 */

import type { ThemeId } from "@/theme/themes";

// ============================================================
// Enums (mirror SQL CHECK constraints)
// ============================================================

export type EnergyLevel = "low" | "medium" | "high";
export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly";

/**
 * Per-item date reminders (v1.8.1, migration 021): stored as a jsonb array on
 * `tasks.reminders` and `calendar_events.reminders`.
 * - `relative`: fire `amount` + `unit` BEFORE the item's due date/time (tasks)
 *   or start (events).
 * - `absolute`: fire at an exact local date + time (`at` is an ISO instant).
 */
export type ReminderOffsetUnit = "minutes" | "hours" | "days" | "weeks";

export interface RelativeItemReminder {
  id: string;
  kind: "relative";
  amount: number;
  unit: ReminderOffsetUnit;
}

export interface AbsoluteItemReminder {
  id: string;
  kind: "absolute";
  at: IsoTimestamp;
}

export type ItemReminder = RelativeItemReminder | AbsoluteItemReminder;
export type BillRecurrence = "one_time" | "weekly" | "monthly" | "yearly";
export type HomeType = "apartment" | "condo" | "house" | "townhouse" | "other";
export type LaundrySetup = "in_unit" | "in_building" | "shared_laundromat" | "none";
export type WeekStart = "sunday" | "monday";
export type DocumentType =
  | "id"
  | "lease"
  | "insurance"
  | "medical"
  | "pet"
  | "warranty"
  | "tax"
  | "other"
  | "passport"
  | "drivers_licence"
  | "birth_certificate"
  | "marriage_certificate"
  | "citizenship"
  | "immigration"
  | "health_card"
  | "benefits"
  | "pension"
  | "employment"
  | "education"
  | "vehicle_registration"
  | "utility_bill"
  | "bank_statement"
  | "mortgage"
  | "tenancy"
  | "council_tax";
export type CurrencyCode = "CAD";
/**
 * How shelf prices treat sales tax (v1.11.0, migration 026):
 * - `exclusive`: tax is added on top at checkout (CA / US default).
 * - `inclusive`: the price already includes tax (UK / AU / NZ / EU default).
 */
export type TaxMode = "exclusive" | "inclusive";

/**
 * Server-managed access tags on `profiles.access_tags` (v1.12.0, migration 027):
 * admin | promoter | tester. Managed on the server only — never editable by
 * end users (the profiles guard trigger rejects the write).
 */
export type AccessTag = "admin" | "promoter" | "tester";

// ============================================================
// Shared primitives
// ============================================================

/** ISO-8601 timestamp string, e.g. "2026-12-17T14:30:00+00:00". */
export type IsoTimestamp = string;
/** ISO-8601 date string, e.g. "2026-12-17". */
export type IsoDate = string;
/** Postgres `time without time zone`, e.g. "22:00:00". */
export type IsoTime = string;

/** Columns present on every table. */
export interface BaseRow {
  id: string;
  user_id: string;
  created_at: IsoTimestamp;
  updated_at: IsoTimestamp;
}

/** Columns every client supplies on insert; `user_id` is required, the rest are server defaults. */
export interface BaseInsert {
  user_id: string;
  id?: string;
  created_at?: IsoTimestamp;
  updated_at?: IsoTimestamp;
}

/** Fields a client may patch on any table; identity and ownership are immutable. */
export type BaseUpdate = { updated_at?: IsoTimestamp };

/** Element shape of `emergency_card.emergency_contacts` (jsonb array). */
export interface EmergencyContact {
  name: string;
  relationship: string | null;
  phone: string;
  is_primary: boolean;
}

/** Element shape of `home_profile.pets` (jsonb array). */
export interface PetInfo {
  name: string;
  species: string;
  care_notes: string | null;
}

// ============================================================
// profiles
// ============================================================

export interface ProfileFields {
  full_name: string | null;
  /** Greeting name from onboarding (migration 017) — never overwrites full_name. */
  preferred_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  avatar_url: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  /** Regional tax settings (migration 008_purchase_list.sql). */
  country_code: string;
  region_code: string;
  currency_code: CurrencyCode;
  tax_inclusive: boolean;
  /** Tax mode (v1.11.0, migration 026) — source of truth; `tax_inclusive` is kept as a derived mirror. */
  tax_mode: TaxMode;
  /** App/device language (v1.11.0, migration 026) — `en` default, no CHECK so adding languages is free. */
  language_code: string;
  /** Optional custom tax rate as a fraction (0.12 = 12%); null uses the region preset. */
  custom_tax_rate: number | null;
  city_label: string | null;
  /** Optional Unit / apartment from the structured Address form (migration 010). */
  address_unit: string | null;
  /** Postal code from the structured Address form (migration 009). */
  postal_code: string | null;
  /** User-editable money currently on hand (CAD, migration 009) — Fund section. */
  current_funds: number;
  /** "Do you own a vehicle or transport?" onboarding answer (migration 014). */
  has_transport: boolean;
  /** Transport types on file, e.g. car / bike / scooter / transit / other (migration 014). */
  transport_types: string[];
  /** Optional property name saved in Profile (migration 019) — prefills new leases. */
  property_name: string | null;
  /** Server-managed admin flag (v1.10.2, migration 025) — unlocks the Support Inbox. Never editable by users. */
  is_admin: boolean;
  /** Server-managed access tags (v1.12.0, migration 027): admin | promoter | tester. Never editable by users. */
  access_tags: AccessTag[];
}
export interface ProfileRow extends BaseRow, ProfileFields {}
export type ProfileInsert = BaseInsert & Partial<ProfileFields>;
export type ProfileUpdate = BaseUpdate & Partial<ProfileFields>;

// ============================================================
// home_profile
// ============================================================

export interface HomeProfileFields {
  home_type: HomeType;
  laundry_setup: LaundrySetup;
  has_pets: boolean;
  pets: PetInfo[];
  quiet_hours_start: IsoTime | null;
  quiet_hours_end: IsoTime | null;
  default_energy: EnergyLevel;
  currency: CurrencyCode;
  week_starts_on: WeekStart;
  /** Monthly budget income in CAD (migration 003_budget_income.sql). */
  monthly_income: number;
  onboarding_completed: boolean;
  /** Light-mode theme key (v1.10.0, migration 023) — mirrors the device theme. */
  theme: ThemeId;
}
export interface HomeProfileRow extends BaseRow, HomeProfileFields {}
export type HomeProfileInsert = BaseInsert & Partial<HomeProfileFields>;
export type HomeProfileUpdate = BaseUpdate & Partial<HomeProfileFields>;

// ============================================================
// tasks
// ============================================================

export interface TaskFields {
  title: string;
  notes: string | null;
  energy_level: EnergyLevel;
  recurrence: TaskRecurrence;
  due_date: IsoDate | null;
  due_time: IsoTime | null;
  completed: boolean;
  completed_at: IsoTimestamp | null;
  category: string | null;
  is_seeded: boolean;
  /** Per-item date reminders (v1.8.1, migration 021). */
  reminders: ItemReminder[];
}
export interface TaskRow extends BaseRow, TaskFields {}
export type TaskInsert = BaseInsert & Partial<Omit<TaskFields, "title">> & { title: string };
export type TaskUpdate = BaseUpdate & Partial<TaskFields>;

// ============================================================
// task_logs
// ============================================================

export interface TaskLogFields {
  task_id: string;
  completed_at: IsoTimestamp;
  energy_level: EnergyLevel | null;
  note: string | null;
}
export interface TaskLogRow extends BaseRow, TaskLogFields {}
export type TaskLogInsert = BaseInsert &
  Partial<Omit<TaskLogFields, "task_id">> & { task_id: string };
export type TaskLogUpdate = BaseUpdate & Partial<TaskLogFields>;

// ============================================================
// calendar_events
// ============================================================

export interface CalendarEventFields {
  title: string;
  notes: string | null;
  starts_at: IsoTimestamp;
  ends_at: IsoTimestamp | null;
  all_day: boolean;
  location: string | null;
  /** Per-item date reminders (v1.8.1, migration 021). */
  reminders: ItemReminder[];
}
export interface CalendarEventRow extends BaseRow, CalendarEventFields {}
export type CalendarEventInsert = BaseInsert &
  Partial<Omit<CalendarEventFields, "title" | "starts_at">> & {
    title: string;
    starts_at: IsoTimestamp;
  };
export type CalendarEventUpdate = BaseUpdate & Partial<CalendarEventFields>;

// ============================================================
// budget_bills
// ============================================================

export interface BudgetBillFields {
  name: string;
  amount: number;
  due_day: number | null;
  category: string | null;
  recurrence: BillRecurrence;
  is_paid: boolean;
  last_paid_at: IsoTimestamp | null;
  currency: CurrencyCode;
  notes: string | null;
}
export interface BudgetBillRow extends BaseRow, BudgetBillFields {}
export type BudgetBillInsert = BaseInsert &
  Partial<Omit<BudgetBillFields, "name" | "amount">> & { name: string; amount: number };
export type BudgetBillUpdate = BaseUpdate & Partial<BudgetBillFields>;

// ============================================================
// expenses
// ============================================================

/**
 * v1.8.0 (migration 020 `expenses.status`): `planned` = an upcoming expense
 * that has not been paid yet (excluded from actual spend / Current Funds and
 * counted in Fund → Planned Spend); `purchased` = actual spend.
 */
export type ExpenseStatus = "planned" | "purchased";

export interface ExpenseFields {
  bill_id: string | null;
  title: string;
  amount: number;
  category: string | null;
  spent_on: IsoDate;
  note: string | null;
  /** `planned` | `purchased` (migration 020; defaults to `purchased` in SQL). */
  status: ExpenseStatus;
}
export interface ExpenseRow extends BaseRow, ExpenseFields {}
export type ExpenseInsert = BaseInsert &
  Partial<Omit<ExpenseFields, "title" | "amount">> & { title: string; amount: number };
export type ExpenseUpdate = BaseUpdate & Partial<ExpenseFields>;

// ============================================================
// notes
// ============================================================

export interface NoteFields {
  title: string;
  body: string;
  pinned: boolean;
  /** Optional notebook (migration 014); null = standalone single note. */
  notebook_id: string | null;
  /**
   * Private `vault` Storage object paths for attached photos (migration 018,
   * v1.6.1): `<uid>/notes/<timestamp>-<file>`; empty array when no photos.
   */
  photo_paths: string[];
}
export interface NoteRow extends BaseRow, NoteFields {}
export type NoteInsert = BaseInsert & Partial<Omit<NoteFields, "title">> & { title: string };
export type NoteUpdate = BaseUpdate & Partial<NoteFields>;

// ============================================================
// consumables
// ============================================================

export interface ConsumableFields {
  name: string;
  category: string | null;
  quantity: number;
  unit: string | null;
  restock_threshold: number;
  last_restocked_at: IsoTimestamp | null;
  /** Last-bought unit price written by the Purchases → Supplies sync (migration 009). */
  last_price: number | null;
  /** Optional fill-level tracking for liquids (default false, migration 014). */
  track_fill_level: boolean;
  /** Fill level percent 0-100 when `track_fill_level` is true; null otherwise (migration 014). */
  fill_level_pct: number | null;
}
export interface ConsumableRow extends BaseRow, ConsumableFields {}
export type ConsumableInsert = BaseInsert &
  Partial<Omit<ConsumableFields, "name">> & { name: string };
export type ConsumableUpdate = BaseUpdate & Partial<ConsumableFields>;

// ============================================================
// documents
// ============================================================

export interface DocumentFields {
  title: string;
  doc_type: DocumentType;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  notes: string | null;
}
export interface DocumentRow extends BaseRow, DocumentFields {}
export type DocumentInsert = BaseInsert &
  Partial<Omit<DocumentFields, "title" | "storage_path">> & {
    title: string;
    storage_path: string;
  };
export type DocumentUpdate = BaseUpdate & Partial<DocumentFields>;

// ============================================================
// emergency_card
// ============================================================

export interface EmergencyCardFields {
  blood_type: string | null;
  allergies: string | null;
  medical_conditions: string | null;
  medications: string | null;
  emergency_contacts: EmergencyContact[];
  pet_care_notes: string | null;
  entry_notes: string | null;
}
export interface EmergencyCardRow extends BaseRow, EmergencyCardFields {}
export type EmergencyCardInsert = BaseInsert & Partial<EmergencyCardFields>;
export type EmergencyCardUpdate = BaseUpdate & Partial<EmergencyCardFields>;

// ============================================================
// purchase_items (migration 008_purchase_list.sql)
// ============================================================

export type PurchaseItemCategory = "grocery" | "household" | "personal" | "other";
export type PurchaseItemStatus = "planned" | "bought";

export interface PurchaseItemFields {
  name: string;
  category: PurchaseItemCategory;
  quantity: number;
  unit: string | null;
  store_location: string | null;
  /** Per-unit estimated price (CAD). */
  estimated_price: number | null;
  /** Per-unit actual price paid (CAD). */
  actual_price: number | null;
  tax_exempt: boolean;
  status: PurchaseItemStatus;
  notes: string | null;
  linked_supply_id: string | null;
  linked_expense_id: string | null;
  /** Optional Purchase List this item belongs to (migration 012). */
  list_id: string | null;
  /** Denormalized list label for display/filtering after a list is removed (migration 012). */
  list_name: string | null;
  /** Optional target / purchase date (ISO date, migration 012). */
  planned_date: IsoDate | null;
  purchased_at: IsoTimestamp | null;
}
export interface PurchaseItemRow extends BaseRow, PurchaseItemFields {}
export type PurchaseItemInsert = BaseInsert &
  Partial<Omit<PurchaseItemFields, "name">> & { name: string };
export type PurchaseItemUpdate = BaseUpdate & Partial<PurchaseItemFields>;

// ============================================================
// purchase_lists (migration 012_v121_polish.sql)
// ============================================================

export type PurchaseListType = "grocery" | "household" | "personal" | "large_items" | "other";

export interface PurchaseListFields {
  name: string;
  list_type: PurchaseListType;
  notes: string | null;
}
export interface PurchaseListRow extends BaseRow, PurchaseListFields {}
export type PurchaseListInsert = BaseInsert &
  Partial<Omit<PurchaseListFields, "name">> & { name: string };
export type PurchaseListUpdate = BaseUpdate & Partial<PurchaseListFields>;

// ============================================================
// jobs + work_shifts (migration 011_work_tracker.sql)
// ============================================================

export type WorkJobType = "full_time" | "part_time" | "gig" | "other";
export type WorkPayType = "hourly" | "salary" | "per_shift";
export type WorkPayFrequency = "weekly" | "biweekly" | "semi_monthly" | "monthly";

/** One picked schedule date for a job (v1.7.0, migration 019 `jobs.schedule_entries`). */
export interface JobScheduleEntry {
  id: string;
  date: IsoDate;
  start_time: IsoTime | null;
  end_time: IsoTime | null;
  note: string | null;
}

export interface JobFields {
  name: string;
  job_type: WorkJobType;
  location: string | null;
  /** Days / typical hours, free text (legacy — kept alongside schedule_entries). */
  schedule_notes: string | null;
  /** Multi-date/time schedule picked from the calendar (migration 019). */
  schedule_entries: JobScheduleEntry[];
  pay_type: WorkPayType;
  /** Hourly rate, annual salary (pay_type 'salary'), or amount per shift (CAD). */
  pay_rate: number;
  pay_frequency: WorkPayFrequency;
  /** Anchor date for the next payday (ISO date). */
  next_payday: IsoDate | null;
  /** Optional next scheduled / reminder date (migration 012). */
  schedule_date: IsoDate | null;
  /** Percentage (0–100) for CPP/EI/union/benefits taken off gross. */
  deductions_pct: number;
  /** Fixed deductions (CAD per month) taken off gross. */
  deductions_fixed: number;
  /** Estimated income tax percentage (0–100) taken off gross. */
  income_tax_pct: number;
  is_active: boolean;
}
export interface JobRow extends BaseRow, JobFields {}
export type JobInsert = BaseInsert &
  Partial<Omit<JobFields, "name" | "pay_rate">> & { name: string; pay_rate: number };
export type JobUpdate = BaseUpdate & Partial<JobFields>;

export interface WorkShiftFields {
  job_id: string;
  work_date: IsoDate;
  hours_worked: number;
  /** Unpaid break minutes deducted from paid hours (migration 012). */
  break_minutes: number;
  /** True when the shift ended early (unpaid minutes deducted). */
  left_early: boolean;
  /** Optional unpaid early-leave minutes when `left_early` is true (migration 012). */
  left_early_minutes: number;
  notes: string | null;
}
export interface WorkShiftRow extends BaseRow, WorkShiftFields {}
export type WorkShiftInsert = BaseInsert &
  Partial<Omit<WorkShiftFields, "job_id" | "work_date" | "hours_worked">> & {
    job_id: string;
    work_date: IsoDate;
    hours_worked: number;
  };
export type WorkShiftUpdate = BaseUpdate & Partial<WorkShiftFields>;
// ============================================================
// income_entries (migration 022_batch3.sql, v1.9.0)
// ============================================================

export type OtherIncomeCategory =
  | "freelance"
  | "benefits"
  | "gift"
  | "rental"
  | "investment"
  | "refund"
  | "other";

export interface IncomeEntryFields {
  label: string;
  category: OtherIncomeCategory;
  amount: number;
  received_on: IsoDate;
  notes: string | null;
}
export interface IncomeEntryRow extends BaseRow, IncomeEntryFields {}
export type IncomeEntryInsert = BaseInsert &
  Partial<Omit<IncomeEntryFields, "label">> & { label: string };
export type IncomeEntryUpdate = BaseUpdate & Partial<IncomeEntryFields>;

// ============================================================
// maintenance_requests + lease_profiles + condition_logs (migration 013_renter_care.sql)
// ============================================================

export type MaintenanceCategory =
  | "plumbing"
  | "electrical"
  | "hvac"
  | "appliance"
  | "pest"
  | "general"
  | "other";
export type MaintenancePriority = "low" | "normal" | "urgent";
export type MaintenanceStatus = "open" | "in_progress" | "resolved";

export interface MaintenanceRequestFields {
  title: string;
  category: MaintenanceCategory | null;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  location_room: string | null;
  description: string | null;
  landlord_contact: string | null;
  submitted_date: IsoDate | null;
  scheduled_date: IsoDate | null;
  resolved_date: IsoDate | null;
  cost_estimate: number | null;
  /** Private vault Storage object paths (`<uid>/maintenance/...`), migration 016. */
  photo_paths: string[];
}
export interface MaintenanceRequestRow extends BaseRow, MaintenanceRequestFields {}
export type MaintenanceRequestInsert = BaseInsert &
  Partial<Omit<MaintenanceRequestFields, "title">> & { title: string };
export type MaintenanceRequestUpdate = BaseUpdate & Partial<MaintenanceRequestFields>;

export interface LeaseProfileFields {
  property_label: string | null;
  landlord_name: string | null;
  landlord_phone: string | null;
  landlord_email: string | null;
  lease_start: IsoDate | null;
  lease_end: IsoDate | null;
  /** Days of notice required before `lease_end` (0-365, default 60). */
  notice_days_before: number;
  deposit_amount: number | null;
  insurance_renewal_date: IsoDate | null;
  notes: string | null;
}
export interface LeaseProfileRow extends BaseRow, LeaseProfileFields {}
export type LeaseProfileInsert = BaseInsert & Partial<LeaseProfileFields>;
export type LeaseProfileUpdate = BaseUpdate & Partial<LeaseProfileFields>;

export type ConditionLogType = "move_in" | "move_out";
export type ConditionRating = "excellent" | "good" | "fair" | "damaged";

export interface ConditionLogFields {
  lease_id: string | null;
  log_type: ConditionLogType;
  room_name: string;
  condition_rating: ConditionRating;
  notes: string | null;
  /** Private `vault` Storage object path for the dated room photo. */
  photo_path: string | null;
  logged_date: IsoDate;
}
export interface ConditionLogRow extends BaseRow, ConditionLogFields {}
export type ConditionLogInsert = BaseInsert &
  Partial<Omit<ConditionLogFields, "room_name">> & { room_name: string };
export type ConditionLogUpdate = BaseUpdate & Partial<ConditionLogFields>;

// ============================================================
// notebooks + vehicles (migration 014_v131_polish.sql)
// ============================================================

export interface NotebookFields {
  title: string;
  /** Optional colour key (blue | green | amber | red | purple | slate). */
  color: string | null;
}
export interface NotebookRow extends BaseRow, NotebookFields {}
export type NotebookInsert = BaseInsert &
  Partial<Omit<NotebookFields, "title">> & { title: string };
export type NotebookUpdate = BaseUpdate & Partial<NotebookFields>;

export type VehicleType = "car" | "bike" | "scooter" | "motorcycle" | "other";

export interface VehicleFields {
  name: string;
  vehicle_type: VehicleType;
  make_model: string | null;
  plate_or_serial: string | null;
  insurance_renewal_date: IsoDate | null;
  registration_renewal_date: IsoDate | null;
  last_service_date: IsoDate | null;
  next_service_date: IsoDate | null;
  /** Optional private Vault photo path (<uid>/vehicles/...), migration 022 (v1.9.0). */
  photo_path: string | null;
  notes: string | null;
}
export interface VehicleRow extends BaseRow, VehicleFields {}
export type VehicleInsert = BaseInsert &
  Partial<Omit<VehicleFields, "name">> & { name: string };
export type VehicleUpdate = BaseUpdate & Partial<VehicleFields>;

// ============================================================
// id_cards + contacts (migration 015_ids_and_contacts.sql, v1.4)
// ============================================================

export type IdCardType =
  | "passport"
  | "drivers_license"
  | "health_card"
  | "national_id"
  | "student_id"
  | "other"
  | "photo_id"
  | "tax_card"
  | "residence_permit"
  | "medicare_card"
  | "military_id"
  | "senior_card"
  | "transit_card";

export interface IdCardFields {
  card_type: IdCardType;
  label: string;
  holder_name: string | null;
  /** Stored in the row but MASKED by default in the UI (tap-to-reveal). */
  document_number: string | null;
  issuing_region: string | null;
  issue_date: IsoDate | null;
  expiry_date: IsoDate | null;
  /** Private `vault` Storage object paths (`<userId>/...`); never public URLs. */
  front_photo_path: string | null;
  back_photo_path: string | null;
  notes: string | null;
}
export interface IdCardRow extends BaseRow, IdCardFields {}
export type IdCardInsert = BaseInsert &
  Partial<Omit<IdCardFields, "label" | "card_type">> & { label: string; card_type: IdCardType };
export type IdCardUpdate = BaseUpdate & Partial<IdCardFields>;

export type ContactRelationship =
  | "family"
  | "friend"
  | "landlord"
  | "emergency"
  | "service"
  | "work"
  | "other";

/** One social handle/link on a contact (v1.9.0, migration 022). */
export interface ContactSocialLink {
  id: string;
  /** e.g. instagram, x, linkedin, facebook, tiktok, website, other. */
  platform: string;
  /** Handle, username, or URL. */
  value: string;
}

export interface ContactFields {
  full_name: string;
  relationship: ContactRelationship;
  phone: string | null;
  email: string | null;
  /** Street address line (structured parts below, v1.9.0). */
  address: string | null;
  address_unit: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country_code: string | null;
  /** Legacy single-text social handles (v1.4) — kept for older rows. */
  social_handles: string | null;
  /** Multiple social handles/links (v1.9.0, migration 022). */
  social_links: ContactSocialLink[];
  notes: string | null;
  is_favorite: boolean;
}
export interface ContactRow extends BaseRow, ContactFields {}
export type ContactInsert = BaseInsert &
  Partial<Omit<ContactFields, "full_name">> & { full_name: string };
export type ContactUpdate = BaseUpdate & Partial<ContactFields>;

// ============================================================
// feedback (migration 007_feedback.sql)
// ============================================================

/** In-app Feedback card submission; RLS allows insert/select own rows only. */
export interface FeedbackFields {
  category: string | null;
  message: string;
  app_version: string | null;
}
export interface FeedbackRow extends FeedbackFields {
  id: string;
  user_id: string;
  created_at: IsoTimestamp;
}
export interface FeedbackInsert extends Partial<FeedbackFields> {
  user_id: string;
  id?: string;
  message: string;
  created_at?: IsoTimestamp;
}
export type FeedbackUpdate = Partial<FeedbackFields>;

// ============================================================
// support_tickets (migration 023_batch4.sql, v1.10.0)
// ============================================================

export type SupportTicketStatus = "open" | "in_progress" | "resolved" | "closed";

/** Feedback -> Email support ticket log; RLS allows insert/select own rows only. */
export interface SupportTicketFields {
  reference: string;
  subject: string;
  category: string | null;
  message: string;
  status: SupportTicketStatus;
  app_version: string | null;
  platform: string | null;
  contact_email: string | null;
  /** Private vault Storage path for an optional screenshot (`<uid>/support/...`). */
  screenshot_path: string | null;
  /** Keepwell support reply (v1.10.1, migration 024) — written by staff only. */
  admin_reply: string | null;
  /** When support marked the ticket resolved (cleared on Reopen). */
  resolved_at: IsoTimestamp | null;
  /** When the owner confirmed resolved (resolved -> closed) or auto-close ran. */
  user_confirmed_at: IsoTimestamp | null;
  /** Optional follow-up note added when the owner reopens a resolved ticket. */
  reopen_note: string | null;
}
export interface SupportTicketRow extends SupportTicketFields {
  id: string;
  user_id: string;
  created_at: IsoTimestamp;
  updated_at: IsoTimestamp;
}
export interface SupportTicketInsert extends Partial<SupportTicketFields> {
  user_id: string;
  id?: string;
  reference: string;
  subject: string;
  message: string;
  created_at?: IsoTimestamp;
  updated_at?: IsoTimestamp;
}
export type SupportTicketUpdate = Partial<SupportTicketFields>;

// ============================================================
// support_ticket_messages (migration 025_support_ticket_messages.sql, v1.10.2)
// ============================================================

export type SupportTicketMessageRole = "user" | "admin";

/** Threaded reply on a support ticket; RLS: owner or admin read, role-gated inserts. */
export interface SupportTicketMessageFields {
  ticket_id: string;
  sender_id: string | null;
  sender_role: SupportTicketMessageRole;
  body: string;
  created_at: IsoTimestamp;
}
export interface SupportTicketMessageRow extends SupportTicketMessageFields {
  id: string;
}
export interface SupportTicketMessageInsert extends Partial<SupportTicketMessageFields> {
  ticket_id: string;
  sender_role: SupportTicketMessageRole;
  body: string;
  id?: string;
}
export type SupportTicketMessageUpdate = Partial<SupportTicketMessageFields>;

// ============================================================
// Table map
// ============================================================

export interface TableContracts {
  profiles: { Row: ProfileRow; Insert: ProfileInsert; Update: ProfileUpdate };
  home_profile: {
    Row: HomeProfileRow;
    Insert: HomeProfileInsert;
    Update: HomeProfileUpdate;
  };
  tasks: { Row: TaskRow; Insert: TaskInsert; Update: TaskUpdate };
  task_logs: { Row: TaskLogRow; Insert: TaskLogInsert; Update: TaskLogUpdate };
  calendar_events: {
    Row: CalendarEventRow;
    Insert: CalendarEventInsert;
    Update: CalendarEventUpdate;
  };
  budget_bills: { Row: BudgetBillRow; Insert: BudgetBillInsert; Update: BudgetBillUpdate };
  expenses: { Row: ExpenseRow; Insert: ExpenseInsert; Update: ExpenseUpdate };
  notes: { Row: NoteRow; Insert: NoteInsert; Update: NoteUpdate };
  consumables: { Row: ConsumableRow; Insert: ConsumableInsert; Update: ConsumableUpdate };
  documents: { Row: DocumentRow; Insert: DocumentInsert; Update: DocumentUpdate };
  emergency_card: {
    Row: EmergencyCardRow;
    Insert: EmergencyCardInsert;
    Update: EmergencyCardUpdate;
  };
  feedback: { Row: FeedbackRow; Insert: FeedbackInsert; Update: FeedbackUpdate };
  support_tickets: {
    Row: SupportTicketRow;
    Insert: SupportTicketInsert;
    Update: SupportTicketUpdate;
  };
  support_ticket_messages: {
    Row: SupportTicketMessageRow;
    Insert: SupportTicketMessageInsert;
    Update: SupportTicketMessageUpdate;
  };
  purchase_items: {
    Row: PurchaseItemRow;
    Insert: PurchaseItemInsert;
    Update: PurchaseItemUpdate;
  };
  purchase_lists: {
    Row: PurchaseListRow;
    Insert: PurchaseListInsert;
    Update: PurchaseListUpdate;
  };
  jobs: { Row: JobRow; Insert: JobInsert; Update: JobUpdate };
  work_shifts: {
    Row: WorkShiftRow;
    Insert: WorkShiftInsert;
    Update: WorkShiftUpdate;
  };
  income_entries: {
    Row: IncomeEntryRow;
    Insert: IncomeEntryInsert;
    Update: IncomeEntryUpdate;
  };
  maintenance_requests: {
    Row: MaintenanceRequestRow;
    Insert: MaintenanceRequestInsert;
    Update: MaintenanceRequestUpdate;
  };
  lease_profiles: {
    Row: LeaseProfileRow;
    Insert: LeaseProfileInsert;
    Update: LeaseProfileUpdate;
  };
  condition_logs: {
    Row: ConditionLogRow;
    Insert: ConditionLogInsert;
    Update: ConditionLogUpdate;
  };
  notebooks: { Row: NotebookRow; Insert: NotebookInsert; Update: NotebookUpdate };
  vehicles: { Row: VehicleRow; Insert: VehicleInsert; Update: VehicleUpdate };
  id_cards: { Row: IdCardRow; Insert: IdCardInsert; Update: IdCardUpdate };
  contacts: { Row: ContactRow; Insert: ContactInsert; Update: ContactUpdate };
}

export type TableName = keyof TableContracts;
export type RowOf<T extends TableName> = TableContracts[T]["Row"];
export type InsertOf<T extends TableName> = TableContracts[T]["Insert"];
export type UpdateOf<T extends TableName> = TableContracts[T]["Update"];

