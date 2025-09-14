#!/usr/bin/env node

// Test script to understand the working MCP server protocol
import http from 'http';

const WORKING_SERVER = 'http://192.168.7.114:8123/mcp';

async function testRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, WORKING_SERVER);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          resolve({ status: res.statusCode, data: json, raw: body });
        } catch (e) {
          resolve({ status: res.statusCode, data: body, raw: body });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🔍 Testing working MCP server to understand protocol...\n');
  console.log(`Server: ${WORKING_SERVER}\n`);

  const tests = [
    {
      name: 'GET /mcp',
      test: () => testRequest('GET', '/mcp')
    },
    {
      name: 'POST /mcp - tools/list',
      test: () => testRequest('POST', '/mcp', {
        jsonrpc: "2.0",
        method: "tools/list",
        id: 1
      })
    },
    {
      name: 'POST /mcp - initialize',
      test: () => testRequest('POST', '/mcp', {
        jsonrpc: "2.0",
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: {
            name: "test-client",
            version: "1.0.0"
          }
        },
        id: 1
      })
    },
    {
      name: 'POST /mcp - ping',
      test: () => testRequest('POST', '/mcp', {
        jsonrpc: "2.0",
        method: "ping",
        id: 1
      })
    }
  ];

  for (const test of tests) {
    try {
      console.log(`Testing: ${test.name}`);
      const result = await test.test();
      console.log(`  Status: ${result.status}`);
      console.log(`  Response: ${JSON.stringify(result.data, null, 2)}`);
      console.log('');
    } catch (error) {
      console.log(`  Error: ${error.message}`);
      console.log('');
    }
  }
}

runTests();
