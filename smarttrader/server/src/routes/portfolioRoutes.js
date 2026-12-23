const express = require('express');
const auth = require('../middlewares/auth');
const portfolioController = require('../controllers/portfolioController');

const router = express.Router();

router.get('/', auth, portfolioController.getPortfolios);
router.post('/', auth, portfolioController.createPortfolio);

module.exports = router;
