import type { QuickFormProps } from "@/components/quick-create/FormControls";
import { TaskFormBody } from "@/components/tasks/TaskFormModal";

/**
 * Quick Create → New Task (v1.8.1): renders the shared Task form body (title,
 * priority, category, due date + time, recurrence, notes, per-item reminders)
 * so creating here matches the Edit Task modal.
 */
export function TaskQuickForm({ onSaved }: QuickFormProps) {
  return <TaskFormBody task={null} onDone={onSaved} />;
}
