import type { TranslationDictionary } from "./en";

/**
 * Deutsch (v1.11.0). Any key left out falls back to English at runtime
 * (`translate` reads `en` first).
 */
export const de: TranslationDictionary = {
  // ---------- common ----------
  "common.back": "Zurück",
  "common.save": "Speichern",
  "common.saveChanges": "Änderungen speichern",
  "common.cancel": "Abbrechen",
  "common.close": "Schließen",
  "common.retry": "Erneut versuchen",
  "common.tryAgain": "Erneut versuchen",
  "common.refresh": "Aktualisieren",
  "common.edit": "Bearbeiten",
  "common.delete": "Löschen",
  "common.add": "Hinzufügen",
  "common.next": "Weiter",
  "common.done": "Fertig",
  "common.showAll": "Alle anzeigen",
  "common.notSet": "Nicht festgelegt",
  "common.filter": "Filtern",

  // ---------- bottom tabs ----------
  "tabs.today": "Heute",
  "tabs.plan": "Plan",
  "tabs.budget": "Budget",
  "tabs.more": "Mehr",
  "tabs.quickCreate": "Schnell erstellen",
  "tabs.quickCreateA11y": "Schnell erstellen",

  // ---------- app shell ----------
  "shell.checkErrorTitle": "Einrichtung konnte nicht geprüft werden",
  "shell.checkErrorDescription":
    "Wir konnten dein Keepwell OS-Konto nicht erreichen. Prüfe deine Verbindung und versuche es erneut.",

  // ---------- Settings ----------
  "settings.title": "Einstellungen",
  "settings.profileFallbackName": "Dein Profil",
  "settings.profileFallbackEmail": "Kontaktdaten hinzufügen",
  "settings.openProfileA11y": "Profil öffnen",
  "settings.appSettings": "App-Einstellungen",
  "settings.account": "Konto",
  "settings.replayOnboarding": "Einrichtung erneut durchlaufen",
  "settings.replayOnboardingDesc": "Die Ersteinrichtung noch einmal ansehen.",
  "settings.languageTitle": "Sprache",
  "settings.languageDesc":
    "Gilt sofort für Menüs, Überschriften und Schaltflächen. Noch nicht übersetzte Inhalte bleiben auf Englisch.",
  "settings.languageNativeNote":
    "Jede Sprache wird in ihrer eigenen Sprache angezeigt, damit du deine immer findest.",
  "settings.languageUpdated": "Sprache aktualisiert.",
  "language.pausedNote":
    "Weitere Sprachen sind unterwegs — derzeit ist nur Englisch verfügbar.",
  "settings.themeTitle": "Hellmodus-Design",
  "settings.themeDesc":
    "Drei ruhigere helle Designs — jedes verändert Hintergrund, Karten, Rahmen und Akzent, sodass der Wechsel vor dem Tippen sichtbar ist. Gilt sofort und folgt deinem Konto.",
  "settings.themeApplied": "Design angewendet.",
  "settings.appVersion": "App-Version",
  "settings.vaultLockTitle": "Tresor- & Ausweissperre",
  "settings.vaultLockDesc":
    "PIN — oder Biometrie, wenn dein Gerät sie unterstützt — abfragen, bevor Tresordokumente und Ausweise angezeigt werden. Gilt nur auf diesem Gerät; Abmelden deaktiviert die Sperre.",
  "settings.vaultLockSignIn": "Melde dich an, um die Sperre einzurichten.",

  // ---------- Profile ----------
  "profile.title": "Profil",
  "profile.saving": "Speichern…",
  "profile.sectionContact": "Foto & Kontaktdaten",
  "profile.sectionAddress": "Adresse",
  "profile.sectionTax": "Steuern",
  "profile.sectionEmergency": "Notfallkontakt",
  "profile.sectionPets": "Tierpflege",
  "profile.sectionVehicles": "Fahrzeuge & Verkehr",
  "profile.fullName": "Vollständiger Name",
  "profile.preferredName": "Anzeigename (optional)",
  "profile.email": "E-Mail",
  "profile.phone": "Telefon",
  "profile.street": "Straße",
  "profile.unit": "Wohnung (optional)",
  "profile.city": "Stadt",
  "profile.country": "Land",
  "profile.postalCode": "Postleitzahl",
  "profile.province": "Provinz / Territorium",
  "profile.regionPreset": "Bundesland / Region",
  "profile.regionFree": "Region / Bundesland",
  "profile.selectCountry": "Land auswählen",
  "profile.selectProvince": "Provinz oder Territorium auswählen",
  "profile.selectRegion": "Bundesland oder Region auswählen",
  "profile.signInToEdit": "Melde dich an, um dein Profil zu bearbeiten.",

  // ---------- Tax ----------
  "tax.modeTitle": "Steuermodus",
  "tax.modeExclusive": "Steuer-exklusiv",
  "tax.modeInclusive": "Steuer-inklusiv",
  "tax.modeExclusiveDesc": "Die Steuer wird an der Kasse zum Preis hinzugerechnet.",
  "tax.modeInclusiveDesc":
    "Die Preise enthalten bereits Steuer — der Steueranteil wird herausgerechnet, nie doppelt berechnet.",
  "tax.defaultHint": "Standard für {{country}}: {{mode}}.",
  "tax.countryChangeHint":
    "Ein Länderwechsel setzt Region und Steuermodus auf die Standardwerte des Landes und löscht einen eigenen Steuersatz.",
  "tax.presetTitle": "Aktive Steuervorlage",
  "tax.presetDesc":
    "Aus Land und Region erkannt — aktualisiert Einkäufe, Ein/Aus und Arbeits-Schätzungen.",
  "tax.customRateLabel": "Eigener Steuersatz % (optional)",
  "tax.customRatePlaceholder": "z. B. 12 oder 14.975 - leer = Vorlage",
  "tax.advanced": "Erweitert",
  "tax.usLocalNote":
    "US-Vorlagen nutzen den Basis-Steuersatz des Bundesstaats — gib oben deinen kombinierten lokalen Satz ein, falls nötig.",
  "tax.chooseRegionOrCustom": "Region wählen oder eigenen Satz festlegen",
  "tax.pricesInclude": "Preise inkl. Steuer",
  "tax.pricesExclude": "Steuer an der Kasse",
  "tax.includedLine": "Inkl. {{tax}} Steuer ({{rate}} %) · Zwischensumme {{subtotal}}",
  "tax.includedShort": "Inkl. {{tax}} Steuer ({{rate}} %)",
  "tax.overrideTitle": "Schnelle Steuersätze",
  "tax.clearOverride": "Regionssatz verwenden",

  // ---------- Today ----------
  "today.focus": "Heute im Fokus",
  "today.taskCount": "{{count}} Aufgabe",
  "today.tasksCount": "{{count}} Aufgaben",
  "today.emptyFilterTitle": "Keine Aufgaben für diesen Energiefilter",
  "today.emptyFilterDesc":
    "Wähle eine andere Energie oder zeige alles, was heute fällig ist.",
  "today.allClear": "Heute alles erledigt",
  "today.allClearDesc": "Fällige oder überfällige Aufgaben erscheinen hier.",
  "today.doneToday": "Heute erledigt",
  "today.currentFunds": "Aktuelle Mittel",
  "today.projectedLeftover": "Voraussichtlicher Rest",
  "today.nextPayday": "Nächster Zahltag",
  "today.upNext": "Demnächst",
  "today.suppliesOne": "1 Vorrat muss aufgefüllt werden",
  "today.suppliesMany": "{{count}} Vorräte müssen aufgefüllt werden",
  "today.suppliesStocked": "Vorräte sind gut bestückt",
  "today.suppliesHint": "Vorratsübersicht · tippen zum Öffnen",
  "today.openBudgetA11y": "Budget öffnen",
  "today.openWorkA11y": "Arbeit öffnen",
  "today.openSuppliesA11y": "Vorräte öffnen",

  // ---------- Plan ----------
  "plan.title": "Plan",
  "plan.viewTasks": "Aufgaben",
  "plan.viewCalendar": "Kalender",
  "plan.tabToday": "Heute",
  "plan.tabUpcoming": "Demnächst",
  "plan.tabRecurring": "Wiederkehrend",
  "plan.emptyFilterDesc":
    "Wähle eine andere Energie oder zeige alle Aufgaben in diesem Bereich.",
  "plan.nothingDueToday": "Heute nichts fällig",
  "plan.nothingDueTodayDesc": "Fällige oder überfällige Aufgaben erscheinen hier.",
  "plan.noUpcoming": "Keine anstehenden Aufgaben",
  "plan.noUpcomingDesc": "Aufgaben mit einem künftigen Datum erscheinen hier.",
  "plan.noRecurring": "Noch keine wiederkehrenden Aufgaben",
  "plan.noRecurringDesc":
    "Täglich, wöchentlich und monatlich wiederkehrende Aufgaben erscheinen hier.",
  "plan.backToToday": "Zurück zu heute",

  // ---------- Budget ----------
  "budget.title": "Budget",
  "budget.tabFund": "Mittel",
  "budget.tabExIn": "Ein/Aus",
  "budget.tabPurchases": "Einkäufe",
  "budget.upcomingBills": "Anstehende Rechnungen",
  "budget.noBills": "Noch keine Rechnungen",
  "budget.noBillsDesc":
    "Füge Rechnungen über Schnell erstellen (+) hinzu und markiere sie hier als bezahlt.",
  "budget.expenseHistory": "Ausgabenverlauf",
  "budget.purchased": "Bezahlt",
  "budget.planned": "Geplant",
  "budget.noExpenseMatch": "Keine Ausgaben passen",
  "budget.noExpenseMatchDesc":
    "Versuche einen anderen Status, eine andere Kategorie oder einen anderen Zeitraum.",
  "budget.clearFilters": "Filter zurücksetzen",
  "budget.noExpenses": "Noch keine Ausgaben",
  "budget.noExpensesDesc":
    "Ausgaben, Rechnungszahlungen und gekaufte Einkäufe erscheinen hier — geplante behalten das Etikett Geplant, bis du sie als bezahlt markierst.",
  "budget.addExpense": "Ausgabe hinzufügen",
  "budget.editExpense": "Ausgabe bearbeiten",
  "budget.expenseTitle": "Titel",
  "budget.expenseAmount": "Betrag",
  "budget.expenseStatus": "Status",
  "budget.expenseCategory": "Kategorie",
  "budget.expenseDate": "Datum",
  "budget.expenseNote": "Notiz (optional)",
  "budget.expenseCategoryCustom": "Eigene Kategorie (optional)",

  // ---------- Feedback ----------
  "feedback.title": "Feedback",
  "feedback.more": "Mehr",
  "feedback.supportInbox": "Support-Posteingang",
  "feedback.openSupportInboxA11y": "Support-Posteingang öffnen",
  "feedback.tabQuick": "Kurzes Feedback",
  "feedback.tabEmail": "Support schreiben",
  "feedback.yourTickets": "Deine Tickets",
  "feedback.refresh": "Aktualisieren",

  // ---------- Onboarding ----------
  "onboarding.title": "Ersteinrichtung",
  "onboarding.languageLabel": "Sprache",
  "onboarding.languageHint":
    "Wähle deine Sprache — du kannst sie jederzeit unter Einstellungen → App-Einstellungen ändern.",
  "onboarding.signInToSaveTitle":
    "Melde dich an, um deine Einrichtung zu speichern",
  "onboarding.signInToSaveDesc":
    "Die Ersteinrichtung wird in deinem Keepwell OS-Konto gespeichert. Melde dich an oder erstelle ein Konto, um den Assistenten zu starten.",
  "onboarding.signIn": "Anmelden",
};
