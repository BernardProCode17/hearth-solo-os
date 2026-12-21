import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Badge, EmptyState, InlineError, ScreenHeader, type BadgeTone } from "@/components/ui";
import { VehicleFormModal } from "@/components/vehicles/VehicleFormModal";
import { useSafety } from "@/context/SafetyContext";
import { useVehicles } from "@/context/VehiclesContext";
import { cn } from "@/lib/cn";
import { goBackOr } from "@/lib/navigation";
import { getLocalTodayIso } from "@/lib/taskRules";
import {
  VEHICLE_DUE_SOON_DAYS,
  countDueVehicleReminders,
  getVehicleDateLine,
  getVehicleReminders,
  getVehicleTypeLabel,
  sortVehicles,
  type VehiclePayload,
  type VehicleReminderStatus,
} from "@/lib/vehicleRules";
import { hearthTokens, tabularNums } from "@/theme/tokens";
import type { IsoDate, VehicleRow } from "@/types/contracts";

function getReminderBadgeTone(status: VehicleReminderStatus): BadgeTone {
  if (status === "overdue") return "error";
  if (status === "due-soon") return "warning";
  return "neutral";
}

/**
 * Vehicles (#17, v1.3.1): cars / bikes / scooters with insurance + registration
 * renewal countdowns and last/next service dates. Reachable from More only
 * when the profile owns transport (`profiles.has_transport`).
 */
