/**
 * Docs / Help content (v1.5.1): plain-language explanations of each major
 * feature, tab, and key workflow shown on app/docs.tsx. Pure data with zero
 * runtime dependencies so it can be executed with Node.
 */

export interface DocsTopic {
  key: string;
  title: string;
  /** Ionicons name (rendered by the Docs screen). */
  icon: string;
  body: string;
  steps?: string[];
}

export interface DocsSection {
  key: string;
  title: string;
  /** Ionicons name (rendered by the Docs screen). */
  icon: string;
  topics: DocsTopic[];
}

export const DOCS_SECTIONS: DocsSection[] = [
  {
    key: "start-here",
    title: "Start here",
    icon: "compass-outline",
    topics: [
      {
        key: "today",
        title: "Today",
        icon: "today-outline",
        body: "Your day at a glance: a named greeting, Money Snapshot (Current Funds, Projected Leftover, Next Payday), Focus Today tasks you can tick off, Up Next items (bills, maintenance, expiries), and a Supplies Pulse for anything running low. Pull down to refresh.",
      },
      {
        key: "quick-create",
        title: "Quick Create (+)",
        icon: "add-circle-outline",
        body: "The center + button opens a short form for the thing you add most: Task, Event, Expense or Bill, Note, Supply or Document, or Purchase item. Hearth suggests the best action for the screen you are on. On Vault, + adds a private document only — supplies are created from Supplies.",
      },
      {
        key: "plan",
        title: "Plan",
        icon: "calendar-outline",
        body: "Two views behind one switcher. Tasks shows Today, Upcoming, and Recurring tasks with energy dots and due dates. Calendar shows a month grid plus an agenda for the selected day.",
      },
      {
        key: "budget",
        title: "Budget",
        icon: "wallet-outline",
        body: "Three views: Fund (Current Funds minus Planned Spend equals Projected Leftover, plus upcoming bills), ExIn (income and recent expenses), and Purchases (your shopping list; the tax rate comes from your Profile). Marking an item bought can log an expense and, if you turn on Add to Supplies inventory, restock a supply too.",
      },
      {
        key: "work",
        title: "Work & Income",
        icon: "briefcase-outline",
        body: "Track jobs, log shifts, and see estimated take-home after tax and deductions. Next payday and this month's hours, gross, deductions, and net sit at the top.",
      },
      {
        key: "more",
        title: "More",
        icon: "ellipsis-horizontal-circle-outline",
        body: "Everything else, grouped into Work & Supplies, Home & Care, Records & People, and App: Supplies, Maintenance, Lease & Condition Log, Vehicles, Safety & ICE Card, Notes, Vault, ID Cards, Contacts, Settings, Profile, Docs & Help, and Feedback - with Sign out at the bottom of the App section.",
      },
    ],
  },
  {
    key: "home-renting",
    title: "Home & renting",
    icon: "home-outline",
    topics: [
      {
        key: "maintenance",
        title: "Maintenance",
        icon: "construct-outline",
        body: "Log repair requests with category, priority, status, room, key dates, cost estimate, landlord contact, and up to 6 private photos. Saved photos stay in your Vault and open through short-lived links. Pick a landlord or maintenance contact from your saved Contacts (or type one in), then send the request to them by email with the photos attached.",
      },
      {
        key: "lease",
        title: "Lease & Condition Log",
        icon: "key-outline",
        body: "Lease countdowns (lease end, notice-to-vacate deadline, insurance renewal), deposit, and landlord contact - plus a room-by-room move-in / move-out condition log with photos that exports as a PDF report.",
      },
      {
        key: "vehicles",
        title: "Vehicles",
        icon: "car-outline",
        body: "Insurance, registration, and service dates with due reminders. Vehicles only appears in More when transport is turned on in Profile (or during onboarding).",
      },
      {
        key: "safety",
        title: "Safety & ICE Card",
        icon: "shield-checkmark-outline",
        body: "Medical info, allergies, emergency contacts, pet care, and entry notes in one card you can export as a PDF to share when it matters.",
      },
      {
        key: "contacts",
        title: "Contacts",
        icon: "people-outline",
        body: "A searchable contact book with relationship filters, favorites pinned to the top, and tap-to-call or tap-to-email.",
      },
    ],
  },
  {
    key: "records",
    title: "Records",
    icon: "folder-open-outline",
    topics: [
      {
        key: "notes",
        title: "Notes",
        icon: "document-text-outline",
        body: "Searchable reference notes organised into notebooks. Pin the ones you check often. Attach up to 6 photos to a note when you create or edit it — photos stay private in your Vault and open full-size through short-lived signed links.",
      },
      {
        key: "vault",
        title: "Vault",
        icon: "folder-open-outline",
        body: "Private home documents stored in your own account folder. Files are never public and open through short-lived signed links. Vault is documents only — supplies are created on the Supplies screen.",
      },
      {
        key: "ids",
        title: "ID Cards",
        icon: "id-card-outline",
        body: "A private wallet for IDs and scans. Numbers stay masked until you tap the eye, and front/back scans live in your Vault.",
      },
    ],
  },
  {
    key: "account",
    title: "Account & app",
    icon: "settings-outline",
    topics: [
      {
        key: "settings",
        title: "Settings",
        icon: "settings-outline",
        body: "Home Setup (home type, laundry, pets), Preferences (quiet hours, daily digest, default energy, week start), Data & Safety (JSON, PDF, and CSV exports plus quick links), Cloud Sync, and Account (replay onboarding, sign out). Tap a section header to open or close it.",
      },
      {
        key: "profile",
        title: "Profile",
        icon: "person-circle-outline",
        body: "Photo, preferred name (what Hearth calls you in greetings - your full name stays on emails and PDF exports), full name, contact details, address and province (which sets your tax preset), the Tax section (the only place the active preset, custom rate, and prices-include-tax are shown), emergency default contact, pet care, and transport. Sections use the same tap-to-open headers.",
      },
      {
        key: "feedback",
        title: "Feedback",
        icon: "chatbubble-ellipses-outline",
        body: "Send a bug, idea, or polish note straight from the app. Notes are stored privately in your Hearth account.",
      },
      {
        key: "docs",
        title: "Docs & Help",
        icon: "help-circle-outline",
        body: "This page - a plain-language map of every tab, feature, and common task.",
      },
    ],
  },
  {
    key: "how-to",
    title: "Common tasks",
    icon: "checkmark-circle-outline",
    topics: [
      {
        key: "maintenance-email",
        title: "Send a maintenance request by email",
        icon: "mail-outline",
        body: "Once the required fields are filled in, the form builds an email with every detail and your photos attached, then hands it to your mail app so you can review and send.",
        steps: [
          "Open More, then Maintenance, and tap New request (or tap a request to edit it).",
          "Fill in at least the title, then add room, description, dates, cost estimate, landlord contact, and up to 6 photos.",
          "Tap Send request by email. Use Choose from Contacts (or type a landlord contact) to set the recipient; your Lease landlord email is the fallback.",
          "Review the draft in your mail app and send it. Your form stays exactly as you left it - tap Add request or Save changes to keep it in Hearth too.",
        ],
      },
      {
        key: "quiet-hours",
        title: "Set quiet hours and your daily reminder",
        icon: "time-outline",
        body: "Quiet hours keep notifications calm overnight, and the daily digest sends one reminder a day only when a task or bill needs attention.",
        steps: [
          "Open Settings and expand Preferences (or use step 5 of onboarding).",
          "Turn on Quiet hours and pick the start and end times with the time picker.",
          "Turn on Daily digest and pick your morning reminder time. Only the hour is saved for the digest.",
        ],
      },
      {
        key: "google-sign-in",
        title: "Sign in with Google or confirm your email",
        icon: "logo-google",
        body: "Continue with Google signs you in with your Google account (no separate password). If email confirmation is on, a new email sign-up stays in preview mode until you open the confirmation link — a Confirm your email reminder appears on Today, Settings, and Profile until then, and nothing is saved before you confirm.",
        steps: [
          "On the Sign in screen, tap Continue with Google and pick your account.",
          "For email sign-ups, open the confirmation link we emailed you on this device.",
          "Can't find it? Tap Resend email on the Sign in card or the Confirm your email banner and check spam.",
        ],
      },
      {
        key: "reset-password",
        title: "Reset your password",
        icon: "key-outline",
        body: "Forgot your password? Hearth can email you a secure reset link.",
        steps: [
          "On the Sign in screen, tap Forgot password? and enter your email.",
          "Open the reset link on the same device.",
          "Choose a new password on the Set new password screen, then continue into Today.",
        ],
      },
      {
        key: "replay-onboarding",
        title: "Replay onboarding",
        icon: "refresh-outline",
        body: "Settings, Account, Replay onboarding walks through the 5-step home setup again so you can adjust your answers. Your account and data stay as they are, and no sample data is added.",
      },
      {
        key: "export-data",
        title: "Export your data",
        icon: "download-outline",
        body: "Settings, Data & Safety exports everything in three formats: a JSON backup, a printable PDF summary, and one spreadsheet-ready CSV per table (Tasks, Bills, Expenses, Notes, Jobs, Maintenance, and more). Vault files are listed as metadata only.",
        steps: [
          "Open Settings and expand Data & Safety.",
          "Tap Export JSON for a full backup, Export PDF summary for a printable report, or Export CSV... and pick a table.",
          "Choose where to save or send the file in the share sheet (a browser download on web).",
        ],
      },
    ],
  },
];

/** Total number of topics across every Docs section. */
export function countDocsTopics(sections: DocsSection[] = DOCS_SECTIONS): number {
  return sections.reduce((total, section) => total + section.topics.length, 0);
}
