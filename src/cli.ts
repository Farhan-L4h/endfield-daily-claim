import { runClaim, runStatus } from "./service";

const command = Bun.argv[2] ?? "claim";
try {
  const result = command === "status" ? await runStatus() :
    command === "claim" ? await runClaim() : null;
  if (!result) throw new Error("Usage: bun run src/cli.ts [claim|status]");
  console.log(JSON.stringify({ ok: true, executedAt: new Date().toISOString(), results: result }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    ok: false,
    executedAt: new Date().toISOString(),
    error: error instanceof Error ? error.message : String(error)
  }, null, 2));
  process.exit(1);
}
