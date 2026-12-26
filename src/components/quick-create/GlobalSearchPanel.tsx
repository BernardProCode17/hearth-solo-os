import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { useBudget } from "@/context/BudgetContext";
import { useCalendarData } from "@/context/CalendarDataContext";
import { useConsumables } from "@/context/ConsumablesContext";
import { useContacts } from "@/context/ContactsContext";
import { useDocuments } from "@/context/DocumentsContext";
import { useIdCards } from "@/context/IdCardsContext";
import { useNotes } from "@/context/NotesContext";
import { usePurchases } from "@/context/PurchasesContext";
import { useRenterCare } from "@/context/RenterCareContext";
import { useTasks } from "@/context/TasksContext";
import { useVehicles } from "@/context/VehiclesContext";
import { useWork } from "@/context/WorkContext";
import { getLocalDateFromTimestamp } from "@/lib/calendarRules";
import { getContactRelationshipLabel } from "@/lib/contactRules";
import { formatCAD } from "@/lib/formatCAD";
import { getIdCardTypeLabel } from "@/lib/idCardRules";
import { getPurchaseCategoryLabel } from "@/lib/purchaseRules";
import { getMaintenanceStatusLabel } from "@/lib/renterCareRules";
import {
  buildSearchHref,
  isSearchQueryReady,
  searchDocs,
  SEARCH_KIND_LABELS,
  type SearchDoc,
} from "@/lib/searchRules";
import { getDocumentTypeLabel } from "@/lib/vaultRules";
import { getVehicleTypeLabel } from "@/lib/vehicleRules";
import { getJobTypeLabel } from "@/lib/workRules";
import { keepwellTokens } from "@/theme/tokens";

/**
 * Global Search (v1.7.0, QA batch 2): searches the household's in-memory
 * records from the Quick Create sheet (tasks, events, bills, expenses,
 * purchases, supplies, jobs, maintenance, leases, vehicles, notes, contacts,
 * vault documents, ID cards) and jumps to the matching screen.
 *
 * Privacy: ID cards match on label + card type only (never the document
 * number or any masked string); Vault documents match on title + doc type.
 */
