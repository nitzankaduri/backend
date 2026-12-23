const express = require('express');
const auth = require('../middlewares/auth');
const analyticsController = require('../controllers/analyticsController');

const router = express.Router();

router.get('/summary', auth, analyticsController.getSummary);
router.get('/pnl', auth, analyticsController.getPnl);

module.exports = router;
