import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { analyzeSentimentAndGetAura } from '@/src/lib/gemini';
import { GoogleGenerativeAI } from '@google/generative-ai';

vi.mock('@google/generative-ai', () => {
  return {
    GoogleGenerativeAI: vi.fn().mockImplementation(() => {
      return {
        getGenerativeModel: vi.fn(),
      };
    }),
  };
});

describe('analyzeSentimentAndGetAura', () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = process.env;
    process.env = { ...originalEnv, GEMINI_API_KEY: 'test-key' };
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should return primary when AI says primary', async () => {
    const mockGenerateContent = vi.fn().mockResolvedValue({
      response: {
        text: () => 'primary',
      },
    });

    const mockGetGenerativeModel = vi.fn().mockReturnValue({
      generateContent: mockGenerateContent,
    });

    // @ts-ignore
    GoogleGenerativeAI.mockImplementation(() => ({
      getGenerativeModel: mockGetGenerativeModel,
    }));

    const result = await analyzeSentimentAndGetAura('I am so happy!');
    expect(result).toBe('primary');
  });

  it('should fallback to random aura when AI hallucination occurs', async () => {
    const mockGenerateContent = vi.fn().mockResolvedValue({
      response: {
        text: () => 'rainbow',
      },
    });

    const mockGetGenerativeModel = vi.fn().mockReturnValue({
      generateContent: mockGenerateContent,
    });

    // @ts-ignore
    GoogleGenerativeAI.mockImplementation(() => ({
      getGenerativeModel: mockGetGenerativeModel,
    }));

    const result = await analyzeSentimentAndGetAura('I am so happy!');
    const validColors = ["primary", "secondary", "tertiary", "error", "brand"];
    expect(validColors).toContain(result);
  });

  it('should fallback to random aura when API key is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    
    const result = await analyzeSentimentAndGetAura('Test');
    const validColors = ["primary", "secondary", "tertiary", "error", "brand"];
    expect(validColors).toContain(result);
  });

  it('should fallback to random aura on network error', async () => {
    const mockGenerateContent = vi.fn().mockRejectedValue(new Error('Network error'));

    const mockGetGenerativeModel = vi.fn().mockReturnValue({
      generateContent: mockGenerateContent,
    });

    // @ts-ignore
    GoogleGenerativeAI.mockImplementation(() => ({
      getGenerativeModel: mockGetGenerativeModel,
    }));

    const result = await analyzeSentimentAndGetAura('Test');
    const validColors = ["primary", "secondary", "tertiary", "error", "brand"];
    expect(validColors).toContain(result);
  });
});
