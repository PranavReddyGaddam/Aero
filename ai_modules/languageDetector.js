// languageDetector.js - AI module for language detection
// Implements Chrome's built-in Language Detector API (Gemini Nano)

// Cache detector instance for reuse
let detectorInstance = null;

/**
 * Check if Language Detector API is available in the browser
 * @param {Array<string>} expectedInputLanguages - Optional expected languages
 * @returns {Promise<string>} - 'readily', 'after-download', or 'unavailable'
 */
async function checkDetectorAvailability(expectedInputLanguages = []) {
  if (!('ai' in self && 'languageDetector' in self.ai)) {
    console.log('Language Detector API not supported in this browser.');
    return 'unavailable';
  }
  
  try {
    const availability = await self.ai.languageDetector.capabilities({
      expectedInputLanguages
    });
    console.log('Language Detector availability:', availability.available);
    return availability.available;
  } catch (error) {
    console.log('Error checking Language Detector availability:', error);
    return 'unavailable';
  }
}

/**
 * Create or retrieve cached Language Detector instance
 * @param {Object} options - Detector configuration options
 * @returns {Promise<Object>} - Language Detector instance
 */
async function getDetectorInstance(options = {}) {
  // Return cached instance if exists and no special options
  if (detectorInstance && !options.signal && !options.monitor) {
    console.log('Using cached Language Detector instance');
    return detectorInstance;
  }
  
  // Destroy old instance if it exists
  if (detectorInstance && (options.signal || options.monitor)) {
    console.log('Destroying old Language Detector instance for new options');
    if (detectorInstance.destroy) {
      detectorInstance.destroy();
    }
    detectorInstance = null;
  }
  
  // Create new instance
  console.log('Creating new Language Detector instance');
  const createOptions = {};
  
  // Add optional monitor for download progress
  if (options.monitor) {
    createOptions.monitor = options.monitor;
  }
  
  // Add abort signal if provided
  if (options.signal) {
    createOptions.signal = options.signal;
  }
  
  detectorInstance = await self.ai.languageDetector.create(createOptions);
  
  return detectorInstance;
}

/**
 * Detects the language of the provided text using Chrome's built-in Language Detector API
 * 
 * @param {string} text - The text to detect language for
 * @param {Object} options - Configuration options
 * @param {Array<string>} options.expectedInputLanguages - Optional list of expected language codes
 * @param {Function} options.monitor - Optional monitor callback for download progress
 * @param {AbortSignal} options.signal - Optional abort signal for cancellation
 * @param {number} options.minConfidence - Minimum confidence threshold (0-1, default: 0.5)
 * @param {number} options.maxResults - Maximum number of results to return (default: 3)
 * @returns {Promise<Array>} - Array of { detectedLanguage: string, confidence: number }
 */
