const axios = require('axios');

function getApiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    console.warn('[Gemini Service] WARNING: GEMINI_API_KEY is not set in environment. AI features will fallback to default success values.');
  }
  return key;
}

/**
 * Moderates an image using Gemini API
 * Checks for blur, NSFW, inappropriate content
 * Returns { valid: boolean, reason: string }
 */
async function moderateImage(buffer, mimeType) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { valid: true, reason: 'Gemini API key missing, moderation skipped' };
  }

  const model = 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  try {
    const payload = {
      contents: [
        {
          parts: [
            {
              text: 'Analyze the attached image. Determine if it is blurry, inappropriate (NSFW), contains violence, offensive content, or is otherwise completely unusable for a public event gallery. Respond ONLY with a valid JSON object in this exact format:\n{\n  "valid": true/false,\n  "reason": "Brief explanation in Hindi/Hinglish if valid is false, or \'Image is valid\' if true"\n}'
            },
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: buffer.toString('base64')
              }
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    };

    const response = await axios.post(url, payload, { timeout: 15000 });
    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    const result = JSON.parse(text.trim());
    console.log('[Gemini Moderation] Result:', result);
    return {
      valid: typeof result.valid === 'boolean' ? result.valid : true,
      reason: result.reason || 'Image is valid'
    };
  } catch (err) {
    console.error('[Gemini Moderation] Error during moderation:', err.message);
    // Fallback to true so we don't block users if API fails
    return { valid: true, reason: 'Moderation error, skipped' };
  }
}

/**
 * Checks if the face in the selfie matches any face in the event photo
 * Returns { match: boolean, confidence: number }
 */
async function matchFaces(selfieBuffer, selfieMime, photoUrl) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return { match: true, confidence: 100 }; // fallback to match
  }

  try {
    // 1. Download event photo binary stream
    const photoResponse = await axios.get(photoUrl, { responseType: 'arraybuffer', timeout: 10000 });
    const photoBuffer = Buffer.from(photoResponse.data);
    const photoMime = photoResponse.headers['content-type'] || 'image/jpeg';

    const model = 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    // 2. Query Gemini with both images
    const payload = {
      contents: [
        {
          parts: [
            {
              text: 'Compare the person\'s face in the first image (which is a guest\'s selfie) with the second image (which is an event photo). Determine if the guest\'s face from the first image is present in the second image. Respond ONLY with a valid JSON object in this exact format:\n{\n  "match": true/false,\n  "confidence": 0-100\n}'
            },
            {
              inlineData: {
                mimeType: selfieMime || 'image/jpeg',
                data: selfieBuffer.toString('base64')
              }
            },
            {
              inlineData: {
                mimeType: photoMime,
                data: photoBuffer.toString('base64')
              }
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    };

    const response = await axios.post(url, payload, { timeout: 20000 });
    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    const result = JSON.parse(text.trim());
    console.log('[Gemini Face Matching] Result:', result);
    return {
      match: typeof result.match === 'boolean' ? result.match : false,
      confidence: typeof result.confidence === 'number' ? result.confidence : 0
    };
  } catch (err) {
    console.error('[Gemini Face Matching] Error matching faces:', err.message);
    return { match: false, confidence: 0 };
  }
}

module.exports = {
  moderateImage,
  matchFaces,
  generateSmartReviews,
  generateReviewReply
};

/**
 * Generates 4 diverse, natural, local-SEO enriched reviews for Google Review page
 * @param {Object} params
 * @param {string} params.businessName
 * @param {string} params.category
 * @param {Object} params.location { city, area, landmark }
 * @param {Array<string>} params.highlights
 * @param {Array<string>} params.seoKeywords
 * @param {Array<string>} params.selectedTags
 * @param {string} params.language 'en' | 'hinglish' | 'hi'
 * @param {number} params.rating 4 | 5
 * @returns {Promise<Array<{ id: number, text: string, tone: string, highlightTag: string }>>}
 */
async function generateSmartReviews(params) {
  const {
    businessName = 'this business',
    category = 'Store',
    location = {},
    highlights = [],
    seoKeywords = [],
    selectedTags = [],
    language = 'en',
    rating = 5,
  } = params || {};

  const apiKey = getApiKey();
  const locStr = [location.area, location.city].filter(Boolean).join(', ');

  // Robust Fallback review generator if Gemini key is missing or call fails
  const getFallbackReviews = () => {
    if (language === 'hi') {
      return [
        {
          id: 1,
          tone: 'विस्तृत व संतोषजनक',
          highlightTag: selectedTags[0] || 'उत्कृष्ट सेवा',
          text: `${businessName}${locStr ? ` (${locStr})` : ''} में मेरा अनुभव बेहद शानदार रहा। यहाँ का स्टाफ बहुत मददगार और विनम्र है। सेवाएं समय पर और उच्च गुणवत्ता वाली हैं। 100% अनुशंसित!`
        },
        {
          id: 2,
          tone: 'सटीक एवं सकारात्मक',
          highlightTag: 'उत्तम अनुभव',
          text: `बहुत ही बढ़िया अनुभव! ${businessName} की गुणवत्ता और कार्यकुशलता कमाल की है। निश्चित रूप से दोबारा आऊंगा।`
        },
        {
          id: 3,
          tone: 'किफायती एवं भरोसेमंद',
          highlightTag: 'वैल्यू फॉर मनी',
          text: `उचित दाम में सबसे बेहतरीन सर्विस। ${businessName} पर भरोसा किया जा सकता है। 5/5 स्टार!`
        },
        {
          id: 4,
          tone: 'दोस्ताना व त्वरित',
          highlightTag: 'फास्ट सर्विस',
          text: `यहाँ का माहौल और काम करने का तरीका बहुत अच्छा है। बिना किसी परेशानी के काम समय पर पूरा हुआ। धन्यवाद!`
        }
      ];
    } else if (language === 'hinglish') {
      return [
        {
          id: 1,
          tone: 'Super Happy & Detailed',
          highlightTag: selectedTags[0] || 'Best Service',
          text: `${businessName}${locStr ? ` in ${locStr}` : ''} par visit karke maza aa gaya! Staff bohot polite aur supportive hai. Overall experience ekdum top notch raha. Highly recommend karunga!`
        },
        {
          id: 2,
          tone: 'Short & Sweet',
          highlightTag: 'Great Quality',
          text: `Bohot hi badhiya service aur quality. ${businessName} ki team ne time par sab perfect kar diya. Definitely 5 stars!`
        },
        {
          id: 3,
          tone: 'Value for Money',
          highlightTag: 'Super Affordable',
          text: `Reasonable pricing ke sath best quality service. Yahan ki facilities aur response time bohot fast hai. Loved the experience!`
        },
        {
          id: 4,
          tone: 'Personal & Warm',
          highlightTag: 'Friendly Staff',
          text: `${businessName} ka atmosphere aur staff ka behavior bohot welcoming tha. Definitely dobara visit karunga. Best in ${location.city || 'the area'}!`
        }
      ];
    } else {
      return [
        {
          id: 1,
          tone: 'Detailed & Expressive',
          highlightTag: selectedTags[0] || 'Outstanding Service',
          text: `Had an amazing experience at ${businessName}${locStr ? ` in ${locStr}` : ''}! The staff was extremely professional and courteous. The attention to detail and quality exceeded my expectations. Truly 5 stars!`
        },
        {
          id: 2,
          tone: 'Crisp & Direct',
          highlightTag: 'Quick & Reliable',
          text: `Top-notch quality and prompt service. Everything at ${businessName} was handled smoothly without any delays. Highly recommended to everyone!`
        },
        {
          id: 3,
          tone: 'Value & Reliability',
          highlightTag: 'Worth Every Penny',
          text: `Exceptional value for money and transparent service. ${businessName} sets a high benchmark for customer satisfaction in ${location.city || 'the city'}.`
        },
        {
          id: 4,
          tone: 'Friendly & Welcoming',
          highlightTag: 'Great Ambience',
          text: `Very warm hospitality and welcoming staff. Their dedication to good customer experience truly stands out. Will definitely visit again!`
        }
      ];
    }
  };

  if (!apiKey) {
    return getFallbackReviews();
  }

  const model = 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const langInstruction = {
    en: 'Write strictly in modern, natural, fluent English.',
    hi: 'Write strictly in pure, natural Devanagari Hindi (हिन्दी).',
    hinglish: 'Write in natural Indian conversational Hinglish (Roman script Hindi-English mix, like how Indian customers write on WhatsApp/Google reviews, e.g. "Bohot achhi service thi...").'
  }[language] || 'Write in English.';

  const prompt = `
You are an expert Local SEO & Customer Review Copywriter. Generate exactly 4 distinct, highly authentic, human-sounding 5-star Google Review suggestions for a business.

Business Details:
- Business Name: "${businessName}"
- Category: "${category}"
- Location: "${locStr || 'Local Area'}"
- Key USPs / Highlights: ${highlights.length ? highlights.join(', ') : 'Quality service, polite staff, fast delivery'}
- Customer Chosen Experience Tags: ${selectedTags.length ? selectedTags.join(', ') : 'Great experience'}
- Target SEO Keywords: ${seoKeywords.length ? seoKeywords.join(', ') : 'Best services in area'}
- Star Rating: ${rating} Stars

Language Rule: ${langInstruction}

Requirements:
1. Make all 4 reviews sound like genuine human customers (NOT robotic, NOT overly promotional).
2. Review 1: Detailed praise highlighting specific service quality and staff politeness.
3. Review 2: Crisp, quick, high-energy recommendation (2 sentences).
4. Review 3: Value for money, punctuality, and trust.
5. Review 4: Personal warm touch regarding ambience/experience.
6. Seamlessly and naturally integrate 1-2 local SEO keywords or location mentions where appropriate.
7. Return ONLY valid JSON array of 4 objects with this exact structure:
[
  {
    "id": 1,
    "tone": "Brief tone description (e.g. Detailed & Expressive)",
    "highlightTag": "Key attribute (e.g. Friendly Staff)",
    "text": "The full review text ready to post on Google"
  },
  ...
]
`;

  try {
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.85
      }
    };

    const response = await axios.post(url, payload, { timeout: 12000 });
    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response from Gemini');

    const result = JSON.parse(text.trim());
    if (Array.isArray(result) && result.length >= 3) {
      return result.map((item, idx) => ({
        id: item.id || idx + 1,
        tone: item.tone || 'Positive',
        highlightTag: item.highlightTag || 'Recommended',
        text: item.text || ''
      }));
    }
    return getFallbackReviews();
  } catch (err) {
    console.error('[Gemini Review Gen] Error generating reviews:', err.message);
    return getFallbackReviews();
  }
}

/**
 * Generates 3 polite, professional reply drafts for a business owner to reply to a customer's Google Review
 * @param {Object} params
 * @param {string} params.reviewText
 * @param {number} params.rating
 * @param {string} params.reviewerName
 * @param {string} params.businessName
 * @returns {Promise<Array<{ id: number, label: string, reply: string }>>}
 */
async function generateReviewReply(params) {
  const {
    reviewText = '',
    rating = 5,
    reviewerName = 'Customer',
    businessName = 'Our Team'
  } = params || {};

  const apiKey = getApiKey();
  const getFallbackReplies = () => [
    {
      id: 1,
      label: 'Warm & Grateful',
      reply: `Thank you so much, ${reviewerName}! We are thrilled to hear you had a great experience with ${businessName}. Looking forward to welcoming you back soon!`
    },
    {
      id: 2,
      label: 'Professional & Welcoming',
      reply: `Dear ${reviewerName}, thank you for your kind 5-star review and recommendation. Serving you was our absolute pleasure!`
    },
    {
      id: 3,
      label: 'Short & Heartfelt',
      reply: `Thanks for the awesome feedback, ${reviewerName}! Your support means the world to our entire team at ${businessName}.`
    }
  ];

  if (!apiKey || !reviewText.trim()) {
    return getFallbackReplies();
  }

  const model = 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const prompt = `
A customer named "${reviewerName}" left a ${rating}-star Google review for "${businessName}":
Review: "${reviewText}"

Generate 3 distinct, professional, polite, and heartwarming response drafts from the business owner/manager to post on Google.
Return ONLY a valid JSON array of 3 objects with format:
[
  { "id": 1, "label": "Warm & Grateful", "reply": "Draft 1 text..." },
  { "id": 2, "label": "Professional & Humble", "reply": "Draft 2 text..." },
  { "id": 3, "label": "Friendly & Engaging", "reply": "Draft 3 text..." }
]
`;

  try {
    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.7
      }
    };

    const response = await axios.post(url, payload, { timeout: 10000 });
    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response');

    const result = JSON.parse(text.trim());
    if (Array.isArray(result) && result.length > 0) {
      return result;
    }
    return getFallbackReplies();
  } catch (err) {
    console.error('[Gemini Reply Gen] Error generating review replies:', err.message);
    return getFallbackReplies();
  }
}
