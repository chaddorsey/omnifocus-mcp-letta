import { McpServer }            from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z }                    from "zod";
import { callOmniFocus }        from "./bridge.js";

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
// ─── LIST TASKS BY PROJECT ──────────────────────────────────────────────────────
//
server.tool(
  "listTasksByProject",
  "Return all tasks inside a specific OmniFocus project (including nested tasks)",
  { projectId: z.string().describe("The project’s UUID") },
  async ({ projectId }, _extra) => {
    const tasks = await callOmniFocus({
      command: "listTasksByProject",
      args:    { projectId },
    });
    return asJsonText(tasks);
  }
);

//
// ─── MARK A TASK COMPLETE ───────────────────────────────────────────────────────
//
server.tool(
  "markComplete",
  "Mark a task complete",
  { taskId: z.string().describe("The task’s UUID") },
  async ({ taskId }, _extra) => {
    const result = await callOmniFocus({
      command: "markComplete",
      args:    { taskId },
    });
    return asJsonText(result);
  }
);

//
// ─── MARK A TASK INCOMPLETE ─────────────────────────────────────────────────────
//
server.tool(
  "markIncomplete",
  "Mark a task incomplete",
  { taskId: z.string().describe("The task’s UUID") },
  async ({ taskId }, _extra) => {
    const result = await callOmniFocus({
      command: "markIncomplete",
      args:    { taskId },
    });
    return asJsonText(result);
  }
);

//
// ─── SET OR CLEAR A TASK’S DUE DATE ──────────────────────────────────────────────
//
server.tool(
  "setDueDate",
  "Set (or clear) a task’s due date",
  {
    taskId:  z.string().describe("The task’s UUID"),
    dueDate: z.string().nullable().describe("ISO date string or null"),
  },
  async ({ taskId, dueDate }, _extra) => {
    const result = await callOmniFocus({
      command: "setDueDate",
      args:    { taskId, dueDate },
    });
    return asJsonText(result);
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