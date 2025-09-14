"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var mcp_js_1 = require("@modelcontextprotocol/sdk/server/mcp.js");
var stdio_js_1 = require("@modelcontextprotocol/sdk/server/stdio.js");
var zod_1 = require("zod");
var bridge_js_1 = require("./bridge.js");
var server = new mcp_js_1.McpServer({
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
    type: zod_1.z.enum([
        "tasks", "projects", "folders", "tags", "perspectives", "inbox", "hierarchy"
    ]).describe("Type of data to query"),
    filters: zod_1.z.object({
        // Common filters
        projectId: zod_1.z.string().optional().describe("Filter by project UUID"),
        tagId: zod_1.z.string().optional().describe("Filter by tag UUID"),
        folderId: zod_1.z.string().optional().describe("Filter by folder UUID"),
        perspectiveId: zod_1.z.string().optional().describe("Filter by perspective"),
        includeCompleted: zod_1.z.boolean().optional().describe("Include completed items"),
        includeDropped: zod_1.z.boolean().optional().describe("Include dropped/inactive items"),
        active: zod_1.z.boolean().optional().describe("Filter for active items"),
        flagged: zod_1.z.boolean().optional().describe("Filter for flagged items"),
        // Date filters
        dueBefore: zod_1.z.string().optional().describe("ISO date string for due date upper bound"),
        dueAfter: zod_1.z.string().optional().describe("ISO date string for due date lower bound"),
        deferBefore: zod_1.z.string().optional().describe("ISO date string for defer date upper bound"),
        deferAfter: zod_1.z.string().optional().describe("ISO date string for defer date lower bound"),
        // Duration filters
        minDuration: zod_1.z.number().positive().optional().describe("Minimum estimated duration in minutes"),
        maxDuration: zod_1.z.number().positive().optional().describe("Maximum estimated duration in minutes"),
        // Search
        search: zod_1.z.string().optional().describe("Search query for text matching"),
        fuzzy: zod_1.z.boolean().optional().describe("Enable fuzzy matching"),
        // Result limits
        limit: zod_1.z.number().int().positive().optional().describe("Maximum number of results"),
        maxResults: zod_1.z.number().int().positive().optional().describe("Maximum number of results")
    }).optional().describe("Optional filters and search parameters")
}, function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var type, _a, filters, command, commandArgs, result;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                type = args.type, _a = args.filters, filters = _a === void 0 ? {} : _a;
                commandArgs = __assign({}, filters);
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
                        throw new Error("Unknown query type: ".concat(type));
                }
                return [4 /*yield*/, (0, bridge_js_1.callOmniFocus)({ command: command, args: commandArgs })];
            case 1:
                result = _b.sent();
                return [2 /*return*/, asJsonText(result)];
        }
    });
}); });
server.tool("execute", "Execute operations on OmniFocus - create, update, delete, move, process items", {
    operation: zod_1.z.enum([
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
    parameters: zod_1.z.record(zod_1.z.any()).optional().describe("Parameters for the operation")
}, function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var operation, _a, parameters, result;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                operation = args.operation, _a = args.parameters, parameters = _a === void 0 ? {} : _a;
                return [4 /*yield*/, (0, bridge_js_1.callOmniFocus)({ command: operation, args: parameters })];
            case 1:
                result = _b.sent();
                return [2 /*return*/, asJsonText(result)];
        }
    });
}); });
server.tool("omnifocus", "Universal OmniFocus tool - handles any OmniFocus operation with intelligent routing", {
    action: zod_1.z.string().describe("The action to perform (e.g., 'list tasks', 'create project', 'process inbox')"),
    parameters: zod_1.z.record(zod_1.z.any()).optional().describe("Parameters for the action"),
    context: zod_1.z.object({
        // Context hints to help with routing
        entityType: zod_1.z.enum(["task", "project", "folder", "tag", "perspective", "inbox"]).optional().describe("Type of entity being operated on"),
        operationType: zod_1.z.enum(["create", "read", "update", "delete", "move", "process", "query"]).optional().describe("Type of operation"),
        scope: zod_1.z.enum(["single", "multiple", "bulk", "hierarchy"]).optional().describe("Scope of the operation")
    }).optional().describe("Context hints to help route the request")
}, function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var action, _a, parameters, _b, context, command, commandArgs, actionLower, result;
    return __generator(this, function (_c) {
        switch (_c.label) {
            case 0:
                action = args.action, _a = args.parameters, parameters = _a === void 0 ? {} : _a, _b = args.context, context = _b === void 0 ? {} : _b;
                commandArgs = __assign({}, parameters);
                actionLower = action.toLowerCase();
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
                        throw new Error("Unknown create operation: ".concat(action));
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
                        throw new Error("Unknown update operation: ".concat(action));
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
                        throw new Error("Unknown delete operation: ".concat(action));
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
                return [4 /*yield*/, (0, bridge_js_1.callOmniFocus)({ command: command, args: commandArgs })];
            case 1:
                result = _c.sent();
                return [2 /*return*/, asJsonText(result)];
        }
    });
}); });
function main() {
    return __awaiter(this, void 0, void 0, function () {
        var transport;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    transport = new stdio_js_1.StdioServerTransport();
                    return [4 /*yield*/, server.connect(transport)];
                case 1:
                    _a.sent();
                    console.error("✅ OmniFocus MCP Simple running on stdio");
                    return [2 /*return*/];
            }
        });
    });
}
main().catch(function (err) {
    console.error("Fatal error starting OmniFocus MCP Simple:", err);
    process.exit(1);
});
