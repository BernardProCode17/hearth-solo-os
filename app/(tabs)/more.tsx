import type { ComponentProps } from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";

import { MoreSignOutButton } from "@/components/navigation/MoreSignOutButton";
import { SettingsGearButton } from "@/components/navigation/SettingsGearButton";
import {
  GroupedCard,
  ListRow,
  ScreenHeader,
  StatusDot,
  type StatusDotTone,
} from "@/components/ui";
import { useConsumables } from "@/context/ConsumablesContext";
import { useContacts } from "@/context/ContactsContext";
import { useDocuments } from "@/context/DocumentsContext";
import { useIdCards } from "@/context/IdCardsContext";
import { useNotes } from "@/context/NotesContext";
import { useRenterCare } from "@/context/RenterCareContext";
import { useSafety } from "@/context/SafetyContext";
import { useVehicles } from "@/context/VehiclesContext";
import { useWork } from "@/context/WorkContext";
import { KEEPWELL_APP_VERSION } from "@/lib/feedbackRules";
import { countExpiringIdCards } from "@/lib/idCardRules";
import {
  buildLeaseCountdown,
  countMaintenanceByStatus,
  selectActiveLease,
} from "@/lib/renterCareRules";
import { countLowStock } from "@/lib/supplyRules";
import { getLocalTodayIso } from "@/lib/taskRules";
import { countDueVehicleReminders, getVehicleReminders } from "@/lib/vehicleRules";
import { keepwellTokens, tabularNums } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type MoreLink = {
  key: string;
  label: string;
  description: string;
  href: Href;
  icon: IoniconName;
  /** Muted trailing count/label (e.g. "3 open"). */
  count?: string;
  /** Optional subtle status dot shown before the count. */
  dot?: StatusDotTone;
};

type MoreSection = {
  key: string;
  title: string;
  links: MoreLink[];
};

/**
 * More hub (#11, v1.5 UI 3): grouped white cards separated by hairline
 * dividers — Work & Supplies, Home & Care, Records & People, and App
 * (Settings, Profile, Docs & Help, and Feedback). Rows are flat `ListRow`s with muted
 * trailing counts and subtle status dots instead of loud badges. Vehicles only
 * appears when the profile owns transport (v1.3.1); Pet Care lives inside
 * Safety & ICE Card (gated by `home_profile.has_pets`). The header keeps the
 * Settings gear (right); Sign out is the last row of the App card (v1.5.3,
 * hidden while signed out) with its confirm modal. v1.14.1: the About Keepwell
 * OS card moved into this App section. v1.14.2: it is now an
 * `About Keepwell OS` row (v1.14.x · Updates, legal & app info) between
 * Feedback and Sign out that opens the dedicated `/about` screen.
 */
