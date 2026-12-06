#!/usr/bin/env bun
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMcpServer } from "./tools";

const server = createMcpServer();
await server.connect(new StdioServerTransport());
// Do not log to stdout: stdio is the MCP transport.
