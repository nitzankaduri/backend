const express = require('express');
const auth = require('../middlewares/auth');
const watchlistController = require('../controllers/watchlistController');

const router = express.Router();

router.get('/', auth, watchlistController.listWatchlists);
router.post('/', auth, watchlistController.createWatchlist);
router.put('/:id', auth, watchlistController.updateWatchlist);
router.delete('/:id', auth, watchlistController.deleteWatchlist);

module.exports = router;
