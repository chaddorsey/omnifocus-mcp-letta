#!/usr/bin/env node

// Test script to verify Docker container can access MCP servers
const http = require('http');

const servers = [
  { name: 'Working Server (8123)', url: 'http://localhost:8123' },
  { name: 'New Server (8124)', url: 'http://localhost:8124' },
  { name: 'Host Gateway (8123)', url: 'http://host.docker.internal:8123' },
  { name: 'Host Gateway (8124)', url: 'http://host.docker.internal:8124' }
];

async function testServer(name, url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          name,
          url,
          status: res.statusCode,
          success: res.statusCode === 200,
          data: data.substring(0, 100) + (data.length > 100 ? '...' : '')
        });
      });
    });
    
    req.on('error', (err) => {
      resolve({
        name,
        url,
        status: 'ERROR',
        success: false,
        data: err.message
      });
    });
    
    req.setTimeout(5000, () => {
      req.destroy();
      resolve({
        name,
        url,
        status: 'TIMEOUT',
        success: false,
        data: 'Connection timeout'
      });
    });
  });
}

async function runTests() {
  console.log('🐳 Testing Docker container access to MCP servers...\n');
  
  const results = await Promise.all(
    servers.map(server => testServer(server.name, server.url))
  );
  
  results.forEach(result => {
    const status = result.success ? '✅' : '❌';
    console.log(`${status} ${result.name}`);
    console.log(`   URL: ${result.url}`);
    console.log(`   Status: ${result.status}`);
    console.log(`   Response: ${result.data}`);
    console.log('');
  });
  
  const workingServers = results.filter(r => r.success);
  if (workingServers.length > 0) {
    console.log('🎉 Working servers found:');
    workingServers.forEach(server => {
      console.log(`   - ${server.name} (${server.url})`);
    });
  } else {
    console.log('❌ No working servers found. Check your Docker setup.');
  }
}

runTests();