export default function MoreScreen() {
  const { consumables } = useConsumables();
  const { notes } = useNotes();
  const { documents } = useDocuments();
  const { jobs } = useWork();
  const { requests: maintenanceRequests, leases } = useRenterCare();
  const { profile } = useSafety();
  const { vehicles } = useVehicles();
  const { cards } = useIdCards();
  const { contacts } = useContacts();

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
  const expiringIdCount = countExpiringIdCards(cards, todayIso);

  const homeAndCareLinks: MoreLink[] = [
    {
      key: "maintenance",
      label: "Maintenance",
      description: "Repair requests",
      href: "/maintenance",
      icon: "construct-outline",
      count: openMaintenanceCount > 0 ? `${openMaintenanceCount} open` : undefined,
      dot: openMaintenanceCount > 0 ? "amber" : undefined,
    },
    {
      key: "lease",
      label: "Lease & Condition Log",
      description: "Lease dates & move-out log",
      href: "/lease",
      icon: "home-outline",
      count:
        leaseDaysLeft !== null
          ? leaseDaysLeft < 0
            ? "Ended"
            : `${leaseDaysLeft}d left`
          : undefined,
      dot:
        leaseDaysLeft !== null && leaseDaysLeft >= 0 && leaseDaysLeft <= 30
          ? "amber"
          : undefined,
    },
    ...(hasTransport
      ? [
          {
            key: "vehicles",
            label: "Vehicles",
            description: "Insurance & service dates",
            href: "/vehicles" as Href,
            icon: "car-outline" as IoniconName,
            count: dueVehicleCount > 0 ? `${dueVehicleCount} due` : undefined,
            dot: dueVehicleCount > 0 ? ("amber" as StatusDotTone) : undefined,
          },
        ]
      : []),
    {
      key: "safety",
      label: "Safety & ICE Card",
      description: "Medical & emergency info",
      href: "/safety",
      icon: "shield-checkmark-outline",
    },
  ];

  const sections: MoreSection[] = [
    {
      key: "work-supplies",
      title: "Work & Supplies",
      links: [
        {
          key: "work",
          label: "Work & Income",
          description: "Jobs & shifts",
          href: "/work",
          icon: "briefcase-outline",
          count: activeJobCount > 0 ? `${activeJobCount} active` : undefined,
        },
        {
          key: "supplies",
          label: "Supplies",
          description: "Restock list",
          href: "/supplies",
          icon: "cube-outline",
          count: lowSupplyCount > 0 ? `${lowSupplyCount} low` : undefined,
          dot: lowSupplyCount > 0 ? "amber" : undefined,
        },
      ],
    },
    {
      key: "home-care",
      title: "Home & Care",
      links: homeAndCareLinks,
    },
    {
      key: "records-people",
      title: "Records & People",
      links: [
        {
          key: "notes",
          label: "Notes",
          description: "Reference notes",
          href: "/notes",
          icon: "document-text-outline",
          count: notes.length > 0 ? `${notes.length}` : undefined,
        },
        {
          key: "vault",
          label: "Vault",
          description: "Home documents",
          href: "/vault",
          icon: "folder-open-outline",
          count: documents.length > 0 ? `${documents.length}` : undefined,
        },
        {
          key: "ids",
          label: "ID Cards",
          description: "Private IDs & scans",
          href: "/ids",
          icon: "id-card-outline",
          count: expiringIdCount > 0 ? `${expiringIdCount} expiring` : undefined,
          dot: expiringIdCount > 0 ? "amber" : undefined,
        },
        {
          key: "contacts",
          label: "Contacts",
          description: "People & services",
          href: "/contacts",
          icon: "people-outline",
          count: contacts.length > 0 ? `${contacts.length}` : undefined,
        },
      ],
    },
    {
      key: "app",
      title: "App",
      links: [
        {
          key: "settings",
          label: "Settings",
          description: "Home, preferences, data",
          href: "/settings",
          icon: "settings-outline",
        },
        {
          key: "profile",
          label: "Profile",
          description: "Photo & contact details",
          href: "/settings/profile",
          icon: "person-circle-outline",
        },
        {
          key: "docs",
          label: "Docs & Help",
          description: "How Keepwell OS works",
          href: "/docs" as Href,
          icon: "help-circle-outline",
        },
        {
          key: "feedback",
          label: "Feedback",
          description: "Send a note or idea",
          href: "/feedback" as Href,
          icon: "chatbubble-ellipses-outline",
        },
        {
          // v1.14.2: About sits between Feedback and Sign out and opens /about.
          key: "about",
          label: "About Keepwell OS",
          description: `v${KEEPWELL_APP_VERSION} · Updates, legal & app info`,
          href: "/about" as Href,
          icon: "information-circle-outline",
        },
      ],
    },
  ];

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="More" right={<SettingsGearButton />} />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 28 }}
      >
        {sections.map((section, sectionIndex) => (
          <View key={section.key} className={sectionIndex === 0 ? "mt-2" : "mt-5"}>
            <Text
              className="mb-2 font-inter-semibold text-[11px] uppercase text-text-secondary"
              style={{ letterSpacing: 0.9 }}
            >
              {section.title}
            </Text>
            <GroupedCard>
              {section.links.map((link, index) => (
                <ListRow
                  key={link.key}
                  title={link.label}
                  subtitle={link.description}
                  divider={index > 0}
                  showChevron
                  onPress={() => router.push(link.href)}
                  accessibilityLabel={link.label}
                  leading={
                    <View className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft">
                      <Ionicons name={link.icon} size={16} color={keepwellTokens.colors.primary} />
                    </View>
                  }
                  right={
                    link.count ? (
                      <View className="flex-row items-center">
                        {link.dot ? (
                          <View className="mr-1.5">
                            <StatusDot tone={link.dot} size={6} />
                          </View>
                        ) : null}
                        <Text
                          style={tabularNums}
                          className="font-inter-medium text-xs text-text-secondary"
                        >
                          {link.count}
                        </Text>
                      </View>
                    ) : undefined
                  }
                />
              ))}
              {section.key === "app" ? (
                <MoreSignOutButton divider={section.links.length > 0} />
              ) : null}
            </GroupedCard>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
