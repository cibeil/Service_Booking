const express = require('express');
const { register, login, logout, me } = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.post('/register', requireFields(['name', 'email', 'password']), register);
router.post('/login', requireFields(['email', 'password']), login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, me);

module.exports = router;
