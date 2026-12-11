const Booking = require('../models/Booking');
const { ACTIVE_BOOKING_STATUSES, BOOKING_STATUSES } = require('../models/Booking');
const Service = require('../models/Service');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const {
  acquireSlotLock,
  releaseSlotLock,
  setTempBooking,
} = require('../services/cacheService');

const CANCELLABLE_STATUSES = ['Pending', 'Accepted', 'Confirmed'];

const ALLOWED_PROVIDER_TRANSITIONS = {
  Pending: ['Accepted', 'Rejected', 'Confirmed'],
  Accepted: ['Confirmed', 'In Progress', 'Rejected'],
  Confirmed: ['In Progress', 'Completed'],
  'In Progress': ['Completed'],
};

async function createBooking(req, res, next) {
  let lockAcquired = false;
  let lockProviderId = null;
  let lockDate = null;
  let lockTime = null;

  try {
    const {
      serviceId,
      appointmentDate,
      appointmentTime,
      customerDescription = '',
      aiRecommendation = null,
    } = req.body;

    const todayStr = new Date().toISOString().slice(0, 10);
    if (appointmentDate < todayStr) {
      return next(new ApiError(400, 'Appointment date cannot be in the past'));
    }

    const service = await Service.findById(serviceId);
    if (!service) {
      return next(new ApiError(404, 'Selected service does not exist'));
    }

    if (!service.availability) {
      return next(new ApiError(400, 'This service is currently unavailable for booking'));
    }

    const provider = await User.findById(service.providerId);
    if (!provider || !provider.isActive) {
      return next(new ApiError(400, 'Assigned service provider is currently inactive'));
    }

    if (provider.availabilitySchedule?.isAvailable === false) {
      return next(new ApiError(400, 'Provider is currently not accepting new appointments'));
    }

    lockProviderId = String(provider._id);
    lockDate = appointmentDate;
    lockTime = appointmentTime;

    lockAcquired = await acquireSlotLock(lockProviderId, lockDate, lockTime);
    if (!lockAcquired) {
      return next(
        new ApiError(
          409,
          'Another booking request for this exact slot is being processed. Please try again.'
        )
      );
    }

    const conflict = await Booking.findOne({
      providerId: provider._id,
      appointmentDate,
      appointmentTime,
      status: { $in: ACTIVE_BOOKING_STATUSES },
    });

    if (conflict) {
      return next(
        new ApiError(
          409,
          `Time slot ${appointmentTime} on ${appointmentDate} is already booked for this provider.`
        )
      );
    }

    const booking = await Booking.create({
      customerId: req.user._id,
      providerId: provider._id,
      serviceId: service._id,
      appointmentDate,
      appointmentTime,
      customerDescription: customerDescription.trim(),
      aiRecommendation: aiRecommendation || {},
      status: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          changedBy: req.user._id,
          note: 'Booking submitted by customer',
        },
      ],
    });

    const populatedBooking = await Booking.findById(booking._id)
      .populate('serviceId', 'serviceName category price duration')
      .populate('providerId', 'name email phone specialty')
      .populate('customerId', 'name email phone')
      .lean();

    await setTempBooking(booking._id, {
      bookingId: booking._id,
      serviceName: service.serviceName,
      appointmentDate,
      appointmentTime,
      status: booking.status,
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully and is pending provider confirmation.',
      booking: populatedBooking,
    });
  } catch (err) {
    return next(err);
  } finally {
    if (lockAcquired && lockProviderId) {
      await releaseSlotLock(lockProviderId, lockDate, lockTime);
    }
  }
}

async function getMyBookings(req, res, next) {
  try {
    const { status } = req.query;
    const filter = { customerId: req.user._id };
    if (status && status !== 'All') {
      filter.status = status;
    }

    const bookings = await Booking.find(filter)
      .populate('serviceId', 'serviceName category price duration')
      .populate('providerId', 'name email phone specialty')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (err) {
    return next(err);
  }
}

async function getBookingById(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('serviceId', 'serviceName category price duration description')
      .populate('providerId', 'name email phone specialty')
      .populate('customerId', 'name email phone')
      .lean();

    if (!booking) {
      return next(new ApiError(404, 'Booking not found'));
    }

    const isOwner = String(booking.customerId?._id) === String(req.user._id);
    const isAssignedProvider = String(booking.providerId?._id) === String(req.user._id);
    if (req.user.role !== 'admin' && !isOwner && !isAssignedProvider) {
      return next(new ApiError(403, 'You do not have permission to view this booking'));
    }

    return res.status(200).json({
      success: true,
      booking,
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelBooking(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return next(new ApiError(404, 'Booking not found'));
    }

    const isOwner = booking.customerId.equals(req.user._id);
    if (req.user.role !== 'admin' && !isOwner) {
      return next(new ApiError(403, 'You can only cancel your own bookings'));
    }

    if (!CANCELLABLE_STATUSES.includes(booking.status)) {
      return next(
        new ApiError(
          400,
          `Bookings with status "${booking.status}" cannot be cancelled.`
        )
      );
    }

    booking.status = 'Cancelled';
    booking.statusHistory.push({
      status: 'Cancelled',
      changedBy: req.user._id,
      note: req.body.reason || 'Cancelled by user',
    });

    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate('serviceId', 'serviceName category price duration')
      .populate('providerId', 'name email phone specialty')
      .populate('customerId', 'name email phone')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      booking: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateBookingStatus(req, res, next) {
  try {
    const { status, note = '' } = req.body;
    if (!BOOKING_STATUSES.includes(status)) {
      return next(new ApiError(400, `Invalid booking status: ${status}`));
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return next(new ApiError(404, 'Booking not found'));
    }

    if (req.user.role === 'provider') {
      if (!booking.providerId.equals(req.user._id)) {
        return next(new ApiError(403, 'You can only update bookings assigned to you'));
      }
      const allowedNext = ALLOWED_PROVIDER_TRANSITIONS[booking.status] || [];
      if (!allowedNext.includes(status)) {
        return next(
          new ApiError(
            400,
            `Cannot transition booking from "${booking.status}" to "${status}".`
          )
        );
      }
    }

    booking.status = status;
    booking.statusHistory.push({
      status,
      changedBy: req.user._id,
      note: note.trim(),
    });

    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate('serviceId', 'serviceName category price duration')
      .populate('providerId', 'name email phone specialty')
      .populate('customerId', 'name email phone')
      .lean();

    return res.status(200).json({
      success: true,
      message: `Booking status updated to ${status}`,
      booking: populated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  updateBookingStatus,
};
