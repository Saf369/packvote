import { stableFingerprint } from "./hash.mjs";

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function maxDate(a, b) {
  if (!a) return b ?? null;
  if (!b) return a;
  return a >= b ? a : b;
}

function minDate(a, b) {
  if (!a) return b ?? null;
  if (!b) return a;
  return a <= b ? a : b;
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round(((sorted[middle - 1] + sorted[middle]) / 2) * 100) / 100
    : sorted[middle];
}

function countOptions(rows, key, limit = 10) {
  const counts = new Map();
  for (const row of rows) {
    for (const raw of asArray(row[key])) {
      if (typeof raw !== "string") continue;
      const value = raw.trim();
      if (!value) continue;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
    .slice(0, limit);
}

function monthsBetween(start, end) {
  if (!start || !end) return [];
  const from = new Date(`${start.slice(0, 10)}T00:00:00.000Z`);
  const to = new Date(`${end.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return [];
  const months = [];
  let year = from.getUTCFullYear();
  let month = from.getUTCMonth() + 1;
  while (year < to.getUTCFullYear() || (year === to.getUTCFullYear() && month <= to.getUTCMonth() + 1)) {
    months.push(month);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    if (months.length > 24) break;
  }
  return months;
}

/**
 * Converts submitted survey rows into one aggregate-only profile for Gemini.
 * Names, emails, participant ids, and free-text answers never leave this function.
 */
export function aggregatePreferences({ trip, preferences }) {
  const submitted = (preferences ?? []).filter(
    (row) => row && row.status === "submitted",
  );
  const budgets = submitted
    .map((row) => Number(row.budget))
    .filter((value) => Number.isFinite(value) && value > 0);
  const participantBudgetMedian = median(budgets);
  const floor = Math.max(0, Number(trip?.budgetMin) || 0);
  const configuredCeiling = Math.max(floor, Number(trip?.budgetMax) || floor);
  const participantCeiling = budgets.length > 0 ? Math.max(...budgets) : configuredCeiling;
  const ceiling = Math.max(floor, Math.min(configuredCeiling, participantCeiling));
  const target = budgets.length > 0
    ? Math.min(ceiling, Math.max(floor, participantBudgetMedian))
    : Math.round(((floor + ceiling) / 2) * 100) / 100;

  let startDate = trip?.startDate || null;
  let endDate = trip?.endDate || null;
  let dateConflictCount = 0;
  for (const row of submitted) {
    const nextStart = maxDate(startDate, row.availableFrom || null);
    const nextEnd = minDate(endDate, row.availableTo || null);
    if (nextStart && nextEnd && nextStart > nextEnd) {
      dateConflictCount += 1;
      continue;
    }
    startDate = nextStart;
    endDate = nextEnd;
  }

  const destinationCounts = countOptions(submitted, "preferredDestinations");
  for (const value of asArray(trip?.preferredDestinations)) {
    if (typeof value !== "string" || !value.trim()) continue;
    const trimmed = value.trim();
    const existing = destinationCounts.find((entry) => entry.value === trimmed);
    if (existing) existing.count += 1;
    else destinationCounts.push({ value: trimmed, count: 1 });
  }
  destinationCounts.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

  const aggregate = {
    trip: {
      startingLocation: typeof trip?.startingLocation === "string" ? trip.startingLocation.trim() : "",
      preferredDestinations: destinationCounts.slice(0, 10),
    },
    submittedCount: submitted.length,
    budget: {
      floor,
      target,
      ceiling,
      participantMin: budgets.length > 0 ? Math.min(...budgets) : 0,
      participantMax: budgets.length > 0 ? Math.max(...budgets) : 0,
      participantMedian: participantBudgetMedian,
    },
    dates: {
      start: startDate,
      end: endDate,
      months: monthsBetween(startDate, endDate),
      conflictCount: dateConflictCount,
    },
    interests: countOptions(submitted, "interests"),
    accommodation: countOptions(submitted, "accommodationPreferences"),
    food: countOptions(submitted, "foodPreferences"),
    transportation: countOptions(submitted, "transportationPreferences"),
    constraints: {
      specialRequirementsCount: submitted.filter(
        (row) => typeof row.specialRequirements === "string" && row.specialRequirements.trim(),
      ).length,
      additionalCommentsCount: submitted.filter(
        (row) => typeof row.additionalComments === "string" && row.additionalComments.trim(),
      ).length,
    },
  };

  return {
    ...aggregate,
    fingerprint: stableFingerprint(aggregate),
  };
}
