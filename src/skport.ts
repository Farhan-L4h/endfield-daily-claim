import type { AccountConfig } from "./config";
import { ENDFIELD_CHECKIN_URL, extractAttendance, extractEndfieldRewardItems } from "./attendance-state";

const GRYPHLINE = "https://as.gryphline.com";
const SKPORT = "https://zonai.skport.com";
const APP_CODE = "6eb76d4e13aa36e6";
const PLATFORM = "3";
const VERSION = "1.0.0";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

type ApiEnvelope<T = any> = { code?: number; message?: string; msg?: string; data?: T };

async function requestJson<T>(url: string, init: RequestInit): Promise<ApiEnvelope<T>> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
  const raw = await response.text();
  let parsed: any;
  try { parsed = JSON.parse(raw); } catch { throw new Error(`SKPORT returned non-JSON (${response.status}).`); }
  if (!response.ok) throw new Error(`SKPORT HTTP ${response.status}: ${parsed?.message ?? parsed?.msg ?? "request failed"}`);
  if (typeof parsed?.code === "number" && parsed.code !== 0) {
    throw new Error(`SKPORT API ${parsed.code}: ${parsed.message ?? parsed.msg ?? "unknown error"}`);
  }
  return parsed as ApiEnvelope<T>;
}

function md5(value: string): string {
  return Bun.CryptoHasher.hash("md5", value, "hex");
}
function hmacSha256(key: string, value: string): string {
  return new Bun.CryptoHasher("sha256", key).update(value).digest("hex");
}

function signV2(path: string, body: string, timestamp: string, salt: string): string {
  const header = JSON.stringify({ platform: PLATFORM, timestamp, dId: "", vName: VERSION });
  const payload = `${path}${body}${timestamp}${header}`;
  return md5(hmacSha256(salt, payload));
}

function baseHeaders(language: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "User-Agent": UA,
    "Accept": "application/json, text/plain, */*",
    "Origin": "https://game.skport.com",
    "Referer": "https://game.skport.com/",
    "sk-language": language,
    "sk-platform": PLATFORM,
    "sk-version": VERSION
  };
}

async function exchangeAccountToken(accountToken: string, language: string) {
  const result = await requestJson<any>(`${GRYPHLINE}/user/oauth2/v2/grant`, {
    method: "POST",
    headers: { ...baseHeaders(language), "x-language": language, "Origin": "https://game.skport.com" },
    body: JSON.stringify({ token: accountToken, appCode: APP_CODE, type: 0 })
  });
  const code = result.data?.code ?? result.data?.oauthCode;
  if (!code) throw new Error("OAuth grant did not return an authorization code. ACCOUNT_TOKEN may be expired.");
  return String(code);
}

async function createCredential(oauthCode: string, language: string) {
  const path = "/web/v1/user/auth/generate_cred_by_code";
  const result = await requestJson<any>(`${SKPORT}${path}`, {
    method: "POST",
    headers: baseHeaders(language),
    body: JSON.stringify({ kind: 1, code: oauthCode })
  });
  const cred = result.data?.cred;
  if (!cred) throw new Error("SKPORT did not return a credential.");
  return String(cred);
}

async function refreshSigningToken(cred: string, language: string) {
  const path = "/web/v1/auth/refresh";
  const result = await requestJson<any>(`${SKPORT}${path}`, {
    method: "GET",
    headers: { ...baseHeaders(language), cred }
  });
  const data = result.data ?? {};
  const salt = data.token ?? data.salt ?? data.sign ?? data.signToken;
  if (!salt) throw new Error("Could not obtain SKPORT signing salt; API response format may have changed.");
  return { signToken: String(salt), salt: String(salt) };
}

async function signedRequest<T>(
  path: string, method: "GET" | "POST", cred: string, signToken: string,
  salt: string, language: string, role?: string, body = ""
): Promise<ApiEnvelope<T>> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const headers: Record<string, string> = {
    ...baseHeaders(language),
    "cred": cred,
    "sign": signV2(path, body, timestamp, salt),
    "timestamp": timestamp,
    "platform": PLATFORM,
    "vName": VERSION
  };
  if (role) headers["sk-game-role"] = role;
  return requestJson<T>(`${SKPORT}${path}`, {
    method, headers, ...(method === "POST" ? { body } : {})
  });
}

interface Session {
  cred: string;
  signToken: string;
  salt: string;
}
async function authenticate(account: AccountConfig): Promise<Session> {
  const oauthCode = await exchangeAccountToken(account.accountToken, account.language);
  const cred = await createCredential(oauthCode, account.language);
  const signing = await refreshSigningToken(cred, account.language);
  return { cred, ...signing };
}

