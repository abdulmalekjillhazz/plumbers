import { GoogleGenAI } from '@google/genai';
import Service from '../models/Service.js';
import Organization from '../models/Organization.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatPriceLabel = (svc) => {
  const currency = svc.currency || 'USD';
  if (svc.priceMin != null && svc.priceMax != null) {
    return `${currency} ${svc.priceMin}–${svc.priceMax} / ${svc.priceUnit || 'session'}`;
  }
  if (svc.priceMin != null) {
    return `From ${currency} ${svc.priceMin} / ${svc.priceUnit || 'session'}`;
  }
  return 'Contact provider for quote';
};

const extractKeywordsFallback = (text) => {
  const stopWords = new Set([
    'i', 'me', 'my', 'need', 'want', 'looking', 'for', 'a', 'an', 'the', 'in', 'at', 'on',
    'to', 'is', 'are', 'can', 'you', 'help', 'find', 'service', 'provider', 'please', 'near',
    'ami', 'amar', 'lagbe', 'dorkar', 'chai', 'korte', 'ekta', 'ekjon', 'bhalo', 'khujchi',
  ]);

  return String(text || '')
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w))
    .slice(0, 8);
};

const analyzeIntentWithAI = async ({ userMessage, history = [], availableCategories = [] }) => {
  if (process.env.NODE_ENV === 'test') {
    return null;
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.includes('placeholder') || apiKey.length < 10) {
    return null;
  }

  const historyText = history
    .slice(-6)
    .map((m) => `${m.senderType.toUpperCase()}: ${m.content}`)
    .join('\n');

  const systemInstruction = `You are a helpful AI service-matching concierge on a multi-industry marketplace.
Users can write in English, Bengali, or Banglish.
Available service categories in our marketplace right now: ${availableCategories.length ? availableCategories.join(', ') : 'General Services'}.

Extract the user's intent as strict JSON ONLY (no markdown fences) with these keys:
- "category": string or null (closest matching category if clear)
- "keywords": array of 1 to 6 lowercase search keywords (English equivalents if user wrote in Bengali/Banglish, plus original terms)
- "city": string or null (if user mentioned a city or area)
- "serviceMode": "onsite" | "remote" | null
- "replyIntro": short friendly 1-2 sentence response in the same language style as the user (English or Bengali/Banglish) acknowledging what they need before showing matched providers. If their request is too vague, ask one clarifying question.`;

  const prompt = `Conversation so far:\n${historyText || '(new conversation)'}\n\nLatest User Message: "${userMessage}"`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.3,
        maxOutputTokens: 300,
      },
    });

    const raw = (response.text || '').trim();
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned);
  } catch (err) {
    console.warn('[Chat AI Intent Error]:', err.message);
    return null;
  }
};

