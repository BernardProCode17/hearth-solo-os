/**
 * Keepwell OS legal content (v1.13.0, Batch B): Privacy Policy + Terms of
 * Service as in-app readable summaries until keepwellos.com launches in
 * Batch D. The external URLs are the source of truth once live. Pure data with
 * zero runtime dependencies so it can be verified with Node.
 */

export type LegalDocKey = "privacy" | "terms";

export const LEGAL_SITE_ORIGIN = "https://keepwellos.com";

/** Public URLs the "Open in browser" button opens (live with keepwellos.com). */
export const LEGAL_URLS: Record<LegalDocKey, string> = {
  privacy: `${LEGAL_SITE_ORIGIN}/privacy`,
  terms: `${LEGAL_SITE_ORIGIN}/terms`,
};

export const LEGAL_CONTACT_EMAIL = "support@keepwellos.com";
export const LEGAL_EFFECTIVE_LABEL = "Effective December 26, 2026";

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  /**
   * Optional contact email (v1.14.0): rendered by app/legal.tsx on its own
   * line as a clean tappable `mailto:` link so the address never wraps
   * awkwardly mid-domain.
   */
  contactEmail?: string;
}

export interface LegalDocument {
  key: LegalDocKey;
  title: string;
  url: string;
  effectiveLabel: string;
  intro: string;
  sections: LegalSection[];
}

