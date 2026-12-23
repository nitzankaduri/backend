const express = require('express');
const marketController = require('../controllers/marketController');

const router = express.Router();

router.get('/market/history', marketController.getMarketHistory);
router.get('/news', marketController.getNews);

module.exports = router;
