import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, X } from "lucide-react-native";
import {
  categoryChipColors,
  statusChipColors,
} from "../utils/propertyChipColors";
import { theme } from "../utils/theme";

const statuses = [
  {
    value: "all",
    title: "All statuses",
    description: "Show every project stage",
  },
  {
    value: "current",
    title: "Current projects",
    description: "Under construction and ready to move",
  },
  {
    value: "coming-soon",
    title: "Coming soon",
    description: "Upcoming projects",
  },
  {
    value: "under-construction",
    title: "Under construction",
    description: "Projects currently being built",
  },
  {
    value: "ready-possession",
    title: "Ready to move",
    description: "Ready for possession",
  },
];
const sorts = [
  { value: "newest", title: "Newest first" },
  { value: "oldest", title: "Oldest first" },
  { value: "price-low", title: "Price: low to high" },
  { value: "price-high", title: "Price: high to low" },
];
export default function ProjectFiltersModal({
  visible,
  onClose,
  category,
  status,
  sort,
  onApply,
}) {
  const [draft, setDraft] = useState({ category, status, sort });
  const select = (key, value) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close property filters"
          onPress={onClose}
        />
        <SafeAreaView edges={["bottom"]} style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={styles.title}>Filter properties</Text>
              <Text style={styles.subtitle}>
                Choose a type, project stage, and sort order.
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              hitSlop={10}
              style={styles.close}
            >
              <X size={22} color="#374151" />
            </Pressable>
          </View>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            showsVerticalScrollIndicator
            contentContainerStyle={styles.content}
          >
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Property type</Text>
              <Text style={styles.hint}>
                What kind of property are you looking for?
              </Text>
              <View style={styles.chips}>
                {["All", "Residential", "Commercial", "Plot"].map((value) => (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: draft.category === value }}
                    onPress={() => select("category", value)}
                    style={[
                      styles.chip,
                      draft.category === value && {
                        backgroundColor:
                          categoryChipColors(value).backgroundColor,
                        borderColor: categoryChipColors(value).color,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        draft.category === value && {
                          color: categoryChipColors(value).color,
                        },
                      ]}
                    >
                      {value === "All" ? "All types" : value}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Project status</Text>
              <Text style={styles.hint}>Choose the stage of the project.</Text>
              {statuses.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: draft.status === option.value,
                  }}
                  onPress={() => select("status", option.value)}
                  style={[
                    styles.row,
                    draft.status === option.value && {
                      backgroundColor: statusChipColors(option.value)
                        .backgroundColor,
                      borderColor: statusChipColors(option.value).color,
                    },
                  ]}
                >
                  <View style={styles.rowBody}>
                    <Text
                      style={[
                        styles.optionTitle,
                        draft.status === option.value && {
                          color: statusChipColors(option.value).color,
                        },
                      ]}
                    >
                      {option.title}
                    </Text>
                    <Text style={styles.description}>{option.description}</Text>
                  </View>
                  <View
                    style={[
                      styles.radio,
                      draft.status === option.value && {
                        backgroundColor: statusChipColors(option.value).color,
                        borderColor: statusChipColors(option.value).color,
                      },
                    ]}
                  >
                    {draft.status === option.value && (
                      <Check size={13} color="white" />
                    )}
                  </View>
                </Pressable>
              ))}
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Sort order</Text>
              <Text style={styles.hint}>
                Change the order of matching properties.
              </Text>
              <View style={styles.chips}>
                {sorts.map((option) => (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: draft.sort === option.value,
                    }}
                    onPress={() => select("sort", option.value)}
                    style={[
                      styles.chip,
                      draft.sort === option.value && styles.selected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        draft.sort === option.value && styles.selectedText,
                      ]}
                    >
                      {option.title}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setDraft({ category: "All", status: "all", sort: "newest" })
              }
              style={styles.reset}
            >
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onApply(draft);
                onClose();
              }}
              style={styles.apply}
            >
              <Text style={styles.applyText}>Apply filters</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheet: {
    maxHeight: "90%",
    backgroundColor: "white",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D5DB",
    marginTop: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  title: { fontFamily: theme.fonts.bold, fontSize: 20, color: "#111827" },
  subtitle: {
    fontFamily: theme.fonts.regular,
    fontSize: 12,
    color: "#6B7280",
    marginTop: 4,
  },
  close: { padding: 8 },
  content: { padding: 20, gap: 24 },
  section: { gap: 8 },
  sectionTitle: {
    fontFamily: theme.fonts.bold,
    fontSize: 15,
    color: "#111827",
  },
  hint: {
    fontFamily: theme.fonts.regular,
    fontSize: 12,
    color: "#6B7280",
    marginBottom: 4,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    backgroundColor: "#F9FAFB",
  },
  chipText: { fontFamily: theme.fonts.medium, fontSize: 13, color: "#374151" },
  selected: { backgroundColor: "#111827", borderColor: "#111827" },
  selectedText: { color: "#FFFFFF" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 12,
  },
  rowBody: { flex: 1 },
  optionTitle: {
    fontFamily: theme.fonts.semiBold,
    fontSize: 13,
    color: "#1F2937",
  },
  description: {
    fontFamily: theme.fonts.regular,
    fontSize: 11,
    color: "#6B7280",
    marginTop: 3,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#9CA3AF",
    alignItems: "center",
    justifyContent: "center",
  },
  footer: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  reset: {
    paddingHorizontal: 24,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
  },
  resetText: {
    fontFamily: theme.fonts.semiBold,
    color: "#374151",
    fontSize: 14,
  },
  apply: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    backgroundColor: "#111827",
  },
  applyText: { color: "white", fontFamily: theme.fonts.bold, fontSize: 14 },
});
