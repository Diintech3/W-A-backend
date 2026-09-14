const crypto = require('crypto');
const ReviewCampaign = require('../models/ReviewCampaign');
const PrivateFeedback = require('../models/PrivateFeedback');
const { generateSmartReviews, generateReviewReply } = require('../services/gemini.service');

// Helper to generate a clean, unique shortCode
async function generateUniqueShortCode(businessName = '') {
  const baseSlug = businessName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 16);

  let shortCode = baseSlug || 'rev';
  let randomSuffix = crypto.randomBytes(3).toString('hex');
  let candidate = `${shortCode}-${randomSuffix}`;

  // Ensure uniqueness
  let exists = await ReviewCampaign.findOne({ shortCode: candidate });
  while (exists) {
    randomSuffix = crypto.randomBytes(3).toString('hex');
    candidate = `${shortCode}-${randomSuffix}`;
    exists = await ReviewCampaign.findOne({ shortCode: candidate });
  }

  return candidate;
}

// -----------------------------------------------------------------------------
// CLIENT / ADMIN PROTECTED CONTROLLERS
// -----------------------------------------------------------------------------

/**
 * Create a new Review Campaign
 * POST /api/reviews
 */
exports.createCampaign = async (req, res) => {
  try {
    const {
      businessName,
      businessCategory,
      location,
      googleReviewUrl,
      placeId,
      businessHighlights,
      seoKeywords,
      defaultPromptContext,
      rewardCoupon,
      cardCustomization,
    } = req.body;

    if (!businessName || !businessName.trim()) {
      return res.status(400).json({ success: false, message: 'Business name is required' });
    }

    if (!googleReviewUrl || !googleReviewUrl.trim()) {
      return res.status(400).json({ success: false, message: 'Google Review URL is required' });
    }

    const shortCode = await generateUniqueShortCode(businessName);

    const campaign = new ReviewCampaign({
      userId: req.user._id,
      businessName: businessName.trim(),
      businessCategory: businessCategory || 'General Store / Services',
      location: location || {},
      googleReviewUrl: googleReviewUrl.trim(),
      placeId: placeId || '',
      shortCode,
      businessHighlights: Array.isArray(businessHighlights) && businessHighlights.length > 0 
        ? businessHighlights 
        : ['Great Service', 'Polite Staff', 'Top Quality', 'Value for Money', 'Highly Recommended'],
      seoKeywords: Array.isArray(seoKeywords) ? seoKeywords : [],
      defaultPromptContext: defaultPromptContext || '',
      rewardCoupon: rewardCoupon || { enabled: false },
      cardCustomization: cardCustomization || {
        title: 'Please Review Us on Google',
        subtitle: 'Scan & share your 5-star experience in 10 seconds',
        theme: 'royal-green',
        brandColor: '#25D366',
      },
    });

    await campaign.save();

    res.status(201).json({
      success: true,
      message: 'Review Campaign created successfully',
      data: { campaign },
    });
  } catch (error) {
    console.error('[Review Controller] Create Error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error creating campaign' });
  }
};

/**
 * List all Review Campaigns for logged in client
 * GET /api/reviews
 */
exports.listCampaigns = async (req, res) => {
  try {
    const campaigns = await ReviewCampaign.find({ userId: req.user._id }).sort({ createdAt: -1 });

    // Aggregate summary metrics
    const totalScans = campaigns.reduce((acc, c) => acc + (c.analytics?.totalScans || 0), 0);
    const positiveCount = campaigns.reduce((acc, c) => acc + (c.analytics?.positiveCount || 0), 0);
    const privateFeedbackCount = campaigns.reduce((acc, c) => acc + (c.analytics?.privateFeedbackCount || 0), 0);
    const totalRedirects = campaigns.reduce((acc, c) => acc + (c.analytics?.totalRedirects || 0), 0);

    res.json({
      success: true,
      data: {
        campaigns,
        summary: {
          totalCampaigns: campaigns.length,
          totalScans,
          positiveCount,
          privateFeedbackCount,
          totalRedirects,
        },
      },
    });
  } catch (error) {
    console.error('[Review Controller] List Error:', error);
    res.status(500).json({ success: false, message: 'Server error listing campaigns' });
  }
};

