import { McpServer }            from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z }                    from "zod";
import { callOmniFocus }        from "./bridge.js";
import * as bplist              from "bplist-parser";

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

// ============ TASK MANAGEMENT CATEGORY ============

server.tool(
  "taskOperations",
  "Manage tasks - create, read, update, delete, complete, and move tasks",
  {
    action: z.enum([
      "list",           // listRemaining
      "get",            // getTask
      "create",         // createTask
      "update",         // updateTask
      "complete",       // completeTask
      "delete",         // deleteTask
      "move"            // moveTask
    ]).describe("The task operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action"),
    filters: z.object({
      projectId: z.string().optional().describe("Filter by project UUID"),
      tagId: z.string().optional().describe("Filter by tag UUID"),
      includeCompleted: z.boolean().optional().describe("Include completed tasks"),
      includeDropped: z.boolean().optional().describe("Include dropped/inactive tasks"),
      active: z.boolean().optional().describe("Filter for active tasks"),
      flagged: z.boolean().optional().describe("Filter for flagged tasks"),
      limit: z.number().int().positive().optional().describe("Maximum number of results")
    }).optional().describe("Optional filters for list operations")
  },
  async (args) => {
    const { action, parameters = {}, filters = {} } = args;
    
    // Map action to command and merge parameters
    let command: string;
    let commandArgs: any = { ...parameters };
    
    switch (action) {
      case "list":
        command = "listRemaining";
        commandArgs = { ...filters };
        break;
      case "get":
        command = "getTask";
        break;
      case "create":
        command = "createTask";
        break;
      case "update":
        command = "updateTask";
        break;
      case "complete":
        command = "completeTask";
        break;
      case "delete":
        command = "deleteTask";
        break;
      case "move":
        command = "moveTask";
        break;
      default:
        throw new Error(`Unknown task action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
  }
);

server.tool(
  "taskQuery",
  "Query and search tasks with advanced filtering, search, and universal query capabilities",
  {
    query: z.string().optional().describe("Search query to match against task names and notes"),
    scope: z.enum(["all", "project", "tag", "perspective"]).optional().describe("Search scope"),
    filters: z.object({
      // Date filters
      dueBefore: z.string().optional().describe("ISO date string for due date upper bound"),
      dueAfter: z.string().optional().describe("ISO date string for due date lower bound"),
      deferBefore: z.string().optional().describe("ISO date string for defer date upper bound"),
      deferAfter: z.string().optional().describe("ISO date string for defer date lower bound"),
      
      // Duration filters
      minDuration: z.number().positive().optional().describe("Minimum estimated duration in minutes"),
      maxDuration: z.number().positive().optional().describe("Maximum estimated duration in minutes"),
      
      // Status filters
      flagged: z.boolean().optional().describe("Filter for flagged tasks"),
      completed: z.boolean().optional().describe("Include completed tasks"),
      blocked: z.boolean().optional().describe("Filter for blocked tasks"),
      active: z.boolean().optional().describe("Filter for active tasks"),
      dropped: z.boolean().optional().describe("Filter for dropped tasks"),
      
      // Scope filters
      projectId: z.string().optional().describe("Scope query to specific project UUID"),
      tagId: z.string().optional().describe("Scope query to specific tag UUID"),
      perspectiveId: z.string().optional().describe("Scope query to specific perspective"),
      
      // Complex tag filtering
      tagCombination: z.object({
        and: z.array(z.string()).optional().describe("All of these tag UUIDs must be present"),
        or: z.array(z.string()).optional().describe("At least one of these tag UUIDs must be present"),
        any: z.array(z.string()).optional().describe("Legacy: equivalent to 'or'"),
        not: z.array(z.string()).optional().describe("None of these tag UUIDs can be present")
      }).optional().describe("Complex tag filtering with boolean logic"),
      
      // Inclusion parameters
      includeCompleted: z.boolean().optional().describe("Include completed tasks in results"),
      includeDropped: z.boolean().optional().describe("Include dropped/inactive tasks in results"),
      
      // Exclusion filters
      excludeProjectIds: z.array(z.string()).optional().describe("Project UUIDs to exclude from results"),
      excludeTagIds: z.array(z.string()).optional().describe("Tag UUIDs to exclude"),
      excludeFolderIds: z.array(z.string()).optional().describe("Folder UUIDs to exclude"),
      
      // Advanced metadata filters
      hasEstimate: z.boolean().optional().describe("Filter for tasks with/without time estimates"),
      minEstimate: z.number().positive().max(1440).optional().describe("Minimum time estimate in minutes"),
      maxEstimate: z.number().positive().max(1440).optional().describe("Maximum time estimate in minutes"),
      hasNotes: z.boolean().optional().describe("Filter for tasks with/without notes"),
      hasDueDate: z.boolean().optional().describe("Filter for tasks with/without due dates"),
      hasDeferDate: z.boolean().optional().describe("Filter for tasks with/without defer dates"),
      isOverdue: z.boolean().optional().describe("Filter for overdue tasks"),
      isDueToday: z.boolean().optional().describe("Filter for tasks due today"),
      isDueSoon: z.number().positive().max(365).optional().describe("Filter for tasks due within N days"),
      isAvailable: z.boolean().optional().describe("Filter for available tasks"),
      
      // Search options
      fuzzy: z.boolean().optional().describe("Enable fuzzy matching for search queries"),
      maxResults: z.number().int().positive().optional().describe("Maximum number of results to return")
    }).optional().describe("Advanced filtering options"),
    queryType: z.enum(["query", "search", "universal"]).optional().describe("Type of query to perform (default: universal)")
  },
  async (args) => {
    const { query, scope, filters = {}, queryType = "universal" } = args;
    
    let command: string;
    let commandArgs: any = { ...filters };
    
    if (queryType === "universal" || (!queryType && !query)) {
      command = "universalQuery";
      if (query) commandArgs.search = query;
    } else if (queryType === "search" || query) {
      command = "searchTasks";
      commandArgs.query = query;
      if (scope) commandArgs.scope = scope;
    } else {
      command = "queryTasks";
    }
    
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
  }
);

server.tool(
  "taskHierarchy",
  "Manage task hierarchies, subtasks, and complex task relationships",
  {
    action: z.enum([
      "createSubtask",           // createSubtask
      "createSubtaskHierarchy",  // createSubtaskHierarchy
      "getSubtasks",             // getTaskSubtasks
      "getHierarchy",            // getTaskHierarchy
      "getRelationships",        // getTaskRelationships
      "flatten",                 // flattenTaskHierarchy
      "moveBranch",              // moveTaskBranch
      "nest",                    // nestTasksAsHierarchy
      "restructure",             // restructureTaskHierarchy
      "preview"                  // previewHierarchyOperation
    ]).describe("The hierarchy operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "createSubtask":
        command = "createSubtask";
        break;
      case "createSubtaskHierarchy":
        command = "createSubtaskHierarchy";
        break;
      case "getSubtasks":
        command = "getTaskSubtasks";
        break;
      case "getHierarchy":
        command = "getTaskHierarchy";
        break;
      case "getRelationships":
        command = "getTaskRelationships";
        break;
      case "flatten":
        command = "flattenTaskHierarchy";
        break;
      case "moveBranch":
        command = "moveTaskBranch";
        break;
      case "nest":
        command = "nestTasksAsHierarchy";
        break;
      case "restructure":
        command = "restructureTaskHierarchy";
        break;
      case "preview":
        command = "previewHierarchyOperation";
        break;
      default:
        throw new Error(`Unknown hierarchy action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ PROJECT MANAGEMENT CATEGORY ============

server.tool(
  "projectOperations",
  "Manage projects - create, read, update, delete, move, and convert tasks to projects",
  {
    action: z.enum([
      "list",              // listProjects
      "get",               // getProjectById
      "create",            // createProject
      "update",            // setProjectProperties
      "delete",            // (not implemented yet)
      "move",              // moveProject
      "convertFromTask"    // convertTaskToProject
    ]).describe("The project operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action"),
    filters: z.object({
      folderId: z.string().optional().describe("Filter by folder UUID"),
      includeCompleted: z.boolean().optional().describe("Include completed projects"),
      includeDropped: z.boolean().optional().describe("Include dropped/inactive projects"),
      sortBy: z.enum(['name', 'created', 'modified']).optional().describe("Sort projects by criteria")
    }).optional().describe("Optional filters for list operations")
  },
  async (args) => {
    const { action, parameters = {}, filters = {} } = args;
    
    let command: string;
    let commandArgs: any = { ...parameters };
    
    switch (action) {
      case "list":
        command = "listProjects";
        commandArgs = { ...filters };
        break;
      case "get":
        command = "getProjectById";
        break;
      case "create":
        command = "createProject";
        break;
      case "update":
        command = "setProjectProperties";
        break;
      case "move":
        command = "moveProject";
        break;
      case "convertFromTask":
        command = "convertTaskToProject";
        break;
      default:
        throw new Error(`Unknown project action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
  }
);

server.tool(
  "projectSettings",
  "Manage project settings including group types and completion behaviors",
  {
    action: z.enum([
      "getGroupType",           // getProjectGroupType
      "setGroupType",           // setProjectGroupType
      "getCompletionBehavior",  // getProjectCompletionBehavior
      "setCompletionBehavior"   // setProjectCompletionBehavior
    ]).describe("The project setting operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "getGroupType":
        command = "getProjectGroupType";
        break;
      case "setGroupType":
        command = "setProjectGroupType";
        break;
      case "getCompletionBehavior":
        command = "getProjectCompletionBehavior";
        break;
      case "setCompletionBehavior":
        command = "setProjectCompletionBehavior";
        break;
      default:
        throw new Error(`Unknown project setting action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ FOLDER MANAGEMENT CATEGORY ============

server.tool(
  "folderOperations",
  "Manage folders - create, read, update, delete, and navigate folder structures",
  {
    action: z.enum([
      "list",           // listFolders
      "get",            // getFolderById
      "create",         // createFolder
      "delete",         // deleteFolder
      "getProjects"     // getFolderProjects
    ]).describe("The folder operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action"),
    filters: z.object({
      parentFolderId: z.string().optional().describe("Filter by parent folder UUID"),
      includeEmpty: z.boolean().optional().describe("Include empty folders"),
      maxDepth: z.number().int().positive().optional().describe("Maximum hierarchy depth")
    }).optional().describe("Optional filters for list operations")
  },
  async (args) => {
    const { action, parameters = {}, filters = {} } = args;
    
    let command: string;
    let commandArgs: any = { ...parameters };
    
    switch (action) {
      case "list":
        command = "listFolders";
        commandArgs = { ...filters };
        break;
      case "get":
        command = "getFolderById";
        break;
      case "create":
        command = "createFolder";
        break;
      case "delete":
        command = "deleteFolder";
        break;
      case "getProjects":
        command = "getFolderProjects";
        break;
      default:
        throw new Error(`Unknown folder action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
  }
);

server.tool(
  "folderNavigation",
  "Navigate and analyze folder structures and project organization",
  {
    action: z.enum([
      "getHierarchy",     // getFolderHierarchy
      "getProjectsByFolder", // getProjectsByFolder
      "getProjectPath",   // getProjectPath
      "getProjectHierarchy", // getProjectHierarchy
      "getProjectTree"    // getProjectTree
    ]).describe("The navigation operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "getHierarchy":
        command = "getFolderHierarchy";
        break;
      case "getProjectsByFolder":
        command = "getProjectsByFolder";
        break;
      case "getProjectPath":
        command = "getProjectPath";
        break;
      case "getProjectHierarchy":
        command = "getProjectHierarchy";
        break;
      case "getProjectTree":
        command = "getProjectTree";
        break;
      default:
        throw new Error(`Unknown navigation action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ INBOX MANAGEMENT CATEGORY ============

server.tool(
  "inboxOperations",
  "Manage inbox items and individual inbox processing",
  {
    action: z.enum([
      "list",           // listInbox
      "process",        // processInboxItem
      "getContext"      // getInboxProcessingContext
    ]).describe("The inbox operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "list":
        command = "listInbox";
        break;
      case "process":
        command = "processInboxItem";
        break;
      case "getContext":
        command = "getInboxProcessingContext";
        break;
      default:
        throw new Error(`Unknown inbox action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

server.tool(
  "bulkInboxProcessing",
  "Execute bulk inbox operations with comprehensive error handling and validation",
  {
    action: z.enum([
      "execute"    // executeBulkInboxProcessing
    ]).describe("The bulk inbox operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "execute":
        command = "executeBulkInboxProcessing";
        break;
      default:
        throw new Error(`Unknown bulk inbox action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ PERSPECTIVE MANAGEMENT CATEGORY ============

server.tool(
  "perspectiveOperations",
  "Manage perspectives and perspective-based task views",
  {
    action: z.enum([
      "list",           // listPerspectives
      "get",            // getPerspective
      "switch",         // switchToPerspective
      "listTasks"       // listTasksByPerspective
    ]).describe("The perspective operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "list":
        command = "listPerspectives";
        break;
      case "get":
        command = "getPerspective";
        break;
      case "switch":
        command = "switchToPerspective";
        break;
      case "listTasks":
        command = "listTasksByPerspective";
        break;
      default:
        throw new Error(`Unknown perspective action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ TAG MANAGEMENT CATEGORY ============

server.tool(
  "tagOperations",
  "Manage tags and tag-based task queries",
  {
    action: z.enum([
      "list",           // listTags
      "listTasksByTag"  // listTasksByTag
    ]).describe("The tag operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "list":
        command = "listTags";
        break;
      case "listTasksByTag":
        command = "listTasksByTag";
        break;
      default:
        throw new Error(`Unknown tag action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ VALIDATION & INTEGRITY CATEGORY ============

server.tool(
  "validationOperations",
  "Validate operations, data integrity, and hierarchy structures",
  {
    action: z.enum([
      "validateOperation",        // validateOperation
      "validateHierarchy",        // validateHierarchyIntegrity
      "getErrors",               // getValidationErrors
      "repair",                  // repairHierarchyIntegrity
      "validateFolderName",      // validateFolderName
      "validateProjectMove",     // validateProjectMove
      "validateFolderDeletion",  // validateFolderDeletion
      "validateProjectCreation", // validateProjectCreation
      "validateTaskConversion",  // validateTaskConversion
      "validateTaskMove",        // validateTaskMove
      "validateSubtaskCreation"  // validateSubtaskCreation
    ]).describe("The validation operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "validateOperation":
        command = "validateOperation";
        break;
      case "validateHierarchy":
        command = "validateHierarchyIntegrity";
        break;
      case "getErrors":
        command = "getValidationErrors";
        break;
      case "repair":
        command = "repairHierarchyIntegrity";
        break;
      case "validateFolderName":
        command = "validateFolderName";
        break;
      case "validateProjectMove":
        command = "validateProjectMove";
        break;
      case "validateFolderDeletion":
        command = "validateFolderDeletion";
        break;
      case "validateProjectCreation":
        command = "validateProjectCreation";
        break;
      case "validateTaskConversion":
        command = "validateTaskConversion";
        break;
      case "validateTaskMove":
        command = "validateTaskMove";
        break;
      case "validateSubtaskCreation":
        command = "validateSubtaskCreation";
        break;
      default:
        throw new Error(`Unknown validation action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ TRANSACTION MANAGEMENT CATEGORY ============

server.tool(
  "transactionOperations",
  "Manage transactions, rollbacks, and atomic operations",
  {
    action: z.enum([
      "begin",              // beginTransaction
      "execute",            // executeTransactional
      "accept",             // acceptTransaction
      "rollback",           // rollbackTransaction
      "rollbackRecent",     // rollbackRecentTransaction
      "getHistory",         // getTransactionHistory
      "validate"            // validateTransaction
    ]).describe("The transaction operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "begin":
        command = "beginTransaction";
        break;
      case "execute":
        command = "executeTransactional";
        break;
      case "accept":
        command = "acceptTransaction";
        break;
      case "rollback":
        command = "rollbackTransaction";
        break;
      case "rollbackRecent":
        command = "rollbackRecentTransaction";
        break;
      case "getHistory":
        command = "getTransactionHistory";
        break;
      case "validate":
        command = "validateTransaction";
        break;
      default:
        throw new Error(`Unknown transaction action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

// ============ TASK GROUP MANAGEMENT CATEGORY ============

server.tool(
  "taskGroupOperations",
  "Manage task group types and completion behaviors for parent tasks",
  {
    action: z.enum([
      "getGroupType",           // getTaskGroupType
      "setGroupType"            // setTaskGroupType
    ]).describe("The task group operation to perform"),
    parameters: z.record(z.any()).optional().describe("Parameters specific to the action")
  },
  async (args) => {
    const { action, parameters = {} } = args;
    
    let command: string;
    
    switch (action) {
      case "getGroupType":
        command = "getTaskGroupType";
        break;
      case "setGroupType":
        command = "setTaskGroupType";
        break;
      default:
        throw new Error(`Unknown task group action: ${action}`);
    }
    
    const result = await callOmniFocus({ command, args: parameters });
    return asJsonText(result);
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("✅ OmniFocus MCP running on stdio");
}

main().catch((err) => {
  console.error("Fatal error starting OmniFocus MCP:", err);
  process.exit(1);
});
