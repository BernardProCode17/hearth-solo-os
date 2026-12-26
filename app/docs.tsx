import type { ComponentProps } from "react";
import { ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { AccordionCard, ScreenHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { DOCS_SECTIONS, countDocsTopics } from "@/lib/docsContent";
import { goBackOr } from "@/lib/navigation";
import { keepwellTokens, tabularNums } from "@/theme/tokens";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

/**
 * Docs & Help (v1.5.1, More -> App): plain-language guide to every tab, the
 * main rooms (Maintenance, Lease, Vehicles, Safety, Notes, Vault, IDs,
 * Contacts), account settings, and the common workflows. Each section is an
 * AccordionCard; the first one starts open. v1.14.1: every topic renders a
 * one-line `summary` plus scannable bullet rows (and numbered `steps` for the
 * Common tasks how-tos) instead of a dense paragraph.
 */
export default function DocsScreen() {
  const topicCount = countDocsTopics();

  return (
    <View className="flex-1 bg-canvas">
      <ScreenHeader title="Docs & Help" backLabel="More" onBack={() => goBackOr("/more")} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="font-inter-regular text-sm text-text-secondary">
          {topicCount} short topics: what each tab does and how the common tasks work. Tap a section
          to open or close it.
        </Text>

        {DOCS_SECTIONS.map((section, sectionIndex) => (
          <AccordionCard
            key={section.key}
            title={section.title}
            icon={section.icon as IoniconName}
            defaultExpanded={sectionIndex === 0}
            right={
              <Text style={tabularNums} className="font-inter-medium text-xs text-text-secondary">
                {section.topics.length}
              </Text>
            }
          >
            {section.topics.map((topic, topicIndex) => (
              <View
                key={topic.key}
                className={cn("py-3", topicIndex > 0 && "border-t border-border")}
              >
                <View className="flex-row items-center">
                  <View className="mr-2.5 h-7 w-7 items-center justify-center rounded-lg bg-primary-soft">
                    <Ionicons
                      name={topic.icon as IoniconName}
                      size={14}
                      color={keepwellTokens.colors.primary}
                    />
                  </View>
                  <Text className="flex-1 font-inter-semibold text-sm text-text-primary">
                    {topic.title}
                  </Text>
                </View>
                <Text className="mt-1.5 font-inter-medium text-sm leading-5 text-text-primary">
                  {topic.summary}
                </Text>
                {topic.bullets.length > 0 ? (
                  <View className="mt-1.5">
                    {topic.bullets.map((bullet, bulletIndex) => (
                      <View key={bulletIndex} className="mt-1 flex-row">
                        <Text className="mr-2 font-inter-bold text-xs leading-5 text-primary">
                          •
                        </Text>
                        <Text className="flex-1 font-inter-regular text-xs leading-5 text-text-secondary">
                          {bullet}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {topic.steps ? (
                  <View className="mt-2">
                    {topic.steps.map((step, stepIndex) => (
                      <View key={stepIndex} className="mt-1 flex-row">
                        <Text
                          style={tabularNums}
                          className="mr-2 font-inter-semibold text-xs text-primary"
                        >
                          {stepIndex + 1}.
                        </Text>
                        <Text className="flex-1 font-inter-regular text-xs leading-5 text-text-secondary">
                          {step}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
          </AccordionCard>
        ))}
      </ScrollView>
    </View>
  );
}
