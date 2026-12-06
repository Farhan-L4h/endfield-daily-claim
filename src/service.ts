import { loadAccounts } from "./config";
import { claimAccount, getAccountStatus } from "./skport";

export async function runStatus() {
  const accounts = loadAccounts();
  const results = [];
  for (const account of accounts) results.push(...await getAccountStatus(account));
  return results;
}
export async function runClaim() {
  const accounts = loadAccounts();
  const results = [];
  for (const account of accounts) results.push(...await claimAccount(account));
  return results;
}
