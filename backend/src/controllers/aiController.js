const Service = require('../models/Service');
const Category = require('../models/Category');
const AIRequest = require('../models/AIRequest');
const ApiError = require('../utils/ApiError');
const { generateServiceRecommendation } = require('../services/aiService');

async function recommendServices(req, res, next) {
  try {
    const { description } = req.body;
    const trimmed = String(description || '').trim();
    if (trimmed.length < 4) {
      return next(
        new ApiError(400, 'Please describe your issue in at least 4 characters.')
      );
    }

    const [services, categories] = await Promise.all([
      Service.find({ availability: true })
        .populate('providerId', 'name specialty isActive')
        .lean(),
      Category.find({ isActive: true }).select('name').lean(),
    ]);

    const activeServices = services.filter((s) => s.providerId && s.providerId.isActive !== false);
    const categoryNames = categories.map((c) => c.name);

    const recommendation = await generateServiceRecommendation(
      trimmed,
      activeServices,
      categoryNames
    );

    const savedLog = await AIRequest.create({
      customerId: req.user._id,
      originalRequest: trimmed,
      predictedCategory: recommendation.category,
      identifiedProblem: recommendation.problem,
      recommendedServices: recommendation.recommendedServices.map((rec) => ({
        serviceId: rec.serviceId,
        serviceName: rec.serviceName,
        reason: rec.reason,
        price: rec.price,
        duration: rec.duration,
      })),
      source: recommendation.source,
    });

    return res.status(200).json({
      success: true,
      requestId: savedLog._id,
      recommendation: {
        category: recommendation.category,
        problem: recommendation.problem,
        recommendedServices: recommendation.recommendedServices,
        source: recommendation.source,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getRecommendationHistory(req, res, next) {
  try {
    const history = await AIRequest.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    return res.status(200).json({
      success: true,
      history,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { recommendServices, getRecommendationHistory };
