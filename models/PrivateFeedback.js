const mongoose = require('mongoose');

const privateFeedbackSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReviewCampaign',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 3,
    },
    customerName: {
      type: String,
      default: '',
      trim: true,
    },
    customerPhone: {
      type: String,
      default: '',
      trim: true,
    },
    feedbackText: {
      type: String,
      required: [true, 'Feedback message is required'],
      trim: true,
    },
    issuesSelected: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['unread', 'contacted', 'resolved'],
      default: 'unread',
    },
    resolutionNotes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PrivateFeedback', privateFeedbackSchema);