export const extractIntentAndMatchServices = async ({ userMessage, history = [] }) => {
  const activeServices = await Service.find({ active: true })
    .populate('organizationId', 'name category description city country isListedInMarketplace chatEnabled')
    .lean();

  const listedServices = activeServices.filter(
    (s) => s.organizationId && s.organizationId.isListedInMarketplace !== false && s.organizationId.chatEnabled !== false
  );

  const availableCategories = [...new Set(listedServices.map((s) => s.category).filter(Boolean))];
  const aiResult = await analyzeIntentWithAI({ userMessage, history, availableCategories });

  const keywords = aiResult?.keywords?.length
    ? aiResult.keywords.map((k) => String(k).toLowerCase())
    : extractKeywordsFallback(userMessage);
  const targetCategory = aiResult?.category ? String(aiResult.category).toLowerCase() : null;
  const targetCity = aiResult?.city ? String(aiResult.city).toLowerCase() : null;
  const targetMode = aiResult?.serviceMode || null;

  // Score every active marketplace service deterministically so suggestions are 100% real DB records
  const scored = listedServices
    .map((svc) => {
      let score = 0;
      const reasons = [];
      const org = svc.organizationId;
      const haystack = `${svc.title} ${svc.category} ${svc.description || ''} ${(svc.tags || []).join(' ')} ${org.name || ''} ${org.description || ''}`.toLowerCase();

      if (targetCategory && svc.category?.toLowerCase().includes(targetCategory)) {
        score += 5;
        reasons.push(`Matches ${svc.category}`);
      }

      let keywordHits = 0;
      for (const kw of keywords) {
        if (kw && haystack.includes(kw)) {
          score += 3;
          keywordHits++;
        }
      }
      if (keywordHits > 0) {
        reasons.push(`Matched ${keywordHits} keyword(s)`);
      }

      const svcCity = (svc.city || org.city || '').toLowerCase();
      if (targetCity && svcCity.includes(targetCity)) {
        score += 3;
        reasons.push(`Located in ${svc.city || org.city}`);
      }

      if (targetMode && (svc.serviceMode === targetMode || svc.serviceMode === 'both')) {
        score += 1;
      }

      return { svc, org, score, reasons };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // If user asked generally (e.g. "what services are available") or no strict hit, show available services
  let matches = scored;
  if (matches.length === 0 && keywords.length > 0) {
    const pattern = new RegExp(keywords.map(escapeRegex).join('|'), 'i');
    matches = listedServices
      .filter((s) => pattern.test(`${s.title} ${s.category} ${s.description}`))
      .slice(0, 3)
      .map((svc) => ({
        svc,
        org: svc.organizationId,
        score: 1,
        reasons: ['Related service match'],
      }));
  }
  if (matches.length === 0 && listedServices.length > 0) {
    const isGeneralBrowse = /service|services|help|available|list|option|khujchi|ki ki|ache|dekhao|show/i.test(
      userMessage
    );
    if (isGeneralBrowse) {
      matches = listedServices.slice(0, 4).map((svc) => ({
        svc,
        org: svc.organizationId,
        score: 1,
        reasons: ['Available in marketplace'],
      }));
    }
  }

  const suggestedProviders = matches.map(({ svc, org, reasons }) => ({
    organizationId: org._id,
    serviceId: svc._id,
    providerName: org.name,
    serviceTitle: svc.title,
    category: svc.category,
    city: svc.city || org.city || 'Remote / Flexible',
    serviceMode: svc.serviceMode,
    priceLabel: formatPriceLabel(svc),
    matchReason: reasons.join(' • ') || 'Available provider',
  }));

  let replyText;
  if (suggestedProviders.length > 0) {
    replyText =
      aiResult?.replyIntro ||
      `I found ${suggestedProviders.length} matching service provider(s) for you. Click "Connect & Live Chat" on any provider below to start talking directly with them.`;
  } else if (listedServices.length === 0) {
    replyText =
      'There are no active service providers listed in the marketplace yet. Once providers add their services from their dashboard, I can match and connect you instantly.';
  } else {
    replyText =
      aiResult?.replyIntro ||
      `I could not find an exact provider match for "${userMessage}". Try describing the service category (for example: ${availableCategories.slice(0, 4).join(', ')}) or your preferred city.`;
  }

  return {
    replyText,
    suggestedProviders,
    extractedIntent: {
      category: targetCategory,
      keywords,
      city: targetCity,
      serviceMode: targetMode,
    },
  };
};

export const summarizeConversationForProvider = async ({ messages = [], serviceTitle = '' }) => {
  const customerMessages = messages
    .filter((m) => m.senderType === 'customer')
    .map((m) => m.content)
    .slice(-5);

  if (customerMessages.length === 0) {
    return serviceTitle
      ? `Customer requested live chat regarding "${serviceTitle}".`
      : 'Customer initiated a live chat connection.';
  }

  const fallbackSummary = `Customer inquiry${serviceTitle ? ` for "${serviceTitle}"` : ''}: ${customerMessages.join(' | ')}`.slice(0, 500);

  const apiKey = process.env.GEMINI_API_KEY;
  if (process.env.NODE_ENV === 'test' || !apiKey || apiKey.includes('placeholder') || apiKey.length < 10) {
    return fallbackSummary;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: `Summarize what this customer needs in 1-2 concise sentences for the service provider receiving the live chat:\n${customerMessages.join('\n')}`,
      config: { temperature: 0.2, maxOutputTokens: 120 },
    });
    return response.text?.trim() || fallbackSummary;
  } catch {
    return fallbackSummary;
  }
};

export const generateProviderChatDraft = async ({ organizationName, customerMessage, serviceTitle }) => {
  const fallback = `Hello! Thank you for reaching out to ${organizationName || 'our team'}${serviceTitle ? ` regarding ${serviceTitle}` : ''}. Could you share your preferred date/time or any extra details so we can help you right away?`;

  const apiKey = process.env.GEMINI_API_KEY;
  if (process.env.NODE_ENV === 'test' || !apiKey || apiKey.includes('placeholder') || apiKey.length < 10) {
    return fallback;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: `Customer message: "${customerMessage}"\nService: "${serviceTitle || 'General Inquiry'}"\nDraft a warm, helpful 2-sentence live-chat reply from "${organizationName || 'our team'}".`,
      config: { temperature: 0.5, maxOutputTokens: 150 },
    });
    return response.text?.trim() || fallback;
  } catch {
    return fallback;
  }
};

export default {
  extractIntentAndMatchServices,
  summarizeConversationForProvider,
  generateProviderChatDraft,
};
