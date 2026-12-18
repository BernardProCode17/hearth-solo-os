import { useState } from "react";

import {
  QuickChoiceRow,
  QuickSaveButton,
  QuickTextField,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { InlineError } from "@/components/ui";
import { useBudget } from "@/context/BudgetContext";
import { validateBillDraft, validateExpenseDraft } from "@/lib/quickCreateRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import type { BillRecurrence } from "@/types/contracts";

type MoneyMode = "expense" | "bill";

const MODE_OPTIONS: { value: MoneyMode; label: string }[] = [
  { value: "expense", label: "Expense" },
  { value: "bill", label: "Bill" },
];

const BILL_RECURRENCE_OPTIONS: { value: BillRecurrence; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "weekly", label: "Weekly" },
  { value: "yearly", label: "Yearly" },
  { value: "one_time", label: "One-time" },
];

export function MoneyQuickForm({ onSaved }: QuickFormProps) {
  const { createExpense, createBill } = useBudget();

  const [mode, setMode] = useState<MoneyMode>("expense");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(() => getLocalTodayIso());
  const [note, setNote] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [recurrence, setRecurrence] = useState<BillRecurrence>("monthly");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSave = async () => {
    if (saving) return;

    if (mode === "expense") {
      const result = validateExpenseDraft(
        { title, amount, category, date, note },
        getLocalTodayIso(),
      );
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setFormError(null);
      setSaving(true);
      try {
        await createExpense(result.payload);
        onSaved();
      } catch (error) {
        setFormError(error instanceof Error ? error.message : "Could not save the expense.");
        setSaving(false);
      }
      return;
    }

    const result = validateBillDraft({
      name: title,
      amount,
      dueDay,
      category,
      recurrence,
      notes: note,
    });
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await createBill(result.payload);
      onSaved();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save the bill.");
      setSaving(false);
    }
  };

  return (
    <>
      {formError ? <InlineError message={formError} className="mt-3" /> : null}

      <QuickChoiceRow label="Type" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      <QuickTextField
        label={mode === "expense" ? "Title" : "Bill name"}
        value={title}
        onChangeText={setTitle}
        placeholder={mode === "expense" ? "e.g. Groceries" : "e.g. Hydro"}
        required
      />

      <QuickTextField
        label="Amount (CAD)"
        value={amount}
        onChangeText={setAmount}
        placeholder="0.00"
        keyboardType="decimal-pad"
        required
      />

      <QuickTextField
        label="Category"
        value={category}
        onChangeText={setCategory}
        placeholder="Optional, e.g. Utilities"
      />

      {mode === "expense" ? (
        <>
          <QuickTextField
            label="Date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
          />
          <QuickTextField
            label="Note"
            value={note}
            onChangeText={setNote}
            placeholder="Optional note"
          />
        </>
      ) : (
        <>
          <QuickTextField
            label="Due day"
            value={dueDay}
            onChangeText={setDueDay}
            placeholder="1–31 (optional)"
            keyboardType="number-pad"
          />
          <QuickChoiceRow
            label="Recurrence"
            options={BILL_RECURRENCE_OPTIONS}
            value={recurrence}
            onChange={setRecurrence}
          />
          <QuickTextField
            label="Notes"
            value={note}
            onChangeText={setNote}
            placeholder="Optional details"
            multiline
          />
        </>
      )}

      <QuickSaveButton
        label={mode === "expense" ? "Save expense" : "Save bill"}
        saving={saving}
        onPress={handleSave}
      />
    </>
  );
}
