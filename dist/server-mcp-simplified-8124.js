import express from "express";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema, InitializeRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { randomUUID } from "crypto";
import { callOmniFocus } from "./bridge.js";
const SESSION_ID_HEADER_NAME = "mcp-session-id";
const JSON_RPC = "2.0";
// Helper function to format responses
function asJsonText(body) {
    return {
        content: [
            { type: "text", text: JSON.stringify(body, null, 2) }
        ],
    };
}
// 14 category-based tools from the simplified approach
const tools = [
    {
        name: "taskOperations",
        description: "Manage tasks - create, read, update, delete, complete, and move tasks",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["list", "get", "create", "update", "complete", "delete", "move"],
                    description: "The task operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                },
                filters: {
                    type: "object",
                    properties: {
                        projectId: { type: "string", description: "Filter by project UUID" },
                        tagId: { type: "string", description: "Filter by tag UUID" },
                        includeCompleted: { type: "boolean", description: "Include completed tasks" },
                        includeDropped: { type: "boolean", description: "Include dropped/inactive tasks" },
                        active: { type: "boolean", description: "Filter for active tasks" },
                        flagged: { type: "boolean", description: "Filter for flagged tasks" },
                        limit: { type: "number", exclusiveMinimum: 0, description: "Maximum number of results" }
                    },
                    additionalProperties: false,
                    description: "Optional filters for list operations"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "taskQuery",
        description: "Query and search tasks with advanced filtering, search, and universal query capabilities",
        inputSchema: {
            type: "object",
            properties: {
                query: { type: "string", description: "Search query to match against task names and notes" },
                scope: { type: "string", enum: ["all", "project", "tag", "perspective"], description: "Search scope" },
                filters: {
                    type: "object",
                    properties: {
                        dueBefore: { type: "string", description: "ISO date string for due date upper bound" },
                        dueAfter: { type: "string", description: "ISO date string for due date lower bound" },
                        deferBefore: { type: "string", description: "ISO date string for defer date upper bound" },
                        deferAfter: { type: "string", description: "ISO date string for defer date lower bound" },
                        minDuration: { type: "number", exclusiveMinimum: 0, description: "Minimum estimated duration in minutes" },
                        maxDuration: { type: "number", exclusiveMinimum: 0, description: "Maximum estimated duration in minutes" },
                        projectId: { type: "string", description: "Filter by project UUID" },
                        tagId: { type: "string", description: "Filter by tag UUID" },
                        flagged: { type: "boolean", description: "Filter for flagged tasks" },
                        fuzzy: { type: "boolean", description: "Enable fuzzy matching" },
                        limit: { type: "number", exclusiveMinimum: 0, description: "Maximum number of results" }
                    },
                    additionalProperties: false,
                    description: "Advanced filtering options"
                }
            },
            additionalProperties: false
        }
    },
    {
        name: "taskHierarchy",
        description: "Manage task hierarchies - create subtasks, flatten hierarchies, move branches, and restructure",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["createSubtask", "flatten", "moveBranch", "restructure"],
                    description: "The hierarchy operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "projectOperations",
        description: "Manage projects - create, read, update, move, and convert tasks to projects",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["list", "get", "create", "update", "move", "convertTask"],
                    description: "The project operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "projectSettings",
        description: "Configure project settings - group types, completion behavior, and properties",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["setGroupType", "setCompletionBehavior", "setProperties"],
                    description: "The project setting operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "folderOperations",
        description: "Manage folders - create, read, update, delete, and navigate folder structure",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["list", "get", "create", "delete"],
                    description: "The folder operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "folderNavigation",
        description: "Navigate and explore folder structure - get project tree and validate moves",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["getTree", "validateMove"],
                    description: "The navigation operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "inboxOperations",
        description: "Manage inbox - list items, process individual items, and get processing context",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["list", "process", "getContext"],
                    description: "The inbox operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "bulkInboxProcessing",
        description: "Process multiple inbox items in bulk with batch operations",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["executeBulk"],
                    description: "The bulk processing operation to perform"
                },
                parameters: {
                    type: "object",
                    properties: {
                        items: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    taskId: { type: "string" },
                                    action: { type: "string", enum: ["convert", "delete", "defer"] },
                                    parameters: { type: "object", additionalProperties: true }
                                },
                                required: ["taskId", "action"]
                            }
                        }
                    },
                    required: ["items"],
                    additionalProperties: false,
                    description: "Parameters for bulk processing"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "perspectiveOperations",
        description: "Manage perspectives - list, get details, and switch to perspectives",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["list", "get", "switch"],
                    description: "The perspective operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "tagOperations",
        description: "Manage tags - list tags and query tasks by tag",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["list", "queryTasks"],
                    description: "The tag operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "validationOperations",
        description: "Validate operations and check integrity before execution",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["validateTransaction", "validateMove"],
                    description: "The validation operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "transactionOperations",
        description: "Manage transactions - begin, execute, accept, rollback, and get history",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["begin", "execute", "accept", "rollback", "rollbackRecent", "getHistory"],
                    description: "The transaction operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    },
    {
        name: "taskGroupOperations",
        description: "Manage task groups - set group types for tasks",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    enum: ["setGroupType"],
                    description: "The task group operation to perform"
                },
                parameters: {
                    type: "object",
                    additionalProperties: true,
                    description: "Parameters specific to the action"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    }
];
export class OmniFocusSimplifiedMCPServer {
    server;
    // to support multiple simultaneous connections
    transports = {};
    constructor(server) {
        this.server = server;
        this.setupTools();
    }
    async handleGetRequest(req, res) {
        const sessionId = req.headers["mcp-session-id"];
        if (!sessionId || !this.transports[sessionId]) {
            res
                .status(400)
                .json(this.createErrorResponse("Bad Request: invalid session ID or method."));
            return;
        }
        console.log(`Establishing SSE stream for session ${sessionId}`);
        const transport = this.transports[sessionId];
        await transport.handleRequest(req, res);
        await this.streamMessages(transport);
        return;
    }
    async handlePostRequest(req, res) {
        const sessionId = req.headers[SESSION_ID_HEADER_NAME];
        let transport;
        try {
            // reuse existing transport
            if (sessionId && this.transports[sessionId]) {
                transport = this.transports[sessionId];
                await transport.handleRequest(req, res, req.body);
                return;
            }
            // create new transport
            if (!sessionId && this.isInitializeRequest(req.body)) {
                const transport = new StreamableHTTPServerTransport({
                    sessionIdGenerator: () => randomUUID(),
                });
                await this.server.connect(transport);
                await transport.handleRequest(req, res, req.body);
                // session ID will only be available (if in not Stateless-Mode)
                // after handling the first request
                const sessionId = transport.sessionId;
                if (sessionId) {
                    this.transports[sessionId] = transport;
                }
                return;
            }
            res
                .status(400)
                .json(this.createErrorResponse("Bad Request: invalid session ID or method."));
            return;
        }
        catch (error) {
            console.error("Error handling MCP request:", error);
            res.status(500).json(this.createErrorResponse("Internal server error."));
            return;
        }
    }
    async cleanup() {
        await this.server.close();
    }
    setupTools() {
        // Define available tools
        const setToolSchema = () => this.server.setRequestHandler(ListToolsRequestSchema, async () => {
            return { tools };
        });
        setToolSchema();
        // handle tool calls
        this.server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
            const args = request.params.arguments;
            const toolName = request.params.name;
            console.log("Received request for tool:", toolName, args);
            if (!args) {
                throw new Error("arguments undefined");
            }
            if (!toolName) {
                throw new Error("tool name undefined");
            }
            // Map category-based tools to actual OmniFocus commands
            let command;
            let commandArgs = args;
            switch (toolName) {
                case "taskOperations":
                    const { action, parameters = {}, filters = {} } = args;
                    switch (action) {
                        case "list":
                            command = "listRemaining";
                            commandArgs = typeof filters === 'object' && filters !== null ? { ...filters } : {};
                            break;
                        case "get":
                            command = "getTask";
                            commandArgs = parameters;
                            break;
                        case "create":
                            command = "createTask";
                            commandArgs = parameters;
                            break;
                        case "update":
                            command = "updateTask";
                            commandArgs = parameters;
                            break;
                        case "complete":
                            command = "completeTask";
                            commandArgs = parameters;
                            break;
                        case "delete":
                            command = "deleteTask";
                            commandArgs = parameters;
                            break;
                        case "move":
                            command = "moveTask";
                            commandArgs = parameters;
                            break;
                        default: throw new Error(`Unknown task action: ${action}`);
                    }
                    break;
                case "taskQuery":
                    command = "queryTasks";
                    commandArgs = {
                        ...(typeof args.query === 'string' ? { search: args.query } : {}),
                        ...(typeof args.filters === 'object' && args.filters !== null ? args.filters : {})
                    };
                    break;
                case "taskHierarchy":
                    const { action: hierarchyAction, parameters: hierarchyParams = {} } = args;
                    switch (hierarchyAction) {
                        case "createSubtask":
                            command = "createSubtask";
                            commandArgs = hierarchyParams;
                            break;
                        case "flatten":
                            command = "flattenTaskHierarchy";
                            commandArgs = hierarchyParams;
                            break;
                        case "moveBranch":
                            command = "moveTaskBranch";
                            commandArgs = hierarchyParams;
                            break;
                        case "restructure":
                            command = "restructureTaskHierarchy";
                            commandArgs = hierarchyParams;
                            break;
                        default: throw new Error(`Unknown hierarchy action: ${hierarchyAction}`);
                    }
                    break;
                case "projectOperations":
                    const { action: projectAction, parameters: projectParams = {} } = args;
                    switch (projectAction) {
                        case "list":
                            command = "listProjects";
                            commandArgs = {};
                            break;
                        case "get":
                            command = "getProjectById";
                            commandArgs = projectParams;
                            break;
                        case "create":
                            command = "createProject";
                            commandArgs = projectParams;
                            break;
                        case "update":
                            command = "updateProject";
                            commandArgs = projectParams;
                            break;
                        case "move":
                            command = "moveProject";
                            commandArgs = projectParams;
                            break;
                        case "convertTask":
                            command = "convertTaskToProject";
                            commandArgs = projectParams;
                            break;
                        default: throw new Error(`Unknown project action: ${projectAction}`);
                    }
                    break;
                case "projectSettings":
                    const { action: settingsAction, parameters: settingsParams = {} } = args;
                    switch (settingsAction) {
                        case "setGroupType":
                            command = "setProjectGroupType";
                            commandArgs = settingsParams;
                            break;
                        case "setCompletionBehavior":
                            command = "setProjectCompletionBehavior";
                            commandArgs = settingsParams;
                            break;
                        case "setProperties":
                            command = "setProjectProperties";
                            commandArgs = settingsParams;
                            break;
                        default: throw new Error(`Unknown settings action: ${settingsAction}`);
                    }
                    break;
                case "folderOperations":
                    const { action: folderAction, parameters: folderParams = {} } = args;
                    switch (folderAction) {
                        case "list":
                            command = "listFolders";
                            commandArgs = {};
                            break;
                        case "get":
                            command = "getFolderById";
                            commandArgs = folderParams;
                            break;
                        case "create":
                            command = "createFolder";
                            commandArgs = folderParams;
                            break;
                        case "delete":
                            command = "deleteFolder";
                            commandArgs = folderParams;
                            break;
                        default: throw new Error(`Unknown folder action: ${folderAction}`);
                    }
                    break;
                case "folderNavigation":
                    const { action: navAction, parameters: navParams = {} } = args;
                    switch (navAction) {
                        case "getTree":
                            command = "getProjectTree";
                            commandArgs = {};
                            break;
                        case "validateMove":
                            command = "validateProjectMove";
                            commandArgs = navParams;
                            break;
                        default: throw new Error(`Unknown navigation action: ${navAction}`);
                    }
                    break;
                case "inboxOperations":
                    const { action: inboxAction, parameters: inboxParams = {} } = args;
                    switch (inboxAction) {
                        case "list":
                            command = "listInbox";
                            commandArgs = {};
                            break;
                        case "process":
                            command = "processInboxItem";
                            commandArgs = inboxParams;
                            break;
                        case "getContext":
                            command = "getInboxProcessingContext";
                            commandArgs = {};
                            break;
                        default: throw new Error(`Unknown inbox action: ${inboxAction}`);
                    }
                    break;
                case "bulkInboxProcessing":
                    command = "executeBulkInboxProcessing";
                    commandArgs = args.parameters;
                    break;
                case "perspectiveOperations":
                    const { action: perspectiveAction, parameters: perspectiveParams = {} } = args;
                    switch (perspectiveAction) {
                        case "list":
                            command = "listPerspectives";
                            commandArgs = {};
                            break;
                        case "get":
                            command = "getPerspective";
                            commandArgs = perspectiveParams;
                            break;
                        case "switch":
                            command = "switchToPerspective";
                            commandArgs = perspectiveParams;
                            break;
                        default: throw new Error(`Unknown perspective action: ${perspectiveAction}`);
                    }
                    break;
                case "tagOperations":
                    const { action: tagAction, parameters: tagParams = {} } = args;
                    switch (tagAction) {
                        case "list":
                            command = "listTags";
                            commandArgs = {};
                            break;
                        case "queryTasks":
                            command = "listTasksByTag";
                            commandArgs = tagParams;
                            break;
                        default: throw new Error(`Unknown tag action: ${tagAction}`);
                    }
                    break;
                case "validationOperations":
                    const { action: validationAction, parameters: validationParams = {} } = args;
                    switch (validationAction) {
                        case "validateTransaction":
                            command = "validateTransaction";
                            commandArgs = validationParams;
                            break;
                        case "validateMove":
                            command = "validateProjectMove";
                            commandArgs = validationParams;
                            break;
                        default: throw new Error(`Unknown validation action: ${validationAction}`);
                    }
                    break;
                case "transactionOperations":
                    const { action: transactionAction, parameters: transactionParams = {} } = args;
                    switch (transactionAction) {
                        case "begin":
                            command = "beginTransaction";
                            commandArgs = {};
                            break;
                        case "execute":
                            command = "executeTransactional";
                            commandArgs = transactionParams;
                            break;
                        case "accept":
                            command = "acceptTransaction";
                            commandArgs = transactionParams;
                            break;
                        case "rollback":
                            command = "rollbackTransaction";
                            commandArgs = transactionParams;
                            break;
                        case "rollbackRecent":
                            command = "rollbackRecentTransaction";
                            commandArgs = {};
                            break;
                        case "getHistory":
                            command = "getTransactionHistory";
                            commandArgs = {};
                            break;
                        default: throw new Error(`Unknown transaction action: ${transactionAction}`);
                    }
                    break;
                case "taskGroupOperations":
                    const { action: groupAction, parameters: groupParams = {} } = args;
                    switch (groupAction) {
                        case "setGroupType":
                            command = "setTaskGroupType";
                            commandArgs = groupParams;
                            break;
                        default: throw new Error(`Unknown group action: ${groupAction}`);
                    }
                    break;
                default:
                    throw new Error(`Unknown tool: ${toolName}`);
            }
            const result = await callOmniFocus({ command, args: commandArgs });
            return asJsonText(result);
        });
    }
    // send message streaming message every second
    async streamMessages(transport) {
        try {
            // based on LoggingMessageNotificationSchema to trigger setNotificationHandler on client
            const message = {
                method: "notifications/message",
                params: { level: "info", data: "OmniFocus MCP Simplified Connection established" },
            };
            this.sendNotification(transport, message);
            let messageCount = 0;
            const interval = setInterval(async () => {
                messageCount++;
                const data = `OmniFocus MCP Simplified Message ${messageCount} at ${new Date().toISOString()}`;
                const message = {
                    method: "notifications/message",
                    params: { level: "info", data: data },
                };
                try {
                    this.sendNotification(transport, message);
                    if (messageCount === 2) {
                        clearInterval(interval);
                        const message = {
                            method: "notifications/message",
                            params: { level: "info", data: "OmniFocus MCP Simplified Streaming complete!" },
                        };
                        this.sendNotification(transport, message);
                    }
                }
                catch (error) {
                    console.error("Error sending message:", error);
                    clearInterval(interval);
                }
            }, 1000);
        }
        catch (error) {
            console.error("Error sending message:", error);
        }
    }
    async sendNotification(transport, notification) {
        const rpcNotificaiton = {
            ...notification,
            jsonrpc: JSON_RPC,
        };
        await transport.send(rpcNotificaiton);
    }
    createErrorResponse(message) {
        return {
            jsonrpc: "2.0",
            error: {
                code: -32000,
                message: message,
            },
            id: randomUUID(),
        };
    }
    isInitializeRequest(body) {
        const isInitial = (data) => {
            const result = InitializeRequestSchema.safeParse(data);
            return result.success;
        };
        if (Array.isArray(body)) {
            return body.some((request) => isInitial(request));
        }
        return isInitial(body);
    }
}
// Default port
let PORT = 8124;
// Parse command-line arguments for --port=XXXX
for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg.startsWith("--port=")) {
        const value = parseInt(arg.split("=")[1], 10);
        if (!isNaN(value)) {
            PORT = value;
        }
        else {
            console.error("Invalid value for --port");
            process.exit(1);
        }
    }
}
const server = new OmniFocusSimplifiedMCPServer(new Server({
    name: "omnifocus-simplified-mcp",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
        logging: {},
    },
}));
const app = express();
app.use(express.json());
const router = express.Router();
// single endpoint for the client to send messages to
const MCP_ENDPOINT = "/mcp";
router.post(MCP_ENDPOINT, async (req, res) => {
    await server.handlePostRequest(req, res);
});
router.get(MCP_ENDPOINT, async (req, res) => {
    await server.handleGetRequest(req, res);
});
app.use("/", router);
app.listen(PORT, () => {
    console.log(`🚀 OmniFocus MCP Simplified Streamable HTTP Server listening on port ${PORT}`);
    console.log(`   Main endpoint: http://localhost:${PORT}/mcp`);
    console.log(`   Network accessible: http://192.168.7.114:${PORT}/mcp`);
    console.log(`   Available tools: ${tools.length} tools (simplified category-based)`);
});
process.on("SIGINT", async () => {
    console.log("Shutting down server...");
    await server.cleanup();
    process.exit(0);
});
