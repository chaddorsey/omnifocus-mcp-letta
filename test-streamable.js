import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 8123;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    server: 'OmniFocus MCP Streamable HTTP',
    version: '1.0.0'
  });
});

app.get('/', (req, res) => {
  res.json({
    name: 'OmniFocus MCP Streamable HTTP Server',
    version: '1.0.0',
    status: 'running'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Test server running on port ${PORT}`);
});

// Keep the process alive
process.on('SIGINT', () => {
  console.log('\n📤 Shutting down...');
  process.exit(0);
});