export async function detectLanguage(text, options = {}) {
  console.log('Language Detector: Processing text:', text);
  console.log('Language Detector: Options:', options);
  
  // Validate input
  if (!text || text.trim().length === 0) {
    return {
      results: [],
      error: 'Please provide text to detect language.'
    };
  }
  
  // Warn about short text
  if (text.trim().length < 10) {
    console.warn('Language Detector: Short text may give low-accuracy results');
  }
  
  try {
    // Check availability
    const availability = await checkDetectorAvailability(options.expectedInputLanguages);
    
    if (availability === 'unavailable') {
      return {
        results: [],
        error: `Language Detector API is not available in this browser.

Please ensure you're using:
- Chrome 127+ (Canary/Dev/Beta)
- Enable flags at chrome://flags:
  • #optimization-guide-on-device-model
  • #language-detection-api
- Restart Chrome after enabling flags`
      };
    }
    
    if (availability === 'after-download') {
      return {
        results: [],
        error: `Language Detector model is downloading...

The on-device language detection model needs to be downloaded first.
This may take a few minutes depending on your connection.
Please try again in a moment.`
      };
    }
    
    // Create detector instance
    const detector = await getDetectorInstance({
      monitor: options.monitor,
      signal: options.signal
    });
    
    // Detect language
    console.log('Language Detector: Calling detect()');
    const results = await detector.detect(text, {
      signal: options.signal
    });
    
    console.log('Language Detector: Detection complete');
    console.log('Language Detector: Results:', results);
    
    // Filter by confidence threshold if specified
    const minConfidence = options.minConfidence || 0;
    const maxResults = options.maxResults || results.length;
    
    const filteredResults = results
      .filter(r => r.confidence >= minConfidence)
      .slice(0, maxResults);
    
    return {
      results: filteredResults,
      topLanguage: filteredResults.length > 0 ? filteredResults[0].detectedLanguage : null,
      topConfidence: filteredResults.length > 0 ? filteredResults[0].confidence : 0
    };
    
  } catch (error) {
    console.error('Language Detector API error:', error);
    
    // Handle abort errors gracefully
    if (error.name === 'AbortError') {
      return {
        results: [],
        error: 'Language detection was cancelled by user.'
      };
    }
    
    // Return user-friendly error message
    return {
      results: [],
      error: `Error detecting language: ${error.message}

This might happen if:
- The API is still initializing
- The text is too short or unclear
- Resource limits were exceeded

Please try again with longer, clearer text.`
    };
  }
}

/**
 * Convenience functions for common language detection tasks
 */

/**
 * Get only the most likely language (simple mode)
 * @param {string} text - The text to detect language for
 * @returns {Promise<Object>} - { language: string, confidence: number, error?: string }
 */
export async function detectTopLanguage(text) {
  const result = await detectLanguage(text, { maxResults: 1 });
  
  if (result.error) {
    return { language: null, confidence: 0, error: result.error };
  }
  
  return {
    language: result.topLanguage,
    confidence: result.topConfidence
  };
}

/**
 * Get all likely languages (full results)
 * @param {string} text - The text to detect language for
 * @returns {Promise<Array>} - Array of { detectedLanguage, confidence }
 */
export async function detectAllLanguages(text) {
  const result = await detectLanguage(text);
  return result.results || [];
}

/**
 * Detect language with confidence threshold
 * @param {string} text - The text to detect language for
 * @param {number} minConfidence - Minimum confidence (0-1, default: 0.7)
 * @returns {Promise<Object>} - { language: string, confidence: number } or null
 */
export async function detectLanguageConfident(text, minConfidence = 0.7) {
  const result = await detectLanguage(text, { minConfidence });
  
  if (result.error || result.results.length === 0) {
    return null;
  }
  
  return {
    language: result.topLanguage,
    confidence: result.topConfidence
  };
}

/**
 * Detect if text is in a specific language
 * @param {string} text - The text to check
 * @param {string} expectedLanguage - Language code to check (e.g., 'en', 'es')
 * @param {number} minConfidence - Minimum confidence (default: 0.6)
 * @returns {Promise<boolean>} - True if text is detected as the expected language
 */
export async function isLanguage(text, expectedLanguage, minConfidence = 0.6) {
  const result = await detectTopLanguage(text);
  
  if (result.error || !result.language) {
    return false;
  }
  
  return result.language === expectedLanguage && result.confidence >= minConfidence;
}

/**
 * Detect language with progress monitoring
 * @param {string} text - The text to detect language for
 * @param {Function} progressCallback - Callback for progress updates (percent)
 * @returns {Promise<Object>} - Detection results
 */
export async function detectLanguageWithProgress(text, progressCallback) {
  return detectLanguage(text, {
    monitor: (m) => {
      m.addEventListener('downloadprogress', (e) => {
        const percent = Math.round(e.loaded * 100);
        console.log(`Language Detector: Model download progress: ${percent}%`);
        if (progressCallback) {
          progressCallback(percent);
        }
      });
    }
  });
}

/**
 * Detect languages for multiple texts (batch detection)
 * @param {Array<string>} texts - Array of texts to detect languages for
 * @returns {Promise<Array>} - Array of detection results
 */
