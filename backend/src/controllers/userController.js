const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { sanitizeUser } = require('./authController');

async function getProfile(req, res) {
  return res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
}

async function updateProfile(req, res, next) {
  try {
    const { name, phone, specialty, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return next(new ApiError(404, 'User not found'));
    }

    if (typeof name === 'string' && name.trim()) user.name = name.trim();
    if (typeof phone === 'string') user.phone = phone.trim();
    if (typeof specialty === 'string' && user.role === 'provider') {
      user.specialty = specialty.trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return next(new ApiError(400, 'Current password is required to set a new password'));
      }
      const valid = await user.comparePassword(currentPassword);
      if (!valid) {
        return next(new ApiError(401, 'Current password is incorrect'));
      }
      if (newPassword.length < 6) {
        return next(new ApiError(400, 'New password must be at least 6 characters'));
      }
      user.password = newPassword;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { getProfile, updateProfile };
