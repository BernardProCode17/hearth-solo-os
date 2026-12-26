import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { QuickChoiceRow, QuickTextField } from "@/components/quick-create/FormControls";
import { Card, InlineError } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useSafety } from "@/context/SafetyContext";
import { useThemeColors } from "@/context/ThemeContext";
import { cn } from "@/lib/cn";
import { KEEPWELL_APP_VERSION } from "@/lib/feedbackRules";
import { pickPhotosFromLibrary, type PickedPhoto } from "@/lib/photoPicker";
import { sendSupportEmail, type SupportEmailAttachment } from "@/lib/supportEmail";
import {
  SUPPORT_CATEGORIES,
  buildSupportTicketEmailBody,
  buildSupportTicketEmailSubject,
  buildSupportTicketReference,
  getSupportEmail,
  getSupportEmailErrorMessage,
  getSupportEmailStatusNotice,
  getSupportEmailUnavailableMessage,
  validateSupportTicketDraft,
  type SupportCategory,
} from "@/lib/supportRules";
import { getSupportTicketErrorMessage, submitSupportTicket } from "@/lib/supportTickets";
import { uploadVaultFile } from "@/lib/vaultStorage";
import type { SupportTicketRow } from "@/types/contracts";

const CATEGORY_OPTIONS: { value: SupportCategory; label: string }[] = SUPPORT_CATEGORIES.map(
  (category) => ({ value: category, label: category }),
);

export type SupportTicketFormProps = {
  /** Called after a ticket row was saved (refresh the history list). */
  onTicketSaved?: (ticket: SupportTicketRow) => void;
};

/**
 * Feedback -> Email support ticket form (v1.10.0, Batch 4): subject, category,
 * message, and an optional screenshot. Signed-in users get a logged ticket
 * (`public.support_tickets`) with a reference like KW-261224-7F3A; the
 * compose sheet then opens addressed to support with the ticket details and
 * the screenshot attached (web falls back to a mailto: draft, no attachments).
 */
