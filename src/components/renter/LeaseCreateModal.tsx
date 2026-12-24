import { useEffect, useState } from "react";

import { ConditionLogForm } from "@/components/renter/ConditionLogFormModal";
import { LeaseForm } from "@/components/renter/LeaseFormModal";
import { FormSheetModal, SegmentedControl } from "@/components/ui";
import type { ConditionPayload, LeasePayload } from "@/lib/renterCareRules";
import type { ConditionLogType, IsoDate, LeaseProfileRow } from "@/types/contracts";

export type LeaseCreateMode = "lease" | "log";

const MODE_OPTIONS: { value: LeaseCreateMode; label: string }[] = [
  { value: "lease", label: "Add / Edit Lease" },
  { value: "log", label: "Log Condition" },
];

export type LeaseCreateModalProps = {
  visible: boolean;
  /** Tab shown when the modal opens. */
  initialMode: LeaseCreateMode;
  /** Active lease when editing; null to add a lease. */
  lease: LeaseProfileRow | null;
  defaultLogType: ConditionLogType;
  defaultLeaseId: string | null;
  todayIso: IsoDate;
  onClose: () => void;
  onLeaseSubmit: (payload: LeasePayload, leaseId: string | null) => Promise<void>;
  onLeaseDelete?: (lease: LeaseProfileRow) => Promise<void>;
  onLogSubmit: (payload: ConditionPayload, logId: string | null) => Promise<void>;
};

/**
 * Lease & Condition Log Context Button modal (v1.8.0): ONE bottom sheet with a
 * top segmented toggle — **Add / Edit Lease | Log Condition** — that swaps the
 * two form bodies in place. The lease tab edits the active lease when there is
 * one (otherwise adds a new lease); the log tab adds a new Move-In / Move-Out
 * room entry for the current log type.
 */
export function LeaseCreateModal({
  visible,
  initialMode,
  lease,
  defaultLogType,
  defaultLeaseId,
  todayIso,
  onClose,
  onLeaseSubmit,
  onLeaseDelete,
  onLogSubmit,
}: LeaseCreateModalProps) {
  const [mode, setMode] = useState<LeaseCreateMode>(initialMode);

  useEffect(() => {
    if (visible) setMode(initialMode);
  }, [visible, initialMode]);

  return (
    <FormSheetModal
      visible={visible}
      onClose={onClose}
      title={mode === "lease" ? (lease ? "Edit lease" : "Add lease") : "Log condition"}
      closeLabel="Close lease form"
      header={<SegmentedControl options={MODE_OPTIONS} value={mode} onChange={setMode} />}
    >
      {!visible ? null : mode === "lease" ? (
        <LeaseForm
          key="lease"
          lease={lease}
          onClose={onClose}
          onSubmit={onLeaseSubmit}
          onDelete={onLeaseDelete}
        />
      ) : (
        <ConditionLogForm
          key="log"
          log={null}
          defaultLogType={defaultLogType}
          defaultLeaseId={defaultLeaseId}
          todayIso={todayIso}
          onClose={onClose}
          onSubmit={onLogSubmit}
        />
      )}
    </FormSheetModal>
  );
}
