const express = require('express');
const positionRoutes = require('./routes/positionRoutes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api', positionRoutes);

app.use(errorHandler);

module.exports = app;
