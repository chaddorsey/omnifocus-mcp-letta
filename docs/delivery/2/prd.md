# PBI-2: Task Mutation Operations

[View in Backlog](../backlog.md#user-content-2)

## Overview

This PBI enables full task lifecycle management through the MCP interface, allowing AI assistants to create, update, and delete tasks based on natural language conversations. Building on the query capabilities from PBI-1, this transforms the bridge from read-only to a complete task management interface that maintains data integrity while providing conversational task manipulation.

## Problem Statement

While users can discuss task management with AI assistants, they cannot actually create or modify tasks without manual intervention in OmniFocus. This breaks the conversational flow and forces users to context-switch between AI discussion and manual task entry. The current bridge supports limited task creation through the existing `createTask` method, but lacks comprehensive update and deletion capabilities, as well as advanced features like parent/child task relationships.

## User Stories

### Primary User Story
As a task creator, I want to create, update, and manage tasks through AI conversations so that I can capture and modify tasks without manual OmniFocus interaction.

### Supporting User Stories
- As a meeting participant, I want to say "Create a task to follow up with John about the budget" and have it automatically created with proper metadata
- As a project manager, I want to update multiple task attributes (dates, tags, projects, estimated duration) in a single conversation
- As a routine manager, I want to create recurring tasks (daily, weekly, monthly) through AI conversation
- As a workflow optimizer, I want to delete completed or obsolete tasks through AI conversation
- As a hierarchical thinker, I want to create subtasks and manage parent/child relationships conversationally
- As a busy professional, I want task changes to appear immediately in OmniFocus without manual synchronization
- As a recurring task user, I want to modify recurrence patterns or update future instances of recurring tasks

## Technical Approach

### Architecture
Extend the existing task mutation capabilities with:
1. **Enhanced Task Creation** with full metadata support and parent/child relationships
2. **Comprehensive Task Updates** supporting atomic and batch operations
3. **Safe Task Deletion** with recovery options and dependency handling
4. **Relationship Management** for subtask creation and hierarchy manipulation

### Implementation Strategy
1. **Extend OmniFocus Plugin**: Enhance existing mutation methods in `omnifocus-mcp.omnijs`
2. **Improve Bridge Layer**: Add transaction support and error recovery in `bridge.ts`
3. **Update MCP Server**: Register enhanced tools with comprehensive validation
4. **Add Data Integrity**: Implement rollback mechanisms and consistency checks

### API Design
```typescript
// Enhanced task creation
createTask({
  name: string,
  projectId?: string,
  tagIds?: string[],
  note?: string,
  deferDate?: string,
  dueDate?: string,
  parentTaskId?: string,
  flagged?: boolean,
  estimatedMinutes?: number,
  repetitionRule?: RepetitionRule
})

// Comprehensive task updates
updateTask({
  taskId: string,
  fields: {
    name?: string,
    note?: string,
    flagged?: boolean,
    completed?: boolean,
    deferDate?: string,
    dueDate?: string,
    projectId?: string,
    tagIds?: string[],
    parentTaskId?: string,
    estimatedMinutes?: number,
    repetitionRule?: RepetitionRule
  }
})

// Safe task deletion
deleteTask({
  taskId: string,
  force?: boolean,
  preserveSubtasks?: boolean,
  cancelRecurrence?: boolean
})

// Recurring task management
createRecurringTask({
  name: string,
  repetitionRule: RepetitionRule,
  // ... other task properties
})
updateRecurringTask({
  taskId: string,
  updateFuture?: boolean,
  fields: TaskUpdateFields
})
getRecurrencePattern({ taskId: string })

// Batch operations
batchUpdateTasks({
  updates: Array<{
    taskId: string,
    fields: UpdateFields
  }>
})
```

## UX/UI Considerations

### Conversational Design
- **Natural Language Processing**: Parse task creation from statements like "I need to call the client tomorrow about the proposal"
- **Context Preservation**: Remember conversation context for follow-up modifications
- **Confirmation Patterns**: Confirm significant changes (deletions, project moves) before execution
- **Undo Support**: Provide clear undo instructions for recent changes

### Data Integrity UX
- **Atomic Operations**: All task changes succeed or fail as a unit
- **Immediate Feedback**: Confirm successful changes with task details
- **Conflict Resolution**: Handle concurrent modifications gracefully
- **Recovery Options**: Provide recovery mechanisms for accidental deletions

### Performance UX
- **Optimistic Updates**: Show immediate feedback while operations complete
- **Progress Indication**: Show progress for batch operations
- **Error Recovery**: Provide clear paths forward when operations fail
- **Validation Feedback**: Pre-validate inputs and provide immediate feedback

## Acceptance Criteria

### Functional Requirements
1. **Task Creation Works**:
   - Create tasks with all metadata (tags, dates, notes, projects, estimated duration)
   - Support parent/child task relationships
   - Handle missing or invalid project/tag IDs gracefully
   - Preserve task creation context and metadata

2. **Task Updates Work**:
   - Update individual fields atomically (including estimated duration)
   - Support batch updates across multiple tasks
   - Maintain data consistency during updates
   - Handle concurrent update conflicts

3. **Recurring Task Management Works**:
   - Create tasks with repetition rules (daily, weekly, monthly, custom)
   - Update recurring tasks with options for future instances
   - Handle recurrence pattern modifications
   - Manage completion of recurring task instances

4. **Task Deletion Works**:
   - Soft delete with recovery option
   - Force delete for permanent removal
   - Handle subtask deletion options
   - Manage recurring task cancellation
   - Prevent accidental data loss

4. **Performance Standards**:
   - Task operations complete within 200ms
   - Batch operations scale linearly with task count
   - No UI freezing during operations
   - Memory usage remains stable

### Non-Functional Requirements
1. **Data Integrity**: All operations maintain OmniFocus database consistency
2. **Error Handling**: Graceful handling of network issues, invalid IDs, and permission errors
3. **Rollback Capability**: Failed operations don't leave partial state changes
4. **Audit Trail**: All mutations are logged for debugging and recovery

## Dependencies

### Internal Dependencies
- PBI-1 (Enhanced Query Operations) - required for task lookup and validation
- Existing MCP bridge infrastructure
- OmniFocus plugin mutation capabilities

### External Dependencies
- OmniFocus 3.13.1+ API for task manipulation
- MCP SDK transaction support
- Node.js file system access for temporary data

### Data Dependencies
- OmniFocus task database write access
- OmniFocus project and tag collections for validation
- Task relationship data for parent/child operations

## Open Questions

1. **Transaction Scope**: Should we support multi-task transactions that can be rolled back as a unit?
2. **Concurrent Access**: How should we handle multiple users/clients modifying the same tasks?
3. **Validation Strategy**: Should we validate all references (projects, tags) before or during task creation?
4. **Undo History**: How long should we maintain undo capability for deleted tasks?
5. **Batch Size Limits**: What's the maximum number of tasks we should allow in batch operations?
6. **Notification Strategy**: Should we notify other MCP clients when tasks are modified?

## Related Tasks

Task implementation will be defined in `tasks.md` once this PBI is approved and moves to "Agreed" status. The task breakdown will include:

- Enhanced task creation method implementation
- Comprehensive update operation development
- Safe deletion mechanism implementation
- Batch operation support
- Transaction and rollback system
- Data integrity validation
- Error handling and recovery
- Performance optimization
- Integration testing with PBI-1
- User acceptance testing for conversational workflows 