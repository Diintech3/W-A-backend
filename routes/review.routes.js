const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/review.controller');
const { protect } = require('../middleware/auth.middleware');

// -----------------------------------------------------------------------------
// CLIENT / ADMIN PROTECTED ROUTES
// -----------------------------------------------------------------------------
router.post('/', protect, reviewController.createCampaign);
router.get('/', protect, reviewController.listCampaigns);
router.get('/feedbacks/all', protect, reviewController.getPrivateFeedbacks);
router.patch('/feedbacks/:id', protect, reviewController.updateFeedbackStatus);
router.post('/generate-reply', protect, reviewController.generateOwnerReply);

router.get('/:id', protect, reviewController.getCampaign);
router.put('/:id', protect, reviewController.updateCampaign);
router.delete('/:id', protect, reviewController.deleteCampaign);

// -----------------------------------------------------------------------------
// PUBLIC CUSTOMER LANDING ROUTES (No Auth required for scanning customers)
// -----------------------------------------------------------------------------
router.get('/public/:code', reviewController.getPublicCampaign);
router.post('/public/:code/generate-reviews', reviewController.generatePublicReviews);
router.post('/public/:code/private-feedback', reviewController.submitPrivateFeedback);
router.post('/public/:code/track', reviewController.trackPublicAction);

module.exports = router;
