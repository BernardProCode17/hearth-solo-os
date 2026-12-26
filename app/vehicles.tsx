import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { ContextButton } from "@/components/navigation/ContextButton";
import {
  EmptyState,
  GroupedCard,
  InlineError,
  PrivateImage,
  ScreenHeader,
  StatusDot,
  type StatusDotTone,
} from "@/components/ui";
import {
  VehicleFormModal,
  type VehiclePhotoDraft,
} from "@/components/vehicles/VehicleFormModal";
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
import { keepwellTokens, tabularNums } from "@/theme/tokens";
import type { IsoDate, VehicleRow } from "@/types/contracts";

function getReminderDotTone(status: VehicleReminderStatus): StatusDotTone {
  if (status === "overdue") return "danger";
  if (status === "due-soon") return "amber";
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
    setVehiclePhoto,
  } = useVehicles();
  const { profile } = useSafety();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleRow | null>(null);
  const [photoVehicle, setPhotoVehicle] = useState<VehicleRow | null>(null);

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

  const handleSubmit = async (
    payload: VehiclePayload,
    vehicleId: string | null,
  ): Promise<string | null> => {
    if (vehicleId) {
      const updated = await updateVehicle(vehicleId, payload);
      return updated.id;
    }
    const created = await createVehicle(payload);
    return created.id;
  };

  const handlePhotoChange = async (
    vehicleId: string,
    change: { file: VehiclePhotoDraft | null; remove: boolean },
  ) => {
    await setVehiclePhoto(vehicleId, change);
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
    <View className="flex-1 bg-canvas">
      <ScreenHeader
        title="Vehicles"
        backLabel="More"
        onBack={() => goBackOr("/more")}
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 112 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void refresh();
            }}
            tintColor={keepwellTokens.colors.primary}
            colors={[keepwellTokens.colors.primary]}
          />
        }
      >
        {!hasTransport ? (
          <View className="mb-3 flex-row items-start rounded-xl border border-primary bg-primary-soft px-3 py-2.5">
            <Ionicons name="information-circle-outline" size={16} color={keepwellTokens.colors.primary} />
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
            <ActivityIndicator color={keepwellTokens.colors.primary} />
          </View>
        ) : (
          <>
            {highlightReminders.length > 0 ? (
              <GroupedCard
                className="mb-4"
                title="Key-date reminders"
                right={
                  <View className="flex-row items-center">
                    <StatusDot tone={dueCount > 0 ? "amber" : "sage"} size={6} />
                    <Text className="ml-1.5 font-inter-medium text-xs text-text-secondary">
                      {dueCount > 0 ? `${dueCount} due` : "On track"}
                    </Text>
                  </View>
                }
              >
                {highlightReminders.map((reminder, index) => (
                  <View
                    key={`${reminder.vehicleId}-${reminder.kind}`}
                    className={cn(
                      "flex-row items-center justify-between px-4 py-2.5",
                      index > 0 && "border-t border-border",
                    )}
                  >
                    <View className="flex-1 pr-2">
                      <Text
                        className="font-inter-medium text-sm text-text-primary"
                        numberOfLines={1}
                      >
                        {reminder.label}
                      </Text>
                      <Text
                        className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                        numberOfLines={1}
                      >
                        {reminder.vehicleName}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <StatusDot tone={getReminderDotTone(reminder.status)} size={6} />
                      <Text
                        style={tabularNums}
                        className="ml-1.5 font-inter-medium text-xs text-text-secondary"
                      >
                        {getVehicleDateLine(reminder.date, todayIso).daysLabel}
                      </Text>
                    </View>
                  </View>
                ))}
              </GroupedCard>
            ) : null}

            <View className="mb-2 flex-row items-center justify-between">
              <Text className="font-inter-semibold text-sm text-text-secondary">
                Your vehicles
              </Text>
              <Text className="font-inter-regular text-xs text-text-secondary">
                {vehicles.length} {vehicles.length === 1 ? "vehicle" : "vehicles"}
              </Text>
            </View>

            {sortedVehicles.length > 0 ? (
              <GroupedCard>
                {sortedVehicles.map((vehicle, index) => (
                  <View
                    key={vehicle.id}
                    className={cn("px-4 py-3", index > 0 && "border-t border-border")}
                  >
                    <View className="flex-row items-center">
                      {vehicle.photo_path ? (
                        <PrivateImage
                          storagePath={vehicle.photo_path}
                          accessibilityLabel={`View ${vehicle.name} photo`}
                          compact
                          className="mr-2.5 h-12 w-12 rounded-xl"
                          onPress={() => setPhotoVehicle(vehicle)}
                        />
                      ) : null}
                      <View className="flex-1 pr-2">
                        <Text
                          className="font-inter-medium text-sm text-text-primary"
                          numberOfLines={1}
                        >
                          {vehicle.name}
                        </Text>
                        <Text
                          className="mt-0.5 font-inter-regular text-[11px] text-text-secondary"
                          numberOfLines={1}
                        >
                          {[
                            getVehicleTypeLabel(vehicle.vehicle_type),
                            vehicle.make_model,
                            vehicle.plate_or_serial,
                          ]
                            .filter((part) => Boolean(part))
                            .join(" · ")}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => openEditModal(vehicle)}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${vehicle.name}`}
                        hitSlop={8}
                        className="h-8 w-8 items-center justify-center rounded-full active:bg-surface-secondary"
                      >
                        <Ionicons
                          name="pencil-outline"
                          size={15}
                          color={keepwellTokens.colors.textSecondary}
                        />
                      </Pressable>
                    </View>

                    <View className="mt-2 gap-1.5 border-t border-border pt-2">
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
                      <Text
                        className="mt-2 font-inter-regular text-xs text-text-secondary"
                        numberOfLines={2}
                      >
                        {vehicle.notes}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </GroupedCard>
            ) : (
              <EmptyState
                icon="car-outline"
                title="No vehicles yet"
                description="Tap the green + button to track insurance renewals, registration, and service dates for your car, bike, or scooter."
                actionLabel="Add vehicle"
                onAction={openAddModal}
                className="py-10"
              />
            )}
          </>
        )}
      </ScrollView>

      <ContextButton
        accessibilityLabel="Add vehicle"
        accessibilityHint="Opens the Add Vehicle form"
        onPress={openAddModal}
      />

      <VehicleFormModal
        visible={modalVisible}
        vehicle={editingVehicle}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        onPhotoChange={handlePhotoChange}
        onDelete={handleDelete}
      />

      <Modal
        visible={photoVehicle !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoVehicle(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/80 px-4">
          {photoVehicle?.photo_path ? (
            <PrivateImage
              storagePath={photoVehicle.photo_path}
              accessibilityLabel={`${photoVehicle.name} photo`}
              contentFit="contain"
              className="h-80 w-full rounded-2xl"
            />
          ) : null}
          <Pressable
            onPress={() => setPhotoVehicle(null)}
            accessibilityRole="button"
            accessibilityLabel="Close vehicle photo"
            className="mt-4 rounded-xl bg-surface px-5 py-2.5 active:opacity-80"
          >
            <Text className="font-inter-semibold text-sm text-text-primary">Close</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