export default function VehiclesScreen() {
  const {
    vehicles,
    loading,
    refreshing,
    error,
    actionError,
    clearActionError,
    refresh,
    createVehicle,
    updateVehicle,
    deleteVehicle,
  } = useVehicles();
  const { profile } = useSafety();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleRow | null>(null);

  const todayIso = getLocalTodayIso();
  const hasTransport = profile?.has_transport ?? false;
  const sortedVehicles = sortVehicles(vehicles);
  const reminders = getVehicleReminders(sortedVehicles, todayIso);
  const dueCount = countDueVehicleReminders(reminders);
  const highlightReminders = reminders.slice(0, 3);

  const openAddModal = () => {
    setEditingVehicle(null);
    setModalVisible(true);
  };

  const openEditModal = (vehicle: VehicleRow) => {
    setEditingVehicle(vehicle);
    setModalVisible(true);
  };

  const handleSubmit = async (payload: VehiclePayload, vehicleId: string | null) => {
    if (vehicleId) {
      await updateVehicle(vehicleId, payload);
      return;
    }
    await createVehicle(payload);
  };

  const handleDelete = async (vehicle: VehicleRow) => {
    await deleteVehicle(vehicle.id);
  };

  const renderDateRow = (label: string, date: IsoDate | null, showCountdown: boolean) => {
    const line = getVehicleDateLine(date, todayIso);
    const toneClass = !date
      ? "text-text-secondary"
      : showCountdown && line.daysLeft !== null && line.daysLeft < 0
        ? "text-error"
        : showCountdown && line.daysLeft !== null && line.daysLeft <= VEHICLE_DUE_SOON_DAYS
          ? "text-warning"
          : "text-text-primary";
    return (
      <View className="flex-row items-center justify-between">
        <Text className="font-inter-medium text-xs text-text-secondary">{label}</Text>
        <Text style={tabularNums} className={cn("font-inter-semibold text-xs", toneClass)}>
          {line.dateLabel}
          {date && showCountdown ? ` · ${line.daysLabel}` : ""}
        </Text>
      </View>
    );
  };

  return (
    <View className="flex-1 bg-surface-secondary">
      <ScreenHeader
        title="Vehicles"
        backLabel="More"
        onBack={() => goBackOr("/more")}
        right={
          <Pressable
            onPress={openAddModal}
            accessibilityRole="button"
            accessibilityLabel="Add vehicle"
            className="flex-row items-center rounded-full border border-primary bg-surface px-3 py-1.5 active:opacity-80"
          >
            <Ionicons name="add" size={16} color={hearthTokens.colors.primary} />
            <Text className="ml-1 font-inter-semibold text-sm text-primary">Add</Text>
          </Pressable>
        }
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void refresh();
            }}
            tintColor={hearthTokens.colors.primary}
            colors={[hearthTokens.colors.primary]}
          />
        }
      >
        {!hasTransport ? (
          <View className="mb-3 flex-row items-start rounded-xl border border-primary bg-primary-soft px-3 py-2.5">
            <Ionicons name="information-circle-outline" size={16} color={hearthTokens.colors.primary} />
            <Text className="ml-2 flex-1 font-inter-medium text-xs text-primary">
              Vehicles is hidden from More until you turn on “I own a vehicle or transport” in
              Settings → Profile.
            </Text>
          </View>
        ) : null}

        {error ? (
          <InlineError
            message={error}
            actionLabel="Retry"
            onAction={() => {
              void refresh();
            }}
            className="mb-3"
          />
        ) : null}

        {actionError ? (
          <InlineError message={actionError} onDismiss={clearActionError} className="mb-3" />
        ) : null}

        {loading && vehicles.length === 0 ? (
          <View className="items-center py-10">
            <ActivityIndicator color={hearthTokens.colors.primary} />
          </View>
        ) : (
          <>
            {highlightReminders.length > 0 ? (
              <View className="mb-4 rounded-2xl border border-border bg-surface p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="font-inter-semibold text-base text-text-primary">
                    Key-date reminders
                  </Text>
                  {dueCount > 0 ? (
                    <Badge label={`${dueCount} due`} tone="warning" />
                  ) : (
                    <Badge label="On track" tone="success" />
                  )}
                </View>
                <View className="mt-2 gap-2.5">
                  {highlightReminders.map((reminder) => (
                    <View
                      key={`${reminder.vehicleId}-${reminder.kind}`}
                      className="flex-row items-center justify-between"
                    >
                      <View className="flex-1 pr-2">
                        <Text
                          className="font-inter-semibold text-sm text-text-primary"
                          numberOfLines={1}
                        >
                          {reminder.label}
                        </Text>
                        <Text
                          className="font-inter-regular text-xs text-text-secondary"
                          numberOfLines={1}
                        >
                          {reminder.vehicleName}
                        </Text>
                      </View>
                      <Badge
                        label={getVehicleDateLine(reminder.date, todayIso).daysLabel}
                        tone={getReminderBadgeTone(reminder.status)}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View className="mb-2 flex-row items-center justify-between">
              <Text className="font-inter-semibold text-base text-text-primary">
                Your vehicles
              </Text>
              <Text className="font-inter-regular text-xs text-text-secondary">
                {vehicles.length} {vehicles.length === 1 ? "vehicle" : "vehicles"}
              </Text>
            </View>


            {sortedVehicles.length > 0 ? (
              <View className="gap-3">
                {sortedVehicles.map((vehicle) => (
                  <View
                    key={vehicle.id}
                    className="rounded-2xl border border-border bg-surface p-4"
                  >
                    <View className="flex-row items-start">
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text
                            className="font-inter-semibold text-base text-text-primary"
                            numberOfLines={1}
                          >
                            {vehicle.name}
                          </Text>
                          <Badge label={getVehicleTypeLabel(vehicle.vehicle_type)} tone="neutral" />
                        </View>
                        {vehicle.make_model ? (
                          <Text className="mt-0.5 font-inter-regular text-sm text-text-secondary">
                            {vehicle.make_model}
                          </Text>
                        ) : null}
                        {vehicle.plate_or_serial ? (
                          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
                            Plate / serial: {vehicle.plate_or_serial}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable
                        onPress={() => openEditModal(vehicle)}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${vehicle.name}`}
                        hitSlop={8}
                        className="ml-2 h-8 w-8 items-center justify-center rounded-full bg-surface-secondary active:opacity-80"
                      >
                        <Ionicons
                          name="pencil-outline"
                          size={16}
                          color={hearthTokens.colors.primary}
                        />
                      </Pressable>
                    </View>

                    <View className="mt-3 gap-2 rounded-xl bg-surface-secondary p-3">
                      {renderDateRow("Insurance renewal", vehicle.insurance_renewal_date, true)}
                      {renderDateRow(
                        "Registration renewal",
                        vehicle.registration_renewal_date,
                        true,
                      )}
                      {renderDateRow("Next service", vehicle.next_service_date, true)}
                      {renderDateRow("Last service", vehicle.last_service_date, false)}
                    </View>

                    {vehicle.notes ? (
                      <Text className="mt-3 font-inter-regular text-sm text-text-secondary">
                        {vehicle.notes}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
              <EmptyState
                icon="car-outline"
                title="No vehicles yet"
                description="Tap Add to track insurance renewals, registration, and service dates for your car, bike, or scooter."
                actionLabel="Add vehicle"
                onAction={openAddModal}
                className="py-10"
              />
            )}
          </>
        )}
      </ScrollView>

      <VehicleFormModal
        visible={modalVisible}
        vehicle={editingVehicle}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
      />
    </View>
  );
}

