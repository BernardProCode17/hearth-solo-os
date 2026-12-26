import { useState } from "react";
import { Text } from "react-native";

import {
  QuickChoiceRow,
  QuickSaveButton,
  QuickTextField,
  type QuickFormProps,
} from "@/components/quick-create/FormControls";
import { OptionChipGroup } from "@/components/settings/OptionChipGroup";
import { CalendarDateField, InlineError } from "@/components/ui";
import { useBudget } from "@/context/BudgetContext";
import { useI18n } from "@/context/LanguageContext";
import { getTaxSettingsFromProfile } from "@/context/PurchasesContext";
import { useSafety } from "@/context/SafetyContext";
import { getBillCategoryOptions, getExpenseCategoryOptions } from "@/lib/expenseRules";
import { formatCAD } from "@/lib/formatCAD";
import { validateBillDraft, validateExpenseDraft } from "@/lib/quickCreateRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import {
  formatTaxRatePercent,
  getEffectiveTaxInfo,
  splitTaxInclusiveAmount,
} from "@/lib/taxPresets";
import type { BillRecurrence, ExpenseStatus } from "@/types/contracts";

type MoneyMode = "expense" | "bill";

const MODE_OPTIONS: { value: MoneyMode; label: string }[] = [
  { value: "expense", label: "Expense" },
  { value: "bill", label: "Bill" },
];

/**
 * v1.8.0 (migration 020 `expenses.status`): Expense-only status pills right
 * under Expense | Bill. Purchased = actual spend now (deducts Current Funds);
 * Planned = upcoming, counted in Fund → Planned Spend until marked purchased.
 * v1.9.0 (Batch 3): Quick Create expenses default to **Planned** — nothing is
 * posted as spent until the user confirms it was paid. Categories come from
 * the shared presets (`expenseRules`) with a free-text custom override.
 */
const EXPENSE_STATUS_OPTIONS: { value: ExpenseStatus; label: string }[] = [
  { value: "planned", label: "Planned" },
  { value: "purchased", label: "Purchased" },
];

const BILL_RECURRENCE_OPTIONS: { value: BillRecurrence; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "weekly", label: "Weekly" },
  { value: "yearly", label: "Yearly" },
  { value: "one_time", label: "One-time" },
];

export function MoneyQuickForm({ onSaved }: QuickFormProps) {
  const { createExpense, createBill } = useBudget();
  const { profile } = useSafety();
  const { t } = useI18n();
  const taxInfo = getEffectiveTaxInfo(getTaxSettingsFromProfile(profile));

  const [mode, setMode] = useState<MoneyMode>("expense");
  const [expenseStatus, setExpenseStatus] = useState<ExpenseStatus>("planned");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(() => getLocalTodayIso());
  const [note, setNote] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [recurrence, setRecurrence] = useState<BillRecurrence>("monthly");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const categoryOptions =
    mode === "expense" ? getExpenseCategoryOptions(category) : getBillCategoryOptions(category);
  const selectedCategory =
    categoryOptions.find((option) => option.value.toLowerCase() === category.trim().toLowerCase())
      ?.value ?? null;

  // v1.11.0: tax-inclusive prices — show the tax already inside the amount
  // (tax = total - total / (1 + rate)) without changing the total.
  const previewAmount = Number(amount.replace(",", "."));
  const includedSplit =
    mode === "expense" &&
    taxInfo.taxInclusive &&
    taxInfo.rate > 0 &&
    Number.isFinite(previewAmount) &&
    previewAmount > 0
      ? splitTaxInclusiveAmount(previewAmount, taxInfo.rate)
      : null;
  const includedTaxLine = includedSplit
    ? t("tax.includedLine", {
        tax: formatCAD(includedSplit.tax),
        rate: formatTaxRatePercent(taxInfo.rate).replace("%", ""),
        subtotal: formatCAD(includedSplit.subtotal),
      })
    : null;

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
        await createExpense({ ...result.payload, status: expenseStatus });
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

      {mode === "expense" ? (
        <>
          <QuickChoiceRow
            label="Status"
            options={EXPENSE_STATUS_OPTIONS}
            value={expenseStatus}
            onChange={setExpenseStatus}
          />
          <Text className="mt-1.5 font-inter-regular text-xs text-text-secondary">
            {expenseStatus === "planned"
              ? "Planned (default) — not posted as spent yet. It counts in Fund → Planned Spend until you mark it purchased."
              : "Already paid — logged as spent now and subtracted from Current Funds."}
          </Text>
        </>
      ) : null}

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
      {includedTaxLine ? (
        <Text className="mb-1 font-inter-medium text-xs text-text-secondary">{includedTaxLine}</Text>
      ) : null}

      <OptionChipGroup
        label="Category"
        options={categoryOptions}
        value={selectedCategory}
        onChange={(value) => setCategory(value)}
        disabled={saving}
      />

      <QuickTextField
        label="Custom category (optional)"
        value={category}
        onChangeText={setCategory}
        placeholder="Or type your own"
        editable={!saving}
      />

      {mode === "expense" ? (
        <>
          <CalendarDateField
            label={expenseStatus === "planned" ? "Target date" : "Date"}
            value={date}
            onChange={setDate}
            placeholder="Pick a date"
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
        label={
          mode === "expense"
            ? expenseStatus === "planned"
              ? "Save planned expense"
              : "Save expense"
            : "Save bill"
        }
        saving={saving}
        onPress={handleSave}
      />
    </>
  );
}
