export interface AccountConfig {
  accountToken: string;
  accountName: string;
  language: string;
}

export function loadAccounts(): AccountConfig[] {
  const rawList = process.env.SKPORT_TOKENS?.trim();
  if (rawList) {
    const parsed: unknown = JSON.parse(rawList);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("SKPORT_TOKENS must be a non-empty JSON array.");
    }
    return parsed.map((item: any, index: number) => {
      if (!item?.accountToken || typeof item.accountToken !== "string") {
        throw new Error(`SKPORT_TOKENS[${index}] is missing accountToken.`);
      }
      return {
        accountToken: item.accountToken,
        accountName: String(item.accountName ?? `Account ${index + 1}`),
        language: String(item.language ?? "en")
      };
    });
  }

  const token = process.env.ACCOUNT_TOKEN?.trim();
  if (!token) throw new Error("Set ACCOUNT_TOKEN or SKPORT_TOKENS.");
  return [{ accountToken: token, accountName: "Endfield", language: "en" }];
}
