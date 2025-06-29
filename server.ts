import { McpServer }              from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport }   from "@modelcontextprotocol/sdk/server/stdio.js";
import { z }                      from "zod";
import { callOmniFocus }          from "./bridge.js";

const server = new McpServer({
  name:    "omnifocus",
  version: "1.0.0",
});

// helper: wrap any JS value as a single text response
function asJsonText(body: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(body, null, 2),
      },
    ],
  };
}

//
// ─── LIST ALL INCOMPLETE TASKS ───────────────────────────────────────────────────
//
server.tool(
  "listRemaining",
  "Return all of your incomplete OmniFocus tasks",
  /* no parameters */ {},
  async (_args, _extra) => {
    const tasks = await callOmniFocus({ command: "listRemaining" });
    return asJsonText(tasks);
  }
);

//
// ─── FETCH A SINGLE TASK BY ID ──────────────────────────────────────────────────
//
server.tool(
  "getTask",
  "Fetch details for one task",
  { taskId: z.string().describe("The task’s UUID") },
  async ({ taskId }, _extra) => {
    const task = await callOmniFocus({
      command: "getTask",
      args:    { taskId },
    });
    return asJsonText(task);
  }
);

//
// ─── LIST ALL PROJECTS ───────────────────────────────────────────────────────────
//
server.tool(
  "listProjects",
  "Return all your OmniFocus projects",
  /* no parameters */ {},
  async (_args, _extra) => {
    const list = await callOmniFocus({ command: "listProjects" });
    return asJsonText(list);
  }
);

//
// ─── LIST ALL TAGS ───────────────────────────────────────────────────────────────
//
server.tool(
  "listTags",
  "Return all your OmniFocus tags",
  /* no parameters */ {},
  async (_args, _extra) => {
    const list = await callOmniFocus({ command: "listTags" });
    return asJsonText(list);
  }
);

//
// ─── BOOTSTRAP & START ──────────────────────────────────────────────────────────
//
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("✅ OmniFocus MCP running on stdio");
}

main().catch((err) => {
  console.error("Fatal error starting OmniFocus MCP:", err);
  process.exit(1);
});