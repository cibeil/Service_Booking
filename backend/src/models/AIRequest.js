const mongoose = require('mongoose');

const aiRequestSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer ID is required'],
    },
    originalRequest: {
      type: String,
      required: [true, 'Original request text is required'],
      trim: true,
      maxlength: [1500, 'Request cannot exceed 1500 characters'],
    },
    predictedCategory: {
      type: String,
      required: true,
      trim: true,
    },
    identifiedProblem: {
      type: String,
      default: '',
      trim: true,
    },
    recommendedServices: [
      {
        serviceId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Service',
        },
        serviceName: { type: String, required: true },
        reason: { type: String, required: true },
        price: { type: Number },
        duration: { type: Number },
      },
    ],
    source: {
      type: String,
      enum: ['llm', 'fallback'],
      default: 'llm',
    },
  },
  {
    timestamps: true,
  }
);

aiRequestSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('AIRequest', aiRequestSchema);
