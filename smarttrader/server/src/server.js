const http = require('http');
const connectDB = require('./config/db');
const app = require('./app');
const { initPriceSocket } = require('./sockets/priceSocket');
const { startAlertJob } = require('./jobs/alertJob');

async function startServer() {
  await connectDB();

  const port = process.env.PORT || 4000;
  const httpServer = http.createServer(app);
  const { io, getLatestPrices } = initPriceSocket(httpServer);
  startAlertJob({ getLatestPrices, io });

  httpServer.listen(port, () => {
    console.log(`SmartTrader server listening on port ${port}`);
  });

  return httpServer;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  });
}

module.exports = { startServer };