export function SupportTicketForm({ onTicketSaved }: SupportTicketFormProps) {
  const { user } = useAuth();
  const { profile } = useSafety();
  const colors = useThemeColors();

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<SupportCategory>("Bug");
  const [message, setMessage] = useState("");
  const [screenshot, setScreenshot] = useState<PickedPhoto | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const supportEmail = getSupportEmail();

  const clearFeedback = () => {
    setNotice(null);
    setError(null);
  };

  const handlePickScreenshot = async () => {
    if (sending) return;
    clearFeedback();
    const result = await pickPhotosFromLibrary({
      limit: 1,
      namePrefix: "support-screenshot",
      permissionMessage: "Allow photo access to attach a screenshot to your ticket.",
    });
    if (result.error) setError(result.error);
    const picked = result.photos[0];
    if (picked) setScreenshot(picked);
  };

  const handleSubmit = async () => {
    if (sending) return;
    setNotice(null);
    setError(null);

    const validated = validateSupportTicketDraft({ subject, category, message });
    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setSending(true);
    const payload = validated.payload;
    const reference = buildSupportTicketReference();
    const platform = Platform.OS;
    let ticket: SupportTicketRow | null = null;
    let screenshotPath: string | null = null;
    let dbWarning: string | null = null;

    try {
      // 1) Upload the optional screenshot to the private vault bucket.
      if (user && screenshot) {
        try {
          const uploaded = await uploadVaultFile(user.id, screenshot, { folder: "support" });
          screenshotPath = uploaded.storage_path;
        } catch (uploadError) {
          dbWarning =
            uploadError instanceof Error
              ? `Screenshot not saved: ${uploadError.message}`
              : "Screenshot not saved to your account.";
        }
      }

      // 2) Log the ticket in Supabase (best effort — the email still goes out).
      if (user) {
        try {
          ticket = await submitSupportTicket(user.id, payload, {
            reference,
            appVersion: KEEPWELL_APP_VERSION,
            platform,
            contactEmail: user.email ?? null,
            screenshotPath,
          });
        } catch (insertError) {
          dbWarning = getSupportTicketErrorMessage(insertError);
        }
      }

      // 3) Hand the ticket to the mail app addressed to support.
      const finalReference = ticket?.reference ?? reference;
      const content = {
        subject: buildSupportTicketEmailSubject({
          reference: finalReference,
          subject: payload.subject,
          category: payload.category,
          appVersion: KEEPWELL_APP_VERSION,
        }),
        body: buildSupportTicketEmailBody({
          reference: finalReference,
          subject: payload.subject,
          category: payload.category,
          message: payload.message,
          contactEmail: user?.email ?? null,
          appVersion: KEEPWELL_APP_VERSION,
          platform,
          screenshotName: screenshot?.name ?? null,
          senderName: profile?.full_name ?? null,
        }),
      };
      const attachment: SupportEmailAttachment | null = screenshot
        ? { kind: "local", uri: screenshot.uri }
        : screenshotPath
          ? { kind: "vault", path: screenshotPath }
          : null;

      const result = await sendSupportEmail(content, attachment);
      if (!result.ok) {
        Alert.alert("No email app available", getSupportEmailUnavailableMessage());
        if (ticket) {
          setNotice(
            `Ticket ${ticket.reference} is saved in Feedback — email ${supportEmail} when you can.`,
          );
          onTicketSaved?.(ticket);
        }
        return;
      }

      const parts = [getSupportEmailStatusNotice(result.status, finalReference)];
      if (!user) parts.push("Sign in to keep a ticket history.");
      if (dbWarning) parts.push(dbWarning);
      if (result.warning) parts.push(result.warning);
      setNotice(parts.join(" "));
      if (ticket) onTicketSaved?.(ticket);
      setSubject("");
      setMessage("");
      setScreenshot(null);
    } catch (submitError) {
      setError(getSupportEmailErrorMessage(submitError));
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <View className="flex-row items-center">
        <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
          <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
        </View>
        <View className="flex-1">
          <Text className="font-inter-semibold text-base text-text-primary">Email support</Text>
          <Text className="mt-0.5 font-inter-regular text-xs text-text-secondary">
            To {supportEmail}
          </Text>
        </View>
      </View>

      {!user ? (
        <Text className="mt-2 font-inter-regular text-xs text-text-secondary">
          You can draft the email now. Sign in first if you want the ticket saved to your account.
        </Text>
      ) : null}

      <QuickTextField
        label="Subject"
        value={subject}
        onChangeText={(value) => {
          setSubject(value);
          clearFeedback();
        }}
        placeholder="e.g. Vault document won't open"
        required
        editable={!sending}
      />
      <QuickChoiceRow
        label="Category"
        options={CATEGORY_OPTIONS}
        value={category}
        onChange={(value) => {
          setCategory(value);
          clearFeedback();
        }}
      />
      <QuickTextField
        label="What happened?"
        value={message}
        onChangeText={(value) => {
          setMessage(value);
          clearFeedback();
        }}
        placeholder="Tell us what you were doing, what you expected, and what happened instead."
        multiline
        required
        editable={!sending}
      />

      <Text className="mt-4 font-inter-medium text-sm text-text-secondary">
        Screenshot (optional)
      </Text>
      {screenshot ? (
        <View className="mt-2 flex-row items-center">
          <View style={{ width: 72, height: 72 }}>
            <Image
              source={{ uri: screenshot.uri }}
              style={{ width: 72, height: 72 }}
              resizeMode="cover"
              className="rounded-xl border border-border"
              accessibilityLabel="Selected support screenshot"
            />
            <Pressable
              onPress={() => {
                setScreenshot(null);
                clearFeedback();
              }}
              disabled={sending}
              accessibilityRole="button"
              accessibilityLabel="Remove screenshot"
              hitSlop={8}
              className="h-6 w-6 items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
              style={{ position: "absolute", right: -6, top: -6 }}
            >
              <Text className="font-inter-bold text-xs text-error">×</Text>
            </Pressable>
          </View>
          <Text
            className="ml-3 flex-1 font-inter-regular text-xs text-text-secondary"
            numberOfLines={2}
          >
            {screenshot.name}
          </Text>
        </View>
      ) : (
        <Pressable
          onPress={() => void handlePickScreenshot()}
          disabled={sending}
          accessibilityRole="button"
          accessibilityLabel="Attach a screenshot"
          className="mt-2 flex-row items-center self-start rounded-full border border-primary bg-surface px-3.5 py-1.5 active:opacity-80"
        >
          <Ionicons name="image-outline" size={15} color={colors.primary} />
          <Text className="ml-1.5 font-inter-semibold text-sm text-primary">Attach screenshot</Text>
        </Pressable>
      )}

      <Pressable
        onPress={() => void handleSubmit()}
        disabled={sending}
        accessibilityRole="button"
        accessibilityLabel="Email support"
        className={cn(
          "mt-4 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
          sending && "opacity-60",
        )}
      >
        {sending ? (
          <ActivityIndicator color={colors.surface} />
        ) : (
          <>
            <Ionicons name="mail-outline" size={17} color={colors.surface} />
            <Text className="ml-1.5 font-inter-semibold text-base text-white">Email support</Text>
          </>
        )}
      </Pressable>

      {notice ? (
        <Text className="mt-2 text-center font-inter-medium text-xs text-success">{notice}</Text>
      ) : null}
      {error ? (
        <InlineError message={error} className="mt-2" onDismiss={() => setError(null)} />
      ) : null}
      <Text className="mt-2 text-center font-inter-regular text-xs text-text-secondary">
        App version {KEEPWELL_APP_VERSION} and your platform are included so support can help faster.
        Support replies right here in the app — open the ticket under Your tickets to read the thread
        and reply. Tickets and replies stay private to your account.
      </Text>
    </Card>
  );
}
