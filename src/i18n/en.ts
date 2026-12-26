/**
 * English (default) dictionary — the source of truth for translation keys
 * (v1.11.0). `TranslationKey` is derived from this object, so any missing
 * key in another language is a compile-time error and falls back to English
 * at runtime. Adding a language = new dictionary file + one `LANGUAGES` row.
 */
export const en = {
  // ---------- common ----------
  "common.back": "Back",
  "common.save": "Save",
  "common.saveChanges": "Save changes",
  "common.cancel": "Cancel",
  "common.close": "Close",
  "common.retry": "Retry",
  "common.tryAgain": "Try again",
  "common.refresh": "Refresh",
  "common.edit": "Edit",
  "common.delete": "Delete",
  "common.add": "Add",
  "common.next": "Next",
  "common.done": "Done",
  "common.showAll": "Show all",
  "common.notSet": "Not set",
  "common.filter": "Filter",

  // ---------- bottom tabs ----------
  "tabs.today": "Today",
  "tabs.plan": "Plan",
  "tabs.budget": "Budget",
  "tabs.more": "More",
  "tabs.quickCreate": "Quick Create",
  "tabs.quickCreateA11y": "Quick create",

  // ---------- app shell ----------
  "shell.checkErrorTitle": "Couldn't check your home setup",
  "shell.checkErrorDescription":
    "We couldn't reach your Keepwell OS account. Check your connection and try again.",

  // ---------- Settings ----------
  "settings.title": "Settings",
  "settings.profileFallbackName": "Your profile",
  "settings.profileFallbackEmail": "Add your contact details",
  "settings.openProfileA11y": "Open profile",
  "settings.appSettings": "App settings",
  "settings.account": "Account",
  "settings.replayOnboarding": "Replay onboarding",
  "settings.replayOnboardingDesc": "Walk through Home Setup again.",
  "settings.languageTitle": "Language",
  "settings.languageDesc":
    "Applies to menus, headers and buttons right away. Anything not translated yet stays in English.",
  "settings.languageNativeNote":
    "Each language is shown in its own language so you can always find yours.",
  "settings.languageUpdated": "Language updated.",
  "language.pausedNote":
    "More languages are on the way — English is the only language available right now.",
  "settings.themeTitle": "Light mode theme",
  "settings.themeDesc":
    "Three calmer light themes — each shifts the canvas, cards, borders and accent so the mood change is clear before you tap. Applies right away and follows your account.",
  "settings.themeApplied": "Theme applied.",
  "settings.appVersion": "App version",
  "settings.vaultLockTitle": "Vault & ID lock",
  "settings.vaultLockDesc":
    "Ask for a PIN — or biometrics when your device supports them — before showing your Vault documents and ID Cards. Works on this device only; signing out turns the lock off.",
  "settings.vaultLockSignIn": "Sign in to set up the lock.",

  // ---------- Profile ----------
  "profile.title": "Profile",
  "profile.saving": "Saving…",
  "profile.sectionContact": "Photo & contact details",
  "profile.sectionAddress": "Address",
  "profile.sectionTax": "Tax",
  "profile.sectionEmergency": "Emergency contact",
  "profile.sectionPets": "Pet care",
  "profile.sectionVehicles": "Vehicles & transport",
  "profile.fullName": "Full name",
  "profile.preferredName": "Preferred name (optional)",
  "profile.email": "Email",
  "profile.phone": "Phone",
  "profile.street": "Street",
  "profile.unit": "Unit (optional)",
  "profile.city": "City",
  "profile.country": "Country",
  "profile.postalCode": "Postal code",
  "profile.province": "Province / territory",
  "profile.regionPreset": "State / region",
  "profile.regionFree": "Region / state",
  "profile.selectCountry": "Select your country",
  "profile.selectProvince": "Select a province or territory",
  "profile.selectRegion": "Select a state or region",
  "profile.signInToEdit": "Sign in to edit your profile.",

  // ---------- Tax ----------
  "tax.modeTitle": "Tax mode",
  "tax.modeExclusive": "Tax-exclusive",
  "tax.modeInclusive": "Tax-inclusive",
  "tax.modeExclusiveDesc": "Tax is added on top of the price at checkout.",
  "tax.modeInclusiveDesc":
    "Shelf prices already include tax — the tax portion is extracted, never added twice.",
  "tax.defaultHint": "Default for {{country}}: {{mode}}.",
  "tax.countryChangeHint":
    "Changing country updates the region and tax mode to that country's default and clears a custom rate.",
  "tax.presetTitle": "Active tax preset",
  "tax.presetDesc":
    "Detected from your country and region — updates Purchases, ExIn, and Work estimates.",
  "tax.customRateLabel": "Custom tax rate % (optional)",
  "tax.customRatePlaceholder": "e.g. 12 or 14.975 - blank uses preset",
  "tax.advanced": "Advanced",
  "tax.usLocalNote":
    "US presets use the statewide base rate — enter your combined local rate above if you need it.",
  "tax.chooseRegionOrCustom": "Choose a region or set a custom rate",
  "tax.pricesInclude": "prices include tax",
  "tax.pricesExclude": "tax added at checkout",
  "tax.includedLine": "Incl. {{tax}} tax ({{rate}}%) · Subtotal {{subtotal}}",
  "tax.includedShort": "Incl. {{tax}} tax ({{rate}}%)",
  "tax.overrideTitle": "Quick rate overrides",
  "tax.clearOverride": "Use region rate",

  // ---------- Today ----------
  "today.focus": "Focus today",
  "today.taskCount": "{{count}} task",
  "today.tasksCount": "{{count}} tasks",
  "today.emptyFilterTitle": "No tasks match this energy filter",
  "today.emptyFilterDesc": "Try another energy level or show everything due today.",
  "today.allClear": "All clear for today",
  "today.allClearDesc": "Tasks due today or overdue will show up here.",
  "today.doneToday": "Done today",
  "today.currentFunds": "Current funds",
  "today.projectedLeftover": "Projected leftover",
  "today.nextPayday": "Next payday",
  "today.upNext": "Up next",
  "today.suppliesOne": "1 supply needs restock",
  "today.suppliesMany": "{{count}} supplies need restock",
  "today.suppliesStocked": "Supplies look stocked",
  "today.suppliesHint": "Supplies pulse · tap to open Supplies",
  "today.openBudgetA11y": "Open Budget",
  "today.openWorkA11y": "Open Work",
  "today.openSuppliesA11y": "Open Supplies",

  // ---------- Plan ----------
  "plan.title": "Plan",
  "plan.viewTasks": "Tasks",
  "plan.viewCalendar": "Calendar",
  "plan.tabToday": "Today",
  "plan.tabUpcoming": "Upcoming",
  "plan.tabRecurring": "Recurring",
  "plan.emptyFilterDesc": "Try another energy level or show all tasks in this segment.",
  "plan.nothingDueToday": "Nothing due today",
  "plan.nothingDueTodayDesc": "Tasks due today or overdue show up here.",
  "plan.noUpcoming": "No upcoming tasks",
  "plan.noUpcomingDesc": "Tasks with a future due date show up here.",
  "plan.noRecurring": "No recurring tasks yet",
  "plan.noRecurringDesc": "Daily, weekly, and monthly tasks show up here.",
  "plan.backToToday": "Back to today",

  // ---------- Budget ----------
  "budget.title": "Budget",
  "budget.tabFund": "Fund",
  "budget.tabExIn": "ExIn",
  "budget.tabPurchases": "Purchases",
  "budget.upcomingBills": "Upcoming bills",
  "budget.noBills": "No bills yet",
  "budget.noBillsDesc": "Add bills from Quick Create (+) and mark them paid here.",
  "budget.expenseHistory": "Expense history",
  "budget.purchased": "Purchased",
  "budget.planned": "Planned",
  "budget.noExpenseMatch": "No expenses match",
  "budget.noExpenseMatchDesc": "Try a different status, category, or date range.",
  "budget.clearFilters": "Clear filters",
  "budget.noExpenses": "No expenses yet",
  "budget.noExpensesDesc":
    "Expenses, bill payments, and bought purchases show up here — planned ones keep a Planned tag until you mark them purchased.",
  "budget.addExpense": "Add expense",
  "budget.editExpense": "Edit expense",
  "budget.expenseTitle": "Title",
  "budget.expenseAmount": "Amount",
  "budget.expenseStatus": "Status",
  "budget.expenseCategory": "Category",
  "budget.expenseDate": "Date",
  "budget.expenseNote": "Note (optional)",
  "budget.expenseCategoryCustom": "Custom category (optional)",

  // ---------- Feedback ----------
  "feedback.title": "Feedback",
  "feedback.more": "More",
  "feedback.supportInbox": "Support Inbox",
  "feedback.openSupportInboxA11y": "Open Support Inbox",
  "feedback.tabQuick": "Quick feedback",
  "feedback.tabEmail": "Email support",
  "feedback.yourTickets": "Your tickets",
  "feedback.refresh": "Refresh",

  // ---------- Onboarding ----------
  "onboarding.title": "Home Setup",
  "onboarding.languageLabel": "Language",
  "onboarding.languageHint":
    "Pick your language — you can change it any time in Settings → App settings.",
  "onboarding.signInToSaveTitle": "Sign in to save your setup",
  "onboarding.signInToSaveDesc":
    "Home Setup saves to your Keepwell OS account. Sign in or create an account to run the quick setup wizard.",
  "onboarding.signIn": "Sign in",
} as const;

export type TranslationKey = keyof typeof en;
export type TranslationDictionary = Partial<Record<TranslationKey, string>>;
