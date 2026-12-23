const express = require('express');
const auth = require('../middlewares/auth');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/2fa/setup', auth, authController.setupTwoFactor);
router.post('/2fa/verify', auth, authController.verifyTwoFactor);

module.exports = router;