const PRIVACY_DOCUMENT: LegalDocument = {
  key: "privacy",
  title: "Privacy Policy",
  url: LEGAL_URLS.privacy,
  effectiveLabel: LEGAL_EFFECTIVE_LABEL,
  intro:
    "Keepwell OS is a private household organizer. This page explains, in plain language, what the app collects and stores, where it lives, and how you stay in control. We don't sell your data, and there are no ad networks or third-party cross-app trackers in Keepwell OS. Optional privacy-first, PII-free product analytics (PostHog) help us understand which features are used - with no session replay and no capture of anything you type - and the opt-out toggle in Settings → App settings turns them off at any time.",
  sections: [
    {
      heading: "What we collect and store",
      paragraphs: ["Only what you choose to enter, plus what is needed to sign you in:"],
      bullets: [
        "Account details: your email address and sign-in method (email + password, or Google sign-in). Passwords are handled by Supabase Auth and never visible to us.",
        "Household data you enter: home setup, tasks and reminders, calendar events, bills and expenses, income and work shifts, supplies and purchases, notes and notebooks, maintenance requests, lease and condition logs, vehicles, ID cards, contacts, and Safety & ICE details.",
        "Uploaded files: documents in your Vault, maintenance photos, note photos, vehicle photos, ID card scans, support screenshots, and your profile photo.",
        "Optional messages: quick feedback and support tickets (subject, message, optional screenshot, app version, platform, and contact email).",
        "App preferences: theme, language, bottom menu bar, vault lock, and reminder settings kept on your device (your theme and language are also mirrored to your profile).",
        "Optional product analytics: privacy-first, PII-free usage events through PostHog (for example which screens are opened and which features are used). No session replay, no capture of anything you type, and never your email, name, notes, task text, or documents. The opt-out toggle in Settings → App settings turns this off at any time - nothing is sent while it is off.",
      ],
    },
    {
      heading: "Where your data lives and who can see it",
      paragraphs: [
        "Your data is stored in Supabase (a hosted Postgres database and file storage). Every table has Row Level Security so only your signed-in account can read or change your rows; no other user can see them.",
        "Uploaded files sit in private storage buckets and open only through short-lived signed links (about 5 minutes for Vault files and 1 hour for your profile photo).",
        "In-app support tickets you send are visible to the Keepwell OS administrator so they can answer you. Administrative access runs on the server only - the app itself never carries an admin key.",
        "Optional product analytics events are processed by PostHog as a data processor and contain only the anonymous, non-personal event data described above - never your household content.",
      ],
    },
    {
      heading: "How your data is used",
      paragraphs: [
        "To run the app, sync your household information across your devices, send you the sign-in and password-reset emails you ask for, and reply to the feedback or support messages you send us. Reminders are scheduled on your device. That's it.",
      ],
    },
    {
      heading: "Your choices",
      paragraphs: [
        "You can correct your details any time in Profile, export everything from Settings, Data & Safety (JSON backup, printable PDF summary, and CSV per table), and permanently delete your account and all of its data inside the app: Settings, Account, Delete account.",
        "Account deletion removes your account email, every household row, every uploaded file, and your feedback and support history. It can't be undone. You can also turn anonymous product analytics off any time with the opt-out toggle in Settings → App settings - nothing is sent while it is off.",
      ],
    },
    {
      heading: "Retention and backups",
      paragraphs: [
        "Your data stays while your account exists. When you use Delete account it is removed from the live database and storage right away. Encrypted infrastructure backups held by our hosting provider (Supabase) may keep copies for a short time until they rotate out.",
      ],
    },
    {
      heading: "Children",
      paragraphs: [
        "Keepwell OS is intended for adults managing their own household and is not directed to children.",
      ],
    },
    {
      heading: "Changes to this policy",
      paragraphs: [
        "If this policy changes, the updated version will be posted at keepwellos.com/privacy and summarized here in the app with a new effective date.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: ["Questions or requests?"],
      contactEmail: LEGAL_CONTACT_EMAIL,
    },
  ],
};

const TERMS_DOCUMENT: LegalDocument = {
  key: "terms",
  title: "Terms of Service",
  url: LEGAL_URLS.terms,
  effectiveLabel: LEGAL_EFFECTIVE_LABEL,
  intro:
    "These terms cover your use of Keepwell OS, a personal household organizer. By creating an account or using the app you agree to them. If you don't agree, please don't use Keepwell OS.",
  sections: [
    {
      heading: "Using Keepwell OS",
      paragraphs: [
        "Keepwell OS helps you keep track of your own home: tasks, bills, work, supplies, notes, records, and safety details. It is provided for personal, non-commercial use.",
      ],
    },
    {
      heading: "Your account",
      paragraphs: [
        "You need a Keepwell OS account to sync your data. Keep your password safe and use an email address you can access - you're responsible for activity under your account. Tell us (see Contact below) if you believe someone else has access to it.",
      ],
    },
    {
      heading: "Your content",
      paragraphs: [
        "Everything you enter or upload is yours. You give Keepwell OS only the limited technical permission needed to store, sync, and show that content back to you. We don't use it for advertising and we don't sell it.",
      ],
    },
    {
      heading: "Acceptable use",
      paragraphs: ["Please use Keepwell OS responsibly:"],
      bullets: [
        "Don't use the app for anything unlawful or to store malware or unlawful content.",
        "Don't try to access another person's account or data, or interfere with the app's security.",
        "Don't use support or feedback channels to send abuse or spam.",
        "Vault files accept only PDF and common image types up to 20 MB each.",
      ],
    },
    {
      heading: "Not professional advice",
      paragraphs: [
        "Budget, tax, lease, maintenance, and Safety & ICE information in Keepwell OS are organizers, not financial, legal, or medical advice. Always double-check important numbers and document details. In an emergency, call your local emergency services - not the app.",
      ],
    },
    {
      heading: "Availability and changes",
      paragraphs: [
        "Keepwell OS is provided \"as is\" and \"as available\". Features may change or be added over time, and the app may occasionally be unavailable for maintenance or updates. If these terms change, the updated version will be posted at keepwellos.com/terms and summarized here with a new effective date.",
      ],
    },
    {
      heading: "Ending your use",
      paragraphs: [
        "You can stop using Keepwell OS at any time, and you can permanently delete your account inside the app (Settings, Account, Delete account). Deletion is immediate and can't be undone, so export anything you want to keep first from Settings, Data & Safety.",
      ],
    },
    {
      heading: "Limitation of liability",
      paragraphs: [
        "To the extent permitted by law, Keepwell OS isn't liable for indirect or consequential losses, or for lost data you didn't export. Keep your own backup of anything important.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: ["Questions about these terms?"],
      contactEmail: LEGAL_CONTACT_EMAIL,
    },
  ],
};

export const LEGAL_DOCUMENTS: Record<LegalDocKey, LegalDocument> = {
  privacy: PRIVACY_DOCUMENT,
  terms: TERMS_DOCUMENT,
};

/** Resolve a `?doc=` route param (`terms` or anything else -> privacy). */
export function normalizeLegalDocKey(value: unknown): LegalDocKey {
  return value === "terms" ? "terms" : "privacy";
}

/** Look up a legal document by key or raw route param. */
export function getLegalDocument(value: unknown): LegalDocument {
  return LEGAL_DOCUMENTS[normalizeLegalDocKey(value)];
}
