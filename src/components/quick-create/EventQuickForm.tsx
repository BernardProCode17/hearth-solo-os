import type { QuickFormProps } from "@/components/quick-create/FormControls";
import { EventFormBody } from "@/components/plan/EventFormModal";

/**
 * Quick Create → New Event (v1.8.1): renders the shared Calendar event form
 * body (title, date, all-day, start/end time, location, notes, per-item
 * reminders) so creating here matches the Edit Event modal.
 */
export function EventQuickForm({ onSaved }: QuickFormProps) {
  return <EventFormBody event={null} onDone={onSaved} />;
}
