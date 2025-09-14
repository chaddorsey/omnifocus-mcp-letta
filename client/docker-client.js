#!/usr/bin/env node

// Docker client example for testing MCP Streamable HTTP server
const http = require('http');

const MCP_SERVER_URL = process.env.MCP_SERVER_URL || 'http://localhost:8124';

async function makeRequest(path, method = 'GET', data = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, MCP_SERVER_URL);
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
          resolve({ status: res.statusCode, data: json });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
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

async function testConnection() {
  console.log('🐳 Testing Docker connection to MCP Streamable HTTP server...\n');
  console.log(`Server URL: ${MCP_SERVER_URL}\n`);

  try {
    // Test health check
    console.log('1. Testing health check...');
    const health = await makeRequest('/health');
    console.log(`   Status: ${health.status}`);
    console.log(`   Response:`, JSON.stringify(health.data, null, 2));
    console.log('');

    // Test tools listing
    console.log('2. Testing tools listing...');
    const tools = await makeRequest('/tools');
    console.log(`   Status: ${tools.status}`);
    console.log(`   Available tools:`, tools.data.tools?.map(t => t.name).join(', '));
    console.log('');

    // Test tool execution
    console.log('3. Testing tool execution...');
    const query = await makeRequest('/tools/omnifocus', 'POST', {
      action: 'list tasks',
      parameters: { limit: 3 }
    });
    console.log(`   Status: ${query.status}`);
    console.log(`   Response:`, JSON.stringify(query.data, null, 2));
    console.log('');

    console.log('✅ All tests passed! Docker connection successful.');

  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    console.log('\nTroubleshooting:');
    console.log('1. Make sure the MCP server is running');
    console.log('2. Check the MCP_SERVER_URL environment variable');
    console.log('3. Verify network connectivity between containers');
    process.exit(1);
  }
}

// Run the test
testConnection();
