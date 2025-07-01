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
