import { useState } from "react";
import { View } from "react-native";

import { PlanCalendarView } from "@/components/plan/PlanCalendarView";
import { PlanTasksView } from "@/components/plan/PlanTasksView";
import { ScreenHeader, SegmentedControl } from "@/components/ui";

type PlanView = "tasks" | "calendar";

const VIEW_OPTIONS: { value: PlanView; label: string }[] = [
  { value: "tasks", label: "Tasks" },
  { value: "calendar", label: "Calendar" },
];

/** Plan tab: Tasks View (#7) and Calendar View (#8) behind a segmented switcher. */
export default function PlanScreen() {
  const [view, setView] = useState<PlanView>("tasks");

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="Plan" />
      <View className="px-4 pt-4">
        <SegmentedControl options={VIEW_OPTIONS} value={view} onChange={setView} />
      </View>
      {view === "tasks" ? <PlanTasksView /> : <PlanCalendarView />}
    </View>
  );
}
