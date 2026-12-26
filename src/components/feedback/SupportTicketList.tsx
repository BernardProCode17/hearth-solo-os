import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { SupportTicketDetailSheet } from "@/components/feedback/SupportTicketDetailSheet";
import { Badge, Card, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/LanguageContext";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import {
  formatTicketDateLabel,
  getSupportTicketStatusLabel,
  getSupportTicketStatusTone,
} from "@/lib/supportRules";
import { getSupportTicketErrorMessage, listSupportTickets } from "@/lib/supportTickets";
import type { SupportTicketRow } from "@/types/contracts";

export type SupportTicketListProps = {
  signedIn: boolean;
  /** Bump to refetch (e.g. after a new ticket was saved). */
  refreshKey?: number;
};

/**
 * "Your tickets" history (v1.10.0, Batch 4 -> v1.10.1): the signed-in user's
 * recent support tickets with reference, subject, category, status and date.
 * Every row is tappable and opens the Ticket Details sheet (full message,
 * screenshot preview, support reply, Confirm resolved / Reopen).
 */
export function SupportTicketList({ signedIn, refreshKey = 0 }: SupportTicketListProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!signedIn || !userId) {
      setTickets([]);
      setSelectedTicket(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    void listSupportTickets(userId)
      .then((rows) => {
        if (!active) return;
        setTickets(rows);
        setSelectedTicket((previous) =>
          previous ? (rows.find((row) => row.id === previous.id) ?? previous) : null,
        );
      })
      .catch((loadError) => {
        if (active) setError(getSupportTicketErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [signedIn, userId, refreshKey, reloadKey]);

  const handleTicketChanged = (updated: SupportTicketRow) => {
    setTickets((current) =>
      current.map((ticket) => (ticket.id === updated.id ? updated : ticket)),
    );
    setSelectedTicket(updated);
  };

  if (!signedIn) return null;

  return (
    <>
      <Card className="mt-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center">
            <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
              <Ionicons name="receipt-outline" size={18} color={colors.primary} />
            </View>
            <Text className="font-inter-semibold text-base text-text-primary">
              {t("feedback.yourTickets")}
            </Text>
          </View>
          <Text className="font-inter-regular text-xs text-text-secondary">
            {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"}
          </Text>
        </View>

        {loading && tickets.length === 0 ? (
          <View className="items-start py-4">
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        ) : error ? (
          <InlineError
            message={error}
            actionLabel={t("common.retry")}
            onAction={() => setReloadKey((key) => key + 1)}
            className="mt-3"
          />
        ) : tickets.length === 0 ? (
          <Text className="mt-3 font-inter-regular text-sm text-text-secondary">
            No tickets yet. Email support above and your ticket reference will show up here.
          </Text>
        ) : (
          <View className="mt-2">
            {tickets.map((ticket, index) => (
              <Pressable
                key={ticket.id}
                onPress={() => setSelectedTicket(ticket)}
                accessibilityRole="button"
                accessibilityLabel={`Open ticket ${ticket.subject}`}
                accessibilityHint="Shows the ticket details, support reply, and resolution actions"
                className={cn("py-3 active:opacity-70", index > 0 && "border-t border-border")}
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
                <View className="mt-1 flex-row items-center justify-between">
                  <Text
                    className="flex-1 pr-2 font-inter-regular text-xs text-text-secondary"
                    numberOfLines={1}
                  >
                    {ticket.reference}
                    {ticket.category ? ` · ${ticket.category}` : ""}
                    {ticket.created_at ? ` · ${formatTicketDateLabel(ticket.created_at)}` : ""}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </View>
                {ticket.status === "resolved" ? (
                  <Text className="mt-1 font-inter-medium text-xs text-success">
                    Resolved — confirm or reopen
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <SupportTicketDetailSheet
        ticket={selectedTicket}
        onClose={() => setSelectedTicket(null)}
        onChanged={handleTicketChanged}
      />
    </>
  );
}
