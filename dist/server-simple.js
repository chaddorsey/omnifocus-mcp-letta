import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { callOmniFocus } from "./bridge.js";
const server = new McpServer({
    name: "omnifocus-simple",
    version: "1.0.0",
});
function asJsonText(body) {
    return {
        content: [
            { type: "text", text: JSON.stringify(body, null, 2) }
        ],
    };
}
// ============ SUPER SIMPLE APPROACH ============
// Just 3 tools: query, execute, and a universal omnifocus tool
server.tool("query", "Query and read data from OmniFocus - tasks, projects, folders, tags, perspectives, inbox", {
    type: z.enum([
        "tasks", "projects", "folders", "tags", "perspectives", "inbox", "hierarchy"
    ]).describe("Type of data to query"),
    filters: z.object({
        // Common filters
        projectId: z.string().optional().describe("Filter by project UUID"),
        tagId: z.string().optional().describe("Filter by tag UUID"),
        folderId: z.string().optional().describe("Filter by folder UUID"),
        perspectiveId: z.string().optional().describe("Filter by perspective"),
        includeCompleted: z.boolean().optional().describe("Include completed items"),
        includeDropped: z.boolean().optional().describe("Include dropped/inactive items"),
        active: z.boolean().optional().describe("Filter for active items"),
        flagged: z.boolean().optional().describe("Filter for flagged items"),
        // Date filters
        dueBefore: z.string().optional().describe("ISO date string for due date upper bound"),
        dueAfter: z.string().optional().describe("ISO date string for due date lower bound"),
        deferBefore: z.string().optional().describe("ISO date string for defer date upper bound"),
        deferAfter: z.string().optional().describe("ISO date string for defer date lower bound"),
        // Duration filters
        minDuration: z.number().positive().optional().describe("Minimum estimated duration in minutes"),
        maxDuration: z.number().positive().optional().describe("Maximum estimated duration in minutes"),
        // Search
        search: z.string().optional().describe("Search query for text matching"),
        fuzzy: z.boolean().optional().describe("Enable fuzzy matching"),
        // Result limits
        limit: z.number().int().positive().optional().describe("Maximum number of results"),
        maxResults: z.number().int().positive().optional().describe("Maximum number of results")
    }).optional().describe("Optional filters and search parameters")
}, async (args) => {
    const { type, filters = {} } = args;
    let command;
    let commandArgs = { ...filters };
    switch (type) {
        case "tasks":
            // Use universalQuery for tasks as it's the most comprehensive
            command = "universalQuery";
            if (filters.search)
                commandArgs.search = filters.search;
            break;
        case "projects":
            command = "listProjects";
            break;
        case "folders":
            command = "listFolders";
            break;
        case "tags":
            command = "listTags";
            break;
        case "perspectives":
            command = "listPerspectives";
            break;
        case "inbox":
            command = "listInbox";
            break;
        case "hierarchy":
            command = "getProjectTree";
            break;
        default:
            throw new Error(`Unknown query type: ${type}`);
    }
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
});
server.tool("execute", "Execute operations on OmniFocus - create, update, delete, move, process items", {
    operation: z.enum([
        // Task operations
        "createTask", "updateTask", "deleteTask", "completeTask", "moveTask",
        // Project operations  
        "createProject", "updateProject", "moveProject", "convertTaskToProject",
        // Folder operations
        "createFolder", "deleteFolder", "moveProject",
        // Inbox operations
        "processInboxItem", "executeBulkInboxProcessing",
        // Hierarchy operations
        "createSubtask", "flattenTaskHierarchy", "moveTaskBranch", "restructureTaskHierarchy",
        // Perspective operations
        "switchToPerspective",
        // Settings operations
        "setProjectGroupType", "setProjectCompletionBehavior", "setTaskGroupType"
    ]).describe("The operation to execute"),
    parameters: z.record(z.any()).optional().describe("Parameters for the operation")
}, async (args) => {
    const { operation, parameters = {} } = args;
    const result = await callOmniFocus({ command: operation, args: parameters });
    return asJsonText(result);
});
server.tool("omnifocus", "Universal OmniFocus tool - handles any OmniFocus operation with intelligent routing", {
    action: z.string().describe("The action to perform (e.g., 'list tasks', 'create project', 'process inbox')"),
    parameters: z.record(z.any()).optional().describe("Parameters for the action"),
    context: z.object({
        // Context hints to help with routing
        entityType: z.enum(["task", "project", "folder", "tag", "perspective", "inbox"]).optional().describe("Type of entity being operated on"),
        operationType: z.enum(["create", "read", "update", "delete", "move", "process", "query"]).optional().describe("Type of operation"),
        scope: z.enum(["single", "multiple", "bulk", "hierarchy"]).optional().describe("Scope of the operation")
    }).optional().describe("Context hints to help route the request")
}, async (args) => {
    const { action, parameters = {}, context = {} } = args;
    // Intelligent routing based on action and context
    let command;
    let commandArgs = { ...parameters };
    // Parse action to determine the command
    const actionLower = action.toLowerCase();
    if (actionLower.includes("list") || actionLower.includes("get") || actionLower.includes("query")) {
        // Reading operations
        if (actionLower.includes("task")) {
            if (actionLower.includes("search") || actionLower.includes("find")) {
                command = "searchTasks";
            }
            else if (actionLower.includes("universal") || actionLower.includes("advanced")) {
                command = "universalQuery";
            }
            else {
                command = "queryTasks";
            }
        }
        else if (actionLower.includes("project")) {
            command = "listProjects";
        }
        else if (actionLower.includes("folder")) {
            command = "listFolders";
        }
        else if (actionLower.includes("tag")) {
            command = "listTags";
        }
        else if (actionLower.includes("perspective")) {
            command = "listPerspectives";
        }
        else if (actionLower.includes("inbox")) {
            command = "listInbox";
        }
        else {
            // Default to universal query for general queries
            command = "universalQuery";
        }
    }
    else if (actionLower.includes("create")) {
        // Creation operations
        if (actionLower.includes("task")) {
            command = "createTask";
        }
        else if (actionLower.includes("project")) {
            command = "createProject";
        }
        else if (actionLower.includes("folder")) {
            command = "createFolder";
        }
        else if (actionLower.includes("subtask")) {
            command = "createSubtask";
        }
        else {
            throw new Error(`Unknown create operation: ${action}`);
        }
    }
    else if (actionLower.includes("update") || actionLower.includes("modify")) {
        // Update operations
        if (actionLower.includes("task")) {
            command = "updateTask";
        }
        else if (actionLower.includes("project")) {
            command = "setProjectProperties";
        }
        else {
            throw new Error(`Unknown update operation: ${action}`);
        }
    }
    else if (actionLower.includes("delete")) {
        // Delete operations
        if (actionLower.includes("task")) {
            command = "deleteTask";
        }
        else if (actionLower.includes("folder")) {
            command = "deleteFolder";
        }
        else {
            throw new Error(`Unknown delete operation: ${action}`);
        }
    }
    else if (actionLower.includes("complete")) {
        command = "completeTask";
    }
    else if (actionLower.includes("move")) {
        if (actionLower.includes("task")) {
            command = "moveTask";
        }
        else if (actionLower.includes("project")) {
            command = "moveProject";
        }
        else if (actionLower.includes("branch")) {
            command = "moveTaskBranch";
        }
        else {
            command = "moveTask"; // Default to task move
        }
    }
    else if (actionLower.includes("process") && actionLower.includes("inbox")) {
        if (actionLower.includes("bulk")) {
            command = "executeBulkInboxProcessing";
        }
        else {
            command = "processInboxItem";
        }
    }
    else if (actionLower.includes("switch") && actionLower.includes("perspective")) {
        command = "switchToPerspective";
    }
    else if (actionLower.includes("flatten")) {
        command = "flattenTaskHierarchy";
    }
    else if (actionLower.includes("restructure")) {
        command = "restructureTaskHierarchy";
    }
    else if (actionLower.includes("convert") && actionLower.includes("project")) {
        command = "convertTaskToProject";
    }
    else {
        // Try to use the action as a direct command
        command = action;
    }
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
});
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("✅ OmniFocus MCP Simple running on stdio");
}
main().catch((err) => {
    console.error("Fatal error starting OmniFocus MCP Simple:", err);
    process.exit(1);
});
