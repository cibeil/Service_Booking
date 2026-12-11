const express = require('express');
const {
  listServices,
  listCategories,
  getServiceById,
  getAvailableSlots,
  createService,
  updateService,
  deleteService,
} = require('../controllers/serviceController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.get('/', listServices);
router.get('/categories', listCategories);
router.get('/:id', getServiceById);
router.get('/:id/slots', getAvailableSlots);

router.post(
  '/',
  authenticate,
  authorizeRoles('admin', 'provider'),
  requireFields(['serviceName', 'category', 'description', 'price', 'duration']),
  createService
);
router.put('/:id', authenticate, authorizeRoles('admin', 'provider'), updateService);
router.delete('/:id', authenticate, authorizeRoles('admin', 'provider'), deleteService);

module.exports = router;
