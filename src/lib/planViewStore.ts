export type ActivePlanView = "tasks" | "calendar";

let activePlanView: ActivePlanView = "tasks";

/**
 * Module-level store so Quick Create can read the active Plan subview
 * (Tasks vs Calendar) at the moment the + button is tapped. Updated by
 * `app/(tabs)/plan.tsx`.
 */
export function setActivePlanView(view: ActivePlanView): void {
  activePlanView = view;
}

export function getActivePlanView(): ActivePlanView {
  return activePlanView;
}
