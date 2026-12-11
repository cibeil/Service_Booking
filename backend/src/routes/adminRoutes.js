const express = require('express');
const {
  getAdminStats,
  listUsers,
  toggleUserStatus,
  listAllBookings,
  listCategoriesAdmin,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/adminController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/stats', getAdminStats);
router.get('/users', listUsers);
router.patch('/users/:id/status', toggleUserStatus);
router.get('/bookings', listAllBookings);
router.get('/categories', listCategoriesAdmin);
router.post('/categories', requireFields(['name']), createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);

module.exports = router;
