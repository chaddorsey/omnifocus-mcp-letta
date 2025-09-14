#!/usr/bin/env node

// Simple test script for the super-simple MCP server
import { spawn } from 'child_process';
import { setTimeout } from 'timers/promises';

console.log('🧪 Testing Super Simple MCP Server...\n');

// Test cases
const testCases = [
  {
    name: "List available tools",
    request: {
      jsonrpc: "2.0",
      method: "tools/list",
      id: 1
    }
  },
  {
    name: "Test query tool - list tasks",
    request: {
      jsonrpc: "2.0",
      method: "tools/call",
      params: {
        name: "query",
        arguments: {
          type: "tasks",
          filters: {
            includeCompleted: false,
            limit: 5
          }
        }
      },
      id: 2
    }
  },
  {
    name: "Test universal tool - natural language",
    request: {
      jsonrpc: "2.0",
      method: "tools/call",
      params: {
        name: "omnifocus",
        arguments: {
          action: "list projects",
          parameters: {}
        }
      },
      id: 3
    }
  }
];

async function testMCPServer() {
  return new Promise((resolve, reject) => {
    console.log('🚀 Starting MCP server...');
    
    const mcpProcess = spawn('node', ['dist/server-simple.js'], {
      stdio: ['pipe', 'pipe', 'inherit']
    });

    if (!mcpProcess.stdin || !mcpProcess.stdout) {
      reject(new Error('Failed to create MCP process pipes'));
      return;
    }

    let output = '';
    let requestId = 0;

    mcpProcess.stdout.on('data', (data) => {
      output += data.toString();
      
      // Look for complete JSON responses
      const lines = output.split('\n');
      output = lines.pop() || '';
      
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          try {
            const response = JSON.parse(trimmed);
            console.log(`✅ Response ${response.id}:`, JSON.stringify(response, null, 2));
          } catch (e) {
            console.log('📝 Raw output:', trimmed);
          }
        }
      }
    });

    mcpProcess.on('error', (error) => {
      console.error('❌ MCP process error:', error);
      reject(error);
    });

    mcpProcess.on('exit', (code) => {
      console.log(`\n📤 MCP process exited with code ${code}`);
      resolve();
    });

    // Send test requests
    setTimeout(1000).then(() => {
      console.log('\n📨 Sending test requests...\n');
      
      for (const testCase of testCases) {
        console.log(`🧪 ${testCase.name}`);
        mcpProcess.stdin.write(JSON.stringify(testCase.request) + '\n');
        setTimeout(2000); // Wait between requests
      }
      
      // Close after all requests
      setTimeout(5000).then(() => {
        console.log('\n📤 Closing MCP server...');
        mcpProcess.kill();
      });
    });
  });
}

// Run the test
testMCPServer().catch(console.error);
