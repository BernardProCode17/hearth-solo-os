import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { PlanCalendarView } from "@/components/plan/PlanCalendarView";
import { PlanTasksView } from "@/components/plan/PlanTasksView";
import { ScreenHeader, SegmentedControl } from "@/components/ui";
import { setActivePlanView, type ActivePlanView } from "@/lib/planViewStore";

type PlanView = ActivePlanView;

const VIEW_OPTIONS: { value: PlanView; label: string }[] = [
  { value: "tasks", label: "Tasks" },
  { value: "calendar", label: "Calendar" },
];

/** Plan tab: Tasks View (#7) and Calendar View (#8) behind a segmented switcher. */
export default function PlanScreen() {
  const [view, setView] = useState<PlanView>("tasks");

  /** v1.7.0: Global Search jumps here with `?view=calendar|tasks` (and `date`). */
  const params = useLocalSearchParams<{ view?: string }>();
  const viewParam = Array.isArray(params.view) ? params.view[0] : params.view;
  useEffect(() => {
    const next = (viewParam ?? "").trim().toLowerCase();
    if (next !== "tasks" && next !== "calendar") return;
    setActivePlanView(next);
    setView(next);
    router.setParams({ view: "" });
  }, [viewParam]);

  useEffect(() => {
    setActivePlanView(view);
  }, [view]);

  const handleChangeView = (nextView: PlanView) => {
    setActivePlanView(nextView);
    setView(nextView);
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="Plan" />
      <View className="px-4 pt-4">
        <SegmentedControl options={VIEW_OPTIONS} value={view} onChange={handleChangeView} />
      </View>
      {view === "tasks" ? <PlanTasksView /> : <PlanCalendarView />}
    </View>
  );
}
