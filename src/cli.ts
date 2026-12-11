import { runClaim, runStatus } from "./service";

const command = Bun.argv[2] ?? "claim";
try {
  const result = command === "status" ? await runStatus() :
    command === "claim" ? await runClaim() : null;
  if (!result) throw new Error("Usage: bun run src/cli.ts [claim|status]");
  const unverifiedClaim = command === "claim" && result.some((item) => item.status === "claim_unverified");
  console.log(JSON.stringify({ ok: !unverifiedClaim, executedAt: new Date().toISOString(), results: result }, null, 2));
  if (unverifiedClaim) process.exitCode = 1;
} catch (error) {
  console.error(JSON.stringify({
    ok: false,
    executedAt: new Date().toISOString(),
    error: error instanceof Error ? error.message : String(error)
  }, null, 2));
  process.exit(1);
}


