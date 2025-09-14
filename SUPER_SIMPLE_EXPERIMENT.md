# Super Simple MCP Server Experiment

## Overview
This experiment tests an ultra-minimal MCP server with just **3 tools** instead of the original 71 tools (96% reduction).

## Tool Count Reduction
- **Original**: 71 individual tools
- **Category-Based**: 14 tools (80% reduction)
- **Super Simple**: 3 tools (96% reduction)

## The 3 Super Simple Tools

### 1. `query` - Read Data
**Purpose**: Query and read any data from OmniFocus
**Parameters**:
- `type`: What to query (tasks, projects, folders, tags, perspectives, inbox, hierarchy)
- `filters`: Optional filtering parameters

**Examples**:
```json
{
  "tool": "query",
  "parameters": {
    "type": "tasks",
    "filters": {
      "flagged": true,
      "includeCompleted": false
    }
  }
}
```

### 2. `execute` - Modify Data
**Purpose**: Execute any operation that modifies OmniFocus data
**Parameters**:
- `operation`: The specific operation to perform
- `parameters`: Operation-specific parameters

**Examples**:
```json
{
  "tool": "execute",
  "parameters": {
    "operation": "createTask",
    "parameters": {
      "name": "New task",
      "projectId": "abc123"
    }
  }
}
```

### 3. `omnifocus` - Universal Tool
**Purpose**: Intelligent universal tool that routes any OmniFocus request
**Parameters**:
- `action`: Natural language description of what to do
- `parameters`: Any parameters needed
- `context`: Optional hints to help with routing

**Examples**:
```json
{
  "tool": "omnifocus",
  "parameters": {
    "action": "list flagged tasks",
    "parameters": {
      "includeCompleted": false
    }
  }
}
```

## Benefits of Super Simple Approach

### Advantages
- **Maximum Simplicity**: Only 3 tools to learn
- **Natural Language**: The `omnifocus` tool accepts natural language
- **Universal Coverage**: All 71 original capabilities preserved
- **External Platform Friendly**: Minimal cognitive load
- **Easy Discovery**: Clear separation of read vs write operations

### Potential Challenges
- **Parameter Complexity**: Each tool has more complex parameter schemas
- **Routing Logic**: The universal tool needs intelligent routing
- **Error Handling**: More complex error messages due to routing
- **Documentation**: Need clear examples for each tool

## Usage Patterns

### For Simple Operations
Use the specific `query` or `execute` tools:
```json
// Read data
{"tool": "query", "parameters": {"type": "tasks"}}

// Write data  
{"tool": "execute", "parameters": {"operation": "createTask", "parameters": {...}}}
```

### For Complex Operations
Use the universal `omnifocus` tool:
```json
// Natural language
{"tool": "omnifocus", "parameters": {"action": "process all inbox items"}}

// With context hints
{"tool": "omnifocus", "parameters": {
  "action": "move tasks to different project",
  "parameters": {...},
  "context": {"entityType": "task", "operationType": "move", "scope": "multiple"}
}}
```

## Testing the Super Simple Version

To test this experimental version:

1. **Build**: `npm run build`
2. **Run**: `node dist/server-simple.js`
3. **Test with HTTP**: Update `http-bridge.ts` to use `server-simple.js`

## Comparison with Other Approaches

| Approach | Tool Count | Reduction | Complexity | LLM Friendly | External Platform Friendly |
|----------|------------|-----------|------------|--------------|---------------------------|
| Original | 71 | 0% | High | Medium | Poor |
| Category-Based | 14 | 80% | Medium | High | Good |
| Super Simple | 3 | 96% | Low | Very High | Excellent |

## Next Steps

1. Test the super simple version with real external platforms
2. Gather feedback on usability
3. Refine the routing logic in the universal tool
4. Consider if 3 tools is the sweet spot or if we need 4-5 tools
5. Potentially create a hybrid approach with 5-7 tools
