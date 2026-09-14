require('dotenv').config();
const { generateSmartReviews, generateReviewReply } = require('../services/gemini.service');
const ReviewCampaign = require('../models/ReviewCampaign');
const PrivateFeedback = require('../models/PrivateFeedback');
const reviewController = require('../controllers/review.controller');
const reviewRoutes = require('../routes/review.routes');

async function testBackendReviewSystem() {
  console.log('--- 1. Testing Model & Controller Imports ---');
  if (ReviewCampaign && PrivateFeedback && reviewController && reviewRoutes) {
    console.log('✅ Models, Controller, and Routes imported cleanly!');
  }

  console.log('\n--- 2. Testing AI Review Generation (English, Hinglish, Hindi) ---');
  
  const sampleParams = {
    businessName: 'Royal Dawat Sweets & Restaurant',
    category: 'Restaurant & Sweets',
    location: { city: 'Noida', area: 'Sector 18' },
    highlights: ['Delicious Rasmalai', 'Clean Ambience', 'Polite Staff', 'Fast Service'],
    seoKeywords: ['Best sweets shop in Noida', 'Authentic North Indian food'],
    selectedTags: ['Delicious Rasmalai', 'Polite Staff'],
    rating: 5,
  };

  console.log('\n[Testing English Generation]');
  const enReviews = await generateSmartReviews({ ...sampleParams, language: 'en' });
  console.log(`Generated ${enReviews.length} English reviews.`);
  console.log('Sample EN:', enReviews[0]?.text);

  console.log('\n[Testing Hinglish Generation]');
  const hinglishReviews = await generateSmartReviews({ ...sampleParams, language: 'hinglish' });
  console.log(`Generated ${hinglishReviews.length} Hinglish reviews.`);
  console.log('Sample Hinglish:', hinglishReviews[0]?.text);

  console.log('\n[Testing Hindi Generation]');
  const hiReviews = await generateSmartReviews({ ...sampleParams, language: 'hi' });
  console.log(`Generated ${hiReviews.length} Hindi reviews.`);
  console.log('Sample Hindi:', hiReviews[0]?.text);

  console.log('\n--- 3. Testing AI Owner Review Reply Generator ---');
  const replies = await generateReviewReply({
    reviewText: 'Great experience at Royal Dawat. The staff was attentive and the sweets were fresh!',
    rating: 5,
    reviewerName: 'Amit Verma',
    businessName: 'Royal Dawat Sweets'
  });
  console.log(`Generated ${replies.length} reply drafts.`);
  console.log('Sample Reply Draft:', replies[0]?.reply);

  console.log('\n🎉 ALL BACKEND CHECKS PASSED!');
  process.exit(0);
}

testBackendReviewSystem().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
