// translator.js - AI module for text translation
// Implements Chrome's built-in Translator API (Gemini Nano)

// Cache translator instances by language pair
const translatorCache = new Map();

/**
 * Check if Translator API is available for a language pair
 * @param {string} sourceLanguage - Source language code (e.g., 'en', 'es')
 * @param {string} targetLanguage - Target language code (e.g., 'fr', 'de')
 * @returns {Promise<string>} - 'readily', 'after-download', or 'unavailable'
 */
async function checkTranslatorAvailability(sourceLanguage, targetLanguage) {
  if (!('ai' in self && 'translator' in self.ai)) {
    console.log('Translator API not supported in this browser.');
    return 'unavailable';
  }
  
  try {
    const availability = await self.ai.translator.capabilities({
      sourceLanguage,
      targetLanguage
    });
    console.log(`Translator availability (${sourceLanguage} → ${targetLanguage}):`, availability.available);
    return availability.available;
  } catch (error) {
    console.log('Error checking Translator availability:', error);
    return 'unavailable';
  }
}

/**
 * Create or retrieve cached Translator instance for a language pair
 * @param {string} sourceLanguage - Source language code
 * @param {string} targetLanguage - Target language code
 * @param {Object} options - Additional options (monitor, signal)
 * @returns {Promise<Object>} - Translator instance
 */
async function getTranslatorInstance(sourceLanguage, targetLanguage, options = {}) {
  const cacheKey = `${sourceLanguage}-${targetLanguage}`;
  
  // Return cached instance if exists and no special options
  if (translatorCache.has(cacheKey) && !options.signal) {
    console.log(`Using cached Translator instance for ${sourceLanguage} → ${targetLanguage}`);
    return translatorCache.get(cacheKey);
  }
  
  // Create new instance
  console.log(`Creating new Translator instance for ${sourceLanguage} → ${targetLanguage}`);
  const createOptions = {
    sourceLanguage,
    targetLanguage
  };
  
  // Add optional monitor for download progress
  if (options.monitor) {
    createOptions.monitor = options.monitor;
  }
  
  // Add abort signal if provided
  if (options.signal) {
    createOptions.signal = options.signal;
  }
  
  const translator = await self.ai.translator.create(createOptions);
  
  // Cache the instance (unless using abort signal, as those are typically one-off)
  if (!options.signal) {
    translatorCache.set(cacheKey, translator);
  }
  
  return translator;
}

/**
 * Translates text using Chrome's built-in Translator API
 * 
 * @param {string} text - The text to translate
 * @param {Object} options - Configuration options
 * @param {string} options.sourceLanguage - Source language code (e.g., 'en', 'es', 'fr') - REQUIRED
 * @param {string} options.targetLanguage - Target language code (e.g., 'en', 'es', 'fr') - REQUIRED
 * @param {Function} options.monitor - Optional monitor callback for download progress
 * @param {AbortSignal} options.signal - Optional abort signal for cancellation
 * @param {boolean} options.streaming - Use streaming mode (default: false)
 * @returns {Promise<string>} - The translated text
 */
export async function translateText(text, options = {}) {
  console.log('Translator: Processing text:', text);
  console.log('Translator: Options:', options);
  
  // Validate required parameters
  if (!options.sourceLanguage || !options.targetLanguage) {
    return `Both sourceLanguage and targetLanguage are required.

Example usage:
translateText("Hello world", {
  sourceLanguage: 'en',
  targetLanguage: 'es'
})`;
  }
  
  try {
    // Check availability for this language pair
    const availability = await checkTranslatorAvailability(
      options.sourceLanguage,
      options.targetLanguage
    );
    
    if (availability === 'unavailable') {
      return `Translator API is not available for ${options.sourceLanguage} → ${options.targetLanguage}

This language pair may not be supported yet.
Please ensure you're using:
- Chrome 127+ (Canary/Dev/Beta)
- Enable flags at chrome://flags:
  • #optimization-guide-on-device-model
  • #translation-api
- Restart Chrome after enabling flags`;
    }
    
    if (availability === 'after-download') {
      return `Translation model is downloading for ${options.sourceLanguage} → ${options.targetLanguage}...

The on-device translation model needs to be downloaded first.
This may take a few minutes depending on your connection.
Please try again in a moment.`;
    }
    
    // Create translator instance for this language pair
    const translator = await getTranslatorInstance(
      options.sourceLanguage,
      options.targetLanguage,
      {
        monitor: options.monitor,
        signal: options.signal
      }
    );
    
    // Use streaming mode if requested
    if (options.streaming) {
      return await translateTextStreaming(translator, text);
    }
    
    // Standard non-streaming mode
    console.log('Translator: Calling translate()');
    const translated = await translator.translate(text);
    
    console.log('Translator: Translation complete');
    
    return translated;
    
  } catch (error) {
    console.error('Translator API error:', error);
    
    // Handle abort errors gracefully
    if (error.name === 'AbortError') {
      return 'Translation was cancelled by user.';
    }
    
    // Handle not supported errors
    if (error.name === 'NotSupportedError') {
      return `The language pair ${options.sourceLanguage} → ${options.targetLanguage} is not supported.`;
    }
    
    // Return user-friendly error message
    return `Error translating text: ${error.message}

This might happen if:
- The API is still initializing
- The text is too long
- The language pair is not supported

Please try again.`;
  }
}

