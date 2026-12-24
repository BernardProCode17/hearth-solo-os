import { useEffect, useState } from "react";

import { PurchaseListForm } from "@/components/supplies/PurchaseListFormModal";
import { SupplyItemForm } from "@/components/supplies/SupplyItemFormModal";
import { FormSheetModal, SegmentedControl } from "@/components/ui";
import type { PurchaseListPayload } from "@/lib/purchaseRules";
import type { SupplyItemPayload } from "@/lib/supplyRules";

export type SuppliesCreateMode = "supply" | "list";

const MODE_OPTIONS: { value: SuppliesCreateMode; label: string }[] = [
  { value: "supply", label: "New Supply" },
  { value: "list", label: "Purchase List" },
];

export type SuppliesCreateModalProps = {
  visible: boolean;
  /** Tab shown when the modal opens (defaults from the active screen section). */
  initialMode: SuppliesCreateMode;
  onClose: () => void;
  onSupplySubmit: (payload: SupplyItemPayload) => Promise<void>;
  onListSubmit: (payload: PurchaseListPayload) => Promise<void>;
};

/**
 * Supplies Context Button modal (v1.8.0): ONE bottom sheet with a top
 * segmented toggle — **New Supply | Purchase List** — that swaps the two form
 * bodies in place (no intermediate chooser). Each tab mounts its own fresh
 * form, so switching tabs never carries half-typed fields across.
 */
export function SuppliesCreateModal({
  visible,
  initialMode,
  onClose,
  onSupplySubmit,
  onListSubmit,
}: SuppliesCreateModalProps) {
  const [mode, setMode] = useState<SuppliesCreateMode>(initialMode);

  useEffect(() => {
    if (visible) setMode(initialMode);
  }, [visible, initialMode]);

  return (
    <FormSheetModal
      visible={visible}
      onClose={onClose}
      title={mode === "supply" ? "New supply" : "New purchase list"}
      closeLabel="Close supplies form"
      header={<SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} />}
    >
      {!visible ? null : mode === "supply" ? (
        <SupplyItemForm
          key="supply"
          item={null}
          onClose={onClose}
          onSubmit={(payload) => onSupplySubmit(payload)}
        />
      ) : (
        <PurchaseListForm
          key="list"
          list={null}
          onClose={onClose}
          onSubmit={(payload) => onListSubmit(payload)}
        />
      )}
    </FormSheetModal>
  );
}
