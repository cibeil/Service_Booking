const Booking = require('../models/Booking');
const Service = require('../models/Service');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { invalidateServiceCaches } = require('../services/cacheService');

async function getProviderDashboard(req, res, next) {
  try {
    const providerId = req.user._id;
    const [bookings, services] = await Promise.all([
      Booking.find({ providerId })
        .populate('customerId', 'name email phone')
        .populate('serviceId', 'serviceName category price duration')
        .sort({ appointmentDate: 1, appointmentTime: 1 })
        .lean(),
      Service.find({ providerId }).lean(),
    ]);

    const summary = {
      totalBookings: bookings.length,
      pending: bookings.filter((b) => b.status === 'Pending').length,
      active: bookings.filter((b) => ['Accepted', 'Confirmed', 'In Progress'].includes(b.status))
        .length,
      completed: bookings.filter((b) => b.status === 'Completed').length,
      servicesCount: services.length,
    };

    return res.status(200).json({
      success: true,
      summary,
      availabilitySchedule: req.user.availabilitySchedule,
      bookings,
      services,
    });
  } catch (err) {
    return next(err);
  }
}

async function getProviderBookings(req, res, next) {
  try {
    const { status } = req.query;
    const filter = { providerId: req.user._id };
    if (status && status !== 'All') {
      filter.status = status;
    }

    const bookings = await Booking.find(filter)
      .populate('customerId', 'name email phone')
      .populate('serviceId', 'serviceName category price duration')
      .sort({ appointmentDate: 1, appointmentTime: 1 })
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

async function getProviderServices(req, res, next) {
  try {
    const services = await Service.find({ providerId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: services.length,
      services,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAvailability(req, res, next) {
  try {
    const { workingDays, startHour, endHour, isAvailable } = req.body;
    const provider = await User.findById(req.user._id);
    if (!provider) {
      return next(new ApiError(404, 'Provider account not found'));
    }

    provider.availabilitySchedule = {
      workingDays: Array.isArray(workingDays)
        ? workingDays
        : provider.availabilitySchedule.workingDays,
      startHour: startHour || provider.availabilitySchedule.startHour,
      endHour: endHour || provider.availabilitySchedule.endHour,
      isAvailable:
        typeof isAvailable === 'boolean'
          ? isAvailable
          : provider.availabilitySchedule.isAvailable,
    };

    await provider.save();
    await invalidateServiceCaches();

    return res.status(200).json({
      success: true,
      message: 'Provider availability schedule updated',
      availabilitySchedule: provider.availabilitySchedule,
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleServiceAvailability(req, res, next) {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return next(new ApiError(404, 'Service not found'));
    }

    if (!service.providerId.equals(req.user._id)) {
      return next(new ApiError(403, 'You can only toggle your own services'));
    }

    service.availability =
      typeof req.body.availability === 'boolean'
        ? req.body.availability
        : !service.availability;

    await service.save();
    await invalidateServiceCaches();

    return res.status(200).json({
      success: true,
      message: `Service marked as ${service.availability ? 'available' : 'unavailable'}`,
      service,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProviderDashboard,
  getProviderBookings,
  getProviderServices,
  updateAvailability,
  toggleServiceAvailability,
};