export async function batchDetectLanguages(texts) {
  console.log(`Language Detector: Batch detecting ${texts.length} texts`);
  
  const results = [];
  for (const text of texts) {
    const result = await detectTopLanguage(text);
    results.push(result);
  }
  
  return results;
}

/**
 * Get language name from language code
 * @param {string} languageCode - ISO 639-1 language code (e.g., 'en', 'es')
 * @returns {string} - Language name (e.g., 'English', 'Spanish')
 */
export function getLanguageName(languageCode) {
  const languageNames = {
    'en': 'English',
    'es': 'Spanish',
    'fr': 'French',
    'de': 'German',
    'it': 'Italian',
    'pt': 'Portuguese',
    'ru': 'Russian',
    'ja': 'Japanese',
    'ko': 'Korean',
    'zh': 'Chinese',
    'ar': 'Arabic',
    'hi': 'Hindi',
    'nl': 'Dutch',
    'pl': 'Polish',
    'tr': 'Turkish',
    'sv': 'Swedish',
    'da': 'Danish',
    'no': 'Norwegian',
    'fi': 'Finnish',
    'cs': 'Czech',
    'el': 'Greek',
    'he': 'Hebrew',
    'th': 'Thai',
    'vi': 'Vietnamese',
    'id': 'Indonesian',
    'ms': 'Malay',
    'uk': 'Ukrainian',
    'ro': 'Romanian',
    'hu': 'Hungarian',
    'sk': 'Slovak',
    'bg': 'Bulgarian',
    'hr': 'Croatian',
    'sr': 'Serbian',
    'ca': 'Catalan',
    'lt': 'Lithuanian',
    'lv': 'Latvian',
    'et': 'Estonian',
    'sl': 'Slovenian',
    'fa': 'Persian'
  };
  
  return languageNames[languageCode] || languageCode.toUpperCase();
}

/**
 * Format detection results for display
 * @param {Array} results - Detection results array
 * @returns {string} - Formatted string
 */
export function formatDetectionResults(results) {
  if (!results || results.length === 0) {
    return 'No languages detected';
  }
  
  return results
    .map(r => `${getLanguageName(r.detectedLanguage)}: ${(r.confidence * 100).toFixed(2)}%`)
    .join('\n');
}

/**
 * Detect language and suggest translation
 * This is useful for integration with the Translator API
 * @param {string} text - The text to analyze
 * @param {string} targetLanguage - Target language to translate to (e.g., 'en')
 * @param {number} minConfidence - Minimum confidence (default: 0.6)
 * @returns {Promise<Object>} - { shouldTranslate: boolean, sourceLanguage: string, confidence: number }
 */
export async function detectForTranslation(text, targetLanguage, minConfidence = 0.6) {
  const result = await detectTopLanguage(text);
  
  if (result.error || !result.language) {
    return {
      shouldTranslate: false,
      sourceLanguage: null,
      confidence: 0,
      reason: result.error || 'Could not detect language'
    };
  }
  
  // If detected language matches target, no translation needed
  if (result.language === targetLanguage) {
    return {
      shouldTranslate: false,
      sourceLanguage: result.language,
      confidence: result.confidence,
      reason: 'Text is already in target language'
    };
  }
  
  // If confidence is too low, don't translate
  if (result.confidence < minConfidence) {
    return {
      shouldTranslate: false,
      sourceLanguage: result.language,
      confidence: result.confidence,
      reason: 'Low confidence in language detection'
    };
  }
  
  // Translation recommended
  return {
    shouldTranslate: true,
    sourceLanguage: result.language,
    confidence: result.confidence,
    reason: 'Translation recommended'
  };
}

/**
 * Clean up detector instance (call on extension unload)
 */
export function destroyLanguageDetector() {
  if (detectorInstance) {
    console.log('Destroying Language Detector instance');
    if (detectorInstance.destroy) {
      detectorInstance.destroy();
    }
    detectorInstance = null;
  }
}

// Export availability check for external use
export { checkDetectorAvailability };


