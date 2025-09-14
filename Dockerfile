FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Build the project
RUN npm run build

# Expose the port
EXPOSE 8124

# Set environment variables
ENV HOST=0.0.0.0
ENV PORT=8124

# Start the server
CMD ["node", "dist/server-streamable.js"]
