import express from 'express';

const app = express();
const host = '127.0.0.1';
const port = 3001;

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.listen(port, host, (error) => {
  if (error) {
    console.error(`Could not start the API at http://${host}:${port}`, error.message);
    process.exitCode = 1;
    return;
  }

  console.log(`API listening at http://${host}:${port}`);
});
