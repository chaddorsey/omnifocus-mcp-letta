#!/usr/bin/env node

// Simple test script to call the taskQuery tool for searching "donor"
const http = require('http');

// Test the taskQuery tool with a search for "donor"
const testData = {
  jsonrpc: "2.0",
  method: "tools/call",
  params: {
    name: "taskQuery",
    arguments: {
      query: "donor",
      filters: {
        fuzzy: true,
        limit: 10,
        includeCompleted: false
      },
      detailLevel: "minimal"
    }
  },
  id: 1
};

const postData = JSON.stringify(testData);

const options = {
  hostname: 'localhost',
  port: 8124,
  path: '/mcp',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(postData),
    'Accept': 'application/json, text/plain'
  }
};

console.log('🔍 Testing search for tasks containing "donor"...');
console.log('Request:', JSON.stringify(testData, null, 2));

const req = http.request(options, (res) => {
  console.log(`\n📡 Response Status: ${res.statusCode}`);
  console.log('Response Headers:', res.headers);
  
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    console.log('\n📋 Response Body:');
    try {
      const jsonResponse = JSON.parse(data);
      console.log(JSON.stringify(jsonResponse, null, 2));
    } catch (e) {
      console.log('Raw response (not JSON):', data);
    }
  });
});

req.on('error', (e) => {
  console.error(`❌ Request error: ${e.message}`);
});

req.write(postData);
req.end();
