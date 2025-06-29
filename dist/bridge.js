import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
/**
 * Call OmniFocus via its JavaScript‐for‐Automation plugin.
 * All debug output goes to **stderr** so stdout stays JSON-only.
 */
export async function callOmniFocus(params) {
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
    }
    catch (err) {
        console.error("🟥 OmniFocus call failed:", err); // STDERR
        return { error: "Bridge call failed", details: String(err) };
    }
    finally {
        fs.rmSync(tmpJson, { force: true });
        fs.rmSync(tmpApple, { force: true });
    }
}
