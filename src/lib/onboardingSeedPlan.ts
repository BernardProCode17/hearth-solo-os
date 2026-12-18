import type {
  EnergyLevel,
  HomeType,
  LaundrySetup,
  PetInfo,
  TaskRecurrence,
} from "@/types/contracts";

/**
 * Pure starter-seed catalog + duplicate-safe diffing for Onboarding (#1).
 *
 * This module has no runtime dependencies (type-only imports) so the seed
 * planning logic can be executed directly for verification.
 */

export interface OnboardingSelection {
  homeType: HomeType;
  laundrySetup: LaundrySetup;
  hasPets: boolean;
  pets: PetInfo[];
}

export interface StarterTaskTemplate {
  title: string;
  notes: string | null;
  energy_level: EnergyLevel;
  recurrence: TaskRecurrence;
  category: string;
  /** Days after the onboarding date the first occurrence is due. */
  dueOffsetDays: number;
}

export interface StarterConsumableTemplate {
  name: string;
  category: string;
  unit: string;
  quantity: number;
  restock_threshold: number;
}

export interface StarterSeedPlan {
  tasks: StarterTaskTemplate[];
  consumables: StarterConsumableTemplate[];
}

/** Row shape for `tasks` inserts (excluding `user_id` / server-managed columns). */
export interface StarterTaskInsertRow {
  title: string;
  notes: string | null;
  energy_level: EnergyLevel;
  recurrence: TaskRecurrence;
  due_date: string;
  due_time: string | null;
  completed: boolean;
  completed_at: string | null;
  category: string | null;
  is_seeded: boolean;
}

/** Row shape for `consumables` inserts (excluding `user_id` / server-managed columns). */
export interface StarterConsumableInsertRow {
  name: string;
  category: string | null;
  quantity: number;
  unit: string | null;
  restock_threshold: number;
  last_restocked_at: string | null;
}

export interface StarterSeedDiff {
  tasks: StarterTaskInsertRow[];
  consumables: StarterConsumableInsertRow[];
}

// ============================================================
// Catalog
// ============================================================

const CORE_TASKS: StarterTaskTemplate[] = [
  {
    title: "Wash dishes",
    notes: null,
    energy_level: "low",
    recurrence: "daily",
    category: "Kitchen",
    dueOffsetDays: 0,
  },
  {
    title: "Wipe kitchen counters",
    notes: null,
    energy_level: "low",
    recurrence: "daily",
    category: "Kitchen",
    dueOffsetDays: 0,
  },
  {
    title: "Take out trash",
    notes: null,
    energy_level: "low",
    recurrence: "weekly",
    category: "Home",
    dueOffsetDays: 2,
  },
  {
    title: "Vacuum or sweep floors",
    notes: null,
    energy_level: "medium",
    recurrence: "weekly",
    category: "Home",
    dueOffsetDays: 3,
  },
  {
    title: "Clean bathroom",
    notes: null,
    energy_level: "high",
    recurrence: "weekly",
    category: "Home",
    dueOffsetDays: 4,
  },
  {
    title: "Change bed sheets",
    notes: null,
    energy_level: "medium",
    recurrence: "weekly",
    category: "Home",
    dueOffsetDays: 5,
  },
];

const SMOKE_ALARM_TASK: StarterTaskTemplate = {
  title: "Test smoke & CO detectors",
  notes: null,
  energy_level: "low",
  recurrence: "monthly",
  category: "Safety",
  dueOffsetDays: 7,
};

const HOME_TYPE_TASKS: Record<HomeType, StarterTaskTemplate[]> = {
  apartment: [
    SMOKE_ALARM_TASK,
    {
      title: "Check balcony & window seals",
      notes: null,
      energy_level: "low",
      recurrence: "monthly",
      category: "Home",
      dueOffsetDays: 14,
    },
  ],
  condo: [
    SMOKE_ALARM_TASK,
    {
      title: "Review strata & condo fees",
      notes: null,
      energy_level: "low",
      recurrence: "monthly",
      category: "Budget",
      dueOffsetDays: 10,
    },
  ],
  house: [
    SMOKE_ALARM_TASK,
    {
      title: "Check yard & exterior",
      notes: null,
      energy_level: "medium",
      recurrence: "monthly",
      category: "Exterior",
      dueOffsetDays: 12,
    },
    {
      title: "Check gutters & roof",
      notes: null,
      energy_level: "high",
      recurrence: "monthly",
      category: "Exterior",
      dueOffsetDays: 21,
    },
  ],
  townhouse: [
    SMOKE_ALARM_TASK,
    {
      title: "Check exterior & shared walls",
      notes: null,
      energy_level: "low",
      recurrence: "monthly",
      category: "Exterior",
      dueOffsetDays: 14,
    },
  ],
  other: [SMOKE_ALARM_TASK],
};

