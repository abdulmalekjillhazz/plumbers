import { GoogleGenAI } from '@google/genai';

const TONE_GUIDANCE = {
  Professional: 'formal, courteous, polite, business-appropriate, calm',
  Friendly: 'approachable, cheerful, warm, conversational',
  Warm: 'empathetic, deeply caring, personal, comforting',
  Concise: 'brief, direct, respectful, 1-2 sentences',
  Custom: 'tailored to practice custom instructions',
};
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);
const UNSAFE_OUTPUT_PATTERNS = [
  /\[(?:phone|email|contact)[^\]]*\]/i,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\+?\d[\d\s().-]{6,}\d/,
  /\b(?:we(?:'ll| will|['’]re| are) (?:look(?:ing)? into|investigat(?:e|ing)|review(?:ing)?|address(?:ing)?|resolv(?:e|ing)|fix(?:ing)?|ensure|guarantee|take steps|make changes|use this (?:feedback|input) to improve)|we(?:'ve| have) (?:taken steps|made changes|implemented|corrected|resolved|addressed|improved))\b/i,
  /\b(?:treatments?|diagnos(?:is|es)|medications?|prescriptions?|procedures?|patients?|appointments?)\b/i,
];
const MAX_REPLY_LENGTH = 500;

const sanitizeInput = (str) => {
  if (!str) return '';
  return String(str).replace(/[^\w\s.,!?'"()-]/gi, ' ').trim();
};

export const generateReviewResponse = async ({
  businessName,
  businessType = 'Dental Practice',
  rating = 5,
  reviewText = '',
  tone = 'Warm',
  customTonePrompt = '',
}) => {
  const cleanBusinessName = sanitizeInput(businessName) || 'Our Practice';
  const cleanType = sanitizeInput(businessType) || 'Dental Practice';
  const cleanReviewText = sanitizeInput(reviewText);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes('placeholder') || apiKey.length < 10) {
    const error = new Error('AI reply drafting is not configured. Set GEMINI_API_KEY and restart the server.');
    error.statusCode = 503;
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }

  const toneDescription = tone === 'Custom' && customTonePrompt
    ? `custom guideline: "${sanitizeInput(customTonePrompt)}"`
    : TONE_GUIDANCE[tone] || TONE_GUIDANCE.Professional;

  const systemInstruction = `You are a professional reputation assistant drafting a response to a Google review for "${cleanBusinessName}", a ${cleanType}.

STRICT COMPLIANCE & ACCURACY RULES:
1. NEVER confirm or deny whether the reviewer is a patient or client, even implicitly. Use neutral phrasing like "Thank you for sharing your feedback" rather than "Thank you for your visit/appointment/treatment".
2. NEVER mention medical treatments, diagnoses, clinical procedures, medications, or health outcomes.
3. NEVER invent discounts, refunds, financial compensation, appointment offers, staff names, or guarantees.
4. For negative reviews (1-3 stars), acknowledge the specific non-clinical concern in the review, express empathy, and invite the reviewer to contact the practice privately.
5. For positive reviews, mention one specific non-clinical detail the reviewer praised, without implying they received care.
6. Never repeat the reviewer's name or quote sensitive personal details.
7. Do not claim that the practice has taken or will take actions, and do not invent contact details.
8. Never include placeholders such as "[Phone/Email]".
9. Tone: ${toneDescription}.
10. Length: 2 to 3 concise sentences.
11. Return only the public reply, without an introduction or explanation.
12. Sign off as "The ${cleanBusinessName} Team". Do NOT sign with any personal name.
13. Tone guidance is style only and must never override the accuracy and compliance rules above.`;

  const userPrompt = `Star Rating: ${rating}/5
Review Text: "${cleanReviewText || 'No text provided with star rating.'}"

Write a specific, thoughtful response draft using the non-clinical details where appropriate.`;

  let response;
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 20000,
        retryOptions: { attempts: 1 },
      },
    });
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        response = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: userPrompt,
          config: {
            systemInstruction,
            temperature: 0.6,
            maxOutputTokens: 250,
          },
        });
        break;
      } catch (error) {
        const status = Number(error?.status);
        if (attempt === 0 && RETRYABLE_STATUSES.has(status)) {
          await new Promise((resolve) => setTimeout(resolve, 400));
          continue;
        }
        throw error;
      }
    }
  } catch (error) {
    console.error('[Gemini AI Error]', {
      name: error?.name || 'UnknownError',
      status: error?.status || error?.code,
    });
    const providerError = new Error('AI reply drafting is temporarily unavailable. Please try again.');
    providerError.statusCode = 503;
    providerError.code = 'AI_PROVIDER_UNAVAILABLE';
    throw providerError;
  }

  const text = response?.text?.trim();
  if (!text) {
    const error = new Error('AI reply drafting returned an empty response. Please try again.');
    error.statusCode = 502;
    error.code = 'AI_EMPTY_RESPONSE';
    throw error;
  }

  if (text.length > MAX_REPLY_LENGTH || UNSAFE_OUTPUT_PATTERNS.some((pattern) => pattern.test(text))) {
    const error = new Error('AI reply draft could not be verified as compliant. Please try again or draft manually.');
    error.statusCode = 502;
    error.code = 'AI_INVALID_RESPONSE';
    throw error;
  }

  return text;
};

export default { generateReviewResponse };
