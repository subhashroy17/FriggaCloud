import express from 'express';
import { fileURLToPath } from 'node:url';
import { MongoClient, MongoNetworkError, MongoServerSelectionError } from 'mongodb';
import { createIssuesRouter } from './issues.js';

const app = express();
const host = '127.0.0.1';
const port = Number(process.env.PORT ?? 3001);
const mongoUri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const databaseName = process.env.MONGODB_DATABASE ?? 'frigga_issue_tracker';
const mongoClient = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 3000 });
const issues = mongoClient.db(databaseName).collection('issues');

async function getIssues() {
  await mongoClient.connect();
  return issues;
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.use('/api/issues', createIssuesRouter(getIssues));
app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
});
app.use(express.static(fileURLToPath(new URL('../../client/dist/', import.meta.url))));

app.use((error, _request, response, _next) => {
  if (error.type === 'entity.parse.failed') {
    return response.status(400).json({ error: 'Request body must be valid JSON.' });
  }

  if (error.type === 'entity.too.large') {
    return response.status(413).json({ error: 'Request body is too large.' });
  }

  if (error.status === 415) {
    return response.status(415).json({ error: 'Unsupported request encoding.' });
  }

  if (error instanceof MongoServerSelectionError || error instanceof MongoNetworkError) {
    return response.status(503).json({ error: 'Issue storage is temporarily unavailable.' });
  }

  console.error('API request failed:', error.name);
  return response.status(500).json({ error: 'An unexpected error occurred.' });
});

const server = app.listen(port, host, (error) => {
  if (error) {
    console.error(`Could not start the API at http://${host}:${port}`, error.message);
    process.exitCode = 1;
    return;
  }

  console.log(`API listening at http://${host}:${server.address().port}`);
});

function shutDown() {
  server.close(() => {
    mongoClient.close().catch(() => {
      console.error('Could not close the MongoDB connection.');
      process.exitCode = 1;
    });
  });
}

process.once('SIGINT', shutDown);
process.once('SIGTERM', shutDown);
