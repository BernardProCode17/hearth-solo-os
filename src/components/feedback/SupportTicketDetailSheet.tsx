import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Badge, InlineError, PrivateImage } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import {
  SUPPORT_AUTO_CLOSE_HELPER_TEXT,
  SUPPORT_CLOSED_REPLY_HINT,
  SUPPORT_FOLLOW_UP_MAX_LENGTH,
  SUPPORT_IN_APP_REPLY_NOTE,
  SUPPORT_NO_REPLIES_TEXT,
  SUPPORT_REPLY_MAX_LENGTH,
  buildSupportThread,
  formatTicketDateLabel,
  formatTicketDateTimeLabel,
  getAutoCloseLabel,
  getSupportThreadRoleLabel,
  getSupportTicketStatusLabel,
  getSupportTicketStatusTone,
  getTicketActionState,
  getTicketFollowUpNote,
  validateFollowUpNote,
  validateSupportReplyDraft,
  type SupportThreadMode,
} from "@/lib/supportRules";
import {
  adminReopenSupportTicket,
  adminResolveSupportTicket,
  confirmSupportTicketResolved,
  getSupportReplyErrorMessage,
  getSupportTicket,
  getSupportTicketErrorMessage,
  listSupportTicketMessages,
  reopenSupportTicket,
  sendSupportTicketMessage,
} from "@/lib/supportTickets";
import type { SupportTicketMessageRow, SupportTicketRow } from "@/types/contracts";

export type SupportTicketDetailSheetProps = {
  /** Ticket to show; null hides the sheet. */
  ticket: SupportTicketRow | null;
  onClose: () => void;
  /** Called with the updated row after replies / Confirm resolved / Reopen / admin actions. */
  onChanged: (ticket: SupportTicketRow) => void;
  /** "user" (default) = owner view; "admin" = Support Inbox view (reply as Support, Mark resolved). */
  mode?: SupportThreadMode;
};

/**
 * Ticket Details sheet (v1.10.1 -> v1.10.2 threaded): opened by tapping a row
 * in Your tickets (user mode) or in the Support Inbox (admin mode). Shows the
 * full ticket plus a chronological conversation thread from
 * `support_ticket_messages` (initial ticket message + screenshot first, then
 * user / Support bubbles with timestamps), a reply composer, a Refresh control
 * (no Realtime), and the resolution flow: users Confirm resolved / Reopen their
 * own tickets; admins reply as Support and Mark resolved / Reopen.
 */
