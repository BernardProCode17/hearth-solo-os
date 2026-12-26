/**
 * Docs / Help content (v1.5.1; restructured v1.14.1): plain-language
 * explanations of each major feature, tab, and key workflow shown on
 * app/docs.tsx. Every topic is a one-line `summary` plus short scannable
 * `bullets` (and an optional numbered `steps` how-to for Common tasks).
 * Zero runtime dependencies so it can be executed with Node.
 *
 * Copy rule: the create button is always "the + button" — no colour adjective.
 */

export interface DocsTopic {
  key: string;
  title: string;
  /** Ionicons name (rendered by the Docs screen). */
  icon: string;
  /** One-line summary shown under the title. */
  summary: string;
  /** Short scannable bullets. */
  bullets: string[];
  /** Optional numbered steps (Common tasks how-tos). */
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
        summary: "Your day at a glance: money, focus tasks, upcoming items and supplies.",
        bullets: [
          "Greeting with your name, plus Money Snapshot (Current Funds, Projected Leftover, Next Payday).",
          "Focus Today: tap a task's text to edit it, or tick it off.",
          "Up Next: bills, maintenance and expiries that need attention.",
          "Supplies Pulse: anything running low.",
          "Pull down to refresh.",
        ],
      },
      {
        key: "quick-create",
        title: "Quick Create (+)",
        icon: "add-circle-outline",
        summary: "The + button opens the right create form for the screen you are on.",
        bullets: [
          "On a screen: opens that screen's own form directly (Vault → Add document, Maintenance → New Request, and so on).",
          "Supplies, Lease & Condition Log and Notes open one modal with a segmented toggle for their two creation types.",
          "On Today and Budget, the + opens the full Quick Create menu with Search everything at the top.",
          "New Task and New Event forms include per-item reminders.",
          "Use the choices at the top to switch category.",
        ],
      },
      {
        key: "plan",
        title: "Plan",
        icon: "calendar-outline",
        summary: "Two views behind one switcher: Tasks and Calendar.",
        bullets: [
          "Tasks: Today, Upcoming and Recurring with energy dots and due dates; tap a task's text to edit or delete it.",
          "Calendar: a month grid plus an agenda for the selected day.",
          "The agenda shows tasks, events, bills, vehicle renewals, lease dates, maintenance visits, ID expiries and work schedule dates.",
          "Tap the month title to jump to any month or year.",
          "Tap an agenda row to edit it, or to open a home record.",
        ],
      },
      {
        key: "budget",
        title: "Budget",
        icon: "wallet-outline",
        summary: "Fund, ExIn and Purchases behind one switcher.",
        bullets: [
          "Fund: Current Funds minus Planned Spend equals Projected Leftover, plus upcoming bills.",
          "ExIn: income and expense history with a Filter (status, category, date range).",
          "Purchases: your shopping list, with the tax rate from your Profile.",
          "New expenses save as Planned; tap Mark purchased to spend it now and subtract from Current Funds.",
          "Tax-inclusive prices show the included tax on the form and on each history row.",
          "Marking an item bought can log an expense and, if you turn it on, restock a supply.",
        ],
      },
      {
        key: "work",
        title: "Work & Income",
        icon: "briefcase-outline",
        summary: "Jobs, shifts, and estimated take-home after tax and deductions.",
        bullets: [
          "Next payday and this month's hours, gross, deductions and net sit at the top.",
          "Shifts are grouped into pay cycles — use the arrows to step back through earlier cycles.",
          "Each job can hold up to 20 picked schedule dates (with start/end time and a note) that show on Plan Calendar.",
          "A logged shift can record an unpaid break and Left early (15/30/45/60/90 minutes or custom).",
          "Other income covers benefits, freelance, rental, investment, gifts and refunds.",
        ],
      },
      {
        key: "more",
        title: "More",
        icon: "ellipsis-horizontal-circle-outline",
        summary: "Everything else, grouped into four cards.",
        bullets: [
          "Work & Supplies: Work & Income, Supplies.",
          "Home & Care: Maintenance, Lease & Condition Log, Vehicles (when transport is on), Safety & ICE Card.",
          "Records & People: Notes, Vault, ID Cards, Contacts.",
          "App: Settings, Profile, Docs & Help, Feedback, About Keepwell OS, Sign out.",
          "Sign out is the last row of the App card.",
        ],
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
        summary: "Log repair requests, attach photos, and email them to your landlord.",
        bullets: [
          "Tap the + button to open the New Request form.",
          "Category, priority, status, room, dates, cost estimate and landlord contact.",
          "Up to 6 private photos, stored in your Vault and opened through short-lived links.",
          "Choose a landlord or maintenance contact from Contacts, then send the request by email with the photos attached.",
          "The email has a clean subject, property and unit, a request details block, the description, photo names and your contact details.",
        ],
      },
      {
        key: "lease",
        title: "Lease & Condition Log",
        icon: "key-outline",
        summary: "Lease countdowns plus a room-by-room move-in / move-out condition log.",
        bullets: [
          "Lease end, notice-to-vacate deadline, insurance renewal, deposit and landlord contact.",
          "Tap the + button for one modal with Add / Edit Lease and Log Condition tabs.",
          "New leases prefill the property label and landlord details from your Profile; use Choose from Contacts to switch landlords.",
          "Move-In and Move-Out logs carry ratings, notes and dated photos.",
          "Export the condition log as a clean PDF report.",
        ],
      },
      {
        key: "vehicles",
        title: "Vehicles",
        icon: "car-outline",
        summary: "Insurance, registration and service dates with due reminders.",
        bullets: [
          "Tap the + button to add a vehicle.",
          "Car / truck and Motorcycle ask for make & model, plate or serial, and an insurance renewal date.",
          "Bike / e-bike, E-scooter / moped and Other only need a name.",
          "Every vehicle can carry one private photo, stored in your Vault.",
          "Vehicles appears in More only when transport is turned on in Profile (or onboarding).",
        ],
      },
      {
        key: "safety",
        title: "Safety & ICE Card",
        icon: "shield-checkmark-outline",
        summary: "Your emergency card: medical, contacts, pet care and entry notes.",
        bullets: [
          "Primary emergency contact with one-tap Call and Text buttons.",
          "Compact medical rows: blood type, allergies, conditions, medications.",
          "Pet care and entry notes.",
          "Tap Edit card to change anything; the primary contact still syncs to your Profile default emergency contact.",
          "Tap Export PDF for an offline copy.",
        ],
      },
      {
        key: "contacts",
        title: "Contacts",
        icon: "people-outline",
        summary: "A searchable contact book with favorites, import and tap-to-call.",
        bullets: [
          "Search, filter by relationship, and tap a phone number or email to call or write.",
          "Favorites stay pinned to the top.",
          "Tap the + button to add a contact: name, relationship, phone, email, full address and social handles.",
          "Import from your phone's address book (mobile app) or a .vcf export on any device.",
          "Anything already saved is skipped — you pick which ones to keep.",
        ],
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
        summary: "Searchable reference notes, grouped into notebooks.",
        bullets: [
          "Search notes, or pick All notes / a notebook chip.",
          "Tap a notebook's header pencil to rename, recolour or delete it.",
          "Tap the + button for one modal with New Note and New Notebook tabs.",
          "Pin the notes you check often.",
          "Attach up to 6 photos to a note — they stay private in your Vault.",
        ],
      },
      {
        key: "vault",
        title: "Vault",
        icon: "folder-open-outline",
        summary: "Private home documents stored in your own account folder.",
        bullets: [
          "Files are never public and open through short-lived signed links.",
          "Tap the + button to add documents — pick one file or several at once (PDF, JPEG, PNG, WebP, HEIC).",
          "Each picked file becomes its own Vault row; remove a file chip before saving if you change your mind.",
          "Document types follow the country set in your Profile.",
          "Turn on Settings → App settings → Lock Vault & ID Cards to require a PIN (or Face ID / fingerprint) before the Vault opens.",
        ],
      },
      {
        key: "ids",
        title: "ID Cards",
        icon: "id-card-outline",
        summary: "A private wallet for IDs and their scans.",
        bullets: [
          "Numbers stay masked until you tap the eye.",
          "Front and back scans live in your Vault.",
          "Tap the + button to add a card; ID types follow your Profile country.",
          "Expiry watch shows cards that are expired or expiring within 90 days.",
          "The same App settings lock protects ID Cards — unlock with your PIN or biometrics.",
        ],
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
        summary: "Home setup, preferences, app settings, data, cloud sync and account.",
        bullets: [
          "Home Setup: home type, laundry, pets.",
          "Preferences: quiet hours, daily digest, default energy, week start.",
          "App settings: language, theme, bottom menu bar, Vault & ID lock, usage analytics (the About Keepwell OS row is in More → App).",
          "Data & Safety: JSON, PDF and CSV exports plus quick links.",
          "Account: replay onboarding, sign out, delete account.",
          "Tap a section header to open or close it.",
        ],
      },
      {
        key: "profile",
        title: "Profile",
        icon: "person-circle-outline",
        summary: "Your photo, contact details, address, tax and transport settings.",
        bullets: [
          "Photo, preferred name (used in greetings), full name and contact details.",
          "Address: country, region, city and postal code — the region sets your tax preset.",
          "Tax: Tax-exclusive or Tax-inclusive, the active preset, and a custom rate override.",
          "Twelve launch countries each have a geographic state/region dropdown with the tax/VAT attached.",
          "Emergency default contact, pet care, and vehicles & transport.",
          "Country also drives the ID card and Vault document types.",
        ],
      },
      {
        key: "feedback",
        title: "Feedback",
        icon: "chatbubble-ellipses-outline",
        summary: "Two tabs: quick feedback and Email support tickets.",
        bullets: [
          "Quick feedback sends a bug, idea or polish note privately to your account.",
          "Email support logs a ticket with a subject, category, message and optional screenshot.",
          "Your tickets show under Your tickets; tap one for the full thread and replies.",
          "Reply inside the app, or Confirm resolved / Reopen when support marks it resolved.",
          "Admins also see a Support Inbox row here.",
        ],
      },
      {
        key: "docs",
        title: "Docs & Help",
        icon: "help-circle-outline",
        summary: "This page — a plain-language map of every tab and common task.",
        bullets: [
          "Each topic has a one-line summary and a few short bullets.",
          "Common tasks walk through the steps in order.",
          "Tap a section header to open or close it.",
        ],
      },
      {
        key: "delete-account",
        title: "Delete your account",
        icon: "trash-outline",
        summary: "Settings → Account → Delete account permanently removes your account and data.",
        bullets: [
          "Removes your sign-in, every household table, uploaded files, feedback and support tickets.",
          "It can't be undone.",
          "Export a JSON backup first from Settings → Data & Safety — the delete sheet has an Export your data first button.",
        ],
        steps: [
          "Open Settings, expand Account, tap Delete account, read what gets removed, then tap Continue.",
          "Type DELETE in capital letters and tap Delete permanently.",
          "The app signs you out once the server confirms the deletion.",
        ],
      },
      {
        key: "legal-privacy",
        title: "Privacy Policy & Terms of Service",
        icon: "shield-checkmark-outline",
        summary: "Both documents open in-app from the About Keepwell OS screen.",
        bullets: [
          "More → About Keepwell OS opens the About screen with Privacy Policy and Terms of Service.",
          "The Sign in and Home Setup screens show the same links in a small footer.",
          "Each opens a plain-language summary of what Keepwell OS collects, stores and deletes — including the analytics opt-out.",
          "Open in browser goes to keepwellos.com/privacy and keepwellos.com/terms.",
        ],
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
        summary: "Fill the form, then hand a ready-made email with photos to your mail app.",
        bullets: [
          "The email carries every detail and the photos attached.",
          "The recipient comes from your chosen contact, falling back to your Lease landlord email.",
          "Your form stays exactly as you left it — save it with Add request or Save changes.",
        ],
        steps: [
          "Open More, then Maintenance, and tap the + button to open the New Request form (or tap the pencil on a request to edit it).",
          "Fill in at least the title, then add room, description, dates, cost estimate, landlord contact and up to 6 photos.",
          "Tap Send request by email. Use Choose from Contacts (or type a contact) to set the recipient.",
          "Review the clean draft in your mail app and send it.",
        ],
      },
      {
        key: "vault-id-lock",
        title: "Lock your Vault and ID Cards",
        icon: "lock-closed-outline",
        summary: "Optional PIN + Face ID / fingerprint lock for Vault and ID Cards.",
        bullets: [
          "An optional device lock keeps your Vault documents and ID Cards behind a PIN.",
          "Face ID / fingerprint is offered when your device supports it; web and devices without biometrics use the PIN.",
          "It re-locks when you switch apps or come back to the screen.",
          "Forgot your PIN? Sign out and sign back in to turn the lock off on this device.",
        ],
        steps: [
          "Open Settings and expand App settings (Vault & ID lock).",
          "Turn on Lock Vault & ID Cards and choose a 4–8 digit PIN, then confirm it.",
          "If your device offers biometrics, keep Unlock with Face ID / Fingerprint on (or turn it off to use the PIN only).",
          "Open Vault or ID Cards: unlock once per visit, and Lock now locks it right away.",
          "Change PIN and Turn off lock ask for your current PIN.",
        ],
      },
      {
        key: "email-support",
        title: "Email support from Feedback",
        icon: "mail-outline",
        summary: "Turn a message into a tracked ticket with an in-app thread.",
        bullets: [
          "Replies happen inside the app — no need to reply from your mail app.",
          "The ticket is saved with a reference and your mail app opens with the first message.",
          "Closed tickets hide the reply box until you tap Reopen.",
          "Resolved tickets close on their own after 7 days.",
        ],
        steps: [
          "Open More, then Feedback, and switch to Email support.",
          "Add a subject, pick a category, write what happened, and attach a screenshot if it helps.",
          "Tap Email support: the ticket is saved with a reference and your mail app opens with the details (first message only).",
          "Tap any ticket under Your tickets to open Ticket Details — the thread shows your original message and screenshot, then your replies and Support's replies.",
          "Type in the Reply box and tap Send reply to message Support right inside the app; tap Refresh (or pull down) to pick up new replies.",
          "When a ticket is marked Resolved, tap Confirm resolved to close it or Reopen with an optional follow-up note.",
        ],
      },
      {
        key: "support-inbox",
        title: "Support Inbox (admin)",
        icon: "file-tray-full-outline",
        summary: "Admins get every ticket in one place, with replies and resolution.",
        bullets: [
          "Shown for accounts with the admin tag (profiles.is_admin).",
          "All / Open / Resolved / Closed filters, user email, status badge and last activity.",
          "Reply as Support and Mark resolved; the customer sees it in their ticket.",
          "Refresh is manual — no realtime connection needed.",
        ],
        steps: [
          "Open More, then Feedback, switch to Email support, and tap Support Inbox.",
          "Filter with All, Open, Resolved or Closed; pull down or tap Refresh to reload.",
          "Tap a ticket to read the full thread and enlarge any screenshot.",
          "Write in Reply as Support and tap Send reply as Support.",
          "Tap Mark resolved when the issue is handled; Reopen ticket puts it back in the open queue.",
        ],
      },
      {
        key: "date-reminders",
        title: "Set reminders for a task or event",
        icon: "notifications-outline",
        summary: "Reminders live on each task and calendar event.",
        bullets: [
          "Pick a preset, a custom offset (minutes, hours, days or weeks), or an exact date and time.",
          "Add as many as you like and remove one with its ×.",
          "There is no global reminder switch — each item controls its own.",
          "Reminders reschedule or cancel automatically when the item is edited, completed or deleted.",
        ],
        steps: [
          "Create or edit a task (Today or Plan → Tasks) or a calendar event (Plan → Calendar, tap the event) and scroll to Reminders.",
          "Tap a preset such as 1 hour before, or type a custom offset and tap Add offset.",
          "For a fixed moment, switch to Exact date & time, pick the date and time, then tap Add reminder.",
          "Save the item — the first reminder asks for notification permission.",
        ],
      },
      {
        key: "calendar-jump",
        title: "Jump to a month or pick work schedule dates",
        icon: "calendar-number-outline",
        summary: "The Plan Calendar title jumps to any month; jobs can hold picked dates.",
        bullets: [
          "Tap the month title in Plan → Calendar to pick a year and month.",
          "Jobs can hold up to 20 picked schedule dates that land on the calendar.",
          "Pick one shared start/end time with the AM/PM time picker.",
        ],
        steps: [
          "Open Plan, switch to Calendar, and tap the month title (for example December 2026).",
          "Pick a year from the paged year grid, then tap a month to jump straight there.",
          "On Work, edit or add a job and tap Pick dates — tap any number of days, pick one shared start/end time, add a note, then save the job.",
        ],
      },
      {
        key: "quiet-hours",
        title: "Set quiet hours and your daily reminder",
        icon: "time-outline",
        summary: "Quiet hours keep notifications calm; the daily digest sends one reminder a day.",
        bullets: [
          "The digest only fires when a task or bill needs attention.",
          "Quiet hours never contain the digest.",
          "Only the hour is saved for the digest.",
        ],
        steps: [
          "Open Settings and expand Preferences (or use step 5 of onboarding).",
          "Turn on Quiet hours and pick the start and end times with the time picker.",
          "Turn on Daily digest and pick your morning reminder time.",
        ],
      },
      {
        key: "google-sign-in",
        title: "Sign in with Google or confirm your email",
        icon: "logo-google",
        summary: "Continue with Google, or confirm an email sign-up.",
        bullets: [
          "Continue with Google signs you in with your Google account — no separate password.",
          "If email confirmation is on, a new sign-up stays in preview mode until you open the link.",
          "A Confirm your email banner appears on Today, Settings and Profile until then.",
        ],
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
        summary: "Keepwell OS emails you a secure reset link.",
        bullets: [
          "Open the link on the same device.",
          "Choose a new password on the Set new password screen.",
        ],
        steps: [
          "On the Sign in screen, tap Forgot password? and enter your email.",
          "Open the reset link on the same device.",
          "Choose a new password, then continue into Today.",
        ],
      },
      {
        key: "replay-onboarding",
        title: "Replay onboarding",
        icon: "refresh-outline",
        summary: "Walk through the 5-step home setup again.",
        bullets: [
          "Settings → Account → Replay onboarding.",
          "Your account and data stay as they are.",
          "No sample data is added.",
        ],
      },
      {
        key: "export-data",
        title: "Export your data",
        icon: "download-outline",
        summary: "JSON backup, PDF summary and CSV per table from Settings → Data & Safety.",
        bullets: [
          "JSON is a full backup; the PDF is a printable summary; CSV exports one table at a time.",
          "Vault files are listed as metadata only.",
          "Choose where to save or send the file in the share sheet.",
        ],
        steps: [
          "Open Settings and expand Data & Safety.",
          "Tap Export JSON, Export PDF summary, or Export CSV... and pick a table.",
          "Choose where to save or send the file (a browser download on web).",
        ],
      },
    ],
  },
];

export function countDocsTopics(sections: DocsSection[] = DOCS_SECTIONS): number {
  return sections.reduce((total, section) => total + section.topics.length, 0);
}

