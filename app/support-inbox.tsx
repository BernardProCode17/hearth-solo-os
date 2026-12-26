import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";

import { SupportTicketDetailSheet } from "@/components/feedback/SupportTicketDetailSheet";
import { Badge, EmptyState, InlineError, ScreenHeader } from "@/components/ui";
import { useSafety } from "@/context/SafetyContext";
import { useThemeColors } from "@/context/ThemeContext";
import { hasAdminAccess } from "@/lib/accessTagRules";
import { cn } from "@/lib/cn";
import { goBackOr } from "@/lib/navigation";
import {
  SUPPORT_INBOX_FILTERS,
  SUPPORT_INBOX_FILTER_LABELS,
  formatTicketDateLabel,
  getLastActivityAt,
  getSupportInboxCounts,
  getSupportTicketStatusLabel,
  getSupportTicketStatusTone,
  matchesSupportInboxFilter,
  sortSupportInboxTickets,
  type SupportInboxFilter,
} from "@/lib/supportRules";
import { getSupportTicketErrorMessage, listSupportInboxTickets } from "@/lib/supportTickets";
import type { SupportTicketRow } from "@/types/contracts";

/**
 * Support Inbox (v1.10.2, admin only): every support ticket with All / Open /
 * Resolved / Closed filters, subject, reference, category, user email, status
 * badge and last activity date. Tapping a ticket opens Ticket Details in admin
 * mode (thread + reply as Support + Mark resolved / Reopen). Pull-to-refresh
 * plus a Refresh pill — no Realtime needed.
 */
export default function SupportInboxScreen() {
  const colors = useThemeColors();
  const { profile } = useSafety();
  const isAdmin = hasAdminAccess(profile);

  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SupportInboxFilter>("all");
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketRow | null>(null);

  const load = useCallback(async (mode: "initial" | "refresh") => {
    if (mode === "refresh") setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const rows = sortSupportInboxTickets(await listSupportInboxTickets());
      setTickets(rows);
      setSelectedTicket((previous) =>
        previous ? (rows.find((row) => row.id === previous.id) ?? previous) : null,
      );
    } catch (loadError) {
      setError(getSupportTicketErrorMessage(loadError));
    } finally {
      if (mode === "refresh") setRefreshing(false);
      else setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isAdmin) void load("initial");
    }, [isAdmin, load]),
  );

  const counts = useMemo(() => getSupportInboxCounts(tickets), [tickets]);
  const visible = useMemo(
    () => tickets.filter((ticket) => matchesSupportInboxFilter(ticket.status, filter)),
    [tickets, filter],
  );

  const handleChanged = (updated: SupportTicketRow) => {
    setTickets((current) =>
      sortSupportInboxTickets(
        current.map((ticket) => (ticket.id === updated.id ? updated : ticket)),
      ),
    );
    setSelectedTicket(updated);
  };

  if (!isAdmin) {
    return (
      <View className="flex-1 bg-canvas">
        <ScreenHeader
          title="Support Inbox"
          backLabel="Feedback"
          onBack={() => goBackOr("/feedback")}
        />
        <View className="flex-1 px-4 pt-6">
          <EmptyState
            icon="lock-closed-outline"
            title="Admins only"
            description="The Support Inbox is available to the Keepwell OS support team."
            actionLabel="Back to Feedback"
            onAction={() => goBackOr("/feedback")}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="Support Inbox"
        backLabel="Feedback"
        onBack={() => goBackOr("/feedback")}
      />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load("refresh")}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <Text className="font-inter-regular text-sm text-text-secondary">
          Every support ticket, newest activity first. Tap a ticket to read the thread and reply as
          Support.
        </Text>

        <View className="mt-3 flex-row flex-wrap items-center gap-2">
          {SUPPORT_INBOX_FILTERS.map((option) => {
            const selected = filter === option;
            return (
              <Pressable
                key={option}
                onPress={() => setFilter(option)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${SUPPORT_INBOX_FILTER_LABELS[option]}, ${counts[option]} tickets`}
                className={cn(
                  "flex-row items-center rounded-full border px-3 py-1.5 active:opacity-80",
                  selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
                )}
              >
                <Text
                  className={cn(
                    "font-inter-semibold text-sm",
                    selected ? "text-primary" : "text-text-secondary",
                  )}
                >
                  {SUPPORT_INBOX_FILTER_LABELS[option]}
                </Text>
                <View className="ml-1.5 rounded-full bg-surface-secondary px-1.5 py-0.5">
                  <Text className="font-inter-semibold text-[11px] text-text-secondary">
                    {counts[option]}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View className="mt-3 flex-row items-center justify-between">
          <Text className="font-inter-medium text-sm text-text-secondary">
            {visible.length} of {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"}
          </Text>
          <Pressable
            onPress={() => void load("refresh")}
            disabled={refreshing}
            accessibilityRole="button"
            accessibilityLabel="Refresh inbox"
            className="flex-row items-center rounded-full border border-border-strong bg-surface px-3 py-1 active:opacity-80"
          >
            {refreshing ? (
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

        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => void load("initial")}
            className="mt-3"
          />
        ) : null}

        {loading && tickets.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : visible.length === 0 ? (
          tickets.length === 0 ? (
            <EmptyState
              icon="chatbubbles-outline"
              title="No tickets yet"
              description="Support tickets sent from Feedback will appear here."
              className="py-10"
            />
          ) : (
            <EmptyState
              icon="chatbubbles-outline"
              title="No tickets in this filter"
              description="Try another filter or pull down to refresh."
              actionLabel="Show all"
              onAction={() => setFilter("all")}
              className="py-10"
            />
          )
        ) : (
          <View className="mt-3 gap-2.5">
            {visible.map((ticket) => {
              const lastActivity = formatTicketDateLabel(getLastActivityAt(ticket));
              return (
                <Pressable
                  key={ticket.id}
                  onPress={() => setSelectedTicket(ticket)}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ticket ${ticket.subject}`}
                  accessibilityHint="Opens the threaded Ticket Details with admin actions"
                  className="rounded-2xl border border-border bg-surface p-3 active:opacity-80"
                >
                  <View className="flex-row items-center justify-between">
                    <Text
                      className="flex-1 pr-2 font-inter-semibold text-sm text-text-primary"
                      numberOfLines={1}
                    >
                      {ticket.subject}
                    </Text>
                    <Badge
                      label={getSupportTicketStatusLabel(ticket.status)}
                      tone={getSupportTicketStatusTone(ticket.status)}
                    />
                  </View>
                  <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                    {ticket.reference}
                    {ticket.category ? ` · ${ticket.category}` : ""}
                  </Text>
                  <View className="mt-1.5 flex-row items-center justify-between">
                    <Text
                      className="flex-1 pr-2 font-inter-regular text-xs text-text-secondary"
                      numberOfLines={1}
                    >
                      {ticket.contact_email ?? "No email on file"}
                      {lastActivity ? ` · ${lastActivity}` : ""}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textSecondary}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <SupportTicketDetailSheet
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
        onChanged={handleChanged}
        mode="admin"
      />
    </View>
  );
}
