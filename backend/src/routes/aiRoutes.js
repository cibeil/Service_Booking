const express = require('express');
const { recommendServices, getRecommendationHistory } = require('../controllers/aiController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);
router.post('/recommend', requireFields(['description']), recommendServices);
router.get('/history', getRecommendationHistory);

module.exports = router;
