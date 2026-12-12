const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { connectRedis, disconnectRedis } = require('./config/redis');

async function startServer() {
  try {
    await connectDB();
    await connectRedis();

    const port = process.env.PORT || env.port || 5000;
    const server = app.listen(port, '0.0.0.0', () => {
      console.log(`[Server] Smart Service Booking API running on port ${port} (${env.nodeEnv})`);
    });

    const shutdown = async (signal) => {
      console.log(`\n[Server] ${signal} received. Shutting down gracefully...`);
      await disconnectRedis();
      server.close(() => {
        console.log('[Server] HTTP server closed.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error(`[Server] Startup failed: ${err.message}`);
    process.exit(1);
  }
}

startServer();
