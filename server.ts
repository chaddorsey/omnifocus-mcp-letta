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
// ─── MARK COMPLETE / INCOMPLETE ────────────────────────────────────────────────
//
server.tool(
  "markComplete",
  "Mark a task as complete",
  { taskId: z.string().describe("The task’s UUID") },
  async ({ taskId }, _extra) => {
    const result = await callOmniFocus({ command: "markComplete", args: { taskId } });
    return asJsonText(result);
  }
);

server.tool(
  "markIncomplete",
  "Mark a task as incomplete",
  { taskId: z.string().describe("The task’s UUID") },
  async ({ taskId }, _extra) => {
    const result = await callOmniFocus({ command: "markIncomplete", args: { taskId } });
    return asJsonText(result);
  }
);

//
// ─── UPDATE TITLE / NOTE / DEFER DATE ──────────────────────────────────────────
//

server.tool(
  "setTitle",
  "Update a task’s title",
  {
    taskId: z.string().describe("The task’s UUID"),
    name:   z.string().describe("New title for the task"),
  },
  async ({ taskId, name }, _extra) => {
    const result = await callOmniFocus({ command: "setTitle", args: { taskId, name } });
    return asJsonText(result);
  }
);

server.tool(
  "setNote",
  "Update a task’s note",
  {
    taskId: z.string().describe("The task’s UUID"),
    note:   z.string().describe("New note content for the task"),
  },
  async ({ taskId, note }, _extra) => {
    const result = await callOmniFocus({ command: "setNote", args: { taskId, note } });
    return asJsonText(result);
  }
);

server.tool(
  "setDeferDate",
  "Update a task’s defer date (ISO string or null)",
  {
    taskId:    z.string().describe("The task’s UUID"),
    deferDate: z.string().nullable().describe("New defer date in ISO format, or null"),
  },
  async ({ taskId, deferDate }, _extra) => {
    const result = await callOmniFocus({ command: "setDeferDate", args: { taskId, deferDate } });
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