#!/bin/bash

# Set working directory to project folder (adjust if needed)
PROJECT_DIR="/Users/chaddorsey/Dropbox/dev/MCP/omnifocus-mcp-bridge"

echo "🔧 Running npm build..."
cd "$PROJECT_DIR" || { echo "❌ Cannot find project directory"; exit 1; }
npm run build || { echo "❌ Build failed"; exit 1; }

# Restart OmniFocus
echo "🔄 Restarting OmniFocus..."
osascript -e 'tell application "OmniFocus" to quit'
sleep 2
open -a "OmniFocus"

# Restart Claude desktop
echo "🔄 Restarting Claude desktop..."
osascript -e 'quit app "Claude"'
sleep 2
open -a "Claude"

echo "✅ Build complete and apps restarted."

