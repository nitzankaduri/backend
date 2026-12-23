const express = require('express');
const positionController = require('../controllers/positionController');

const router = express.Router();

router.post('/positions', positionController.createPosition);
router.get('/positions', positionController.getPositions);

module.exports = router;
