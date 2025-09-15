#!/usr/bin/env node

// Simple test script to call the taskQuery tool for searching "donor"
const http = require('http');

function makeRequest(data, sessionId = null) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(data);
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData),
      'Accept': 'application/json, text/event-stream'
    };
    
    if (sessionId) {
      headers['mcp-session-id'] = sessionId;
    }

    const options = {
      hostname: 'localhost',
      port: 8124,
      path: '/mcp',
      method: 'POST',
      headers: headers
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, headers: res.headers, body: data });
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    req.write(postData);
    req.end();
  });
}

async function testDonorSearch() {
  try {
    console.log('🔍 Step 1: Initializing session...');
    
    // Step 1: Initialize session
    const initData = {
      jsonrpc: "2.0",
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        clientInfo: { name: "test-client", version: "1.0.0" }
      },
      id: "init1"
    };
    
    const initResponse = await makeRequest(initData);
    console.log(`Init Response Status: ${initResponse.statusCode}`);
    
    if (initResponse.statusCode === 200) {
      // Extract session ID from response headers or body
      const sessionIdMatch = initResponse.body.match(/mcp-session-id:\s*([a-f0-9-]+)/);
      const sessionId = sessionIdMatch ? sessionIdMatch[1] : 'test-session-' + Date.now();
      
      console.log(`Using session ID: ${sessionId}`);
      console.log('\n🔍 Step 2: Searching for tasks containing "donor"...');
      
      // Step 2: Search for donor tasks (NAME-ONLY)
      const searchData = {
        jsonrpc: "2.0",
        method: "tools/call",
        params: {
          name: "taskQuery",
          arguments: {
            query: "donor",
            searchScope: "nameOnly",
            filters: {
              fuzzy: true,
              limit: 10,
              includeCompleted: false
            },
            detailLevel: "minimal"
          }
        },
        id: "search1"
      };
      
      console.log('Search Request:', JSON.stringify(searchData, null, 2));
      
      const searchResponse = await makeRequest(searchData, sessionId);
      console.log(`\n📡 Search Response Status: ${searchResponse.statusCode}`);
      
      console.log('\n📋 Search Response Body:');
      try {
        const jsonResponse = JSON.parse(searchResponse.body);
        console.log(JSON.stringify(jsonResponse, null, 2));
        
        // Extract task names and IDs if successful
        if (jsonResponse.result && jsonResponse.result.content && jsonResponse.result.content[0]) {
          const tasksText = jsonResponse.result.content[0].text;
          const tasks = JSON.parse(tasksText);
          
          console.log('\n🎯 Found Tasks:');
          if (Array.isArray(tasks)) {
            tasks.forEach((task, index) => {
              console.log(`${index + 1}. ID: ${task.id}, Name: "${task.name}", Flagged: ${task.flagged || false}`);
            });
          } else {
            console.log('No tasks array found in response');
          }
        }
      } catch (e) {
        console.log('Raw response (not JSON):', searchResponse.body);
      }
    } else {
      console.log('Failed to initialize session:', initResponse.body);
    }
  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
  }
}

testDonorSearch();
