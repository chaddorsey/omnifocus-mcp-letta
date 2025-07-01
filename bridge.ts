import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";

// ===== FOLDER OPERATION INTERFACES (Task 4-1) =====

/**
 * Parameters for creating a new folder
 */
export interface CreateFolderParams {
  name: string;
  parentFolderId?: string;
  position?: number;
}

/**
 * Parameters for validating a folder name
 */
export interface ValidateFolderNameParams {
  name: string;
  parentFolderId?: string;
}

/**
 * Parameters for getting a folder by ID
 */
export interface GetFolderByIdParams {
  folderId: string;
}

/**
 * Parameters for listing folders
 */
export interface ListFoldersParams {
  includeDropped?: boolean;
  parentFolderId?: string;
}

/**
 * Response from folder creation
 */
export interface CreateFolderResponse {
  folderId: string;
  folderName: string;
  parentFolderId: string | null;
  active: boolean;
  created: boolean;
}

/**
 * Response from folder validation
 */
export interface ValidateFolderNameResponse {
  valid: boolean;
  error?: string;
  trimmedName?: string;
}

/**
 * Folder information response
 */
export interface FolderInfo {
  folderId: string;
  folderName: string;
  parentFolderId: string | null;
  active: boolean;
  status: string;
  subfolderCount: number;
  projectCount: number;
  totalSubfoldersCount?: number;
  totalProjectsCount?: number;
}

// ===== PROJECT MOVEMENT INTERFACES (Task 4-2) =====

/**
 * Parameters for moving a project between folders
 */
export interface MoveProjectParams {
  projectId: string;
  targetFolderId?: string; // null/undefined for library root
  position?: number;
}

/**
 * Parameters for validating a project move
 */
export interface ValidateProjectMoveParams {
  projectId: string;
  targetFolderId?: string;
}

/**
 * Parameters for getting a project by ID
 */
export interface GetProjectByIdParams {
  projectId: string;
}

/**
 * Response from project movement
 */
export interface MoveProjectResponse {
  projectId: string;
  projectName: string;
  originalFolderId: string | null;
  newFolderId: string | null;
  moved: boolean;
  taskCount: number;
}

/**
 * Response from project move validation
 */
export interface ValidateProjectMoveResponse {
  valid: boolean;
  error?: string;
  projectName?: string;
  currentFolderId?: string | null;
  targetFolderId?: string | null;
}

/**
 * Project information response
 */
export interface ProjectInfo {
  projectId: string;
  projectName: string;
  folderId: string | null;
  folderName: string | null;
  status: string;
  completed: boolean;
  active: boolean;
  sequential: boolean;
  completedByChildren: boolean;
  taskCount: number;
  activeTaskCount: number;
  completedTaskCount: number;
  dueDate: string | null;
  deferDate: string | null;
  flagged: boolean;
  note: string;
}

/**
 * Call OmniFocus via its JavaScript‐for‐Automation plugin.
 * All debug output goes to **stderr** so stdout stays JSON-only.
 */
export async function callOmniFocus(params: { command: string; args?: any }) {
  const payload = JSON.stringify({
    method: params.command,
    params: params.args ?? {},
  });

  const tmpJson = path.join(os.tmpdir(), `omnifocus-${Date.now()}.json`);
  const tmpApple = path.join(os.tmpdir(), `omnifocus-${Date.now()}.applescript`);
  fs.writeFileSync(tmpJson, payload, "utf8");

  // Build a tiny AppleScript wrapper that pipes the JSON into the plugin.
  const script = `
set jsonPath to POSIX path of "${tmpJson}"
set jsonData to read POSIX file jsonPath as «class utf8»
set js to "const p = PlugIn.find(\\\"omnifocus-mcp\\\");\
 if(!p) throw new Error('Plugin not found');\
 const lib = p.library(\\\"omnifocus-mcp\\\");\
 JSON.stringify(lib.request(" & quoted form of jsonData & "))"

tell application "OmniFocus"
  set _res to evaluate javascript js
end tell
return _res
`;
  fs.writeFileSync(tmpApple, script, "utf8");

  try {
    const raw = execSync(`osascript "${tmpApple}"`, { encoding: "utf8" });
    return JSON.parse(raw);
  } catch (err: any) {
    console.error("🟥 OmniFocus call failed:", err);       // STDERR
    return { error: "Bridge call failed", details: String(err) };
  } finally {
    fs.rmSync(tmpJson, { force: true });
    fs.rmSync(tmpApple, { force: true });
  }
}

// ===== FOLDER OPERATION FUNCTIONS (Task 4-1) =====

/**
 * Create a new folder in OmniFocus
 */
