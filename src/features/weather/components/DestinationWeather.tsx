import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, DateField, Notice } from "@/components/ui";
import { getRepositories } from "@/db/repositories";
import { toErrorMessage } from "@/lib/errors";
import { spacing } from "@/theme";

import { contextLocation } from "../../places/discovery";
import { dateOfDay } from "../../planner/dayPlanRepository";
import type { DetailContext } from "../../planner/detail/shared";
import { useTrip } from "../../trips/hooks";
import { WeatherCard } from "./WeatherCard";

/** Destination weather (its own location, or the nearest place above it with one) and its planned day. */
export function DestinationWeather({ ctx }: { ctx: DetailContext }) {
  // A place can be planned by day number (“Day 2”): the trip's start turns that into a date.
  const tripStart = useTrip(ctx.tripId).trip?.startDate ?? null;
  const located = contextLocation(ctx.plan.nodes, ctx.node.id);
  const [planned, setPlanned] = useState<{
    date: string | null;
    dayNumber: number | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void getRepositories()
      .then(({ dayPlan }) => dayPlan.list(ctx.tripId))
      .then((days) => {
        const d = days.find((x) => x.nodeId === ctx.node.id);
        if (live)
          setPlanned(
            d
              ? { date: d.date, dayNumber: d.dayNumber }
              : { date: null, dayNumber: null },
          );
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ctx.tripId, ctx.node.id]);
  const plannedDate =
    planned?.date ??
    (planned?.dayNumber && tripStart
      ? dateOfDay(tripStart, planned.dayNumber)
      : null);

  const save = async (date: string) => {
    setError(null);
    try {
      const { dayPlan } = await getRepositories();
      await dayPlan.set(ctx.tripId, ctx.node.id, { date: date || null });
      setPlanned({ date: date || null, dayNumber: null });
    } catch (e) {
      setError(toErrorMessage(e, "Could not save the day."));
    }
  };

  return (
    <View style={styles.group} testID="detail-weather">
      <AppText variant="label" tone="textSecondary">
        Weather
      </AppText>
      <WeatherCard
        location={located?.location}
        name={ctx.node.name}
        plannedDate={plannedDate}
      />
      <DateField
        label="Planned day"
        value={plannedDate}
        onChange={(date) => void save(date)}
        clearable
        openAt={tripStart ?? undefined}
        helper="The day you plan to be here"
        testID="detail-planned-day"
      />
      {error ? <Notice tone="danger" title={error} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
});
