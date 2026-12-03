import env from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import app from './app.js';

let server;

async function start() {
  try {
    await connectDB(env.MONGO_URI);
    console.log('MongoDB connected');

    server = app.listen(env.PORT, () => {
      console.log(`Server listening on port ${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
