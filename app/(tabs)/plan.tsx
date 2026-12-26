import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { PlanCalendarView } from "@/components/plan/PlanCalendarView";
import { PlanTasksView } from "@/components/plan/PlanTasksView";
import { ScreenHeader, SegmentedControl } from "@/components/ui";
import { useI18n } from "@/context/LanguageContext";
import { setActivePlanView, type ActivePlanView } from "@/lib/planViewStore";

type PlanView = ActivePlanView;

/** Plan tab: Tasks View (#7) and Calendar View (#8) behind a segmented switcher. */
export default function PlanScreen() {
  const { t } = useI18n();
  const [view, setView] = useState<PlanView>("tasks");
  const viewOptions: { value: PlanView; label: string }[] = [
    { value: "tasks", label: t("plan.viewTasks") },
    { value: "calendar", label: t("plan.viewCalendar") },
  ];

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
      <ScreenHeader title={t("plan.title")} />
      <View className="px-4 pt-4">
        <SegmentedControl options={viewOptions} value={view} onChange={handleChangeView} />
      </View>
      {view === "tasks" ? <PlanTasksView /> : <PlanCalendarView />}
    </View>
  );
}
