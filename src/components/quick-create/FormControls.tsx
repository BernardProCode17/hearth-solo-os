import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { cn } from "@/lib/cn";
import { keepwellTokens } from "@/theme/tokens";

export type QuickFormProps = {
  /** Called after a successful Supabase insert (sheet dismisses immediately). */
  onSaved: () => void;
};

export type QuickTextFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "decimal-pad" | "number-pad" | "phone-pad";
  multiline?: boolean;
  required?: boolean;
  autoCapitalize?: "none" | "sentences" | "words";
  accessibilityLabel?: string;
  editable?: boolean;
  /** Optional calm caption rendered under the input. */
  helperText?: string;
};

export function QuickTextField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  multiline = false,
  required = false,
  autoCapitalize = "sentences",
  accessibilityLabel,
  editable = true,
  helperText,
}: QuickTextFieldProps) {
  return (
    <View className="mt-3">
      <Text className="font-inter-medium text-sm text-text-secondary">
        {label}
        {required ? <Text className="text-error"> *</Text> : null}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={keepwellTokens.colors.textSecondary}
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        editable={editable}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: !editable }}
        textAlignVertical={multiline ? "top" : "center"}
        className={cn(
          "mt-1.5 rounded-xl border border-border bg-surface-secondary px-3 py-2.5 font-inter-regular text-base text-text-primary",
          multiline && "min-h-[84px]",
          !editable && "opacity-60",
        )}
      />
      {helperText ? (
        <Text className="mt-1 font-inter-regular text-xs text-text-secondary">{helperText}</Text>
      ) : null}
    </View>
  );
}

export type QuickChoiceOption<T extends string> = {
  value: T;
  label: string;
};

export type QuickChoiceRowProps<T extends string> = {
  label: string;
  options: QuickChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function QuickChoiceRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: QuickChoiceRowProps<T>) {
  return (
    <View className="mt-3">
      <Text className="font-inter-medium text-sm text-text-secondary">{label}</Text>
      <View className="mt-2 flex-row flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 active:opacity-80",
                selected ? "border-primary bg-primary-soft" : "border-border bg-surface",
              )}
            >
              <Text
                className={cn(
                  "font-inter-semibold text-sm",
                  selected ? "text-primary" : "text-text-secondary",
                )}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export type QuickToggleRowProps = {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

export function QuickToggleRow({
  label,
  description,
  value,
  onChange,
  disabled = false,
}: QuickToggleRowProps) {
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      className={cn(
        "mt-3 flex-row items-center rounded-xl border border-border bg-surface px-3 py-2.5 active:opacity-80",
        disabled && "opacity-60",
      )}
    >
      <View
        className={cn(
          "mr-2.5 h-5 w-5 items-center justify-center rounded-md border",
          value ? "border-primary bg-primary" : "border-border-strong bg-surface",
        )}
      >
        {value ? <Ionicons name="checkmark" size={13} color={keepwellTokens.colors.surface} /> : null}
      </View>
      <View className="flex-1">
        <Text className="font-inter-semibold text-sm text-text-primary">{label}</Text>
        {description ? (
          <Text className="font-inter-regular text-xs text-text-secondary">{description}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export type QuickSaveButtonProps = {
  label: string;
  saving: boolean;
  onPress: () => void;
};

export function QuickSaveButton({ label, saving, onPress }: QuickSaveButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={saving}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(
        "mt-5 flex-row items-center justify-center rounded-xl bg-primary px-5 py-3 active:opacity-80",
        saving && "opacity-70",
      )}
    >
      {saving ? (
        <ActivityIndicator color={keepwellTokens.colors.surface} />
      ) : (
        <Text className="font-inter-semibold text-base text-white">{label}</Text>
      )}
    </Pressable>
  );
}
