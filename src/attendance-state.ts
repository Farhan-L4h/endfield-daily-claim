export type AttendanceClaimability = "claimed" | "claimable" | "unknown";

export interface AttendanceState {
  claimability: AttendanceClaimability;
  hasToday: boolean | null;
  signInCount: number | null;
  raw: unknown;
}

/**
 * `hasToday` is the documented SKPORT attendance status signal. Do not infer
 * today's state from a streak count or from the index/day number of a reward:
 * those describe the attendance cycle, not necessarily today's availability.
 */
export function extractAttendance(data: unknown): AttendanceState {
  const value = data && typeof data === "object" ? data as Record<string, unknown> : {};
  const hasToday = typeof value.hasToday === "boolean" ? value.hasToday : null;
  const signInCountValue = value.signInCount ?? value.totalSignInDays;
  const signInCount = typeof signInCountValue === "number" && Number.isFinite(signInCountValue)
    ? signInCountValue
    : null;

  return {
    claimability: hasToday === true ? "claimed" : hasToday === false ? "claimable" : "unknown",
    hasToday,
    signInCount,
    raw: data
  };
}

