const express = require('express');
const auth = require('../middlewares/auth');
const aiController = require('../controllers/aiController');

const router = express.Router();

router.get('/portfolio-brief', auth, aiController.getPortfolioBrief);

module.exports = router;
