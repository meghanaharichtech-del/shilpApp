import React from "react";
import { StyleSheet, Text, View } from "react-native";

const format = (value) =>
  typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : "—";

function TotalsRow({ total, notAvailable, available, area = false }) {
  return (
    <View style={styles.row}>
      {[
        { label: "Total", value: total },
        { label: "Not available", value: notAvailable },
        { label: "Available", value: available },
      ].map(({ label, value }, index) => (
        <View
          key={label}
          style={[styles.metric, index > 0 && styles.metricDivider]}
          accessible
          accessibilityLabel={`${label}: ${format(value)}`}
        >
          <Text style={[styles.value, area && styles.areaValue]}>
            {format(value)}
          </Text>
          <Text style={styles.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export default function UnitAvailabilityTotals({ sheetTotals, blocks = [] }) {
  const summaries = Array.isArray(sheetTotals)
    ? sheetTotals.filter((summary) => typeof summary.totalUnits === "number")
    : [];
  if (!summaries.length) {
    const units = blocks.flatMap((block) =>
      (block.floors || []).flatMap((floor) => floor.units || []),
    );
    if (!units.length) return null;
    const available = units.filter(
      (unit) => unit.status === "available",
    ).length;
    return (
      <View style={styles.card}>
        {/* <Text accessibilityRole="header" style={styles.title}>
          All unit totals
        </Text>
        <Text style={styles.context}>Across all blocks and floors</Text> */}
        <TotalsRow
          total={units.length}
          notAvailable={units.length - available}
          available={available}
        />
      </View>
    );
  }
  return (
    <View style={styles.cards}>
      {summaries.map((summary, index) => (
        <View key={`${summary.sheet}-${index}`} style={styles.card}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>
              All unit totals
            </Text>
            <Text style={styles.scope}>All floors</Text>
          </View>
          <Text style={styles.context}>{summary.sheet}</Text>
          <Text style={styles.sectionLabel}>UNITS</Text>
          <TotalsRow
            total={summary.totalUnits}
            notAvailable={summary.notAvailableUnits}
            available={summary.availableUnits}
          />
          {typeof summary.totalArea === "number" && (
            <View style={styles.areaSection}>
              <Text style={styles.sectionLabel}>
                AREA · {summary.areaUnit === "sqyd" ? "SQ. YD." : "SQ. FT."}
              </Text>
              <TotalsRow
                area
                total={summary.totalArea}
                notAvailable={summary.notAvailableArea}
                available={summary.availableArea}
              />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { gap: 12 },
  card: {
    backgroundColor: "#fafafa",
    borderColor: "#e8e8e8",
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    gap: 12,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  title: { color: "#171717", fontSize: 14, fontWeight: "600" },
  scope: { color: "#888", fontSize: 10 },
  context: { color: "#777", fontSize: 11, lineHeight: 16 },
  sectionLabel: {
    color: "#888",
    fontSize: 9,
    fontWeight: "600",
    letterSpacing: 1,
  },
  row: { flexDirection: "row", alignItems: "stretch" },
  metric: { flex: 1, minWidth: 0, gap: 5, paddingRight: 8 },
  metricDivider: {
    borderLeftWidth: 1,
    borderLeftColor: "#e5e5e5",
    paddingLeft: 12,
  },
  value: {
    color: "#222",
    fontSize: 22,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  areaValue: { fontSize: 13 },
  label: { color: "#888", fontSize: 10, lineHeight: 14 },
  areaSection: {
    borderTopColor: "#e8e8e8",
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 12,
  },
});