async function getRoles(account: AccountConfig, session: Session): Promise<string[]> {
  const path = "/api/v1/game/player/binding";
  const result = await signedRequest<any>(path, "GET", session.cred, session.signToken, session.salt, account.language);
  const list = result.data?.list ?? [];
  const game = list.find((item: any) => item.appCode === "endfield");
  const roles: string[] = [];
  for (const binding of game?.bindingList ?? []) {
    const candidates = [binding.defaultRole, ...(binding.roles ?? [])].filter(Boolean);
    for (const role of candidates) {
      if (role.roleId && role.serverId) {
        const formatted = `3_${role.roleId}_${role.serverId}`;
        if (!roles.includes(formatted)) roles.push(formatted);
      }
    }
  }
  if (!roles.length) throw new Error("No Endfield character binding found on this SKPORT account.");
  return roles;
}

export interface ClaimResult {
  account: string;
  role: string;
  status: "claimed" | "already_claimed" | "claim_unverified";
  signInCount: number | null;
  reward: unknown;
  rewardItems: ReturnType<typeof extractEndfieldRewardItems>;
  proofUrl: string;
  message: string;
}

export async function getAccountStatus(account: AccountConfig) {
  const session = await authenticate(account);
  const roles = await getRoles(account, session);
  const results = [];
  for (const role of roles) {
    const path = "/web/v1/game/endfield/attendance";
    const data = await signedRequest<any>(path, "GET", session.cred, session.signToken, session.salt, account.language, role);
    const status = extractAttendance(data.data ?? {});
    results.push({ account: account.accountName, role, ...status, proofUrl: ENDFIELD_CHECKIN_URL });
  }
  return results;
}

export async function claimAccount(account: AccountConfig): Promise<ClaimResult[]> {
  const session = await authenticate(account);
  const roles = await getRoles(account, session);
  const results: ClaimResult[] = [];
  for (const role of roles) {
    const path = "/web/v1/game/endfield/attendance";
    const before = await signedRequest<any>(path, "GET", session.cred, session.signToken, session.salt, account.language, role);
    const status = extractAttendance(before.data ?? {});
    if (status.claimability === "claimed") {
      results.push({
        account: account.accountName, role, status: "already_claimed",
        signInCount: status.signInCount,
        rewardItems: extractEndfieldRewardItems(before.data),
        reward: extractEndfieldRewardItems(before.data), proofUrl: ENDFIELD_CHECKIN_URL,
        message: "Today's reward was already claimed. Open the SKPORT sign-in page to verify the day and reward."
      });
      continue;
    }
    if (status.claimability === "unknown") {
      throw new Error(`Could not determine today's attendance state for ${account.accountName} (${role}); claim was skipped because SKPORT did not return a boolean hasToday field.`);
    }

    let after: ApiEnvelope<any>;
    try {
      after = await signedRequest<any>(path, "POST", session.cred, session.signToken, session.salt, account.language, role, "{}");
    } catch (claimError) {
      // A timeout or a concurrent client can make the POST outcome ambiguous.
      // Re-read status before retrying so an accepted claim stays idempotent.
      const recovered = await signedRequest<any>(path, "GET", session.cred, session.signToken, session.salt, account.language, role);
      const recoveredStatus = extractAttendance(recovered.data ?? {});
      if (recoveredStatus.claimability === "claimed") {
        results.push({
          account: account.accountName, role, status: "already_claimed",
          signInCount: recoveredStatus.signInCount,
          rewardItems: extractEndfieldRewardItems(recovered.data),
          reward: extractEndfieldRewardItems(recovered.data), proofUrl: ENDFIELD_CHECKIN_URL,
          message: "Today's claim was accepted, but the claim response was unavailable; status confirms it is claimed."
        });
        continue;
      }
      throw claimError;
    }

    const verify = await signedRequest<any>(path, "GET", session.cred, session.signToken, session.salt, account.language, role);
    const verifiedStatus = extractAttendance(verify.data ?? {});
    const response = after.data ?? {};
    if (verifiedStatus.claimability !== "claimed") {
      results.push({
        account: account.accountName, role, status: "claim_unverified",
        signInCount: verifiedStatus.signInCount,
        reward: response.resourceInfoMap ?? response.awards ?? response.awardIds ?? null,
        rewardItems: extractEndfieldRewardItems(response), proofUrl: ENDFIELD_CHECKIN_URL,
        message: "SKPORT accepted the claim request, but a follow-up status check did not confirm today's attendance."
      });
      continue;
    }
    results.push({
      account: account.accountName, role, status: "claimed",
      signInCount: verifiedStatus.signInCount ?? response.signInCount ?? null,
      reward: response.resourceInfoMap ?? response.awards ?? response.awardIds ?? null,
      rewardItems: extractEndfieldRewardItems(response), proofUrl: ENDFIELD_CHECKIN_URL,
      message: after.message ?? after.msg ?? "Attendance request completed."
    });
  }
  return results;
}


