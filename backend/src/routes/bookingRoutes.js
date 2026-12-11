const express = require('express');
const {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  updateBookingStatus,
} = require('../controllers/bookingController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { requireFields } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  authorizeRoles('customer'),
  requireFields(['serviceId', 'appointmentDate', 'appointmentTime']),
  createBooking
);
router.get('/my', authorizeRoles('customer'), getMyBookings);
router.get('/:id', getBookingById);
router.patch('/:id/cancel', authorizeRoles('customer', 'admin'), cancelBooking);
router.patch(
  '/:id/status',
  authorizeRoles('provider', 'admin'),
  requireFields(['status']),
  updateBookingStatus
);

module.exports = router;