const DO_LAUNDRY_TASK: StarterTaskTemplate = {
  title: "Do laundry",
  notes: null,
  energy_level: "low",
  recurrence: "weekly",
  category: "Laundry",
  dueOffsetDays: 2,
};

const LAUNDRY_TASKS: Record<LaundrySetup, StarterTaskTemplate[]> = {
  in_unit: [
    DO_LAUNDRY_TASK,
    {
      title: "Clean washer lint trap & seal",
      notes: null,
      energy_level: "medium",
      recurrence: "monthly",
      category: "Laundry",
      dueOffsetDays: 9,
    },
    {
      title: "Run washing machine cleaning cycle",
      notes: null,
      energy_level: "medium",
      recurrence: "monthly",
      category: "Laundry",
      dueOffsetDays: 16,
    },
  ],
  in_building: [
    DO_LAUNDRY_TASK,
    {
      title: "Book laundry room slot",
      notes: null,
      energy_level: "low",
      recurrence: "weekly",
      category: "Laundry",
      dueOffsetDays: 3,
    },
  ],
  shared_laundromat: [
    DO_LAUNDRY_TASK,
    {
      title: "Plan laundromat trip",
      notes: null,
      energy_level: "medium",
      recurrence: "weekly",
      category: "Laundry",
      dueOffsetDays: 3,
    },
  ],
  none: [],
};

const CORE_CONSUMABLES: StarterConsumableTemplate[] = [
  { name: "Toilet paper", category: "Bathroom", unit: "roll", quantity: 4, restock_threshold: 2 },
  { name: "Paper towels", category: "Kitchen", unit: "roll", quantity: 2, restock_threshold: 1 },
  { name: "Dish soap", category: "Kitchen", unit: "bottle", quantity: 1, restock_threshold: 1 },
  { name: "Hand soap", category: "Bathroom", unit: "bottle", quantity: 1, restock_threshold: 1 },
  {
    name: "All-purpose cleaner",
    category: "Cleaning",
    unit: "bottle",
    quantity: 1,
    restock_threshold: 1,
  },
];

const LAUNDRY_DETERGENT: StarterConsumableTemplate = {
  name: "Laundry detergent",
  category: "Laundry",
  unit: "bottle",
  quantity: 1,
  restock_threshold: 1,
};

const DRYER_SHEETS: StarterConsumableTemplate = {
  name: "Dryer sheets",
  category: "Laundry",
  unit: "box",
  quantity: 1,
  restock_threshold: 1,
};

const LAUNDRY_QUARTERS: StarterConsumableTemplate = {
  name: "Laundry quarters",
  category: "Laundry",
  unit: "roll",
  quantity: 1,
  restock_threshold: 1,
};

const LAUNDRY_CONSUMABLES: Record<LaundrySetup, StarterConsumableTemplate[]> = {
  in_unit: [LAUNDRY_DETERGENT, DRYER_SHEETS],
  in_building: [LAUNDRY_DETERGENT],
  shared_laundromat: [LAUNDRY_DETERGENT, LAUNDRY_QUARTERS],
  none: [],
};

const PET_BASE_TASKS: StarterTaskTemplate[] = [
  {
    title: "Refresh pet food & water",
    notes: null,
    energy_level: "low",
    recurrence: "daily",
    category: "Pets",
    dueOffsetDays: 0,
  },
  {
    title: "Clean pet bowls & toys",
    notes: null,
    energy_level: "low",
    recurrence: "weekly",
    category: "Pets",
    dueOffsetDays: 4,
  },
];

const CAT_TASKS: StarterTaskTemplate[] = [
  {
    title: "Scoop litter box",
    notes: null,
    energy_level: "low",
    recurrence: "daily",
    category: "Pets",
    dueOffsetDays: 0,
  },
];

