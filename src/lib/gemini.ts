import { GoogleGenerativeAI } from "@google/generative-ai";
import type { AuraColor } from "@/src/components/StoryCard";

// Initialize the Gemini API client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export async function analyzeContentForNSFW(text: string): Promise<number> {
  if (!process.env.GEMINI_API_KEY) {
    console.warn("No Gemini API Key found. Using default NSFW detection.");
    return detectNSFWWithRules(text);
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `
Analyze the following text and determine the likelihood that it contains sexually explicit, adult, or mature content. 

Text: "${text}"

Return ONLY a single number between 0.0 and 1.0, where:
- 0.0 = Definitely not NSFW
- 1.0 = Definitely NSFW
- Higher values indicate higher likelihood of adult content

Do not include any explanation, text, or formatting.
`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text().trim();
    
    const nsfwScore = parseFloat(responseText);
    
    if (isNaN(nsfwScore) || nsfwScore < 0 || nsfwScore > 1) {
      console.warn("AI returned invalid NSFW score:", responseText);
      return detectNSFWWithRules(text);
    }
    
    return nsfwScore;
  } catch (error) {
    console.error("Gemini AI NSFW Detection Failed:", error);
    return detectNSFWWithRules(text);
  }
}

export async function analyzeSentimentAndGetAura(text: string): Promise<AuraColor> {
  if (!process.env.GEMINI_API_KEY) {
    console.warn("No Gemini API Key found. Falling back to random Aura.");
    return getRandomAura();
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `
You are the AI sentiment engine for an anonymous, cyberpunk, text-based social network.
Your job is to read the user's text and categorize its emotional tone into exactly ONE of the following aura colors:

- "primary": Hyped, excited, energetic, positive, chaotic good.
- "secondary": Deep, philosophical, emotional, melancholic, reflective.
- "tertiary": Chill, calm, detached, objective, relaxed.
- "error": Angry, frustrated, sad, chaotic evil, toxic.
- "brand": Extremely unique, mysterious, highly based, main-character energy.

User's text: "${text}"

Respond with ONLY the exact string of the color name (e.g., "primary", "secondary", "tertiary", "error", or "brand"). Do not include any other text or punctuation.
`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text().trim().toLowerCase();

    const validColors: AuraColor[] = ["primary", "secondary", "tertiary", "error", "brand"];
    if (validColors.includes(responseText as AuraColor)) {
      return responseText as AuraColor;
    }

    return getRandomAura();
  } catch (error) {
    console.error("Gemini AI Sentiment Analysis Failed:", error);
    return getRandomAura();
  }
}

function detectNSFWWithRules(text: string): number {
  const lowerText = text.toLowerCase();
  
  const strongIndicators = [
    'sex', 'sexual', 'porn', 'nude', 'naked', 'fuck', 'cock', 'vagina', 
    'penis', 'breasts', 'nipples', 'dick', 'ass', 'cum', 'orgasm',
    'prostitute', 'hooker', 'whore', 'slut', 'cumshot', 'anal', 'oral',
    'hardcore', 'explicit', 'adult', 'mature', 'strip', 'stripper'
  ];
  
  const moderateIndicators = [
    'hot', 'sexy', 'bikini', 'lingerie', 'dildo', 'masturbat', 'erotic',
    'intimate', 'private parts', 'nude photo', 'adult film'
  ];
  
  let score = 0;
  for (const indicator of strongIndicators) {
    if (lowerText.includes(indicator)) {
      score = Math.max(score, 0.8);
      break;
    }
  }
  
  if (score === 0) {
    for (const indicator of moderateIndicators) {
      if (lowerText.includes(indicator)) {
        score = Math.max(score, 0.5);
        break;
      }
    }
  }
  
  if (score > 0) {
    // Reduce score for common non-NSFW uses
    if ((lowerText.includes('hot ') || lowerText.includes('hot\n') || lowerText.includes('hot\t')) && 
        !(lowerText.includes('hot sex') || lowerText.includes('hot porn'))) {
      score *= 0.3;
    }
    
    // Enhance score for explicit phrases
    const explicitPhrases = [
      'sex with', 'sexual act', 'nude photo', 'naked body',
      'private parts exposed', 'explicit content'
    ];
    for (const phrase of explicitPhrases) {
      if (lowerText.includes(phrase)) {
        score = Math.max(score, 0.9);
        break;
      }
    }
  }
  
  return score;
}

function getRandomAura(): AuraColor {
  const colors: AuraColor[] = ["primary", "secondary", "tertiary", "error", "brand"];
  return colors[Math.floor(Math.random() * colors.length)];
}