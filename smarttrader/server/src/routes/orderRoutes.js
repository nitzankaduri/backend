const express = require('express');
const auth = require('../middlewares/auth');
const orderController = require('../controllers/orderController');

const router = express.Router();

router.post('/orders', auth, orderController.createOrder);
router.get('/orders', auth, orderController.getOrders);
router.get('/transactions', auth, orderController.getTransactions);

module.exports = router;
