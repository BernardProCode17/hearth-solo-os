import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, Card, InlineError } from "@/components/ui";
import { useThemeColors } from "@/context/ThemeContext";
import { getSupportTicketStatusLabel } from "@/lib/supportRules";
import { getSupportTicketErrorMessage, listSupportTickets } from "@/lib/supportTickets";
import type { SupportTicketRow } from "@/types/contracts";
import type { BadgeTone } from "@/components/ui";

export type SupportTicketListProps = {
  signedIn: boolean;
  /** Bump to refetch (e.g. after a new ticket was saved). */
  refreshKey?: number;
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatTicketDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${MONTHS[parsed.getMonth()] ?? ""} ${parsed.getDate()}, ${parsed.getFullYear()}`;
}

function getStatusTone(status: string): BadgeTone {
  switch (status) {
    case "in_progress":
      return "primary";
    case "resolved":
      return "success";
    case "closed":
      return "neutral";
    default:
      return "warning";
  }
}

/**
 * "Your tickets" history (v1.10.0, Batch 4): the signed-in user's recent
 * support tickets (own rows via RLS) with their reference, subject, category,
 * status, and date.
 */
export function SupportTicketList({ signedIn, refreshKey = 0 }: SupportTicketListProps) {
  const colors = useThemeColors();
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!signedIn) {
      setTickets([]);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    void listSupportTickets()
      .then((rows) => {
        if (active) setTickets(rows);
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
  }, [signedIn, refreshKey, reloadKey]);

  if (!signedIn) return null;

  return (
    <Card className="mt-4">
      <View className="flex-row items-center justify-between">
        <View className="flex-1 flex-row items-center">
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
            <Ionicons name="receipt-outline" size={18} color={colors.primary} />
          </View>
          <Text className="font-inter-semibold text-base text-text-primary">Your tickets</Text>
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
          actionLabel="Retry"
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
            <View
              key={ticket.id}
              className={index > 0 ? "border-t border-border py-3" : "py-3"}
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
                  tone={getStatusTone(ticket.status)}
                />
              </View>
              <Text className="mt-1 font-inter-regular text-xs text-text-secondary">
                {ticket.reference}
                {ticket.category ? ` · ${ticket.category}` : ""}
                {ticket.created_at ? ` · ${formatTicketDate(ticket.created_at)}` : ""}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
