export type AttendanceClaimability = "claimed" | "claimable" | "unknown";

export interface AttendanceState {
  claimability: AttendanceClaimability;
  hasToday: boolean | null;
  signInCount: number | null;
  raw: unknown;
}

export const ENDFIELD_CHECKIN_URL = "https://game.skport.com/endfield/sign-in";

export interface EndfieldRewardItem {
  id: string;
  name: string;
  count: number | string | null;
  itemUrl: string;
  iconUrl: string | null;
}

/** Build item links only from IDs actually returned by the attendance API. */
export function extractEndfieldRewardItems(data: unknown): EndfieldRewardItem[] {
  if (!data || typeof data !== "object") return [];
  const value = data as Record<string, unknown>;
  if (!Array.isArray(value.awardIds) || !value.resourceInfoMap || typeof value.resourceInfoMap !== "object") return [];
  const resources = value.resourceInfoMap as Record<string, unknown>;

  return value.awardIds.flatMap((award) => {
    if (!award || typeof award !== "object") return [];
    const idValue = (award as Record<string, unknown>).id;
    if (typeof idValue !== "string" && typeof idValue !== "number") return [];
    const id = String(idValue);
    const details = resources[id] && typeof resources[id] === "object"
      ? resources[id] as Record<string, unknown>
      : {};
    const icon = details.iconUrl ?? details.icon;
    return [{
      id,
      name: typeof details.name === "string" && details.name ? details.name : id,
      count: typeof details.count === "number" || typeof details.count === "string" ? details.count : null,
      itemUrl: `https://wiki.skland.com/endfield/detail?gameEntryId=${encodeURIComponent(id)}`,
      iconUrl: typeof icon === "string" && /^https?:\/\//.test(icon) ? icon : null
    }];
  });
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

