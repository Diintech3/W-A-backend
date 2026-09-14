const mongoose = require('mongoose');

const reviewCampaignSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    businessName: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
    },
    businessCategory: {
      type: String,
      default: 'General Store / Services',
      trim: true,
    },
    location: {
      city: { type: String, default: '', trim: true },
      area: { type: String, default: '', trim: true },
      landmark: { type: String, default: '', trim: true },
    },
    googleReviewUrl: {
      type: String,
      required: [true, 'Google Review URL is required'],
      trim: true,
    },
    placeId: {
      type: String,
      default: '',
      trim: true,
    },
    shortCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    businessHighlights: {
      type: [String],
      default: ['Great Service', 'Polite Staff', 'Top Quality', 'Value for Money', 'Highly Recommended'],
    },
    seoKeywords: {
      type: [String],
      default: [],
    },
    defaultPromptContext: {
      type: String,
      default: '',
      trim: true,
    },
    rewardCoupon: {
      enabled: { type: Boolean, default: false },
      discountText: { type: String, default: '10% OFF on next visit' },
      couponCode: { type: String, default: 'REVIEW10' },
      terms: { type: String, default: 'Valid on your next bill above ₹200' },
    },
    cardCustomization: {
      title: { type: String, default: 'Please Review Us on Google' },
      subtitle: { type: String, default: 'Scan & share your 5-star experience in 10 seconds' },
      theme: { type: String, default: 'royal-green' }, // 'royal-green', 'dark-onyx', 'gold-luxury', 'crisp-white'
      logoUrl: { type: String, default: '' },
      brandColor: { type: String, default: '#25D366' },
    },
    analytics: {
      totalScans: { type: Number, default: 0 },
      positiveCount: { type: Number, default: 0 }, // 4 or 5 stars selected
      privateFeedbackCount: { type: Number, default: 0 }, // 1 to 3 stars selected
      totalCopied: { type: Number, default: 0 },
      totalRedirects: { type: Number, default: 0 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ReviewCampaign', reviewCampaignSchema);
