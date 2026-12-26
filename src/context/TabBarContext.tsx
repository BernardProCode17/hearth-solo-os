import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  DEFAULT_TAB_BAR_SLOTS,
  TAB_BAR_STORAGE_KEY,
  getTabBarOption,
  normalizeTabBarSlots,
  serializeTabBarSlots,
  setTabBarSlot,
  type TabBarOption,
  type TabBarOptionKey,
  type TabBarSlots,
} from "@/lib/tabBarRules";

/**
 * Bottom menu bar provider (v1.12.0).
 *
 * Today, the center + (Quick Create) and More are always pinned; the two
 * remaining tab slots are picked in Settings -> App settings and stored as a
 * device preference in AsyncStorage (`keepwell:tabbar:v1`), so they load
 * before sign-in and apply live to the bottom tab bar. Until the stored value
 * is read the bar shows the default Plan + Budget slots.
 */

export interface TabBarContextValue {
  /** Chosen slot keys in bar order (left slot, right slot). */
  slots: TabBarSlots;
  /** Slot option objects in bar order. */
  slotOptions: [TabBarOption, TabBarOption];
  /** True once the AsyncStorage preference has been read. */
  hydrated: boolean;
  /** Choose a section for one slot (picking the other slot's section swaps them). */
  setSlot: (index: 0 | 1, key: TabBarOptionKey) => void;
  /** Restore the default Plan + Budget slots. */
  resetSlots: () => void;
}

const TabBarContext = createContext<TabBarContextValue | undefined>(undefined);

export function TabBarProvider({ children }: { children: ReactNode }) {
  const [slots, setSlots] = useState<TabBarSlots>(DEFAULT_TAB_BAR_SLOTS);
  const [hydrated, setHydrated] = useState(false);
  const slotsRef = useRef<TabBarSlots>(DEFAULT_TAB_BAR_SLOTS);
  slotsRef.current = slots;

  // Load the saved device preference once on mount.
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(TAB_BAR_STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        setSlots(normalizeTabBarSlots(raw));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback((next: TabBarSlots) => {
    void AsyncStorage.setItem(TAB_BAR_STORAGE_KEY, serializeTabBarSlots(next)).catch(
      () => undefined,
    );
  }, []);

  const setSlot = useCallback(
    (index: 0 | 1, key: TabBarOptionKey) => {
      const current = slotsRef.current;
      const next = setTabBarSlot(current, index, key);
      if (next[0] === current[0] && next[1] === current[1]) return;
      slotsRef.current = next;
      setSlots(next);
      persist(next);
    },
    [persist],
  );

  const resetSlots = useCallback(() => {
    slotsRef.current = DEFAULT_TAB_BAR_SLOTS;
    setSlots(DEFAULT_TAB_BAR_SLOTS);
    persist(DEFAULT_TAB_BAR_SLOTS);
  }, [persist]);

  const value = useMemo<TabBarContextValue>(
    () => ({
      slots,
      slotOptions: [getTabBarOption(slots[0]), getTabBarOption(slots[1])],
      hydrated,
      setSlot,
      resetSlots,
    }),
    [slots, hydrated, setSlot, resetSlots],
  );

  return <TabBarContext.Provider value={value}>{children}</TabBarContext.Provider>;
}

export function useTabBar(): TabBarContextValue {
  const context = useContext(TabBarContext);
  if (!context) {
    throw new Error("useTabBar must be used inside a TabBarProvider.");
  }
  return context;
}