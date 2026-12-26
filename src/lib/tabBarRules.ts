/**
 * Pure bottom menu bar customization rules (v1.12.0).
 *
 * Today, the center + (Quick Create) and More are always pinned so nobody can
 * lock themselves out of the app. The two remaining tab slots are chosen from
 * the key sections below (default: Plan and Budget) and stored as a
 * device-local preference (`keepwell:tabbar:v1`) - no DB migration needed.
 */

export const TAB_BAR_SLOT_COUNT = 2;

export const TAB_BAR_OPTION_KEYS = [
  "plan",
  "budget",
  "supplies",
  "work",
  "notes",
  "vehicles",
  "contacts",
  "maintenance",
] as const;

export type TabBarOptionKey = (typeof TAB_BAR_OPTION_KEYS)[number];

export type TabBarRoute =
  | "/plan"
  | "/budget"
  | "/supplies"
  | "/work"
  | "/notes"
  | "/vehicles"
  | "/contacts"
  | "/maintenance";

/** One selectable section for a bottom-menu slot. */
export interface TabBarOption {
  key: TabBarOptionKey;
  label: string;
  /** Section route opened when the tab is tapped. */
  route: TabBarRoute;
  /** Route file name inside `app/(tabs)` that backs this slot. */
  screen: string;
  /** Ionicons pair (focused / unfocused). */
  icon: string;
  iconOutline: string;
  /** True when the tab launches the full-screen root-stack section (see the tabs layout). */
  opensFullScreen: boolean;
}

export const TAB_BAR_OPTIONS: readonly TabBarOption[] = [
  {
    key: "plan",
    label: "Plan",
    route: "/plan",
    screen: "plan",
    icon: "calendar",
    iconOutline: "calendar-outline",
    opensFullScreen: false,
  },
  {
    key: "budget",
    label: "Budget",
    route: "/budget",
    screen: "budget",
    icon: "wallet",
    iconOutline: "wallet-outline",
    opensFullScreen: false,
  },
  {
    key: "supplies",
    label: "Supplies",
    route: "/supplies",
    screen: "supplies-tab",
    icon: "cube",
    iconOutline: "cube-outline",
    opensFullScreen: true,
  },
  {
    key: "work",
    label: "Work",
    route: "/work",
    screen: "work-tab",
    icon: "briefcase",
    iconOutline: "briefcase-outline",
    opensFullScreen: true,
  },
  {
    key: "notes",
    label: "Notes",
    route: "/notes",
    screen: "notes-tab",
    icon: "document-text",
    iconOutline: "document-text-outline",
    opensFullScreen: true,
  },
  {
    key: "vehicles",
    label: "Vehicles",
    route: "/vehicles",
    screen: "vehicles-tab",
    icon: "car",
    iconOutline: "car-outline",
    opensFullScreen: true,
  },
  {
    key: "contacts",
    label: "Contacts",
    route: "/contacts",
    screen: "contacts-tab",
    icon: "people",
    iconOutline: "people-outline",
    opensFullScreen: true,
  },
  {
    key: "maintenance",
    label: "Maintenance",
    route: "/maintenance",
    screen: "maintenance-tab",
    icon: "construct",
    iconOutline: "construct-outline",
    opensFullScreen: true,
  },
];

/** The two chosen slot keys, in bar order (left slot, right slot). */
export type TabBarSlots = [TabBarOptionKey, TabBarOptionKey];

export const DEFAULT_TAB_BAR_SLOTS: TabBarSlots = ["plan", "budget"];

/** AsyncStorage key for the device bottom-menu preference. */
export const TAB_BAR_STORAGE_KEY = "keepwell:tabbar:v1";

export function isTabBarOptionKey(value: unknown): value is TabBarOptionKey {
  return typeof value === "string" && (TAB_BAR_OPTION_KEYS as readonly string[]).includes(value);
}

export function getTabBarOption(key: TabBarOptionKey): TabBarOption {
  return TAB_BAR_OPTIONS.find((option) => option.key === key) ?? TAB_BAR_OPTIONS[0]!;
}

/**
 * Parse / repair a stored or partial value (JSON string, array, anything) into
 * exactly two unique valid slot keys, falling back to the Plan + Budget default.
 */
export function normalizeTabBarSlots(input: unknown): TabBarSlots {
  let candidate: unknown[] = [];
  if (Array.isArray(input)) {
    candidate = input;
  } else if (typeof input === "string" && input.trim().length > 0) {
    try {
      const parsed = JSON.parse(input) as unknown;
      if (Array.isArray(parsed)) candidate = parsed;
    } catch {
      candidate = [];
    }
  }
  const picked: TabBarOptionKey[] = [];
  for (const value of candidate) {
    if (isTabBarOptionKey(value) && !picked.includes(value)) picked.push(value);
  }
  for (const fallback of DEFAULT_TAB_BAR_SLOTS) {
    if (picked.length >= TAB_BAR_SLOT_COUNT) break;
    if (!picked.includes(fallback)) picked.push(fallback);
  }
  for (const key of TAB_BAR_OPTION_KEYS) {
    if (picked.length >= TAB_BAR_SLOT_COUNT) break;
    if (!picked.includes(key)) picked.push(key);
  }
  return [picked[0] ?? DEFAULT_TAB_BAR_SLOTS[0], picked[1] ?? DEFAULT_TAB_BAR_SLOTS[1]];
}

/** Choose a section for one slot; picking the other slot's section swaps the two. */
export function setTabBarSlot(slots: TabBarSlots, index: 0 | 1, key: TabBarOptionKey): TabBarSlots {
  const next: TabBarSlots = [slots[0], slots[1]];
  if (next[index] === key) return next;
  const other: 0 | 1 = index === 0 ? 1 : 0;
  if (next[other] === key) next[other] = next[index];
  next[index] = key;
  return next;
}

/** The options that are NOT in a visible slot (declared with `href: null` in the tabs layout). */
export function getHiddenTabBarOptions(slots: TabBarSlots): TabBarOption[] {
  return TAB_BAR_OPTIONS.filter((option) => !slots.includes(option.key));
}

export function serializeTabBarSlots(slots: TabBarSlots): string {
  return JSON.stringify([slots[0], slots[1]]);
}