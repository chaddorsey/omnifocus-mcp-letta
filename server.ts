import { McpServer }            from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z }                    from "zod";
import { callOmniFocus }        from "./bridge.js";

const server = new McpServer({
  name:    "omnifocus",
  version: "1.0.0",
});

function asJsonText(body: unknown) {
  return {
    content: [
      { type: "text" as const, text: JSON.stringify(body, null, 2) }
    ],
  };
}

server.tool(
  "listRemaining",
  "Return all of your incomplete OmniFocus tasks",
  {},
  async () => {
    const tasks = await callOmniFocus({ command: "listRemaining" });
    return asJsonText(tasks);
  }
);

server.tool(
  "getTask",
  "Fetch details for one task",
  { taskId: z.string().describe("The task’s UUID") },
  async ({ taskId }) => {
    const task = await callOmniFocus({ command: "getTask", args: { taskId } });
    return asJsonText(task);
  }
);

server.tool(
  "listProjects",
  "Return all your OmniFocus projects",
  {},
  async () => {
    const list = await callOmniFocus({ command: "listProjects" });
    return asJsonText(list);
  }
);

server.tool(
  "listTags",
  "Return all your OmniFocus tags",
  {},
  async () => {
    const list = await callOmniFocus({ command: "listTags" });
    return asJsonText(list);
  }
);

server.tool(
  "listTasksByProject",
  "Return all tasks inside a specific OmniFocus project (including nested tasks)",
  { projectId: z.string().describe("The project’s UUID") },
  async ({ projectId }) => {
    const tasks = await callOmniFocus({
      command: "listTasksByProject",
      args:    { projectId }
    });
    return asJsonText(tasks);
  }
);

server.tool(
  "createTask",
  "Create a new OmniFocus task",
  {
    name:      z.string().describe("Task title"),
    note:      z.string().optional().describe("Optional note"),
    projectId: z.string().optional().describe("Optional project UUID"),
    tagIds:    z.array(z.string()).optional().describe("Optional tag UUIDs"),
    deferDate: z.string().optional().describe("Optional ISO defer date"),
    dueDate:   z.string().optional().describe("Optional ISO due date"),
    flagged:   z.boolean().optional().describe("Optional flagged state")
  },
  async (args) => {
    const task = await callOmniFocus({ command: "createTask", args });
    return asJsonText(task);
  }
);

server.tool(
  "updateTask",
  "Update fields on an existing OmniFocus task",
  {
    taskId:   z.string().describe("The task’s UUID"),
    name:      z.string().optional().describe("New title"),
    note:      z.string().optional().describe("New note"),
    flagged:   z.boolean().optional().describe("Flagged state"),
    completed: z.boolean().optional().describe("Completed state"),
    deferDate: z.string().optional().describe("ISO defer date"),
    dueDate:   z.string().optional().describe("ISO due date"),
    projectId: z.string().optional().describe("New project UUID"),
    tagIds:    z.array(z.string()).optional().describe("New tag UUIDs")
  },
  async (args) => {
    const result = await callOmniFocus({ command: "updateTask", args });
    return asJsonText(result);
  }
);

server.tool(
  "completeTask",
  "Mark an OmniFocus task as completed",
  { taskId: z.string().describe("The task’s UUID") },
  async ({ taskId }) => {
    const result = await callOmniFocus({ command: "completeTask", args: { taskId } });
    return asJsonText(result);
  }
);

/*
// ←— **NEW** MCP tools for setting/clearing dates

server.tool(
  "setDueDate",
  "Set or clear a task’s due date",
  {
    taskId:  z.string().describe("The task’s UUID"),
    dueDate: z.string().nullable().describe("ISO due date to set, or null to clear")
  },
  async ({ taskId, dueDate }) => {
    const result = await callOmniFocus({
      command: "setDueDate",
      args:    { taskId, dueDate }
    });
    return asJsonText(result);
  }
);

server.tool(
  "setDeferDate",
  "Set or clear a task’s defer date",
  {
    taskId:    z.string().describe("The task’s UUID"),
    deferDate: z.string().nullable().describe("ISO defer date to set, or null to clear")
  },
  async ({ taskId, deferDate }) => {
    const result = await callOmniFocus({
      command: "setDeferDate",
      args:    { taskId, deferDate }
    });
    return asJsonText(result);
  }
);
*/

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("✅ OmniFocus MCP running on stdio");
}

main().catch((err) => {
  console.error("Fatal error starting OmniFocus MCP:", err);
  process.exit(1);
});