const DOG_TASKS: StarterTaskTemplate[] = [
  {
    title: "Walk the dog",
    notes: null,
    energy_level: "medium",
    recurrence: "daily",
    category: "Pets",
    dueOffsetDays: 0,
  },
];

const PET_BASE_CONSUMABLES: StarterConsumableTemplate[] = [
  { name: "Pet food", category: "Pets", unit: "bag", quantity: 1, restock_threshold: 1 },
];

const CAT_CONSUMABLES: StarterConsumableTemplate[] = [
  { name: "Cat litter", category: "Pets", unit: "box", quantity: 1, restock_threshold: 1 },
];

const DOG_CONSUMABLES: StarterConsumableTemplate[] = [
  { name: "Dog waste bags", category: "Pets", unit: "roll", quantity: 1, restock_threshold: 1 },
];

// ============================================================
// Helpers
// ============================================================

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function dedupeBy<T>(items: T[], getKey: (item: T) => string): T[] {
  const seen = new Set<string>();
  const unique: T[] = [];

  for (const item of items) {
    const key = normalizeKey(getKey(item));
    if (key.length === 0 || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }

  return unique;
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function petSpeciesList(pets: PetInfo[]): string[] {
  return pets.map((pet) => normalizeKey(pet.species));
}

function hasSpecies(species: string[], keywords: string[]): boolean {
  return species.some((value) => keywords.some((keyword) => value.includes(keyword)));
}

// ============================================================
// Public API
// ============================================================

/**
 * Build the starter tasks + consumables for an onboarding selection.
 * Every plan is deduplicated by normalized title/name so a single run can
 * never contain duplicates, and re-running is safe when diffed with
 * `computeMissingStarterRows`.
 */
export function buildStarterSeedPlan(selection: OnboardingSelection): StarterSeedPlan {
  const tasks: StarterTaskTemplate[] = [
    ...CORE_TASKS,
    ...HOME_TYPE_TASKS[selection.homeType],
    ...LAUNDRY_TASKS[selection.laundrySetup],
  ];

  const consumables: StarterConsumableTemplate[] = [
    ...CORE_CONSUMABLES,
    ...LAUNDRY_CONSUMABLES[selection.laundrySetup],
  ];

  if (selection.hasPets) {
    tasks.push(...PET_BASE_TASKS);
    consumables.push(...PET_BASE_CONSUMABLES);

    const species = petSpeciesList(selection.pets);
    if (hasSpecies(species, ["cat", "feline", "kitten"])) {
      tasks.push(...CAT_TASKS);
      consumables.push(...CAT_CONSUMABLES);
    }
    if (hasSpecies(species, ["dog", "canine", "puppy"])) {
      tasks.push(...DOG_TASKS);
      consumables.push(...DOG_CONSUMABLES);
    }
  }

  return {
    tasks: dedupeBy(tasks, (task) => task.title),
    consumables: dedupeBy(consumables, (item) => item.name),
  };
}

/**
 * Diff a seed plan against what the user already has, returning only the rows
 * that still need to be inserted. Running this repeatedly against a database
 * that already contains the plan's outputs returns empty arrays (duplicate-seed safe).
 */
export function computeMissingStarterRows(
  plan: StarterSeedPlan,
  existingTaskTitles: Iterable<string>,
  existingConsumableNames: Iterable<string>,
  startDate: Date = new Date(),
): StarterSeedDiff {
  const existingTasks = new Set(Array.from(existingTaskTitles, normalizeKey));
  const existingConsumables = new Set(Array.from(existingConsumableNames, normalizeKey));

  const tasks: StarterTaskInsertRow[] = plan.tasks
    .filter((task) => !existingTasks.has(normalizeKey(task.title)))
    .map((task) => ({
      title: task.title,
      notes: task.notes,
      energy_level: task.energy_level,
      recurrence: task.recurrence,
      due_date: formatLocalDate(addDays(startDate, task.dueOffsetDays)),
      due_time: null,
      completed: false,
      completed_at: null,
      category: task.category,
      is_seeded: true,
    }));

  const consumables: StarterConsumableInsertRow[] = plan.consumables
    .filter((item) => !existingConsumables.has(normalizeKey(item.name)))
    .map((item) => ({
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      unit: item.unit,
      restock_threshold: item.restock_threshold,
      last_restocked_at: null,
    }));

  return { tasks, consumables };
}
