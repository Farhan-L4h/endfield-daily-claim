import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { runClaim, runStatus } from "./service";

export function createMcpServer() {
  const server = new McpServer({ name: "endfield-daily-claim", version: "1.0.0" });

  server.tool(
    "endfield_check_status",
    "Check today's Arknights: Endfield SKPORT daily attendance status. Does not claim rewards.",
    {},
    async () => {
      try {
        const results = await runStatus();
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, results }, null, 2) }] };
      } catch (error) {
        return { isError: true, content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }] };
      }
    }
  );

  server.tool(
    "endfield_claim_daily",
    "Claim today's Arknights: Endfield SKPORT attendance reward. Checks status first and skips roles already claimed today.",
    { confirm: z.literal(true).describe("Explicit confirmation to perform the daily claim.") },
    async ({ confirm }) => {
      if (confirm !== true) return { isError: true, content: [{ type: "text", text: "Claim requires confirm=true." }] };
      try {
        const results = await runClaim();
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, results }, null, 2) }] };
      } catch (error) {
        return { isError: true, content: [{ type: "text", text: error instanceof Error ? error.message : String(error) }] };
      }
    }
  );

  return server;
}
