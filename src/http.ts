import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpServer } from "./tools";

const port = Number(process.env.PORT ?? 3000);
const apiKey = process.env.MCP_API_KEY;
if (!apiKey || apiKey.length < 32) {
  throw new Error("Set MCP_API_KEY to a random secret of at least 32 characters before starting remote HTTP MCP.");
}

const httpServer = createServer(async (req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, service: "endfield-daily-claim" }));
    return;
  }
  if (req.url !== "/mcp") {
    res.writeHead(404).end("Not found");
    return;
  }
  if (req.headers.authorization !== `Bearer ${apiKey}`) {
    res.writeHead(401, { "www-authenticate": "Bearer" }).end("Unauthorized");
    return;
  }
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  const server = createMcpServer();
  res.on("close", () => { void transport.close(); void server.close(); });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    console.error("MCP HTTP error:", error);
    if (!res.headersSent) res.writeHead(500).end("MCP request failed");
  }
});

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`Endfield MCP listening on port ${port} (POST /mcp; bearer auth enabled)`);
});
