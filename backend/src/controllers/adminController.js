const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Category = require('../models/Category');
const AIRequest = require('../models/AIRequest');
const ApiError = require('../utils/ApiError');
const { invalidateCategoryCaches, invalidateServiceCaches } = require('../services/cacheService');

async function getAdminStats(req, res, next) {
  try {
    const [totalCustomers, totalProviders, totalServices, totalBookings, totalAIRequests, statusAgg] =
      await Promise.all([
        User.countDocuments({ role: 'customer' }),
        User.countDocuments({ role: 'provider' }),
        Service.countDocuments(),
        Booking.countDocuments(),
        AIRequest.countDocuments(),
        Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      ]);

    const statusBreakdown = {};
    for (const item of statusAgg) {
      statusBreakdown[item._id] = item.count;
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalCustomers,
        totalProviders,
        totalServices,
        totalBookings,
        totalAIRequests,
        statusBreakdown,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const { role } = req.query;
    const filter = {};
    if (role && ['customer', 'provider', 'admin'].includes(role)) {
      filter.role = role;
    }

    const users = await User.find(filter).select('-password').sort({ createdAt: -1 }).lean();

    return res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (err) {
    return next(err);
  }
}

async function toggleUserStatus(req, res, next) {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return next(new ApiError(404, 'User not found'));
    }

    if (user._id.equals(req.user._id)) {
      return next(new ApiError(400, 'You cannot deactivate your own admin account'));
    }

    user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
    await user.save();
    await invalidateServiceCaches();

    return res.status(200).json({
      success: true,
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user,
    });
  } catch (err) {
    return next(err);
  }
}

async function listAllBookings(req, res, next) {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'All') {
      filter.status = status;
    }

    const bookings = await Booking.find(filter)
      .populate('customerId', 'name email phone')
      .populate('providerId', 'name email phone specialty')
      .populate('serviceId', 'serviceName category price duration')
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

async function listCategoriesAdmin(req, res, next) {
  try {
    const categories = await Category.find().sort({ name: 1 }).lean();
    return res.status(200).json({
      success: true,
      categories,
    });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { name, icon = 'wrench', description = '', isActive = true } = req.body;
    const category = await Category.create({
      name: name.trim(),
      icon: icon.trim(),
      description: description.trim(),
      isActive: Boolean(isActive),
    });

    await invalidateCategoryCaches();

    return res.status(201).json({
      success: true,
      message: 'Category created successfully',
      category,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return next(new ApiError(404, 'Category not found'));
    }

    if (req.body.name !== undefined) {
      category.name = req.body.name.trim();
      category.slug = category.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }
    if (req.body.icon !== undefined) category.icon = req.body.icon.trim();
    if (req.body.description !== undefined) category.description = req.body.description.trim();
    if (req.body.isActive !== undefined) category.isActive = Boolean(req.body.isActive);

    await category.save();
    await invalidateCategoryCaches();

    return res.status(200).json({
      success: true,
      message: 'Category updated successfully',
      category,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return next(new ApiError(404, 'Category not found'));
    }

    await category.deleteOne();
    await invalidateCategoryCaches();

    return res.status(200).json({
      success: true,
      message: 'Category deleted successfully',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAdminStats,
  listUsers,
  toggleUserStatus,
  listAllBookings,
  listCategoriesAdmin,
  createCategory,
  updateCategory,
  deleteCategory,
};
