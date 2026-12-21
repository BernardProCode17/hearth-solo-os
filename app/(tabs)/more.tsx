import type { ComponentProps } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";

import { SettingsGearButton } from "@/components/navigation/SettingsGearButton";
import { Badge, Card, ScreenHeader, type BadgeTone } from "@/components/ui";
import { useConsumables } from "@/context/ConsumablesContext";
import { useDocuments } from "@/context/DocumentsContext";
import { useNotes } from "@/context/NotesContext";
import { useRenterCare } from "@/context/RenterCareContext";
import { useSafety } from "@/context/SafetyContext";
import { useVehicles } from "@/context/VehiclesContext";
import { useWork } from "@/context/WorkContext";
import { cn } from "@/lib/cn";
import {
  buildLeaseCountdown,
  countMaintenanceByStatus,
  selectActiveLease,
} from "@/lib/renterCareRules";
import { countLowStock } from "@/lib/supplyRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { countDueVehicleReminders, getVehicleReminders } from "@/lib/vehicleRules";
import { hearthTokens } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type MoreLink = {
  key: string;
  label: string;
  description: string;
  href: Href;
  icon: IoniconName;
  badge?: { label: string; tone: BadgeTone };
};

/**
 * More hub (#11): Supplies, Notes, Vault, Safety & ICE card with live counts,
 * Renter Care rows, and — only when the profile owns transport (v1.3.1) —
 * a Vehicles row. Top-right Settings gear → Settings (#12).
 */
export default function MoreScreen() {
  const { consumables } = useConsumables();
  const { notes } = useNotes();
  const { documents } = useDocuments();
  const { jobs } = useWork();
  const { requests: maintenanceRequests, leases } = useRenterCare();
  const { profile } = useSafety();
  const { vehicles } = useVehicles();

  const lowSupplyCount = countLowStock(consumables);
  const activeJobCount = jobs.filter((job) => job.is_active).length;
  const maintenanceCounts = countMaintenanceByStatus(maintenanceRequests);
  const openMaintenanceCount = maintenanceCounts.open + maintenanceCounts.in_progress;
  const todayIso = getLocalTodayIso();
  const activeLease = selectActiveLease(leases, todayIso);
  const leaseDaysLeft = activeLease
    ? buildLeaseCountdown(activeLease, todayIso).daysLeft
    : null;
  const hasTransport = profile?.has_transport ?? false;
  const dueVehicleCount = countDueVehicleReminders(getVehicleReminders(vehicles, todayIso));

  const vehiclesLink: MoreLink | null = hasTransport
    ? {
        key: "vehicles",
        label: "Vehicles",
        description: "Insurance, registration, and service dates",
        href: "/vehicles",
        icon: "car-outline",
        badge:
          dueVehicleCount > 0
            ? { label: `${dueVehicleCount} due`, tone: "warning" }
            : undefined,
      }
    : null;

  const links: MoreLink[] = [
    {
      key: "work",
      label: "Work & Income",
      description: "Jobs, shifts, and estimated take-home",
      href: "/work",
      icon: "briefcase-outline",
      badge:
        activeJobCount > 0
          ? { label: `${activeJobCount} active`, tone: "primary" }
          : undefined,
    },
    {
      key: "maintenance",
      label: "Maintenance",
      description: "Repair requests, priority, and key dates",
      href: "/maintenance",
      icon: "construct-outline",
      badge:
        openMaintenanceCount > 0
          ? { label: `${openMaintenanceCount} open`, tone: "warning" }
          : undefined,
    },
    {
      key: "lease",
      label: "Lease & Condition Log",
      description: "Countdowns, notice deadline, and move-in/out log",
      href: "/lease",
      icon: "home-outline",
      badge:
        leaseDaysLeft !== null
          ? {
              label: leaseDaysLeft < 0 ? "Ended" : `${leaseDaysLeft}d left`,
              tone:
                leaseDaysLeft < 0 ? "neutral" : leaseDaysLeft <= 30 ? "warning" : "primary",
            }
          : undefined,
    },
    ...(vehiclesLink ? [vehiclesLink] : []),
    {
      key: "supplies",
      label: "Supplies",
      description: "Restock household consumables",
      href: "/supplies",
      icon: "cube-outline",
      badge:
        lowSupplyCount > 0 ? { label: `${lowSupplyCount} low`, tone: "warning" } : undefined,
    },
    {
      key: "notes",
      label: "Notes",
      description: "Searchable reference notes",
      href: "/notes",
      icon: "document-text-outline",
      badge: notes.length > 0 ? { label: `${notes.length}`, tone: "neutral" } : undefined,
    },
    {
      key: "vault",
      label: "Vault",
      description: "Home documents in one place",
      href: "/vault",
      icon: "folder-open-outline",
      badge:
        documents.length > 0 ? { label: `${documents.length}`, tone: "neutral" } : undefined,
    },
    {
      key: "safety",
      label: "Safety & ICE Card",
      description: "Medical info, contacts, and pet care",
      href: "/safety",
      icon: "shield-checkmark-outline",
    },
  ];

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader title="More" right={<SettingsGearButton />} />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 }}
      >
        <Card className="p-0">
          {links.map((link, index) => (
            <Pressable
              key={link.key}
              onPress={() => router.push(link.href)}
              accessibilityRole="button"
              accessibilityLabel={link.label}
              className={cn(
                "flex-row items-center px-4 py-3.5 active:bg-surface-secondary",
                index > 0 && "border-t border-border",
              )}
            >
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
                <Ionicons name={link.icon} size={20} color={hearthTokens.colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-inter-semibold text-base text-text-primary">
                  {link.label}
                </Text>
                <Text className="font-inter-regular text-sm text-text-secondary">
                  {link.description}
                </Text>
              </View>
              {link.badge ? (
                <Badge label={link.badge.label} tone={link.badge.tone} className="mr-2" />
              ) : null}
              <Ionicons
                name="chevron-forward"
                size={18}
                color={hearthTokens.colors.textSecondary}
              />
            </Pressable>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
