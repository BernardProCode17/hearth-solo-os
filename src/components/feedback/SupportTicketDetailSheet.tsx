import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge, InlineError, PrivateImage } from "@/components/ui";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import {
  SUPPORT_AUTO_CLOSE_HELPER_TEXT,
  SUPPORT_FOLLOW_UP_MAX_LENGTH,
  SUPPORT_WAITING_REPLY_TEXT,
  formatTicketDateLabel,
  formatTicketDateTimeLabel,
  getAutoCloseLabel,
  getSupportTicketStatusLabel,
  getSupportTicketStatusTone,
  getTicketActionState,
  getTicketFollowUpNote,
  getTicketReplyText,
  validateFollowUpNote,
} from "@/lib/supportRules";
import {
  confirmSupportTicketResolved,
  getSupportTicketErrorMessage,
  reopenSupportTicket,
} from "@/lib/supportTickets";
import type { SupportTicketRow } from "@/types/contracts";

export type SupportTicketDetailSheetProps = {
  /** Ticket to show; null hides the sheet. */
  ticket: SupportTicketRow | null;
  onClose: () => void;
  /** Called with the updated row after Confirm resolved / Reopen. */
  onChanged: (ticket: SupportTicketRow) => void;
};

/**
 * Ticket Details sheet (v1.10.1): opened by tapping a row in Your tickets.
 * Shows the full ticket (subject, reference, status, category, dates, message,
 * private screenshot preview, app version / platform, support reply or a calm
 * "waiting" note) and the hybrid resolution actions for resolved tickets —
 * Confirm resolved (resolved -> closed) and Reopen (resolved -> open with an
 * optional follow-up note). The database trigger only allows those two owner
 * transitions; admin fields are read-only here.
 */
