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
        body: "Your day at a glance: a named greeting, Money Snapshot (Current Funds, Projected Leftover, Next Payday), Focus Today tasks you can tick off, Up Next items (bills, maintenance, expiries), and a Supplies Pulse for anything running low. Tap a task's text to edit it (title, priority, category, due date and time, notes, reminders) or delete it. Pull down to refresh.",
      },
      {
        key: "quick-create",
        title: "Quick Create (+)",
        icon: "add-circle-outline",
        body: "The green + is the Context Button: it opens the form for the screen you are on directly, with no chooser in between. Screens with two creation types open one modal with a segmented toggle at the top - Supplies (New Supply | Purchase List), Lease & Condition Log (Add / Edit Lease | Log Condition), and Notes (New Note | New Notebook). Maintenance opens the New Request form, Vehicles Add Vehicle, Vault Add Document, ID Cards Add ID Card, and Contacts Add Contact. On the tabs, the center + opens a short form for Task, Event, Expense or Bill, Note, Supply or Document, or Purchase item, highlighting the best action for that screen, with Search everything at the top (tasks, events, bills, purchases, supplies, jobs, notes, contacts, documents, ID card labels) and For this screen quick actions. New Task and New Event forms include per-item reminders.",
      },
      {
        key: "plan",
        title: "Plan",
        icon: "calendar-outline",
        body: "Two views behind one switcher. Tasks shows Today, Upcoming, and Recurring tasks with energy dots and due dates; tap a task's text to edit or delete it. Calendar shows a month grid plus an agenda for the selected day — tasks, events, bills, vehicle renewals, lease dates (start, end, notice deadline, insurance), maintenance visits, ID card expiries, and Work schedule dates. Tap the month title to jump to any month or year, tap a task or event in the agenda to edit it (with its reminders), and tap a home record row to open its screen.",
      },
      {
        key: "budget",
        title: "Budget",
        icon: "wallet-outline",
        body: "Three views: Fund (Current Funds minus Planned Spend equals Projected Leftover, plus upcoming bills), ExIn (income and expense history), and Purchases (your shopping list; the tax rate comes from your Profile). Expenses and bills pick from preset categories (Housing, Utilities, Groceries, Transport, Insurance, and more) or a custom category of your own. The quick + expense form saves as Planned by default: Purchased logs it as spent now and subtracts from Current Funds, while Planned is not spent yet - it counts in Fund alongside Planned Spend and shows a Planned tag until you tap Mark purchased. Expense history lists every expense with totals split between Purchased and Planned, a Filter button (status, category, and date range - Today, 7 days, 30 days, This month, This year, or a custom from/to), and tap a row to edit it. Tax mode matters here: with Tax-inclusive prices the included tax is extracted from the total (tax = total - total / (1 + rate)) and shown on the Add/Edit expense form and on every history row as Incl. tax plus Subtotal, without ever changing the total or charging it twice; with Tax-exclusive prices tax is added on top of Purchase List items. Marking an item bought can log an expense and, if you turn on Add to Supplies inventory, restock a supply too. When adding a planned item, turn on Also create a Supply to add it to Supplies inventory right away (existing supplies with the same name are linked instead of duplicated).",
      },
      {
        key: "work",
        title: "Work & Income",
        icon: "briefcase-outline",
        body: "Track jobs, log shifts, and see estimated take-home after tax and deductions. Next payday and this month's hours, gross, deductions, and net sit at the top. Shifts are grouped into pay cycles - the current cycle opens first with its hours, gross and net, and the arrows step back through previous pay cycles for that job (pick the job when you have more than one). Each job can hold up to 20 picked schedule dates (with optional start/end time in 12-hour AM/PM and a note) that show on the job card and in Plan Calendar. A logged shift can record an unpaid break and Left early - pick 15, 30, 45, 60, or 90 minutes (or Custom for any other value) and the Paid hours preview updates live. No job but still receive money? Other income below the shifts covers benefits, freelance or gig work, rental, investment, gifts, refunds, and anything else, and counts toward Budget income.",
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
        body: "Tap the green + button to open the New Request form directly. Log repair requests with category, priority, status, room, key dates, cost estimate, landlord contact, and up to 6 private photos. Saved photos stay in your Vault and open through short-lived links. Pick a landlord or maintenance contact from your saved Contacts (or type one in), then send the request to them by email with the photos attached. The email uses a clean template: a crisp subject (with [Urgent] when it matters), your property and unit, a REQUEST DETAILS block, the description, the attached photo names, and your contact details.",
      },
      {
        key: "lease",
        title: "Lease & Condition Log",
        icon: "key-outline",
        body: "Lease countdowns (lease end, notice-to-vacate deadline, insurance renewal), deposit, and landlord contact - plus a room-by-room move-in / move-out condition log with photos that exports as a PDF report. Tap the green + button for one modal with Add / Edit Lease and Log Condition tabs: the lease tab edits your active lease (or adds one when none is active), and the log tab adds a room entry for the Move-In or Move-Out log you are viewing. New leases prefill the property label from your Profile property name (or address) and the landlord name, phone, and email from your landlord Contact; use Choose from Contacts to switch landlords (the list opens right under the button). Editing an existing lease never overwrites saved values.",
      },
      {
        key: "vehicles",
        title: "Vehicles",
        icon: "car-outline",
        body: "Insurance, registration, and service dates with due reminders. Tap the green + button to add a vehicle. The form follows the vehicle type you pick: Car / truck and Motorcycle ask for make & model, plate or serial, and an insurance renewal date (all required); Bike / e-bike, E-scooter / moped, and Other only need a name. Every vehicle can carry one private photo, stored in your Vault. Vehicles only appears in More when transport is turned on in Profile (or during onboarding).",
      },
      {
        key: "safety",
        title: "Safety & ICE Card",
        icon: "shield-checkmark-outline",
        body: "Your emergency card opens on a calm summary: the primary emergency contact with one-tap Call and Text buttons, compact medical rows (blood type, allergies, conditions, medications), pet care, and entry notes. Tap Edit card to change anything — the primary contact still syncs to your Profile default emergency contact — and tap Export PDF anytime for an offline copy.",
      },
      {
        key: "contacts",
        title: "Contacts",
        icon: "people-outline",
        body: "A searchable contact book with relationship filters, favorites pinned to the top, and tap-to-call or tap-to-email. Tap the green + button to add a contact: name, relationship, phone, email, a full address (street, unit, city, region, postal code, country), and as many social handles as you need (Instagram, Facebook, X, LinkedIn, TikTok, website, other). Tap Import to bring contacts in from your phone's address book (mobile app) or a .vcf export on any device - you pick which ones to keep and anything already saved is skipped.",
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
        body: "Searchable reference notes. Pick All notes or a notebook chip to filter, and tap a notebook's header pencil to rename, recolour, or delete it. Tap the green + button for one modal with New Note and New Notebook tabs — new notes are filed into the notebook you have open. Pin the ones you check often. Attach up to 6 photos to a note when you create or edit it — photos stay private in your Vault and open full-size through short-lived signed links.",
      },
      {
        key: "vault",
        title: "Vault",
        icon: "folder-open-outline",
        body: "Private home documents stored in your own account folder. Files are never public and open through short-lived signed links. Tap the green + button to add a document. Vault is documents only — supplies are created on the Supplies screen. Document types follow the country set in your Profile (Canada is the default), so you see local documents like a tax return or provincial health card alongside the general ones. Turn on Settings, App settings, Lock Vault & ID Cards to require a PIN (or Face ID / fingerprint when your device supports it) before the Vault opens; it re-locks when you leave the screen or switch apps. In a browser or on a device without biometrics, your PIN is the fallback.",
      },
      {
        key: "ids",
        title: "ID Cards",
        icon: "id-card-outline",
        body: "A private wallet for IDs and scans. Numbers stay masked until you tap the eye, and front/back scans live in your Vault. Tap the green + button to add a card. ID types follow the country set in your Profile (Canada is the default), so you get local options such as a driver's licence, provincial photo ID, health card, or PR card. The same App settings lock can protect ID Cards too — unlock with your PIN or biometrics before card numbers and scans appear.",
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
        body: "Home Setup (home type, laundry, pets), Preferences (quiet hours, daily digest, default energy, week start), App settings (light mode theme + Language + Bottom menu bar + Vault & ID lock + Usage analytics + About Keepwell OS), Data & Safety (JSON, PDF, and CSV exports plus quick links), Cloud Sync, and Account (replay onboarding, sign out, Delete account). Tap a section header to open or close it. App settings offers three light themes with live preview swatches — Soft Linen (warm cream, garden green), Muted Sage (cool mist, teal-sage), and Paper (cool gray, slate) — each shifts the canvas, cards, borders and accent clearly from the Linen default; pick one and it applies instantly across every screen, follows your account, and remembers on this device. Language: English is the only active language right now — Français and Deutsch are being finished and return in a later update. Any saved French or German selection is ignored and the app runs in English until then. Bottom menu bar: pick the two middle tabs (First tab and Second tab) from Plan, Budget, Supplies, Work, Notes, Vehicles, Contacts, or Maintenance — Today, the center + and More always stay pinned, and your choice is remembered on this device. Usage analytics: privacy-first, PII-free product analytics (PostHog) with no session replay and no capture of anything you type — the opt-out toggle turns it off at any time and nothing is sent while it is off. About Keepwell OS: the app mark, name, version, a one-line description, a Check for updates button (checks for an OTA update in installed store builds and offers Reload now when one is ready; Expo Go / dev / web show an honest note instead), and quick links to Privacy Policy, Terms of Service, and Email support. Account includes Delete account - a two-step confirmation that permanently removes your account, all saved data, and uploaded files.",
      },
      {
        key: "profile",
        title: "Profile",
        icon: "person-circle-outline",
        body: "Photo, preferred name (what Keepwell OS calls you in greetings - your full name stays on emails and PDF exports), full name, contact details, property name (optional, used to prefill new leases), address, country and region (which set your tax preset), the Tax section (Tax mode - Tax-exclusive or Tax-inclusive - plus the active preset and a custom rate override), emergency default contact, pet care, and transport. Twelve launch countries each have a real geographic State/Region dropdown with the tax/VAT attached automatically: Canada (13 provinces/territories, GST/PST/HST, exclusive), the United States (50 states + DC at the statewide base rate, exclusive - add your local rate as a custom override), the United Kingdom (England, Scotland, Wales, Northern Ireland - 20% VAT, inclusive), Australia (8 states/territories - 10% GST), New Zealand (16 regions - 15% GST), Ireland (4 provinces - 23% VAT), the Netherlands (12 provinces - 21% VAT), Sweden (21 counties - 25% VAT), Norway (15 counties - 25% VAT), Denmark (5 regions - 25% VAT), Germany (16 Bundesländer - 19% VAT), and France (13 metropolitan régions - 20% VAT). Any other country stays free text at 0% with an editable custom rate. Picking a country sets its default region, auto-defaults Tax mode and clears an old custom rate; picking a region applies that region's rate. Reduced or zero VAT (for example the UK 5% reduced and 0% zero-rated rates) lives in the Tax section as a quick rate override, separate from the address fields, and the postal field label adapts (ZIP code in the US, Postcode in the UK/Australia/New Zealand/Ireland, Postal code elsewhere). Country also drives the ID card and Vault document types you can pick. Sections use the same tap-to-open headers.",
      },
      {
        key: "feedback",
        title: "Feedback",
        icon: "chatbubble-ellipses-outline",
        body: "Two tabs. Quick feedback sends a bug, idea, or polish note privately to your Keepwell OS account. Email support opens a support ticket: add a subject, category, message, and an optional screenshot, and the app logs the ticket (with a reference like KW-261224-7F3A), opens a clean email to support with your app version and platform included, and lists your recent tickets under Your tickets. Tap any ticket to open Ticket Details — the full conversation thread (your original message + screenshot, then your replies and Support's replies with times), a Reply box with Send reply to send a new message right inside the app, and Refresh to pull new replies (no need to reply from Gmail). When support marks the ticket resolved, choose Confirm resolved (closes it) or Reopen (with an optional follow-up note); closed tickets hide the reply box until you tap Reopen. Resolved tickets close automatically after 7 days without a reply. Admins also see a Support Inbox row here.",
      },
      {
        key: "docs",
        title: "Docs & Help",
        icon: "help-circle-outline",
        body: "This page - a plain-language map of every tab, feature, and common task.",
      },
      {
        key: "delete-account",
        title: "Delete your account",
        icon: "trash-outline",
        body: "Settings, Account, Delete account permanently deletes your Keepwell OS account and everything saved in it: your sign-in, every household table, uploaded Vault / maintenance / note / vehicle / support files, feedback, and support tickets. It can't be undone.",
        steps: [
          "Optional: export a JSON backup first from Settings, Data & Safety - the delete sheet also has an Export your data first button.",
          "Open Settings, expand Account, tap Delete account, read what gets removed, then tap Continue.",
          "Type DELETE in capital letters, tap Delete permanently, and the app signs you out once the server confirms.",
        ],
      },
      {
        key: "legal-privacy",
        title: "Privacy Policy & Terms of Service",
        icon: "shield-checkmark-outline",
        body: "Settings → App settings → About Keepwell OS links both documents, and the Sign in and Home Setup screens show the same links in a small footer. Each opens a plain-language in-app summary of what Keepwell OS collects and stores - account email, household data stored privately under Supabase RLS, Vault attachments, optional support tickets, optional privacy-first PII-free product analytics with its opt-out toggle, and in-app account deletion - with an Open in browser button for keepwellos.com/privacy and keepwellos.com/terms once the website is live.",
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
          "Open More, then Maintenance, and tap the green + button to open the New Request form (or tap the pencil on a request to edit it).",
          "Fill in at least the title, then add room, description, dates, cost estimate, landlord contact, and up to 6 photos.",
          "Tap Send request by email. Use Choose from Contacts (or type a landlord contact) to set the recipient; your Lease landlord email is the fallback.",
          "Review the clean draft in your mail app — subject, property and unit, request details, description, attached photo names, and your contact details — and send it. Your form stays exactly as you left it; tap Add request or Save changes to keep it in Keepwell OS too.",
        ],
      },
      {
        key: "vault-id-lock",
        title: "Lock your Vault and ID Cards",
        icon: "lock-closed-outline",
        body: "An optional device lock keeps your private Vault documents and ID Cards behind a PIN, with a Face ID / fingerprint shortcut when your device supports it. Web and devices without biometrics use the PIN.",
        steps: [
          "Open Settings and expand App settings (Vault & ID lock).",
          "Turn on Lock Vault & ID Cards and choose a 4–8 digit PIN, then confirm it.",
          "If your device offers biometrics, keep Unlock with Face ID / Fingerprint on (or turn it off to use the PIN only).",
          "Open Vault or ID Cards: unlock once per visit. It re-locks when you switch apps or come back to the screen, and Lock now locks it right away.",
          "Forgot your PIN? Sign out and sign back in to turn the lock off on this device, then set a new PIN. Change PIN and Turn off lock ask for your current PIN.",
        ],
      },
      {
        key: "email-support",
        title: "Email support from Feedback",
        icon: "mail-outline",
        body: "Feedback includes an Email support tab that turns your message into a tracked ticket and a threaded in-app conversation with Support — replies happen right inside the app, no need to reply from your mail app.",
        steps: [
          "Open More, then Feedback, and switch to Email support.",
          "Add a subject, pick a category, write what happened, and attach a screenshot if it helps.",
          "Tap Email support: the ticket is saved to your account with a reference and your mail app opens with the details filled in (the first message only).",
          "Tap any ticket under Your tickets to open Ticket Details — the thread shows your original message and screenshot, then your replies and Support's replies with times.",
          "Type in the Reply box and tap Send reply to message Support right inside the app; tap Refresh (or pull down) to pick up new replies.",
          "When a ticket is marked Resolved, tap Confirm resolved to close it or Reopen with an optional follow-up note. Closed tickets show Reopen to reply again; resolved tickets close on their own after 7 days.",
        ],
      },
      {
        key: "support-inbox",
        title: "Support Inbox (admin)",
        icon: "file-tray-full-outline",
        body: "Admins (profiles.is_admin) get a Support Inbox row inside Feedback, Email support. It lists every ticket across all users with All / Open / Resolved / Closed filters, user email, status badge, and last activity — and opens the same threaded Ticket Details in admin mode.",
        steps: [
          "Open More, then Feedback, switch to Email support, and tap Support Inbox.",
          "Filter with All, Open, Resolved, or Closed; pull down or tap Refresh to reload (no realtime connection needed).",
          "Tap a ticket to read the full thread and enlarge any screenshot.",
          "Write in Reply as Support and tap Send reply as Support — the customer sees it in their ticket and it mirrors into admin_reply.",
          "Tap Mark resolved when the issue is handled (sets resolved_at); the customer can Confirm resolved or Reopen. Reopen ticket puts it back in the open queue.",
        ],
      },
      {
        key: "date-reminders",
        title: "Set reminders for a task or event",
        icon: "notifications-outline",
        body: "Reminders live on each task and calendar event. Pick from the quick presets, add a custom offset (any number of minutes, hours, days, or weeks before the due date or start), or set an exact date and time — add as many as you like and remove any with its ×. There is no global reminder switch: each item controls its own reminders.",
        steps: [
          "Create or edit a task (Today or Plan, Tasks) or a calendar event (Plan, Calendar — tap the event) and scroll to Reminders.",
          "Tap a preset such as 1 hour before, or type a custom offset (for example 45 minutes, 2 hours, 3 days, 2 weeks) and tap Add offset.",
          "For a fixed moment, switch to Exact date & time, pick the date and time, then tap Add reminder. Remove one with the × on its row.",
          "Save the item. The first reminder asks for notification permission; reminders reschedule or cancel automatically when the item is edited, completed, or deleted. They fire on the iOS and Android app.",
        ],
      },
      {
        key: "calendar-jump",
        title: "Jump to a month or pick work schedule dates",
        icon: "calendar-number-outline",
        body: "The Plan Calendar title opens a month and year jump sheet. Jobs can hold multiple picked schedule dates that land on the calendar too.",
        steps: [
          "Open Plan, switch to Calendar, and tap the month title (for example December 2026).",
          "Pick a year from the paged year grid, then tap a month to jump straight there.",
          "On Work, edit or add a job and tap Pick dates — tap any number of days, pick one shared start/end time with the AM/PM time picker (time, not raw hours), add a note, then save the job.",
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
        body: "Forgot your password? Keepwell OS can email you a secure reset link.",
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