export function SupportTicketDetailSheet({
  ticket,
  onClose,
  onChanged,
  mode = "user",
}: SupportTicketDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const isAdminMode = mode === "admin";

  const [messages, setMessages] = useState<SupportTicketMessageRow[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [refreshingThread, setRefreshingThread] = useState(false);
  const [reply, setReply] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [busyAction, setBusyAction] = useState<
    "confirm" | "reopen" | "adminResolve" | "adminReopen" | null
  >(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  const ticketId = ticket?.id ?? null;

  // Load the thread whenever a different ticket opens.
  useEffect(() => {
    setBusyAction(null);
    setReopenOpen(false);
    setNote("");
    setReply("");
    setError(null);
    setNotice(null);
    setPhotoOpen(false);
    setMessages([]);
    setMessagesError(null);

    if (!ticketId) return;
    let active = true;
    setMessagesLoading(true);
    void listSupportTicketMessages(ticketId)
      .then((rows) => {
        if (active) {
          setMessages(rows);
          setMessagesError(null);
        }
      })
      .catch((loadError) => {
        if (active) setMessagesError(getSupportReplyErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setMessagesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ticketId]);

  /** Manual refresh: reload the thread + the ticket row (no Realtime). */
  const handleRefreshThread = useCallback(async () => {
    if (!ticketId || refreshingThread) return;
    setRefreshingThread(true);
    try {
      const rows = await listSupportTicketMessages(ticketId);
      setMessages(rows);
      setMessagesError(null);
      try {
        const fresh = await getSupportTicket(ticketId);
        onChanged(fresh);
      } catch {
        // The thread refresh alone still succeeded.
      }
    } catch (refreshError) {
      setMessagesError(getSupportReplyErrorMessage(refreshError));
    } finally {
      setRefreshingThread(false);
    }
  }, [ticketId, refreshingThread, onChanged]);

  const handleSendReply = async () => {
    if (!ticketId || !userId || sendingReply || busyAction) return;
    setError(null);
    setNotice(null);
    const validated = validateSupportReplyDraft(reply);
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    setSendingReply(true);
    try {
      const role = isAdminMode ? "admin" : "user";
      await sendSupportTicketMessage(userId, ticketId, role, validated.value);
      setReply("");
      const rows = await listSupportTicketMessages(ticketId);
      setMessages(rows);
      setMessagesError(null);
      try {
        const fresh = await getSupportTicket(ticketId);
        onChanged(fresh);
      } catch {
        // The new reply is already visible in the thread.
      }
      setNotice(isAdminMode ? "Reply sent as Support." : "Reply sent.");
    } catch (sendError) {
      setError(getSupportReplyErrorMessage(sendError));
    } finally {
      setSendingReply(false);
    }
  };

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

  const handleAdminResolve = async () => {
    if (!ticketId || busyAction) return;
    setError(null);
    setNotice(null);
    setBusyAction("adminResolve");
    try {
      const updated = await adminResolveSupportTicket(ticketId);
      onChanged(updated);
      setNotice("Ticket marked resolved — the customer can confirm or reopen.");
    } catch (resolveError) {
      setError(getSupportTicketErrorMessage(resolveError));
    } finally {
      setBusyAction(null);
    }
  };

  const handleAdminReopen = async () => {
    if (!ticketId || busyAction) return;
    setError(null);
    setNotice(null);
    setBusyAction("adminReopen");
    try {
      const updated = await adminReopenSupportTicket(ticketId);
      onChanged(updated);
      setNotice("Ticket reopened — it is back in the open queue.");
    } catch (reopenError) {
      setError(getSupportTicketErrorMessage(reopenError));
    } finally {
      setBusyAction(null);
    }
  };

  const thread = ticket ? buildSupportThread(ticket, messages) : [];
  const followUp = ticket ? getTicketFollowUpNote(ticket) : null;
  const actions = ticket ? getTicketActionState(ticket) : null;
  const autoCloseLabel = ticket ? getAutoCloseLabel(ticket.resolved_at ?? null) : null;
  const createdLabel = ticket ? formatTicketDateLabel(ticket.created_at) : "";
  const updatedLabel = ticket ? formatTicketDateLabel(ticket.updated_at) : "";
  const showUpdated = Boolean(updatedLabel && updatedLabel !== createdLabel);
  const status = ticket?.status ?? "open";
  const canReply = isAdminMode || status !== "closed";
  const busy = busyAction !== null || sendingReply;
  const detailRows: { label: string; value: string }[] = ticket
    ? [
        { label: "Reference", value: ticket.reference },
        { label: "Category", value: ticket.category ?? "Other" },
        { label: "Created", value: formatTicketDateTimeLabel(ticket.created_at) || createdLabel },
        ...(showUpdated ? [{ label: "Updated", value: updatedLabel }] : []),
        ...(ticket.app_version ? [{ label: "App", value: `Keepwell OS ${ticket.app_version}` }] : []),
        ...(ticket.platform ? [{ label: "Platform", value: ticket.platform }] : []),
        ...(ticket.contact_email
          ? [{ label: isAdminMode ? "User email" : "Account", value: ticket.contact_email }]
          : []),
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
                    {isAdminMode ? (
                      <Text className="font-inter-semibold text-[11px] text-primary">
                        Support Inbox
                      </Text>
                    ) : null}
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
                refreshControl={
                  <RefreshControl
                    refreshing={refreshingThread}
                    onRefresh={() => void handleRefreshThread()}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                  />
                }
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

                <View className="mt-4 flex-row items-center justify-between">
                  <View className="flex-1 pr-2">
                    <Text className="font-inter-semibold text-xs uppercase tracking-wide text-text-secondary">
                      Conversation
                    </Text>
                    <Text className="mt-0.5 font-inter-regular text-[11px] text-text-secondary">
                      {thread.length} {thread.length === 1 ? "message" : "messages"}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void handleRefreshThread()}
                    disabled={refreshingThread}
                    accessibilityRole="button"
                    accessibilityLabel="Refresh conversation"
                    className="flex-row items-center rounded-full border border-border-strong bg-surface px-3 py-1 active:opacity-80"
                  >
                    {refreshingThread ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <>
                        <Ionicons name="refresh-outline" size={13} color={colors.textSecondary} />
                        <Text className="ml-1 font-inter-semibold text-xs text-text-secondary">
                          Refresh
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>

                {messagesLoading && messages.length === 0 ? (
                  <View className="items-start py-4">
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                ) : null}
                {messagesError ? (
                  <InlineError
                    message={messagesError}
                    actionLabel="Retry"
                    onAction={() => void handleRefreshThread()}
                    className="mt-3"
                  />
                ) : null}

                {thread.map((item) => {
                  const isSupportBubble = item.role === "admin";
                  const roleLabel = item.isInitial
                    ? isAdminMode
                      ? "Customer · original ticket"
                      : "You · original ticket"
                    : getSupportThreadRoleLabel(item.role, mode);
                  return (
                    <View
                      key={item.id}
                      className={cn(
                        "mt-2.5 rounded-xl border px-3 py-2.5",
                        isSupportBubble
                          ? "border-border bg-surface-secondary"
                          : "border-primary bg-primary-soft",
                      )}
                    >
                      <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center">
                          <Ionicons
                            name={
                              isSupportBubble
                                ? "chatbubble-ellipses-outline"
                                : "person-outline"
                            }
                            size={13}
                            color={colors.primary}
                          />
                          <Text className="ml-1.5 font-inter-semibold text-xs text-primary">
                            {roleLabel}
                          </Text>
                        </View>
                        <Text className="font-inter-regular text-[10px] text-text-secondary">
                          {formatTicketDateTimeLabel(item.createdAt)}
                        </Text>
                      </View>
                      <Text className="mt-1.5 font-inter-regular text-sm leading-5 text-text-primary">
                        {item.body}
                      </Text>
                      {item.screenshotPath ? (
                        <View className="mt-2.5 flex-row items-center">
                          <PrivateImage
                            storagePath={item.screenshotPath}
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
                      ) : null}
                    </View>
                  );
                })}

                {!messagesLoading && !messagesError && messages.length === 0 ? (
                  <Text className="mt-2.5 font-inter-regular text-xs text-text-secondary">
                    {isAdminMode
                      ? "No replies yet — send the first reply below."
                      : SUPPORT_NO_REPLIES_TEXT}
                  </Text>
                ) : null}

                {followUp ? (
                  <View className="mt-3 rounded-xl border border-border bg-surface-secondary p-3">
                    <Text className="font-inter-semibold text-xs uppercase tracking-wide text-text-secondary">
                      {isAdminMode ? "Customer follow-up note" : "Your follow-up note"}
                    </Text>
                    <Text className="mt-1.5 font-inter-regular text-sm leading-5 text-text-primary">
                      {followUp}
                    </Text>
                  </View>
                ) : null}

                {isAdminMode ? (
                  <View className="mt-4 rounded-xl border border-border bg-surface-secondary p-3">
                    <Text className="font-inter-semibold text-sm text-text-primary">
                      Support actions
                    </Text>
                    <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                      {status === "resolved" || status === "closed"
                        ? "Reopen the ticket to put it back in the open queue."
                        : "Mark the ticket resolved once the issue is handled — the customer can confirm or reopen it."}
                    </Text>
                    {status === "resolved" || status === "closed" ? (
                      <Pressable
                        onPress={() => void handleAdminReopen()}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Reopen ticket"
                        className={cn(
                          "mt-3 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
                          busy && "opacity-60",
                        )}
                      >
                        {busyAction === "adminReopen" ? (
                          <ActivityIndicator size="small" color={colors.primary} />
                        ) : (
                          <>
                            <Ionicons name="refresh-outline" size={15} color={colors.primary} />
                            <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                              Reopen ticket
                            </Text>
                          </>
                        )}
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => void handleAdminResolve()}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel="Mark resolved"
                        className={cn(
                          "mt-3 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                          busy && "opacity-60",
                        )}
                      >
                        {busyAction === "adminResolve" ? (
                          <ActivityIndicator size="small" color={colors.surface} />
                        ) : (
                          <>
                            <Ionicons
                              name="checkmark-circle-outline"
                              size={16}
                              color={colors.surface}
                            />
                            <Text className="ml-1.5 font-inter-semibold text-sm text-white">
                              Mark resolved
                            </Text>
                          </>
                        )}
                      </Pressable>
                    )}
                  </View>
                ) : actions?.canResolve ? (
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
                          editable={!busy}
                          accessibilityLabel="Reopen follow-up note"
                          className="mt-1.5 min-h-[72px] rounded-xl border border-border bg-surface px-3 py-2.5 font-inter-regular text-sm text-text-primary"
                        />
                        <View className="mt-2.5 flex-row items-center gap-2">
                          <Pressable
                            onPress={() => void handleReopen()}
                            disabled={busy}
                            accessibilityRole="button"
                            accessibilityLabel="Reopen ticket"
                            className={cn(
                              "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                              busy && "opacity-60",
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
                            disabled={busy}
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
                          disabled={busy}
                          accessibilityRole="button"
                          accessibilityLabel="Confirm resolved"
                          className={cn(
                            "flex-1 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                            busy && "opacity-60",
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
                          disabled={busy}
                          accessibilityRole="button"
                          accessibilityLabel="Reopen ticket"
                          className={cn(
                            "flex-1 flex-row items-center justify-center rounded-xl border border-primary bg-surface px-4 py-2.5 active:opacity-80",
                            busy && "opacity-60",
                          )}
                        >
                          <Ionicons name="refresh-outline" size={15} color={colors.primary} />
                          <Text className="ml-1.5 font-inter-semibold text-sm text-primary">
                            Reopen
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                ) : status === "closed" ? (
                  <Text className="mt-4 font-inter-regular text-xs text-text-secondary">
                    This ticket is closed. Reopen it if you need help with something new.
                  </Text>
                ) : null}

                {canReply ? (
                  <View className="mt-4 rounded-xl border border-border bg-surface-secondary p-3">
                    <Text className="font-inter-medium text-xs text-text-secondary">
                      {isAdminMode ? "Reply as Support" : "Reply"}
                    </Text>
                    <TextInput
                      value={reply}
                      onChangeText={(value) => {
                        setReply(value);
                        setError(null);
                      }}
                      placeholder={
                        isAdminMode
                          ? "Write a reply to the customer…"
                          : "Add more details or reply to support…"
                      }
                      placeholderTextColor={colors.textSecondary}
                      multiline
                      maxLength={SUPPORT_REPLY_MAX_LENGTH}
                      editable={!busy}
                      accessibilityLabel={isAdminMode ? "Reply as Support" : "Reply to support"}
                      className="mt-1.5 min-h-[76px] rounded-xl border border-border bg-surface px-3 py-2.5 font-inter-regular text-sm text-text-primary"
                    />
                    <Pressable
                      onPress={() => void handleSendReply()}
                      disabled={busy || reply.trim().length === 0}
                      accessibilityRole="button"
                      accessibilityLabel={isAdminMode ? "Send reply as Support" : "Send reply"}
                      className={cn(
                        "mt-2.5 flex-row items-center justify-center rounded-xl bg-primary px-4 py-2.5 active:opacity-80",
                        (busy || reply.trim().length === 0) && "opacity-60",
                      )}
                    >
                      {sendingReply ? (
                        <ActivityIndicator size="small" color={colors.surface} />
                      ) : (
                        <>
                          <Ionicons name="send-outline" size={15} color={colors.surface} />
                          <Text className="ml-1.5 font-inter-semibold text-sm text-white">
                            {isAdminMode ? "Send reply as Support" : "Send reply"}
                          </Text>
                        </>
                      )}
                    </Pressable>
                    <Text className="mt-1.5 text-center font-inter-regular text-[11px] text-text-secondary">
                      {isAdminMode
                        ? "Replies appear in the customer's ticket right away. Tap Refresh to see new messages."
                        : SUPPORT_IN_APP_REPLY_NOTE}
                    </Text>
                  </View>
                ) : (
                  <Text className="mt-4 rounded-xl border border-border bg-surface-secondary px-3 py-3 text-center font-inter-regular text-xs text-text-secondary">
                    {SUPPORT_CLOSED_REPLY_HINT}
                  </Text>
                )}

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

