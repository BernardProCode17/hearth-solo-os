import type { TranslationDictionary } from "./en";

/**
 * Français (v1.11.0) — Canadian/French-friendly phrasing. Any key left out
 * falls back to English at runtime (`translate` reads `en` first).
 */
export const fr: TranslationDictionary = {
  // ---------- common ----------
  "common.back": "Retour",
  "common.save": "Enregistrer",
  "common.saveChanges": "Enregistrer les modifications",
  "common.cancel": "Annuler",
  "common.close": "Fermer",
  "common.retry": "Réessayer",
  "common.tryAgain": "Réessayer",
  "common.refresh": "Actualiser",
  "common.edit": "Modifier",
  "common.delete": "Supprimer",
  "common.add": "Ajouter",
  "common.next": "Suivant",
  "common.done": "Terminé",
  "common.showAll": "Tout afficher",
  "common.notSet": "Non défini",
  "common.filter": "Filtrer",

  // ---------- bottom tabs ----------
  "tabs.today": "Aujourd'hui",
  "tabs.plan": "Planifier",
  "tabs.budget": "Budget",
  "tabs.more": "Plus",
  "tabs.quickCreate": "Création rapide",
  "tabs.quickCreateA11y": "Création rapide",

  // ---------- app shell ----------
  "shell.checkErrorTitle": "Impossible de vérifier votre configuration",
  "shell.checkErrorDescription":
    "Nous n'avons pas pu joindre votre compte Keepwell OS. Vérifiez votre connexion et réessayez.",

  // ---------- Settings ----------
  "settings.title": "Réglages",
  "settings.profileFallbackName": "Votre profil",
  "settings.profileFallbackEmail": "Ajoutez vos coordonnées",
  "settings.openProfileA11y": "Ouvrir le profil",
  "settings.appSettings": "Réglages de l'application",
  "settings.account": "Compte",
  "settings.replayOnboarding": "Refaire la configuration",
  "settings.replayOnboardingDesc": "Reparcourir la configuration initiale.",
  "settings.languageTitle": "Langue",
  "settings.languageDesc":
    "S'applique immédiatement aux menus, en-têtes et boutons. Ce qui n'est pas encore traduit reste en anglais.",
  "settings.languageNativeNote":
    "Chaque langue est affichée dans sa propre langue pour que vous trouviez toujours la vôtre.",
  "settings.languageUpdated": "Langue mise à jour.",
  "language.pausedNote":
    "D'autres langues arrivent bientôt — l'anglais est la seule langue disponible pour le moment.",
  "settings.themeTitle": "Thème clair",
  "settings.themeDesc":
    "Trois thèmes clairs plus doux — chacun ajuste le fond, les cartes, les bordures et l'accent pour que le changement soit visible avant de toucher. S'applique immédiatement et suit votre compte.",
  "settings.themeApplied": "Thème appliqué.",
  "settings.appVersion": "Version de l'application",
  "settings.vaultLockTitle": "Verrou Coffre et pièces d'identité",
  "settings.vaultLockDesc":
    "Demandez un NIP — ou la biométrie si votre appareil le permet — avant d'afficher les documents du Coffre et les pièces d'identité. Fonctionne sur cet appareil seulement; la déconnexion désactive le verrou.",
  "settings.vaultLockSignIn": "Connectez-vous pour configurer le verrou.",

  // ---------- Profile ----------
  "profile.title": "Profil",
  "profile.saving": "Enregistrement…",
  "profile.sectionContact": "Photo et coordonnées",
  "profile.sectionAddress": "Adresse",
  "profile.sectionTax": "Taxes",
  "profile.sectionEmergency": "Contact d'urgence",
  "profile.sectionPets": "Soins des animaux",
  "profile.sectionVehicles": "Véhicules et transport",
  "profile.fullName": "Nom complet",
  "profile.preferredName": "Prénom d'affichage (facultatif)",
  "profile.email": "Courriel",
  "profile.phone": "Téléphone",
  "profile.street": "Rue",
  "profile.unit": "Unité (facultatif)",
  "profile.city": "Ville",
  "profile.country": "Pays",
  "profile.postalCode": "Code postal",
  "profile.province": "Province ou territoire",
  "profile.regionPreset": "État ou région",
  "profile.regionFree": "Région ou État",
  "profile.selectCountry": "Choisissez votre pays",
  "profile.selectProvince": "Choisissez une province ou un territoire",
  "profile.selectRegion": "Choisissez un État ou une région",
  "profile.signInToEdit": "Connectez-vous pour modifier votre profil.",

  // ---------- Tax ----------
  "tax.modeTitle": "Mode de taxe",
  "tax.modeExclusive": "Taxes en sus",
  "tax.modeInclusive": "Taxes incluses",
  "tax.modeExclusiveDesc": "La taxe s'ajoute au prix à la caisse.",
  "tax.modeInclusiveDesc":
    "Les prix affichés incluent déjà la taxe — la portion de taxe est extraite, jamais ajoutée deux fois.",
  "tax.defaultHint": "Par défaut pour {{country}} : {{mode}}.",
  "tax.countryChangeHint":
    "Changer de pays met à jour la région et le mode de taxe selon les valeurs par défaut du pays et efface un taux personnalisé.",
  "tax.presetTitle": "Taxe active",
  "tax.presetDesc":
    "Détectée selon votre pays et votre région — met à jour les achats, Rev/Dép et les estimations de Travail.",
  "tax.customRateLabel": "Taux de taxe personnalisé % (facultatif)",
  "tax.customRatePlaceholder": "p. ex. 12 ou 14.975 - vide = préréglage",
  "tax.advanced": "Avancé",
  "tax.usLocalNote":
    "Les préréglages américains utilisent le taux de base de l'État — entrez votre taux local combiné ci-dessus au besoin.",
  "tax.chooseRegionOrCustom": "Choisissez une région ou un taux personnalisé",
  "tax.pricesInclude": "prix taxes incluses",
  "tax.pricesExclude": "taxe ajoutée à la caisse",
  "tax.includedLine": "Incl. {{tax}} de taxe ({{rate}} %) · Sous-total {{subtotal}}",
  "tax.includedShort": "Incl. {{tax}} de taxe ({{rate}} %)",
  "tax.overrideTitle": "Taux rapides",
  "tax.clearOverride": "Utiliser le taux de la région",

  // ---------- Today ----------
  "today.focus": "Priorités du jour",
  "today.taskCount": "{{count}} tâche",
  "today.tasksCount": "{{count}} tâches",
  "today.emptyFilterTitle": "Aucune tâche pour ce niveau d'énergie",
  "today.emptyFilterDesc":
    "Essayez un autre niveau d'énergie ou affichez tout ce qui est dû aujourd'hui.",
  "today.allClear": "Tout est fait pour aujourd'hui",
  "today.allClearDesc": "Les tâches dues aujourd'hui ou en retard apparaîtront ici.",
  "today.doneToday": "Terminées aujourd'hui",
  "today.currentFunds": "Fonds actuels",
  "today.projectedLeftover": "Reste prévu",
  "today.nextPayday": "Prochaine paie",
  "today.upNext": "À venir",
  "today.suppliesOne": "1 fourniture à réapprovisionner",
  "today.suppliesMany": "{{count}} fournitures à réapprovisionner",
  "today.suppliesStocked": "Les fournitures semblent en stock",
  "today.suppliesHint": "Aperçu des fournitures · touchez pour ouvrir",
  "today.openBudgetA11y": "Ouvrir le budget",
  "today.openWorkA11y": "Ouvrir le travail",
  "today.openSuppliesA11y": "Ouvrir les fournitures",

  // ---------- Plan ----------
  "plan.title": "Planifier",
  "plan.viewTasks": "Tâches",
  "plan.viewCalendar": "Calendrier",
  "plan.tabToday": "Aujourd'hui",
  "plan.tabUpcoming": "À venir",
  "plan.tabRecurring": "Récurrentes",
  "plan.emptyFilterDesc":
    "Essayez un autre niveau d'énergie ou affichez toutes les tâches de cette section.",
  "plan.nothingDueToday": "Rien de prévu aujourd'hui",
  "plan.nothingDueTodayDesc": "Les tâches dues aujourd'hui ou en retard apparaîtront ici.",
  "plan.noUpcoming": "Aucune tâche à venir",
  "plan.noUpcomingDesc": "Les tâches avec une date future apparaîtront ici.",
  "plan.noRecurring": "Aucune tâche récurrente",
  "plan.noRecurringDesc":
    "Les tâches quotidiennes, hebdomadaires et mensuelles apparaissent ici.",
  "plan.backToToday": "Retour à aujourd'hui",

  // ---------- Budget ----------
  "budget.title": "Budget",
  "budget.tabFund": "Fonds",
  "budget.tabExIn": "Rev/Dép",
  "budget.tabPurchases": "Achats",
  "budget.upcomingBills": "Factures à venir",
  "budget.noBills": "Aucune facture",
  "budget.noBillsDesc":
    "Ajoutez des factures via Création rapide (+) et marquez-les payées ici.",
  "budget.expenseHistory": "Historique des dépenses",
  "budget.purchased": "Payées",
  "budget.planned": "Prévues",
  "budget.noExpenseMatch": "Aucune dépense ne correspond",
  "budget.noExpenseMatchDesc":
    "Essayez un autre statut, une autre catégorie ou une autre période.",
  "budget.clearFilters": "Effacer les filtres",
  "budget.noExpenses": "Aucune dépense",
  "budget.noExpensesDesc":
    "Les dépenses, paiements de factures et achats effectués apparaissent ici — les dépenses prévues gardent l'étiquette Prévue jusqu'à leur paiement.",
  "budget.addExpense": "Ajouter une dépense",
  "budget.editExpense": "Modifier la dépense",
  "budget.expenseTitle": "Titre",
  "budget.expenseAmount": "Montant",
  "budget.expenseStatus": "Statut",
  "budget.expenseCategory": "Catégorie",
  "budget.expenseDate": "Date",
  "budget.expenseNote": "Note (facultatif)",
  "budget.expenseCategoryCustom": "Catégorie personnalisée (facultatif)",

  // ---------- Feedback ----------
  "feedback.title": "Commentaires",
  "feedback.more": "Plus",
  "feedback.supportInbox": "Boîte de soutien",
  "feedback.openSupportInboxA11y": "Ouvrir la boîte de soutien",
  "feedback.tabQuick": "Commentaire rapide",
  "feedback.tabEmail": "Écrire au soutien",
  "feedback.yourTickets": "Vos billets",
  "feedback.refresh": "Actualiser",

  // ---------- Onboarding ----------
  "onboarding.title": "Configuration initiale",
  "onboarding.languageLabel": "Langue",
  "onboarding.languageHint":
    "Choisissez votre langue — vous pourrez la changer dans Réglages → Réglages de l'application.",
  "onboarding.signInToSaveTitle": "Connectez-vous pour enregistrer votre configuration",
  "onboarding.signInToSaveDesc":
    "La configuration initiale est enregistrée dans votre compte Keepwell OS. Connectez-vous ou créez un compte pour lancer l'assistant.",
  "onboarding.signIn": "Se connecter",
};