export function GlobalSearchPanel() {
  const [query, setQuery] = useState("");
  const { tasks } = useTasks();
  const { events } = useCalendarData();
  const { bills, expenses } = useBudget();
  const { items: purchaseItems } = usePurchases();
  const { consumables } = useConsumables();
  const { jobs } = useWork();
  const { requests, leases } = useRenterCare();
  const { vehicles } = useVehicles();
  const { notes } = useNotes();
  const { contacts } = useContacts();
  const { documents } = useDocuments();
  const { cards } = useIdCards();

  const docs = useMemo<SearchDoc[]>(() => {
    const list: SearchDoc[] = [];
    for (const task of tasks) {
      list.push({
        kind: "task",
        id: task.id,
        title: task.title,
        subtitle: task.completed ? "Task · Done" : "Task",
        keywords: task.category ? [task.category] : [],
        query: null,
        date: task.due_date,
      });
    }
    for (const event of events) {
      list.push({
        kind: "event",
        id: event.id,
        title: event.title,
        subtitle: "Event",
        keywords: event.location ? [event.location] : [],
        query: null,
        date: getLocalDateFromTimestamp(event.starts_at),
      });
    }
    for (const bill of bills) {
      list.push({
        kind: "bill",
        id: bill.id,
        title: bill.name,
        subtitle: `Bill · ${formatCAD(bill.amount)}`,
        keywords: bill.category ? [bill.category] : [],
        query: null,
        date: null,
      });
    }
    for (const expense of expenses) {
      list.push({
        kind: "expense",
        id: expense.id,
        title: expense.title,
        subtitle: `Expense · ${formatCAD(expense.amount)}`,
        keywords: expense.category ? [expense.category] : [],
        query: null,
        date: expense.spent_on,
      });
    }
    for (const item of purchaseItems) {
      list.push({
        kind: "purchase",
        id: item.id,
        title: item.name,
        subtitle: `Purchase · ${item.status === "bought" ? "Bought" : "Planned"}`,
        keywords: [getPurchaseCategoryLabel(item.category), item.list_name ?? ""],
        query: null,
        date: item.planned_date,
      });
    }
    for (const item of consumables) {
      list.push({
        kind: "supply",
        id: item.id,
        title: item.name,
        subtitle: "Supply",
        keywords: item.category ? [item.category] : [],
        query: null,
        date: null,
      });
    }
    for (const job of jobs) {
      list.push({
        kind: "job",
        id: job.id,
        title: job.name,
        subtitle: `Job · ${getJobTypeLabel(job.job_type)}${job.is_active ? "" : " · Archived"}`,
        keywords: job.location ? [job.location] : [],
        query: null,
        date: null,
      });
    }
    for (const request of requests) {
      list.push({
        kind: "maintenance",
        id: request.id,
        title: request.title,
        subtitle: `Maintenance · ${getMaintenanceStatusLabel(request.status)}`,
        keywords: request.location_room ? [request.location_room] : [],
        query: null,
        date: request.scheduled_date,
      });
    }
    for (const lease of leases) {
      list.push({
        kind: "lease",
        id: lease.id,
        title: lease.property_label?.trim() || "Lease",
        subtitle: "Lease",
        keywords: lease.landlord_name ? [lease.landlord_name] : [],
        query: null,
        date: lease.lease_end,
      });
    }
    for (const vehicle of vehicles) {
      list.push({
        kind: "vehicle",
        id: vehicle.id,
        title: vehicle.name,
        subtitle: `Vehicle · ${getVehicleTypeLabel(vehicle.vehicle_type)}`,
        keywords: vehicle.make_model ? [vehicle.make_model] : [],
        query: null,
        date: null,
      });
    }
    for (const note of notes) {
      list.push({
        kind: "note",
        id: note.id,
        title: note.title,
        subtitle: "Note",
        keywords: [],
        query: note.title,
        date: null,
      });
    }
    for (const contact of contacts) {
      list.push({
        kind: "contact",
        id: contact.id,
        title: contact.full_name,
        subtitle: `Contact · ${getContactRelationshipLabel(contact.relationship)}`,
        keywords: [],
        query: contact.full_name,
        date: null,
      });
    }
    for (const document of documents) {
      list.push({
        kind: "document",
        id: document.id,
        title: document.title,
        subtitle: `Document · ${getDocumentTypeLabel(document.doc_type)}`,
        keywords: [],
        query: document.title,
        date: null,
      });
    }
    for (const card of cards) {
      list.push({
        kind: "id_card",
        id: card.id,
        title: card.label,
        subtitle: `ID card · ${getIdCardTypeLabel(card.card_type)}`,
        keywords: [],
        query: null,
        date: card.expiry_date,
      });
    }
    return list;
  }, [
    tasks,
    events,
    bills,
    expenses,
    purchaseItems,
    consumables,
    jobs,
    requests,
    leases,
    vehicles,
    notes,
    contacts,
    documents,
    cards,
  ]);

  const trimmed = query.trim();
  const ready = isSearchQueryReady(trimmed);
  const results = useMemo(() => searchDocs(docs, trimmed), [docs, trimmed]);

  const openResult = (doc: SearchDoc) => {
    const href = buildSearchHref(doc);
    router.replace({ pathname: href.pathname, params: href.params } as never);
  };

  return (
    <View className="pb-2">
      <View className="flex-row items-center rounded-xl border border-border bg-surface-secondary px-3">
        <Ionicons name="search-outline" size={18} color={keepwellTokens.colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search everything…"
          placeholderTextColor={keepwellTokens.colors.textSecondary}
          accessibilityLabel="Search everything"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          className="ml-2 flex-1 py-2.5 font-inter-regular text-base text-text-primary"
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery("")}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            className="active:opacity-70"
          >
            <Ionicons name="close-circle" size={18} color={keepwellTokens.colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {trimmed.length === 0 ? (
        <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
          Find tasks, events, bills, purchases, supplies, jobs, notes, contacts, documents and
          more. Type at least 2 letters.
        </Text>
      ) : !ready ? (
        <Text className="mt-3 font-inter-regular text-xs text-text-secondary">Keep typing…</Text>
      ) : results.length === 0 ? (
        <Text className="mt-3 font-inter-regular text-xs text-text-secondary">
          No matches for “{trimmed}”.
        </Text>
      ) : (
        <View className="mt-3">
          <Text className="mb-2 font-inter-medium text-xs text-text-secondary">
            {results.length} result{results.length === 1 ? "" : "s"}
          </Text>
          <View className="overflow-hidden rounded-2xl border border-border bg-surface">
            {results.map((result, index) => (
              <Pressable
                key={`${result.kind}:${result.id}`}
                onPress={() => openResult(result)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${SEARCH_KIND_LABELS[result.kind]} ${result.title}`}
                className={
                  index > 0
                    ? "flex-row items-center border-t border-border px-3 py-2.5 active:opacity-70"
                    : "flex-row items-center px-3 py-2.5 active:opacity-70"
                }
              >
                <View className="flex-1 pr-2">
                  <Text className="font-inter-medium text-sm text-text-primary" numberOfLines={1}>
                    {result.title}
                  </Text>
                  <Text
                    className="mt-0.5 font-inter-regular text-xs text-text-secondary"
                    numberOfLines={1}
                  >
                    {result.subtitle}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={keepwellTokens.colors.textSecondary}
                />
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
