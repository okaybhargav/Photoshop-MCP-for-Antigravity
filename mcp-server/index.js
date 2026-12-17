#!/usr/bin/env node
"use strict";

const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const {
  CallToolRequestSchema,
  ListToolsRequestSchema
} = require("@modelcontextprotocol/sdk/types.js");

const { PhotoshopBridge } = require("./bridge");
const { TOOL_DEFINITIONS, executeToolCall } = require("./tools");

const SERVER_NAME = "photoshop";
const SERVER_VERSION = "1.0.0";

function createMcpServer(options = {}) {
  const bridge = options.bridge || new PhotoshopBridge(options.bridgeOptions || {});

  const server = new Server(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools: TOOL_DEFINITIONS };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const args = request.params.arguments || {};
    try {
      const result = await executeToolCall(bridge, toolName, args);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        isError: false
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                ok: false,
                tool: toolName,
                error: err.message || "Unknown error executing Photoshop tool.",
                code: err.code || "TOOL_EXECUTION_ERROR",
                details: err.details || null
              },
              null,
              2
            )
          }
        ],
        isError: true
      };
    }
  });

  return { server, bridge };
}

async function main() {
  const { server } = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("[PhotoshopMCP] Connected via stdio.\n");
}

if (require.main === module) {
  main().catch((err) => {
    process.stderr.write(`[PhotoshopMCP] Fatal: ${err.message}\n`);
    process.exit(1);
  });
}

module.exports = { createMcpServer };
