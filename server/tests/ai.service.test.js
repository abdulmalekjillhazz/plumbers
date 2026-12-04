import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const generateContent = jest.fn();

jest.unstable_mockModule('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: { generateContent },
  })),
}));

const { generateReviewResponse } = await import('../services/ai.service.js');
const { GoogleGenAI } = await import('@google/genai');

const originalApiKey = process.env.GEMINI_API_KEY;

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-gemini-api-key';
  generateContent.mockReset();
  GoogleGenAI.mockClear();
});

afterEach(() => {
  if (originalApiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalApiKey;
  }
  jest.restoreAllMocks();
});

describe('generateReviewResponse', () => {
  it('uses the supported model with bounded HTTP retries and includes review-specific guidance', async () => {
    generateContent.mockResolvedValue({ text: 'Thank you for sharing your feedback. The team appreciates your kind words.' });

    const reply = await generateReviewResponse({
      businessName: 'Northstar Dental',
      rating: 5,
      reviewText: 'The staff were kind and welcoming.',
      tone: 'Custom',
      customTonePrompt: 'Use simple, warm language.',
    });

    expect(reply).toContain('Thank you for sharing your feedback');
    expect(GoogleGenAI).toHaveBeenCalledWith({
      apiKey: 'test-gemini-api-key',
      httpOptions: {
        timeout: 20000,
        retryOptions: { attempts: 1 },
      },
    });
    expect(generateContent).toHaveBeenCalledWith(expect.objectContaining({
      model: 'gemini-3.8-flash',
      config: expect.objectContaining({
        systemInstruction: expect.stringContaining('Use simple, warm language.'),
      }),
    }));
    expect(generateContent.mock.calls[0][0].contents).toContain('The staff were kind and welcoming.');
  });

  it('fails explicitly when the API key is missing', async () => {
    delete process.env.GEMINI_API_KEY;

    await expect(generateReviewResponse({})).rejects.toMatchObject({
      code: 'AI_NOT_CONFIGURED',
      statusCode: 503,
    });
    expect(generateContent).not.toHaveBeenCalled();
  });

  it('retries one transient provider failure and returns the generated reply', async () => {
    generateContent
      .mockRejectedValueOnce({ status: 503 })
      .mockResolvedValueOnce({ text: 'Thank you for your feedback. We appreciate you taking the time to share it.' });

    await expect(generateReviewResponse({})).resolves.toContain('Thank you for your feedback');
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it('returns an explicit provider error instead of a generic fallback after retry failure', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    generateContent.mockRejectedValue({ status: 503 });

    await expect(generateReviewResponse({})).rejects.toMatchObject({
      code: 'AI_PROVIDER_UNAVAILABLE',
      statusCode: 503,
    });
    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  it('rejects empty, overlong, or non-compliant model output', async () => {
    generateContent.mockResolvedValueOnce({ text: '   ' });
    await expect(generateReviewResponse({})).rejects.toMatchObject({
      code: 'AI_EMPTY_RESPONSE',
      statusCode: 502,
    });

    generateContent.mockResolvedValueOnce({ text: 'A'.repeat(501) });
    await expect(generateReviewResponse({})).rejects.toMatchObject({
      code: 'AI_INVALID_RESPONSE',
      statusCode: 502,
    });

    generateContent.mockResolvedValueOnce({ text: 'Please call us at [Phone/Email]. We will fix this immediately.' });
    await expect(generateReviewResponse({})).rejects.toMatchObject({
      code: 'AI_INVALID_RESPONSE',
      statusCode: 502,
    });
  });
});
