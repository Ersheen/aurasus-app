import { GoogleGenerativeAI } from "@google/generative-ai";
import type { AuraColor } from "@/src/components/StoryCard";

// Initialize the Gemini API client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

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

    // Map to valid AuraColor, fallback to random if the AI hallucinates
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

function getRandomAura(): AuraColor {
  const colors: AuraColor[] = ["primary", "secondary", "tertiary", "error", "brand"];
  return colors[Math.floor(Math.random() * colors.length)];
}