/**
 * Get single Review Campaign details
 * GET /api/reviews/:id
 */
exports.getCampaign = async (req, res) => {
  try {
    const campaign = await ReviewCampaign.findOne({ _id: req.params.id, userId: req.user._id });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    const recentFeedbacks = await PrivateFeedback.find({ campaignId: campaign._id })
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      success: true,
      data: { campaign, recentFeedbacks },
    });
  } catch (error) {
    console.error('[Review Controller] Get Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching campaign' });
  }
};

/**
 * Update Review Campaign
 * PUT /api/reviews/:id
 */
exports.updateCampaign = async (req, res) => {
  try {
    const campaign = await ReviewCampaign.findOne({ _id: req.params.id, userId: req.user._id });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    const allowedFields = [
      'businessName',
      'businessCategory',
      'location',
      'googleReviewUrl',
      'placeId',
      'businessHighlights',
      'seoKeywords',
      'defaultPromptContext',
      'rewardCoupon',
      'cardCustomization',
      'isActive',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        campaign[field] = req.body[field];
      }
    });

    await campaign.save();

    res.json({
      success: true,
      message: 'Campaign updated successfully',
      data: { campaign },
    });
  } catch (error) {
    console.error('[Review Controller] Update Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating campaign' });
  }
};

/**
 * Delete Review Campaign
 * DELETE /api/reviews/:id
 */
exports.deleteCampaign = async (req, res) => {
  try {
    const campaign = await ReviewCampaign.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    // Also delete associated private feedbacks
    await PrivateFeedback.deleteMany({ campaignId: campaign._id });

    res.json({
      success: true,
      message: 'Campaign deleted successfully',
    });
  } catch (error) {
    console.error('[Review Controller] Delete Error:', error);
    res.status(500).json({ success: false, message: 'Server error deleting campaign' });
  }
};

/**
 * List all Private Feedback records across user's campaigns
 * GET /api/reviews/feedbacks/all
 */
exports.getPrivateFeedbacks = async (req, res) => {
  try {
    const feedbacks = await PrivateFeedback.find({ userId: req.user._id })
      .populate('campaignId', 'businessName shortCode')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: { feedbacks },
    });
  } catch (error) {
    console.error('[Review Controller] Get Feedbacks Error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching feedbacks' });
  }
};

/**
 * Update status of private feedback (e.g. mark resolved)
 * PATCH /api/reviews/feedbacks/:id
 */
exports.updateFeedbackStatus = async (req, res) => {
  try {
    const { status, resolutionNotes } = req.body;
    const feedback = await PrivateFeedback.findOne({ _id: req.params.id, userId: req.user._id });
    if (!feedback) {
      return res.status(404).json({ success: false, message: 'Feedback not found' });
    }

    if (status) feedback.status = status;
    if (resolutionNotes !== undefined) feedback.resolutionNotes = resolutionNotes;

    await feedback.save();

    res.json({
      success: true,
      message: 'Feedback status updated',
      data: { feedback },
    });
  } catch (error) {
    console.error('[Review Controller] Update Feedback Error:', error);
    res.status(500).json({ success: false, message: 'Server error updating feedback' });
  }
};

/**
 * 1-Click AI Review Reply Assistant
 * POST /api/reviews/generate-reply
 */
exports.generateOwnerReply = async (req, res) => {
  try {
    const { reviewText, rating, reviewerName, businessName } = req.body;
    if (!reviewText) {
      return res.status(400).json({ success: false, message: 'Review text is required' });
    }

    const replies = await generateReviewReply({
      reviewText,
      rating: rating || 5,
      reviewerName: reviewerName || 'Customer',
      businessName: businessName || 'Our Team',
    });

    res.json({
      success: true,
      data: { replies },
    });
  } catch (error) {
    console.error('[Review Controller] Reply Gen Error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate review replies' });
  }
};

// -----------------------------------------------------------------------------
// PUBLIC CUSTOMER LANDING CONTROLLERS (No Auth required for scanning customers)
// -----------------------------------------------------------------------------

