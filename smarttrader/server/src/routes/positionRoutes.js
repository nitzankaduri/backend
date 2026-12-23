const express = require('express');
const auth = require('../middlewares/auth');
const positionController = require('../controllers/positionController');

const router = express.Router();

router.post('/positions', auth, positionController.createPosition);
router.get('/positions', auth, positionController.getPositions);

module.exports = router;
