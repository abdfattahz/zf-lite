import intentMappings from '../config/intent-mappings.json' with { type: 'json' };

export interface MappingResult {
  intent: string;
  suggested_app: string | null;
  app_icon: string;
  app_color: string;
  default_copy: { en: string; bm: string };
}

export function mapIntent(keywords: string[]): MappingResult {
  const normalizedKeywords = keywords.map(k => k.toLowerCase());

  for (const mapping of intentMappings.intents) {
    const hasMatch = mapping.keywords.some(keyword =>
      normalizedKeywords.some(k => k.includes(keyword.toLowerCase()) || keyword.toLowerCase().includes(k))
    );

    if (hasMatch) {
      return {
        intent: mapping.intent,
        suggested_app: mapping.suggested_app,
        app_icon: mapping.app_icon,
        app_color: mapping.app_color,
        default_copy: mapping.default_copy,
      };
    }
  }

  return {
    intent: intentMappings.fallback.intent,
    suggested_app: intentMappings.fallback.suggested_app,
    app_icon: 'help',
    app_color: '#9E9E9E',
    default_copy: intentMappings.fallback.default_copy,
  };
}
