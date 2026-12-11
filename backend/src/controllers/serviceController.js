const Service = require('../models/Service');
const Category = require('../models/Category');
const User = require('../models/User');
const Booking = require('../models/Booking');
const { ACTIVE_BOOKING_STATUSES } = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const {
  SERVICE_CACHE_TTL,
  CATEGORY_CACHE_TTL,
  getJSON,
  setJSON,
  invalidateServiceCaches,
} = require('../services/cacheService');

const DEFAULT_TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

async function listServices(req, res, next) {
  try {
    const { search = '', category = '', available } = req.query;
    const cacheKey = `services:list:${search.trim().toLowerCase()}:${category.trim().toLowerCase()}:${available || 'all'}`;

    const cached = await getJSON(cacheKey);
    if (cached) {
      return res.status(200).json({
        success: true,
        cached: true,
        count: cached.length,
        services: cached,
      });
    }

    const filter = {};
    if (category && category !== 'All') {
      filter.category = category.trim();
    }
    if (available === 'true') {
      filter.availability = true;
    } else if (available === 'false') {
      filter.availability = false;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ serviceName: regex }, { description: regex }, { category: regex }];
    }

    const services = await Service.find(filter)
      .populate('providerId', 'name email phone specialty availabilitySchedule isActive')
      .sort({ createdAt: -1 })
      .lean();

    await setJSON(cacheKey, services, SERVICE_CACHE_TTL);

    return res.status(200).json({
      success: true,
      cached: false,
      count: services.length,
      services,
    });
  } catch (err) {
    return next(err);
  }
}

async function listCategories(req, res, next) {
  try {
    const cacheKey = 'categories:active';
    const cached = await getJSON(cacheKey);
    if (cached) {
      return res.status(200).json({
        success: true,
        cached: true,
        categories: cached,
      });
    }

    let categories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();

    if (categories.length === 0) {
      const distinctNames = await Service.distinct('category');
      categories = distinctNames.map((name) => ({
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        icon: 'wrench',
        isActive: true,
      }));
    }

    await setJSON(cacheKey, categories, CATEGORY_CACHE_TTL);

    return res.status(200).json({
      success: true,
      cached: false,
      categories,
    });
  } catch (err) {
    return next(err);
  }
}

async function getServiceById(req, res, next) {
  try {
    const service = await Service.findById(req.params.id)
      .populate('providerId', 'name email phone specialty availabilitySchedule isActive')
      .lean();

    if (!service) {
      return next(new ApiError(404, 'Service not found'));
    }

    return res.status(200).json({
      success: true,
      service,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAvailableSlots(req, res, next) {
  try {
    const { date } = req.query;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return next(new ApiError(400, 'Valid date query parameter (YYYY-MM-DD) is required'));
    }

    const service = await Service.findById(req.params.id).populate(
      'providerId',
      'availabilitySchedule isActive'
    );
    if (!service) {
      return next(new ApiError(404, 'Service not found'));
    }

    const provider = service.providerId;
    const providerAvailable =
      service.availability &&
      provider &&
      provider.isActive &&
      provider.availabilitySchedule?.isAvailable !== false;

    const existingBookings = await Booking.find({
      providerId: provider?._id || service.providerId,
      appointmentDate: date,
      status: { $in: ACTIVE_BOOKING_STATUSES },
    })
      .select('appointmentTime')
      .lean();

    const bookedSet = new Set(existingBookings.map((b) => b.appointmentTime));

    const slots = DEFAULT_TIME_SLOTS.map((time) => ({
      time,
      available: providerAvailable && !bookedSet.has(time),
    }));

    return res.status(200).json({
      success: true,
      date,
      serviceId: service._id,
      providerAvailable,
      slots,
    });
  } catch (err) {
    return next(err);
  }
}

async function createService(req, res, next) {
  try {
    const { serviceName, category, description, price, duration, availability = true, providerId } =
      req.body;

    let resolvedProviderId = req.user._id;
    if (req.user.role === 'admin') {
      if (!providerId) {
        return next(new ApiError(400, 'Admin must specify a providerId when creating a service'));
      }
      const provider = await User.findOne({ _id: providerId, role: 'provider' });
      if (!provider) {
        return next(new ApiError(404, 'Selected provider not found'));
      }
      resolvedProviderId = provider._id;
    }

    const service = await Service.create({
      serviceName: serviceName.trim(),
      category: category.trim(),
      description: description.trim(),
      price: Number(price),
      duration: Number(duration),
      availability: Boolean(availability),
      providerId: resolvedProviderId,
    });

    await invalidateServiceCaches();

    const populated = await Service.findById(service._id)
      .populate('providerId', 'name email phone specialty')
      .lean();

    return res.status(201).json({
      success: true,
      message: 'Service created successfully',
      service: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateService(req, res, next) {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return next(new ApiError(404, 'Service not found'));
    }

    if (req.user.role === 'provider' && !service.providerId.equals(req.user._id)) {
      return next(new ApiError(403, 'You can only update your own services'));
    }

    const allowedFields = [
      'serviceName',
      'category',
      'description',
      'price',
      'duration',
      'availability',
    ];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        service[field] = req.body[field];
      }
    }

    if (req.user.role === 'admin' && req.body.providerId) {
      const provider = await User.findOne({ _id: req.body.providerId, role: 'provider' });
      if (!provider) {
        return next(new ApiError(404, 'Selected provider not found'));
      }
      service.providerId = provider._id;
    }

    await service.save();
    await invalidateServiceCaches();

    const populated = await Service.findById(service._id)
      .populate('providerId', 'name email phone specialty')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'Service updated successfully',
      service: populated,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteService(req, res, next) {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return next(new ApiError(404, 'Service not found'));
    }

    if (req.user.role === 'provider' && !service.providerId.equals(req.user._id)) {
      return next(new ApiError(403, 'You can only delete your own services'));
    }

    await service.deleteOne();
    await invalidateServiceCaches();

    return res.status(200).json({
      success: true,
      message: 'Service deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listServices,
  listCategories,
  getServiceById,
  getAvailableSlots,
  createService,
  updateService,
  deleteService,
};