/**
 * Translates text using streaming mode for real-time updates
 * @param {Object} translator - Translator instance
 * @param {string} text - The text to translate
 * @returns {Promise<string>} - The complete translated text
 */
async function translateTextStreaming(translator, text) {
  console.log('Translator: Using streaming mode');
  
  let accumulated = '';
  const stream = translator.translateStreaming(text);
  
  for await (const chunk of stream) {
    accumulated += chunk;
    console.log('Translator: Streamed chunk:', chunk);
    
    // For streaming mode in extension context, we return the final result
    // In a real-time UI, you'd emit events or use callbacks here
  }
  
  console.log('Translator: Streaming complete');
  return accumulated;
}

/**
 * Convenience functions for common language translations
 */

/**
 * Translate to Spanish
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toSpanish(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'es'
  });
}

/**
 * Translate to French
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toFrench(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'fr'
  });
}

/**
 * Translate to German
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toGerman(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'de'
  });
}

/**
 * Translate to English
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (e.g., 'es', 'fr', 'de')
 * @returns {Promise<string>}
 */
export async function toEnglish(text, sourceLanguage) {
  if (!sourceLanguage) {
    return 'Please specify the source language (e.g., "es", "fr", "de")';
  }
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'en'
  });
}

/**
 * Translate to Italian
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toItalian(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'it'
  });
}

/**
 * Translate to Portuguese
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toPortuguese(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'pt'
  });
}

/**
 * Translate to Japanese
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toJapanese(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'ja'
  });
}

/**
 * Translate to Chinese (Simplified)
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toChinese(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'zh'
  });
}

/**
 * Translate to Korean
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toKorean(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'ko'
  });
}

/**
 * Translate to Russian
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language (default: 'en')
 * @returns {Promise<string>}
 */
export async function toRussian(text, sourceLanguage = 'en') {
  return translateText(text, {
    sourceLanguage,
    targetLanguage: 'ru'
  });
}

/**
 * Translate with download progress monitoring
 * @param {string} text - Text to translate
 * @param {string} sourceLanguage - Source language code
 * @param {string} targetLanguage - Target language code
 * @param {Function} progressCallback - Callback for progress updates (percent)
 * @returns {Promise<string>}
 */
export async function translateWithProgress(text, sourceLanguage, targetLanguage, progressCallback) {
  return translateText(text, {
    sourceLanguage,
    targetLanguage,
    monitor: (m) => {
      m.addEventListener('downloadprogress', (e) => {
        const percent = Math.round(e.loaded * 100);
        console.log(`Translator: Model download progress: ${percent}%`);
        if (progressCallback) {
          progressCallback(percent);
        }
      });
    }
  });
}

/**
 * Batch translate multiple texts (sequential processing)
 * Note: Translations are processed sequentially, not in parallel
 * @param {Array<string>} texts - Array of texts to translate
 * @param {string} sourceLanguage - Source language code
 * @param {string} targetLanguage - Target language code
 * @returns {Promise<Array<string>>} - Array of translated texts
 */
export async function batchTranslate(texts, sourceLanguage, targetLanguage) {
  console.log(`Translator: Batch translating ${texts.length} texts`);
  
  const results = [];
  for (const text of texts) {
    const translated = await translateText(text, {
      sourceLanguage,
      targetLanguage
    });
    results.push(translated);
  }
  
  return results;
}

/**
 * Get list of cached language pairs
 * @returns {Array<string>} - Array of language pairs (e.g., ['en-es', 'fr-de'])
 */
export function getCachedLanguagePairs() {
  return Array.from(translatorCache.keys());
}

/**
 * Clear translator cache for a specific language pair
 * @param {string} sourceLanguage - Source language code
 * @param {string} targetLanguage - Target language code
 */
export function clearTranslatorCache(sourceLanguage, targetLanguage) {
  const cacheKey = `${sourceLanguage}-${targetLanguage}`;
  if (translatorCache.has(cacheKey)) {
    console.log(`Clearing translator cache for ${cacheKey}`);
    const translator = translatorCache.get(cacheKey);
    if (translator && translator.destroy) {
      translator.destroy();
    }
    translatorCache.delete(cacheKey);
  }
}

/**
 * Clear all translator instances (call on extension unload)
 */
export function destroyAllTranslators() {
  console.log('Destroying all Translator instances');
  for (const [key, translator] of translatorCache.entries()) {
    if (translator && translator.destroy) {
      translator.destroy();
    }
  }
  translatorCache.clear();
}

// Export availability check for external use
export { checkTranslatorAvailability };

