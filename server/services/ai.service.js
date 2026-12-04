import { GoogleGenAI } from '@google/genai';

const TONE_GUIDANCE = {
  Professional: 'formal, courteous, polite, business-appropriate, calm',
  Friendly: 'approachable, cheerful, warm, conversational',
  Warm: 'empathetic, deeply caring, personal, comforting',
  Concise: 'brief, direct, respectful, 1-2 sentences',
  Custom: 'tailored to practice custom instructions',
};

const sanitizeInput = (str) => {
  if (!str) return '';
  return String(str).replace(/[^\w\s.,!?'"()-]/gi, ' ').trim();
};

/**
 * Deterministic fallback review response generator when AI provider is offline or key unconfigured
 */
const generateFallbackResponse = ({ businessName, rating, tone }) => {
  if (rating >= 4) {
    if (tone === 'Concise') {
      return `Thank you for sharing your positive feedback with the ${businessName} team! We appreciate your support.`;
    }
    if (tone === 'Friendly' || tone === 'Warm') {
      return `Thank you so much for your kind words! The entire ${businessName} team strives to create a welcoming, comfortable experience for every visitor. We truly appreciate you taking the time to share your review!`;
    }
    return `Thank you for taking the time to leave your review. The team at ${businessName} is dedicated to providing quality care, and we appreciate your generous feedback.`;
  } else if (rating === 3) {
    return `Thank you for sharing your feedback regarding your experience with ${businessName}. We continually strive to improve our communication and service. Please reach out to our office directly so we can assist with any further questions.`;
  } else {
    // 1-2 star reviews
    return `Thank you for bringing your concerns to our attention. At ${businessName}, we take patient satisfaction and quality of service very seriously. Because privacy regulations prevent us from discussing specific details publicly, we warmly encourage you to contact our practice office directly so we can resolve this matter.`;
  }
};

export const generateReviewResponse = async ({
  businessName,
  businessType = 'Dental Practice',
  customerDisplayName = 'Valued Visitor',
  rating = 5,
  reviewText = '',
  tone = 'Warm',
  customTonePrompt = '',
}) => {
  const cleanBusinessName = sanitizeInput(businessName) || 'Our Practice';
  const cleanType = sanitizeInput(businessType) || 'Dental Practice';
  const cleanReviewer = sanitizeInput(customerDisplayName) || 'Valued Visitor';
  const cleanReviewText = sanitizeInput(reviewText);

  // If Gemini API Key is missing or placeholder, use intelligent deterministic fallback
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes('placeholder') || apiKey.length < 10) {
    return generateFallbackResponse({ businessName: cleanBusinessName, rating, tone });
  }

  const toneDescription = tone === 'Custom' && customTonePrompt
    ? `custom guideline: "${sanitizeInput(customTonePrompt)}"`
    : TONE_GUIDANCE[tone] || TONE_GUIDANCE.Professional;

  const systemInstruction = `You are a professional reputation assistant drafting a response to a Google review for "${cleanBusinessName}", a ${cleanType}.

STRICT COMPLIANCE & ACCURACY RULES:
1. NEVER confirm or deny whether the reviewer is a patient or client, even implicitly. Use neutral phrasing like "Thank you for sharing your feedback" rather than "Thank you for your visit/appointment/treatment".
2. NEVER mention medical treatments, diagnoses, clinical procedures, medications, or health outcomes.
3. NEVER invent discounts, refunds, financial compensation, appointment offers, staff names, or guarantees.
4. If the review is negative (1-3 stars), express empathy, state our commitment to high standards, and invite the reviewer to contact the practice office directly by phone or email to discuss privately.
5. Tone: ${toneDescription}.
6. Length: 2 to 3 concise sentences.
7. Sign off as "The ${cleanBusinessName} Team". Do NOT sign with any personal name.`;

  const userPrompt = `Reviewer Name: ${cleanReviewer}
Star Rating: ${rating}/5
Review Text: "${cleanReviewText || 'No text provided with star rating.'}"

Write the response draft.`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: 0.6,
        maxOutputTokens: 250,
      },
    });

    const text = response.text ? response.text.trim() : '';
    if (text) {
      return text;
    }
    return generateFallbackResponse({ businessName: cleanBusinessName, rating, tone });
  } catch (error) {
    console.warn('[Gemini AI Error]:', error.message);
    // Graceful fallback to compliant template rather than blocking user
    return generateFallbackResponse({ businessName: cleanBusinessName, rating, tone });
  }
};

export default { generateReviewResponse };
