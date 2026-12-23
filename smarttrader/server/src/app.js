const express = require('express');
const authRoutes = require('./routes/authRoutes');
const portfolioRoutes = require('./routes/portfolioRoutes');
const positionRoutes = require('./routes/positionRoutes');
const orderRoutes = require('./routes/orderRoutes');
const watchlistRoutes = require('./routes/watchlistRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const aiRoutes = require('./routes/aiRoutes');
const marketRoutes = require('./routes/marketRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/portfolios', portfolioRoutes);
app.use('/api/watchlists', watchlistRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', positionRoutes);
app.use('/api', orderRoutes);
app.use('/api', marketRoutes);

app.use(errorHandler);

module.exports = app;
