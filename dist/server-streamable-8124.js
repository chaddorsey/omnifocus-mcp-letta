import express from 'express';
import cors from 'cors';
import { callOmniFocus } from './bridge.js';
const app = express();
const PORT = parseInt(process.env.PORT || '8124', 10);
const HOST = process.env.HOST || '0.0.0.0';
// Middleware
app.use(cors());
app.use(express.json());
// Session management for MCP Streamable HTTP
const sessions = new Map();
// Helper function to format responses
function asJsonText(body) {
    return {
        content: [
            { type: "text", text: JSON.stringify(body, null, 2) }
        ],
    };
}
// Simplified tool definitions for MCP Streamable HTTP
const tools = [
    {
        name: "query",
        description: "Query and read data from OmniFocus - tasks, projects, folders, tags, perspectives, inbox",
        inputSchema: {
            type: "object",
            properties: {
                type: {
                    type: "string",
                    enum: ["tasks", "projects", "folders", "tags", "perspectives", "inbox", "hierarchy", "remaining", "task", "project", "folder", "tag", "perspective"],
                    description: "Type of data to query"
                },
                filters: {
                    type: "object",
                    properties: {
                        taskId: { type: "string", description: "Specific task UUID" },
                        projectId: { type: "string", description: "Filter by project UUID" },
                        tagId: { type: "string", description: "Filter by tag UUID" },
                        folderId: { type: "string", description: "Filter by folder UUID" },
                        perspectiveId: { type: "string", description: "Filter by perspective" },
                        includeCompleted: { type: "boolean", description: "Include completed items" },
                        includeDropped: { type: "boolean", description: "Include dropped/inactive items" },
                        active: { type: "boolean", description: "Filter for active items" },
                        flagged: { type: "boolean", description: "Filter for flagged items" },
                        dueBefore: { type: "string", description: "ISO date string for due date upper bound" },
                        dueAfter: { type: "string", description: "ISO date string for due date lower bound" },
                        deferBefore: { type: "string", description: "ISO date string for defer date upper bound" },
                        deferAfter: { type: "string", description: "ISO date string for defer date lower bound" },
                        minDuration: { type: "number", exclusiveMinimum: 0, description: "Minimum estimated duration in minutes" },
                        maxDuration: { type: "number", exclusiveMinimum: 0, description: "Maximum estimated duration in minutes" },
                        search: { type: "string", description: "Search query for text matching" },
                        fuzzy: { type: "boolean", description: "Enable fuzzy matching" },
                        limit: { type: "integer", exclusiveMinimum: 0, description: "Maximum number of results" },
                        maxResults: { type: "integer", exclusiveMinimum: 0, description: "Maximum number of results" }
                    },
                    additionalProperties: false,
                    description: "Optional filters and search parameters"
                }
            },
            required: ["type"],
            additionalProperties: false
        }
    },
    {
        name: "execute",
        description: "Execute operations on OmniFocus - create, update, delete, move, process items, manage transactions",
        inputSchema: {
            type: "object",
            properties: {
                operation: {
                    type: "string",
                    enum: [
                        "createTask", "updateTask", "deleteTask", "completeTask", "moveTask",
                        "createProject", "updateProject", "moveProject", "convertTaskToProject", "setProjectProperties",
                        "createFolder", "deleteFolder", "moveProject", "validateProjectMove",
                        "processInboxItem", "executeBulkInboxProcessing", "getInboxProcessingContext",
                        "createSubtask", "flattenTaskHierarchy", "moveTaskBranch", "restructureTaskHierarchy",
                        "switchToPerspective", "setProjectGroupType", "setProjectCompletionBehavior", "setTaskGroupType",
                        "beginTransaction", "executeTransactional", "acceptTransaction", "rollbackTransaction", "rollbackRecentTransaction",
                        "getTransactionHistory", "validateTransaction"
                    ],
                    description: "The operation to execute"
                },
                parameters: {
                    type: "object",
                    additionalProperties: {},
                    description: "Parameters for the operation"
                }
            },
            required: ["operation"],
            additionalProperties: false
        }
    },
    {
        name: "omnifocus",
        description: "Universal OmniFocus tool - handles any OmniFocus operation with intelligent routing and natural language processing",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    description: "The action to perform (e.g., 'list tasks', 'create project', 'process inbox', 'get flagged tasks')"
                },
                parameters: {
                    type: "object",
                    additionalProperties: {},
                    description: "Parameters for the action"
                },
                context: {
                    type: "object",
                    properties: {
                        entityType: {
                            type: "string",
                            enum: ["task", "project", "folder", "tag", "perspective", "inbox"],
                            description: "Type of entity being operated on"
                        },
                        operationType: {
                            type: "string",
                            enum: ["create", "read", "update", "delete", "move", "process", "query", "transaction"],
                            description: "Type of operation"
                        },
                        scope: {
                            type: "string",
                            enum: ["single", "multiple", "bulk", "hierarchy"],
                            description: "Scope of the operation"
                        }
                    },
                    additionalProperties: false,
                    description: "Context hints to help route the request"
                }
            },
            required: ["action"],
            additionalProperties: false
        }
    }
];
// Tool execution logic
async function executeTool(toolName, args) {
    const { type, filters = {}, operation, parameters = {}, action, context = {} } = args;
    let command;
    let commandArgs = { ...parameters, ...filters };
    switch (toolName) {
        case "query":
            switch (type) {
                case "tasks":
                    command = "universalQuery";
                    if (filters.search)
                        commandArgs.search = filters.search;
                    break;
                case "remaining":
                    command = "listRemaining";
                    break;
                case "task":
                    command = "getTask";
                    if (filters.taskId)
                        commandArgs.taskId = filters.taskId;
                    break;
                case "projects":
                    command = "listProjects";
                    break;
                case "project":
                    command = "getProjectById";
                    if (filters.projectId)
                        commandArgs.projectId = filters.projectId;
                    break;
                case "folders":
                    command = "listFolders";
                    break;
                case "folder":
                    command = "getFolderById";
                    if (filters.folderId)
                        commandArgs.folderId = filters.folderId;
                    break;
                case "tags":
                    command = "listTags";
                    break;
                case "tag":
                    command = "listTasksByTag";
                    if (filters.tagId)
                        commandArgs.tagId = filters.tagId;
                    break;
                case "perspectives":
                    command = "listPerspectives";
                    break;
                case "perspective":
                    command = "getPerspective";
                    if (filters.perspectiveId)
                        commandArgs.perspectiveId = filters.perspectiveId;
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
            break;
        case "execute":
            command = operation;
            commandArgs = parameters;
            break;
        case "omnifocus":
            // Intelligent routing based on action
            const actionLower = action.toLowerCase();
            if (actionLower.includes("list") || actionLower.includes("get") || actionLower.includes("query") || actionLower.includes("show")) {
                if (actionLower.includes("task")) {
                    if (actionLower.includes("remaining") || actionLower.includes("incomplete")) {
                        command = "listRemaining";
                    }
                    else if (actionLower.includes("search") || actionLower.includes("find")) {
                        command = "searchTasks";
                    }
                    else if (actionLower.includes("universal") || actionLower.includes("advanced")) {
                        command = "universalQuery";
                    }
                    else if (actionLower.includes("flagged")) {
                        command = "queryTasks";
                        commandArgs.flagged = true;
                    }
                    else if (actionLower.includes("by tag")) {
                        command = "listTasksByTag";
                    }
                    else if (actionLower.includes("by project")) {
                        command = "listTasksByProject";
                    }
                    else if (actionLower.includes("by perspective")) {
                        command = "listTasksByPerspective";
                    }
                    else {
                        command = "queryTasks";
                    }
                }
                else if (actionLower.includes("project")) {
                    if (actionLower.includes("hierarchy") || actionLower.includes("tree")) {
                        command = "getProjectTree";
                    }
                    else if (actionLower.includes("by folder")) {
                        command = "getProjectsByFolder";
                    }
                    else {
                        command = "listProjects";
                    }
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
                    command = "universalQuery";
                }
            }
            else if (actionLower.includes("create")) {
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
            else if (actionLower.includes("update") || actionLower.includes("modify") || actionLower.includes("set")) {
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
            else if (actionLower.includes("complete") || actionLower.includes("finish")) {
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
                    command = "moveTask";
                }
            }
            else if (actionLower.includes("process") && actionLower.includes("inbox")) {
                if (actionLower.includes("bulk")) {
                    command = "executeBulkInboxProcessing";
                }
                else if (actionLower.includes("context")) {
                    command = "getInboxProcessingContext";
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
            else if (actionLower.includes("transaction")) {
                if (actionLower.includes("begin")) {
                    command = "beginTransaction";
                }
                else if (actionLower.includes("execute")) {
                    command = "executeTransactional";
                }
                else if (actionLower.includes("rollback")) {
                    command = "rollbackRecentTransaction";
                }
                else {
                    command = "getTransactionHistory";
                }
            }
            else {
                // Try to use the action as a direct command
                command = action;
            }
            break;
        default:
            throw new Error(`Unknown tool: ${toolName}`);
    }
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
}
// Check if client accepts required content types
function checkAcceptHeader(req, res, next) {
    const accept = req.headers.accept || '';
    if (!accept.includes('application/json') || !accept.includes('text/event-stream')) {
        return res.status(406).json({
            jsonrpc: "2.0",
            error: {
                code: -32000,
                message: "Not Acceptable: Client must accept both application/json and text/event-stream"
            },
            id: null
        });
    }
    next();
}
// Generate session ID
function generateSessionId() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0;
        const v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}
// GET /mcp - Initialize session and return tools
app.get('/mcp', checkAcceptHeader, (req, res) => {
    const sessionId = generateSessionId();
    sessions.set(sessionId, {
        id: sessionId,
        createdAt: Date.now(),
        tools: tools.map(tool => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema
        }))
    });
    res.json({
        jsonrpc: "2.0",
        result: {
            sessionId,
            tools: tools.map(tool => ({
                name: tool.name,
                description: tool.description,
                inputSchema: tool.inputSchema
            }))
        },
        id: sessionId
    });
});
// POST /mcp - Execute tools with session management
app.post('/mcp', checkAcceptHeader, async (req, res) => {
    try {
        const { method, params, id, sessionId } = req.body;
        // Check for valid session
        if (!sessionId || !sessions.has(sessionId)) {
            return res.status(400).json({
                jsonrpc: "2.0",
                error: {
                    code: -32000,
                    message: "Bad Request: invalid session ID or method."
                },
                id: id || generateSessionId()
            });
        }
        if (method === 'tools/list') {
            // Return tools list
            res.json({
                jsonrpc: "2.0",
                result: {
                    tools: tools.map(tool => ({
                        name: tool.name,
                        description: tool.description,
                        inputSchema: tool.inputSchema
                    }))
                },
                id
            });
        }
        else if (method === 'tools/call') {
            // Execute tool
            const { name: toolName, arguments: args } = params;
            // Validate tool exists
            const tool = tools.find(t => t.name === toolName);
            if (!tool) {
                return res.status(400).json({
                    jsonrpc: "2.0",
                    error: {
                        code: -32601,
                        message: `Tool '${toolName}' not found`,
                        data: { availableTools: tools.map(t => t.name) }
                    },
                    id
                });
            }
            // Execute the tool
            const result = await executeTool(toolName, args);
            res.json({
                jsonrpc: "2.0",
                result,
                id
            });
        }
        else if (method === 'initialize') {
            // MCP initialization
            res.json({
                jsonrpc: "2.0",
                result: {
                    protocolVersion: "2024-11-05",
                    capabilities: {
                        tools: {}
                    },
                    serverInfo: {
                        name: "omnifocus-mcp",
                        version: "1.0.0"
                    }
                },
                id
            });
        }
        else {
            // Unknown method
            res.status(400).json({
                jsonrpc: "2.0",
                error: {
                    code: -32000,
                    message: "Bad Request: invalid session ID or method."
                },
                id: id || generateSessionId()
            });
        }
    }
    catch (error) {
        console.error(`Error in /mcp endpoint:`, error);
        res.status(500).json({
            jsonrpc: "2.0",
            error: {
                code: -32603,
                message: 'Internal error',
                data: error instanceof Error ? error.message : 'Unknown error'
            },
            id: req.body.id || generateSessionId()
        });
    }
});
// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        server: 'OmniFocus MCP Streamable HTTP Server (Port 8124)',
        version: '1.0.0',
        tools: tools.length,
        description: 'Full-featured OmniFocus MCP server with 3 simplified tools'
    });
});
// Root endpoint with API info
app.get('/', (req, res) => {
    res.json({
        name: 'OmniFocus MCP Streamable HTTP Server (Port 8124)',
        version: '1.0.0',
        description: 'Full-featured MCP Streamable HTTP server for OmniFocus integration with 3 simplified tools',
        endpoints: {
            '/': 'API information',
            '/health': 'Health check',
            '/mcp': 'Main MCP Streamable HTTP endpoint (GET/POST)'
        },
        tools: tools.map(tool => ({
            name: tool.name,
            description: tool.description
        })),
        usage: {
            listTools: 'GET /mcp or POST /mcp with {"method": "tools/list"}',
            executeTool: 'POST /mcp with {"method": "tools/call", "params": {"name": "toolName", "arguments": {...}}}',
            examples: {
                query: 'POST /mcp with {"method": "tools/call", "params": {"name": "query", "arguments": {"type": "tasks"}}}',
                execute: 'POST /mcp with {"method": "tools/call", "params": {"name": "execute", "arguments": {"operation": "createTask"}}}',
                omnifocus: 'POST /mcp with {"method": "tools/call", "params": {"name": "omnifocus", "arguments": {"action": "list flagged tasks"}}}'
            }
        },
        comparison: {
            port8123: 'Simple example server (3 basic tools)',
            port8124: 'Full-featured OmniFocus server (3 comprehensive tools with all 71+ operations)'
        }
    });
});
// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        error: 'Internal server error',
        message: err.message
    });
});
// Start server
app.listen(PORT, HOST, () => {
    console.log(`🚀 OmniFocus MCP Streamable HTTP Server running on ${HOST}:${PORT}`);
    console.log(`   Main endpoint: http://${HOST}:${PORT}/mcp`);
    console.log(`   Health check: http://${HOST}:${PORT}/health`);
    console.log(`   API info: http://${HOST}:${PORT}/`);
    console.log(`   Available tools: ${tools.map(t => t.name).join(', ')}`);
    console.log(`   Network accessible: http://192.168.7.114:${PORT}/mcp`);
    console.log(`   Comparison: Port 8123 (simple) vs Port 8124 (full-featured)`);
});
export default app;