export function SupportTicketDetailSheet({
  ticket,
  onClose,
  onChanged,
}: SupportTicketDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  const [busyAction, setBusyAction] = useState<"confirm" | "reopen" | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  // Reset transient UI whenever a different ticket opens.
  useEffect(() => {
    setBusyAction(null);
    setReopenOpen(false);
    setNote("");
    setError(null);
    setNotice(null);
    setPhotoOpen(false);
  }, [ticket?.id]);

  const ticketId = ticket?.id ?? null;

  const handleConfirm = async () => {
    if (!ticketId || busyAction) return;
    setError(null);
    setNotice(null);
    setBusyAction("confirm");
    try {
      const updated = await confirmSupportTicketResolved(ticketId);
      onChanged(updated);
      setReopenOpen(false);
      setNote("");
      setNotice("Marked as resolved — thanks for confirming.");
    } catch (confirmError) {
      setError(getSupportTicketErrorMessage(confirmError));
    } finally {
      setBusyAction(null);
    }
  };

  const handleReopen = async () => {
    if (!ticketId || busyAction) return;
    setError(null);
    setNotice(null);
    const validated = validateFollowUpNote(note);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setBusyAction("reopen");
    try {
      const updated = await reopenSupportTicket(ticketId, validated.value);
      onChanged(updated);
      setReopenOpen(false);
      setNote("");
      setNotice("Ticket reopened — support will see your note.");
    } catch (reopenError) {
      setError(getSupportTicketErrorMessage(reopenError));
    } finally {
      setBusyAction(null);
    }
  };

  const reply = ticket ? getTicketReplyText(ticket) : null;
  const followUp = ticket ? getTicketFollowUpNote(ticket) : null;
  const actions = ticket ? getTicketActionState(ticket) : null;
  const autoCloseLabel = ticket ? getAutoCloseLabel(ticket.resolved_at ?? null) : null;
  const createdLabel = ticket ? formatTicketDateLabel(ticket.created_at) : "";
  const updatedLabel = ticket ? formatTicketDateLabel(ticket.updated_at) : "";
  const showUpdated = Boolean(updatedLabel && updatedLabel !== createdLabel);
  const status = ticket?.status ?? "open";
  const detailRows: { label: string; value: string }[] = ticket
    ? [
        { label: "Reference", value: ticket.reference },
        { label: "Category", value: ticket.category ?? "Other" },
        { label: "Created", value: formatTicketDateTimeLabel(ticket.created_at) || createdLabel },
        ...(showUpdated ? [{ label: "Updated", value: updatedLabel }] : []),
        ...(ticket.app_version ? [{ label: "App", value: `Hearth ${ticket.app_version}` }] : []),
        ...(ticket.platform ? [{ label: "Platform", value: ticket.platform }] : []),
        ...(ticket.contact_email ? [{ label: "Account", value: ticket.contact_email }] : []),
      ]
    : [];

  return (
    <>
    <Modal visible={ticket !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close ticket details"
          className="absolute inset-0"
        />
        {ticket ? (
          <View
            className="max-h-[88%] overflow-hidden rounded-t-3xl bg-surface"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="items-center pt-2.5">
              <View className="h-1.5 w-10 rounded-full bg-border-strong" />
            </View>
            <View className="flex-row items-start px-4 pb-2 pt-3">
              <View className="flex-1 pr-2">
                <Text className="font-inter-bold text-lg text-text-primary">
                  {ticket.subject}
                </Text>
                <View className="mt-1.5 flex-row flex-wrap items-center gap-2">
                  <Badge
                    label={getSupportTicketStatusLabel(status)}
                    tone={getSupportTicketStatusTone(status)}
                  />
                  <Text className="font-inter-regular text-xs text-text-secondary">
                    {ticket.reference}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close ticket details"
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>

            <ScrollView
              className="px-4"
              style={{ flexShrink: 1 }}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              showsVerticalScrollIndicator={false}
            >
              <View className="mt-1 rounded-xl border border-border bg-surface-secondary p-3">
                {detailRows.map((row, index) => (
                  <View
                    key={row.label}
                    className={cn(
                      "flex-row items-start justify-between py-2",
                      index > 0 && "border-t border-border",
                    )}
                  >
                    <Text className="w-24 font-inter-medium text-xs text-text-secondary">
                      {row.label}
                    </Text>
                    <Text className="flex-1 text-right font-inter-medium text-sm text-text-primary">
                      {row.value}
                    </Text>
                  </View>
                ))}
              </View>

              <Text className="mt-4 font-inter-semibold text-xs uppercase tracking-wide text-text-secondary">
                Message
              </Text>
              <Text className="mt-1.5 font-inter-regular text-sm leading-5 text-text-primary">
                {ticket.message}
              </Text>

              {ticket.screenshot_path ? (
                <>
                  <Text className="mt-4 font-inter-semibold text-xs uppercase tracking-wide text-text-secondary">
                    Screenshot
                  </Text>
                  <View className="mt-1.5 flex-row items-center">
                    <PrivateImage
                      storagePath={ticket.screenshot_path}
                      accessibilityLabel="Ticket screenshot"
                      pressAccessibilityLabel="Enlarge ticket screenshot"
                      onPress={() => setPhotoOpen(true)}
                      style={{ width: 132, height: 96 }}
                      className="rounded-xl border border-border"
                    />
                    <Text className="ml-3 flex-1 font-inter-regular text-xs text-text-secondary">
                      Tap the image to enlarge it. Stored privately in your Vault.
                    </Text>
                  </View>
                </>
              ) : null}

              <Text className="mt-4 font-inter-semibold text-xs uppercase tracking-wide text-text-secondary">
                Support reply
              </Text>
              {reply ? (
                <View className="mt-1.5 rounded-xl border border-primary bg-primary-soft p-3">
                  <View className="flex-row items-center">
                    <Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.primary} />
                    <Text className="ml-1.5 font-inter-semibold text-xs text-primary">
                      Keepwell support
                    </Text>
                  </View>
                  <Text className="mt-1.5 font-inter-regular text-sm leading-5 text-text-primary">
                    {reply}
                  </Text>
                </View>
              ) : (
                <Text className="mt-1.5 font-inter-regular text-sm text-text-secondary">
                  {SUPPORT_WAITING_REPLY_TEXT}
                </Text>
              )}

              {followUp ? (
                <>
                  <Text className="mt-4 font-inter-semibold text-xs uppercase tracking-wide text-text-secondary">
                    Your follow-up note
                  </Text>
                  <Text className="mt-1.5 font-inter-regular text-sm leading-5 text-text-primary">
                    {followUp}
                  </Text>
                </>
              ) : null}

              {actions?.canResolve ? (
                <View className="mt-4 rounded-xl border border-border bg-surface-secondary p-3">
                  <Text className="font-inter-semibold text-sm text-text-primary">
                    Is this fixed?
                  </Text>
                  <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                    Confirm resolved to close the ticket, or reopen it if the problem is back.
                  </Text>
                  <Text className="mt-1 font-inter-regular text-[11px] text-text-secondary">
                    {SUPPORT_AUTO_CLOSE_HELPER_TEXT}
                    {autoCloseLabel ? ` ${autoCloseLabel}.` : ""}
                  </Text>

                  {reopenOpen ? (
                    <>
                      <Text className="mt-3 font-inter-medium text-xs text-text-secondary">
                        Follow-up note (optional)
                      </Text>
                      <TextInput
                        value={note}
                        onChangeText={(value) => {
                          setNote(value);
                          setError(null);
                        }}
                        placeholder="What's still wrong? Support sees this when they pick the ticket back up."
                        placeholderTextColor={colors.textSecondary}
                        multiline
                        maxLength={SUPPORT_FOLLOW_UP_MAX_LENGTH}
                        editable={busyAction === null}
                        accessibilityLabel="Reopen follow-up note"
                        className="mt-1.5 min-h-[72px] rounded-xl border border-border bg-surface px-3 py-2.5 font-inter-regular text-sm text-text-primary"
                      />
                      <View className="mt-2.5 flex-row items-center gap-2">
                        <Pressable
                          onPress={() => void handleReopen()}
                          disabled={busyAction !== null}
                          accessibilityRole="button"
                          accessibilityLabel="Reopen ticket"
                          className={cn(
                            "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                            busyAction !== null && "opacity-60",
                          )}
                        >
                          {busyAction === "reopen" ? (
                            <ActivityIndicator size="small" color={colors.surface} />
                          ) : (
                            <Text className="font-inter-semibold text-sm text-white">
                              Reopen ticket
                            </Text>
                          )}
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setReopenOpen(false);
                            setNote("");
                            setError(null);
                          }}
                          disabled={busyAction !== null}
                          accessibilityRole="button"
                          accessibilityLabel="Cancel reopen"
                          className="rounded-xl border border-border-strong bg-surface px-4 py-2.5 active:opacity-80"
                        >
                          <Text className="font-inter-semibold text-sm text-text-secondary">
                            Cancel
                          </Text>
                        </Pressable>
                      </View>
                    </>
                  ) : (
                    <View className="mt-3 flex-row items-center gap-2">
                      <Pressable
                        onPress={() => void handleConfirm()}
                        disabled={busyAction !== null}
                        accessibilityRole="button"
                        accessibilityLabel="Confirm resolved"
                        className={cn(
                          "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                          busyAction !== null && "opacity-60",
                        )}
                      >
                        {busyAction === "confirm" ? (
                          <ActivityIndicator size="small" color={colors.surface} />
                        ) : (
                          <>
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={16}
                              color={colors.surface}
                            />
                            <Text className="ml-1.5 font-inter-semibold text-sm text-white">
                              Confirm resolved
                            </Text>
                          </>
                        )}
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setReopenOpen(true);
                          setNotice(null);
                          setError(null);
                        }}
                        disabled={busyAction !== null}
                        accessibilityRole="button"
                        accessibilityLabel="Reopen ticket"
                        className={cn(
                          "flex-1 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
                          busyAction !== null && "opacity-60",
                        )}
                      >
                        <Ionicons name="refresh-outline" size={15} color={colors.primary} />
                        <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Reopen</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : status === "closed" ? (
                <Text className="mt-4 font-inter-regular text-xs text-text-secondary">
                  This ticket is closed. Email support again if you need help with something new.
                </Text>
              ) : null}

              {notice ? (
                <Text className="mt-3 text-center font-inter-medium text-xs text-success">
                  {notice}
                </Text>
              ) : null}
              {error ? (
                <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} />
              ) : null}

              <View style={{ height: 8 }} />
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>

    <Modal
      visible={photoOpen && ticket?.screenshot_path != null}
      transparent
      animationType="fade"
      onRequestClose={() => setPhotoOpen(false)}
    >
      <View className="flex-1 items-center justify-center bg-black/80 px-4">
        <Pressable
          onPress={() => setPhotoOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close screenshot preview"
          className="absolute inset-0"
        />
        {ticket?.screenshot_path ? (
          <View className="w-full items-center">
            <PrivateImage
              storagePath={ticket.screenshot_path}
              accessibilityLabel="Ticket screenshot preview"
              contentFit="contain"
              style={{ width: "100%", height: 320 }}
            />
            <Pressable
              onPress={() => setPhotoOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Close screenshot preview"
              className="mt-4 rounded-xl bg-surface px-5 py-2.5 active:opacity-80"
            >
              <Text className="font-inter-semibold text-sm text-text-primary">Close</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Modal>
    </>
  );
}

