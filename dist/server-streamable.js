import express from 'express';
import cors from 'cors';
import { callOmniFocus } from './bridge.js';
const app = express();
const PORT = parseInt(process.env.PORT || '8124', 10);
const HOST = process.env.HOST || 'localhost';
// Middleware
app.use(cors());
app.use(express.json());
// MCP Streamable HTTP Server Implementation
// Based on: https://github.com/invariantlabs-ai/mcp-streamable-http
// Tool definitions
const tools = [
    {
        name: "query",
        description: "Query and read data from OmniFocus - tasks, projects, folders, tags, perspectives, inbox",
        inputSchema: {
            type: "object",
            properties: {
                type: {
                    type: "string",
                    enum: ["tasks", "projects", "folders", "tags", "perspectives", "inbox", "hierarchy"],
                    description: "Type of data to query"
                },
                filters: {
                    type: "object",
                    properties: {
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
        description: "Execute operations on OmniFocus - create, update, delete, move, process items",
        inputSchema: {
            type: "object",
            properties: {
                operation: {
                    type: "string",
                    enum: [
                        "createTask", "updateTask", "deleteTask", "completeTask", "moveTask",
                        "createProject", "updateProject", "moveProject", "convertTaskToProject",
                        "createFolder", "deleteFolder", "moveProject",
                        "processInboxItem", "executeBulkInboxProcessing",
                        "createSubtask", "flattenTaskHierarchy", "moveTaskBranch", "restructureTaskHierarchy",
                        "switchToPerspective", "setProjectGroupType", "setProjectCompletionBehavior", "setTaskGroupType"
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
        description: "Universal OmniFocus tool - handles any OmniFocus operation with intelligent routing",
        inputSchema: {
            type: "object",
            properties: {
                action: {
                    type: "string",
                    description: "The action to perform (e.g., 'list tasks', 'create project', 'process inbox')"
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
                            enum: ["create", "read", "update", "delete", "move", "process", "query"],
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
// Helper function to format responses
function asJsonText(body) {
    return {
        content: [
            { type: "text", text: JSON.stringify(body, null, 2) }
        ],
    };
}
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
            break;
        case "execute":
            command = operation;
            commandArgs = parameters;
            break;
        case "omnifocus":
            // Intelligent routing based on action
            const actionLower = action.toLowerCase();
            if (actionLower.includes("list") || actionLower.includes("get") || actionLower.includes("query")) {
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
            else if (actionLower.includes("update") || actionLower.includes("modify")) {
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
                    command = "moveTask";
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
                command = action;
            }
            break;
        default:
            throw new Error(`Unknown tool: ${toolName}`);
    }
    const result = await callOmniFocus({ command, args: commandArgs });
    return asJsonText(result);
}
// MCP Streamable HTTP Endpoints
// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        server: 'OmniFocus MCP Streamable HTTP',
        version: '1.0.0',
        tools: tools.length
    });
});
// List available tools
app.get('/tools', (req, res) => {
    res.json({
        tools: tools.map(tool => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema
        }))
    });
});
// Execute tool
app.post('/tools/:toolName', async (req, res) => {
    try {
        const { toolName } = req.params;
        const args = req.body;
        // Validate tool exists
        const tool = tools.find(t => t.name === toolName);
        if (!tool) {
            return res.status(404).json({
                error: `Tool '${toolName}' not found`,
                availableTools: tools.map(t => t.name)
            });
        }
        // Execute the tool
        const result = await executeTool(toolName, args);
        res.json(result);
    }
    catch (error) {
        console.error(`Error executing tool ${req.params.toolName}:`, error);
        res.status(500).json({
            error: error instanceof Error ? error.message : 'Unknown error',
            tool: req.params.toolName
        });
    }
});
// Root endpoint with API info
app.get('/', (req, res) => {
    res.json({
        name: 'OmniFocus MCP Streamable HTTP Server',
        version: '1.0.0',
        description: 'Super-simple MCP server with 3 tools for OmniFocus integration',
        endpoints: {
            '/': 'API information',
            '/health': 'Health check',
            '/tools': 'List available tools',
            '/tools/:toolName': 'Execute specific tool'
        },
        tools: tools.map(tool => ({
            name: tool.name,
            description: tool.description
        })),
        usage: {
            listTools: 'GET /tools',
            executeTool: 'POST /tools/:toolName with JSON body',
            examples: {
                query: 'POST /tools/query with {"type": "tasks", "filters": {"flagged": true}}',
                execute: 'POST /tools/execute with {"operation": "createTask", "parameters": {...}}',
                omnifocus: 'POST /tools/omnifocus with {"action": "list flagged tasks"}'
            }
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
    console.log(`   Health check: http://${HOST}:${PORT}/health`);
    console.log(`   Tools: http://${HOST}:${PORT}/tools`);
    console.log(`   API info: http://${HOST}:${PORT}/`);
    console.log(`   Available tools: ${tools.map(t => t.name).join(', ')}`);
});
export default app;