/**
 * Fetch campaign metadata for public landing page
 * GET /api/public/reviews/:code
 */
exports.getPublicCampaign = async (req, res) => {
  try {
    const { code } = req.params;
    const campaign = await ReviewCampaign.findOne({ shortCode: code, isActive: true });

    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Review page not found or inactive' });
    }

    // Increment scan analytics in background
    ReviewCampaign.updateOne({ _id: campaign._id }, { $inc: { 'analytics.totalScans': 1 } }).exec();

    res.json({
      success: true,
      data: {
        businessName: campaign.businessName,
        businessCategory: campaign.businessCategory,
        location: campaign.location,
        googleReviewUrl: campaign.googleReviewUrl,
        businessHighlights: campaign.businessHighlights,
        rewardCoupon: campaign.rewardCoupon,
        cardCustomization: campaign.cardCustomization,
        shortCode: campaign.shortCode,
      },
    });
  } catch (error) {
    console.error('[Review Controller] Public Campaign Fetch Error:', error);
    res.status(500).json({ success: false, message: 'Error loading review page' });
  }
};

/**
 * Generate 4 AI Review options for customer based on language & chosen tags
 * POST /api/public/reviews/:code/generate-reviews
 */
exports.generatePublicReviews = async (req, res) => {
  try {
    const { code } = req.params;
    const { language = 'en', selectedTags = [], rating = 5 } = req.body;

    const campaign = await ReviewCampaign.findOne({ shortCode: code, isActive: true });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    // Increment positive generation count
    ReviewCampaign.updateOne({ _id: campaign._id }, { $inc: { 'analytics.positiveCount': 1 } }).exec();

    const reviews = await generateSmartReviews({
      businessName: campaign.businessName,
      category: campaign.businessCategory,
      location: campaign.location,
      highlights: campaign.businessHighlights,
      seoKeywords: campaign.seoKeywords,
      selectedTags,
      language,
      rating,
    });

    res.json({
      success: true,
      data: {
        reviews,
        googleReviewUrl: campaign.googleReviewUrl,
        rewardCoupon: campaign.rewardCoupon,
      },
    });
  } catch (error) {
    console.error('[Review Controller] Public Review Gen Error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate review suggestions' });
  }
};

/**
 * Submit 1-3 star negative feedback to private shield
 * POST /api/public/reviews/:code/private-feedback
 */
exports.submitPrivateFeedback = async (req, res) => {
  try {
    const { code } = req.params;
    const { rating, customerName, customerPhone, feedbackText, issuesSelected } = req.body;

    const campaign = await ReviewCampaign.findOne({ shortCode: code });
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Campaign not found' });
    }

    if (!feedbackText || !feedbackText.trim()) {
      return res.status(400).json({ success: false, message: 'Please provide some details about your experience' });
    }

    const feedback = new PrivateFeedback({
      campaignId: campaign._id,
      userId: campaign.userId,
      rating: rating || 2,
      customerName: (customerName || '').trim(),
      customerPhone: (customerPhone || '').trim(),
      feedbackText: feedbackText.trim(),
      issuesSelected: Array.isArray(issuesSelected) ? issuesSelected : [],
    });

    await feedback.save();

    // Increment private feedback count in campaign
    await ReviewCampaign.updateOne({ _id: campaign._id }, { $inc: { 'analytics.privateFeedbackCount': 1 } });

    res.status(201).json({
      success: true,
      message: 'Thank you for your valuable feedback! Our management will review this promptly.',
    });
  } catch (error) {
    console.error('[Review Controller] Private Feedback Submit Error:', error);
    res.status(500).json({ success: false, message: 'Server error submitting feedback' });
  }
};

/**
 * Track public user actions (copy, redirect)
 * POST /api/public/reviews/:code/track
 */
exports.trackPublicAction = async (req, res) => {
  try {
    const { code } = req.params;
    const { action } = req.body; // 'copy' | 'redirect'

    const incField = action === 'copy' ? { 'analytics.totalCopied': 1 } : { 'analytics.totalRedirects': 1 };
    await ReviewCampaign.updateOne({ shortCode: code }, { $inc: incField });

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false });
  }
};
