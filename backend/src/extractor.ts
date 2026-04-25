import { ComprehendClient, DetectKeyPhrasesCommand } from '@aws-sdk/client-comprehend';
import intentMappings from '../config/intent-mappings.json' with { type: 'json' };

const comprehendClient = new ComprehendClient({
  region: process.env.AWS_REGION || 'ap-southeast-1',
});

export interface ExtractionResult {
  regexKeywords: string[];
  comprehendPhrases: string[];
  allKeywords: string[];
}

export function extractKeywordsRegex(text: string): string[] {
  const normalizedText = text.toLowerCase();
  const matched: string[] = [];

  for (const mapping of intentMappings.intents) {
    for (const keyword of mapping.keywords) {
      if (normalizedText.includes(keyword.toLowerCase())) {
        matched.push(keyword.toLowerCase());
      }
    }
  }

  return [...new Set(matched)];
}

export async function extractKeywordsComprehend(text: string): Promise<string[]> {
  try {
    const command = new DetectKeyPhrasesCommand({
      Text: text,
      LanguageCode: 'en',
    });
    const response = await comprehendClient.send(command);
    return (response.KeyPhrases || [])
      .filter(phrase => (phrase.Score ?? 0) > 0.7)
      .map(phrase => phrase.Text?.toLowerCase() ?? '')
      .filter(Boolean);
  } catch (error) {
    console.error('Comprehend extraction failed, using regex only:', error);
    return [];
  }
}

export async function extractKeywords(text: string): Promise<ExtractionResult> {
  const regexKeywords = extractKeywordsRegex(text);
  const comprehendPhrases = await extractKeywordsComprehend(text);
  const allKeywords = [...new Set([...regexKeywords, ...comprehendPhrases])];

  return { regexKeywords, comprehendPhrases, allKeywords };
}
