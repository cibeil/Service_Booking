const express = require('express');
const {
  getProviderDashboard,
  getProviderBookings,
  getProviderServices,
  updateAvailability,
  toggleServiceAvailability,
} = require('../controllers/providerController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('provider'));

router.get('/dashboard', getProviderDashboard);
router.get('/bookings', getProviderBookings);
router.get('/services', getProviderServices);
router.patch('/availability', updateAvailability);
router.patch('/services/:id/availability', toggleServiceAvailability);

module.exports = router;
