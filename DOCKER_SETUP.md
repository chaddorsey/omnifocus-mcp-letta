# Docker Setup for MCP Streamable HTTP Server

## 🐳 Quick Start

### 1. **Build and Run with Docker Compose (Recommended)**

```bash
# Build and start all services
docker-compose up --build

# Run in background
docker-compose up -d --build

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### 2. **Manual Docker Setup**

```bash
# Build the Docker image
docker build -t omnifocus-mcp .

# Run the container
docker run -p 8124:8124 -e HOST=0.0.0.0 omnifocus-mcp

# Test from another container
docker run --rm --network host node:18-alpine sh -c "
  apk add --no-cache curl && 
  curl http://localhost:8124/health
"
```

## 🔗 Connection Methods

### **From Docker Container to Host**

```bash
# Method 1: Use host.docker.internal (Mac/Windows)
MCP_SERVER_URL=http://host.docker.internal:8124

# Method 2: Use Docker bridge IP (Linux)
MCP_SERVER_URL=http://172.17.0.1:8124

# Method 3: Use host network
docker run --network host your-image
```

### **From Host to Docker Container**

```bash
# If container exposes port 8124
curl http://localhost:8124/health
```

## 🧪 Testing the Setup

### **Test 1: Health Check**
```bash
curl http://localhost:8124/health
```

### **Test 2: List Tools**
```bash
curl http://localhost:8124/tools
```

### **Test 3: Execute Tool**
```bash
curl -X POST http://localhost:8124/tools/omnifocus \
  -H "Content-Type: application/json" \
  -d '{"action": "list tasks", "parameters": {"limit": 3}}'
```

### **Test 4: Docker Client**
```bash
# Run the test client
cd client
node docker-client.js

# Or with custom server URL
MCP_SERVER_URL=http://host.docker.internal:8124 node docker-client.js
```

## 🌐 Network Configuration

### **Docker Compose Network**
- **Server**: `http://omnifocus-mcp:8124`
- **Client**: `http://mcp-client:8124`
- **External**: `http://localhost:8124`

### **Environment Variables**
```bash
# Server configuration
HOST=0.0.0.0          # Bind to all interfaces
PORT=8124             # Server port

# Client configuration  
MCP_SERVER_URL=http://omnifocus-mcp:8124  # Server URL
```

## 🚀 Production Deployment

### **Docker Compose for Production**
```yaml
version: '3.8'
services:
  omnifocus-mcp:
    build: .
    ports:
      - "8124:8124"
    environment:
      - HOST=0.0.0.0
      - PORT=8124
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8124/health"]
      interval: 30s
      timeout: 10s
      retries: 3
```

### **Kubernetes Deployment**
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: omnifocus-mcp
spec:
  replicas: 1
  selector:
    matchLabels:
      app: omnifocus-mcp
  template:
    metadata:
      labels:
        app: omnifocus-mcp
    spec:
      containers:
      - name: omnifocus-mcp
        image: omnifocus-mcp:latest
        ports:
        - containerPort: 8124
        env:
        - name: HOST
          value: "0.0.0.0"
        - name: PORT
          value: "8124"
---
apiVersion: v1
kind: Service
metadata:
  name: omnifocus-mcp-service
spec:
  selector:
    app: omnifocus-mcp
  ports:
  - port: 8124
    targetPort: 8124
  type: LoadBalancer
```

## 🔧 Troubleshooting

### **Common Issues**

1. **Connection Refused**
   ```bash
   # Check if server is running
   docker ps
   
   # Check logs
   docker logs <container-id>
   ```

2. **Port Already in Use**
   ```bash
   # Kill process using port 8124
   lsof -ti:8124 | xargs kill -9
   
   # Or use different port
   docker run -p 8125:8124 -e PORT=8124 omnifocus-mcp
   ```

3. **Network Issues**
   ```bash
   # Check Docker network
   docker network ls
   
   # Inspect network
   docker network inspect bridge
   ```

4. **CORS Issues**
   - Server already includes CORS support
   - Check if client is sending proper headers

### **Debug Commands**
```bash
# Check container logs
docker-compose logs omnifocus-mcp

# Execute shell in container
docker-compose exec omnifocus-mcp sh

# Test connectivity
docker-compose exec mcp-client curl http://omnifocus-mcp:8124/health
```

## 📋 Summary

Your MCP Streamable HTTP server is now Docker-ready! Use:

- **Development**: `docker-compose up --build`
- **Production**: Deploy with proper health checks and restart policies
- **Testing**: Use the included `docker-client.js` for validation

The server will be accessible at `http://localhost:8124` from the host and `http://omnifocus-mcp:8124` from other containers.