export async function createFolder(params: CreateFolderParams): Promise<CreateFolderResponse> {
  // Client-side validation
  if (!params.name || typeof params.name !== 'string' || params.name.trim() === '') {
    throw new Error("Folder name is required and must be a non-empty string");
  }

  if (params.position !== undefined && (!Number.isInteger(params.position) || params.position < 0)) {
    throw new Error("Position must be a non-negative integer");
  }

  const result = await callOmniFocus({
    command: "createFolder",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as CreateFolderResponse;
}

/**
 * Validate a folder name before creation
 */
export async function validateFolderName(params: ValidateFolderNameParams): Promise<ValidateFolderNameResponse> {
  const result = await callOmniFocus({
    command: "validateFolderName",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as ValidateFolderNameResponse;
}

/**
 * Get folder information by ID
 */
export async function getFolderById(params: GetFolderByIdParams): Promise<FolderInfo | null> {
  if (!params.folderId || typeof params.folderId !== 'string') {
    throw new Error("folderId is required and must be a string");
  }

  const result = await callOmniFocus({
    command: "getFolderById",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as FolderInfo | null;
}

/**
 * List folders with optional filtering
 */
export async function listFolders(params: ListFoldersParams = {}): Promise<FolderInfo[]> {
  const result = await callOmniFocus({
    command: "listFolders",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as FolderInfo[];
}

// ===== PROJECT MOVEMENT FUNCTIONS (Task 4-2) =====

/**
 * Move a project to a different folder
 */
export async function moveProject(params: MoveProjectParams): Promise<MoveProjectResponse> {
  // Client-side validation
  if (!params.projectId || typeof params.projectId !== 'string') {
    throw new Error("projectId is required and must be a string");
  }

  if (params.position !== undefined && (!Number.isInteger(params.position) || params.position < 0)) {
    throw new Error("Position must be a non-negative integer");
  }

  const result = await callOmniFocus({
    command: "moveProject",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as MoveProjectResponse;
}

/**
 * Validate a project move before execution
 */
export async function validateProjectMove(params: ValidateProjectMoveParams): Promise<ValidateProjectMoveResponse> {
  if (!params.projectId || typeof params.projectId !== 'string') {
    throw new Error("projectId is required and must be a string");
  }

  const result = await callOmniFocus({
    command: "validateProjectMove",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as ValidateProjectMoveResponse;
}

/**
 * Get project information by ID
 */
export async function getProjectById(params: GetProjectByIdParams): Promise<ProjectInfo | null> {
  if (!params.projectId || typeof params.projectId !== 'string') {
    throw new Error("projectId is required and must be a string");
  }

  const result = await callOmniFocus({
    command: "getProjectById",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as ProjectInfo | null;
}

// ===== SUBTASK CREATION INTERFACES (Task 4-7) =====

/**
 * Parameters for creating a new subtask
 */
export interface CreateSubtaskParams {
  parentTaskId: string;
  name: string;
  properties?: {
    note?: string;
    dueDate?: string; // ISO format
    deferDate?: string; // ISO format
    estimatedMinutes?: number;
    flagged?: boolean;
    completedByChildren?: boolean;
    tagNames?: string[];
  };
  position?: 'beginning' | 'ending' | 'before' | 'after';
  siblingTaskId?: string; // Required for 'before'/'after' positions
}

/**
 * Parameters for getting task hierarchy
 */
export interface GetTaskHierarchyParams {
  taskId: string;
  maxDepth?: number;
}

/**
 * Parameters for creating multiple subtasks
 */
export interface CreateSubtaskHierarchyParams {
  parentTaskId: string;
  subtaskSpecs: SubtaskSpec[];
}

/**
 * Specification for a single subtask in hierarchy creation
 */
export interface SubtaskSpec {
  name: string;
  properties?: {
    note?: string;
    dueDate?: string;
    deferDate?: string;
    estimatedMinutes?: number;
    flagged?: boolean;
    completedByChildren?: boolean;
    tagNames?: string[];
  };
  position?: 'beginning' | 'ending' | 'before' | 'after';
  siblingTaskId?: string;
  parentName?: string; // Reference to previously created subtask to use as parent
}

/**
 * Parameters for validating subtask creation
 */
export interface ValidateSubtaskCreationParams {
  parentTaskId: string;
  properties?: {
    note?: string;
    dueDate?: string;
    deferDate?: string;
    estimatedMinutes?: number;
    flagged?: boolean;
    completedByChildren?: boolean;
    tagNames?: string[];
  };
}

/**
 * Response from subtask creation
 */
export interface CreateSubtaskResponse {
  success: boolean;
  task: TaskInfo;
}

/**
 * Task information response
 */
export interface TaskInfo {
  id: string;
  name: string;
  note: string;
  completed: boolean;
  flagged: boolean;
  dueDate: string | null;
  deferDate: string | null;
  estimatedMinutes: number | null;
  completedByChildren: boolean;
  parentTaskId: string;
  parentTaskName: string;
  containingProject: {
    id: string;
    name: string;
  } | null;
  tags: Array<{
    id: string;
    name: string;
  }>;
}

/**
 * Response from task hierarchy query
 */
export interface GetTaskHierarchyResponse {
  success: boolean;
  hierarchy: TaskHierarchyNode;
}

/**
 * Node in task hierarchy tree
 */
export interface TaskHierarchyNode {
  id: string;
  name: string;
  note?: string;
  completed: boolean;
  flagged: boolean;
  dueDate: string | null;
  deferDate: string | null;
  estimatedMinutes: number | null;
  completedByChildren: boolean;
  children: TaskHierarchyNode[];
  hasChildren: boolean;
  depth: number;
  parentTaskId: string | null;
  containingProject: {
    id: string;
    name: string;
  } | null;
  tags: Array<{
    id: string;
    name: string;
  }>;
  maxDepthReached?: boolean;
}

/**
 * Response from creating multiple subtasks
 */
export interface CreateSubtaskHierarchyResponse {
  success: boolean;
  results: SubtaskCreationResult[];
  totalCreated: number;
  totalRequested: number;
}

/**
 * Result of creating a single subtask in batch operation
 */
export interface SubtaskCreationResult {
  name: string;
  success: boolean;
  task: TaskInfo | null;
  error: string | null;
}

/**
 * Response from subtask creation validation
 */
export interface ValidateSubtaskCreationResponse {
  valid: boolean;
  error?: string;
  parentTask?: {
    id: string;
    name: string;
    completed: boolean;
    hasChildren: boolean;
    childCount: number;
    containingProject: {
      id: string;
      name: string;
    } | null;
  };
}

// ===== SUBTASK CREATION FUNCTIONS (Task 4-7) =====

/**
 * Create a new subtask under a parent task
 */
export async function createSubtask(params: CreateSubtaskParams): Promise<CreateSubtaskResponse> {
  // Client-side validation
  if (!params.parentTaskId || typeof params.parentTaskId !== 'string') {
    throw new Error("parentTaskId is required and must be a string");
  }

  if (!params.name || typeof params.name !== 'string' || params.name.trim() === '') {
    throw new Error("name is required and must be a non-empty string");
  }

  if (params.position && !['beginning', 'ending', 'before', 'after'].includes(params.position)) {
    throw new Error("position must be one of: 'beginning', 'ending', 'before', 'after'");
  }

  if ((params.position === 'before' || params.position === 'after') && !params.siblingTaskId) {
    throw new Error("siblingTaskId is required when position is 'before' or 'after'");
  }

  const result = await callOmniFocus({
    command: "createSubtask",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as CreateSubtaskResponse;
}

/**
 * Get complete hierarchy of a task and its children
 */
export async function getTaskHierarchy(params: GetTaskHierarchyParams): Promise<GetTaskHierarchyResponse> {
  if (!params.taskId || typeof params.taskId !== 'string') {
    throw new Error("taskId is required and must be a string");
  }

  if (params.maxDepth !== undefined && (!Number.isInteger(params.maxDepth) || params.maxDepth < 1)) {
    throw new Error("maxDepth must be a positive integer");
  }

  const result = await callOmniFocus({
    command: "getTaskHierarchy",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as GetTaskHierarchyResponse;
}

/**
 * Create multiple subtasks at once with hierarchy support
 */
export async function createSubtaskHierarchy(params: CreateSubtaskHierarchyParams): Promise<CreateSubtaskHierarchyResponse> {
  if (!params.parentTaskId || typeof params.parentTaskId !== 'string') {
    throw new Error("parentTaskId is required and must be a string");
  }

  if (!Array.isArray(params.subtaskSpecs) || params.subtaskSpecs.length === 0) {
    throw new Error("subtaskSpecs is required and must be a non-empty array");
  }

  // Validate each subtask spec
  for (let i = 0; i < params.subtaskSpecs.length; i++) {
    const spec = params.subtaskSpecs[i];
    if (!spec.name || typeof spec.name !== 'string' || spec.name.trim() === '') {
      throw new Error(`subtaskSpecs[${i}].name is required and must be a non-empty string`);
    }

    if (spec.position && !['beginning', 'ending', 'before', 'after'].includes(spec.position)) {
      throw new Error(`subtaskSpecs[${i}].position must be one of: 'beginning', 'ending', 'before', 'after'`);
    }

    if ((spec.position === 'before' || spec.position === 'after') && !spec.siblingTaskId) {
      throw new Error(`subtaskSpecs[${i}].siblingTaskId is required when position is 'before' or 'after'`);
    }
  }

  const result = await callOmniFocus({
    command: "createSubtaskHierarchy",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as CreateSubtaskHierarchyResponse;
}

/**
 * Validate subtask creation parameters before execution
 */
export async function validateSubtaskCreation(params: ValidateSubtaskCreationParams): Promise<ValidateSubtaskCreationResponse> {
  if (!params.parentTaskId || typeof params.parentTaskId !== 'string') {
    throw new Error("parentTaskId is required and must be a string");
  }

  const result = await callOmniFocus({
    command: "validateSubtaskCreation",
    args: params
  });

  if (result.error) {
    throw new Error(result.error);
  }

  return result.result as ValidateSubtaskCreationResponse;
}
