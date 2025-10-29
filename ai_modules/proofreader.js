// proofreader.js - AI module for text proofreading
// Implements Chrome's built-in Proofreader API (Gemini Nano)

// Cache proofreader instance for reuse
let proofreaderInstance = null;
let currentConfig = null;

/**
 * Check if Proofreader API is available in the browser
 * @returns {Promise<string>} - 'readily', 'after-download', or 'unavailable'
 */
async function checkProofreaderAvailability() {
  if (!('ai' in self && 'languageModel' in self.ai)) {
    console.log('Proofreader API not supported in this browser.');
    return 'unavailable';
  }
  
  try {
    const availability = await self.ai.languageModel.capabilities();
    console.log('Proofreader (Language Model) availability:', availability.available);
    return availability.available;
  } catch (error) {
    console.log('Error checking Proofreader availability:', error);
    return 'unavailable';
  }
}

/**
 * Create or retrieve cached Proofreader instance
 * @param {Object} options - Proofreader configuration options
 * @returns {Promise<Object>} - Proofreader instance (Language Model)
 */
async function getProofreaderInstance(options = {}) {
  const configKey = JSON.stringify(options);
  
  // Return cached instance if config matches
  if (proofreaderInstance && currentConfig === configKey) {
    console.log('Using cached Proofreader instance');
    return proofreaderInstance;
  }
  
  // Destroy old instance if config changed
  if (proofreaderInstance) {
    console.log('Destroying old Proofreader instance');
    proofreaderInstance.destroy();
    proofreaderInstance = null;
  }
  
  // Create new instance using Language Model API
  console.log('Creating new Proofreader instance with options:', options);
  const defaultOptions = {
    systemPrompt: options.systemPrompt || 
      `You are a professional proofreader. Your task is to:
1. Fix spelling errors
2. Correct grammar mistakes
3. Fix punctuation errors
4. Improve sentence structure and clarity
5. Maintain the original meaning and tone
6. Return ONLY the corrected text without explanations or annotations.`,
  };
  
  // Add optional language parameters if provided
  if (options.expectedInputLanguages) {
    defaultOptions.expectedInputLanguages = options.expectedInputLanguages;
  }
  
  // Add download progress monitor if provided
  if (options.monitor) {
    defaultOptions.monitor = options.monitor;
  }
  
  proofreaderInstance = await self.ai.languageModel.create(defaultOptions);
  currentConfig = configKey;
  
  return proofreaderInstance;
}

/**
 * Proofreads the provided text using Chrome's built-in Language Model API
 * 
 * Note: Chrome doesn't have a dedicated Proofreader API yet, so we use
 * the Language Model API with a specialized proofreading prompt.
 * 
 * @param {string} text - The text to proofread
 * @param {Object} options - Configuration options
 * @param {Array<string>} options.expectedInputLanguages - Expected input languages (e.g., ['en'])
 * @param {Function} options.monitor - Optional monitor callback for download progress
 * @param {string} options.systemPrompt - Custom system prompt for proofreading
 * @param {boolean} options.returnCorrections - If true, attempt to identify corrections (default: false)
 * @param {AbortSignal} options.signal - Optional abort signal for cancellation
 * @returns {Promise<Object>} - Object with { corrected: string, corrections?: Array }
 */
export async function proofreadText(text, options = {}) {
  console.log('Proofreader: Processing text:', text);
  console.log('Proofreader: Options:', options);
  
  try {
    // Check availability
    const availability = await checkProofreaderAvailability();
    
    if (availability === 'unavailable') {
      return {
        corrected: text,
        error: `Proofreader API is not available in this browser.

Please ensure you're using:
- Chrome 127+ (Canary/Dev/Beta)
- Enable flags at chrome://flags:
  • #optimization-guide-on-device-model
  • #prompt-api-for-gemini-nano
- Restart Chrome after enabling flags`
      };
    }
    
    if (availability === 'after-download') {
      return {
        corrected: text,
        error: `Proofreader API model is downloading...

The on-device AI model needs to be downloaded first.
This may take a few minutes depending on your connection.
Please try again in a moment.`
      };
    }
    
    // Create proofreader instance (Language Model with proofreading prompt)
    const proofreader = await getProofreaderInstance({
      systemPrompt: options.systemPrompt,
      expectedInputLanguages: options.expectedInputLanguages || ['en'],
      monitor: options.monitor
    });
    
    // Create the proofreading prompt
    const prompt = `Proofread and correct the following text. Fix any spelling, grammar, punctuation, or clarity issues. Return ONLY the corrected text without explanations:

${text}`;
    
    // Call the language model
    console.log('Proofreader: Calling prompt()');
    const corrected = await proofreader.prompt(prompt, {
      signal: options.signal
    });
    
    console.log('Proofreader: Proofreading complete');
    
    // If requested, try to identify corrections (basic implementation)
    const result = {
      corrected: corrected.trim()
    };
    
    if (options.returnCorrections) {
      result.corrections = identifyCorrections(text, corrected);
    }
    
    return result;
    
  } catch (error) {
    console.error('Proofreader API error:', error);
    
    // Handle abort errors gracefully
    if (error.name === 'AbortError') {
      return {
        corrected: text,
        error: 'Proofreading was cancelled by user.'
      };
    }
    
    // Return user-friendly error message
    return {
      corrected: text,
      error: `Error proofreading text: ${error.message}

This might happen if:
- The API is still initializing
- The text is too complex
- Resource limits were exceeded

Please try again with simpler text.`
    };
  }
}

/**
 * Basic function to identify differences between original and corrected text
 * @param {string} original - Original text
 * @param {string} corrected - Corrected text
 * @returns {Array} - Array of correction objects
 */
function identifyCorrections(original, corrected) {
  const corrections = [];
  
  // Simple word-by-word comparison
  const originalWords = original.split(/\s+/);
  const correctedWords = corrected.split(/\s+/);
  
  let originalIndex = 0;
  let correctedIndex = 0;
  
  while (originalIndex < originalWords.length || correctedIndex < correctedWords.length) {
    const origWord = originalWords[originalIndex] || '';
    const corrWord = correctedWords[correctedIndex] || '';
    
    if (origWord !== corrWord) {
      corrections.push({
        type: 'modification',
        original: origWord,
        corrected: corrWord,
        position: originalIndex
      });
    }
    
    originalIndex++;
    correctedIndex++;
  }
  
  return corrections;
}

/**
 * Convenience functions for common proofreading tasks
 */

/**
 * Proofread and return only the corrected text (simple mode)
 * @param {string} text - The text to proofread
 * @returns {Promise<string>} - The corrected text
 */
export async function proofreadSimple(text) {
  const result = await proofreadText(text);
  return result.error || result.corrected;
}

/**
 * Proofread with detailed corrections
 * @param {string} text - The text to proofread
 * @returns {Promise<Object>} - Object with corrected text and corrections array
 */
export async function proofreadDetailed(text) {
  return await proofreadText(text, { returnCorrections: true });
}

/**
 * Proofread email text
 * @param {string} emailText - The email text to proofread
 * @returns {Promise<string>} - The corrected email text
 */
export async function proofreadEmail(emailText) {
  const result = await proofreadText(emailText, {
    systemPrompt: `You are a professional email proofreader. Fix spelling, grammar, and punctuation errors while maintaining a professional email tone. Return ONLY the corrected text.`
  });
  return result.error || result.corrected;
}

/**
 * Proofread academic or formal writing
 * @param {string} text - The academic text to proofread
 * @returns {Promise<string>} - The corrected text
 */
export async function proofreadAcademic(text) {
  const result = await proofreadText(text, {
    systemPrompt: `You are an academic proofreader. Fix errors while maintaining formal academic tone and style. Ensure proper citation format and academic language. Return ONLY the corrected text.`
  });
  return result.error || result.corrected;
}

/**
 * Proofread casual writing (social media, messages, etc.)
 * @param {string} text - The casual text to proofread
 * @returns {Promise<string>} - The corrected text
 */
export async function proofreadCasual(text) {
  const result = await proofreadText(text, {
    systemPrompt: `You are a casual writing proofreader. Fix obvious spelling and grammar errors but maintain the casual, friendly tone. Don't make it too formal. Return ONLY the corrected text.`
  });
  return result.error || result.corrected;
}

/**
 * Proofread with download progress monitoring
 * @param {string} text - The text to proofread
 * @param {Function} progressCallback - Callback for progress updates
 * @returns {Promise<string>} - The corrected text
 */
export async function proofreadWithProgress(text, progressCallback) {
  const result = await proofreadText(text, {
    monitor: (m) => {
      m.addEventListener('downloadprogress', (e) => {
        const percent = Math.round(e.loaded * 100);
        console.log(`Proofreader: Model download progress: ${percent}%`);
        if (progressCallback) {
          progressCallback(percent);
        }
      });
    }
  });
  return result.error || result.corrected;
}

/**
 * Fix only spelling errors (focused proofreading)
 * @param {string} text - The text to check
 * @returns {Promise<string>} - Text with spelling corrections
 */
export async function fixSpelling(text) {
  const result = await proofreadText(text, {
    systemPrompt: `You are a spell checker. Fix ONLY spelling errors. Do not change grammar, punctuation, or sentence structure. Return ONLY the corrected text.`
  });
  return result.error || result.corrected;
}

/**
 * Fix only grammar errors (focused proofreading)
 * @param {string} text - The text to check
 * @returns {Promise<string>} - Text with grammar corrections
 */
export async function fixGrammar(text) {
  const result = await proofreadText(text, {
    systemPrompt: `You are a grammar checker. Fix ONLY grammar errors like subject-verb agreement, tense consistency, and proper word usage. Do not change spelling or style. Return ONLY the corrected text.`
  });
  return result.error || result.corrected;
}

/**
 * Fix only punctuation errors (focused proofreading)
 * @param {string} text - The text to check
 * @returns {Promise<string>} - Text with punctuation corrections
 */
export async function fixPunctuation(text) {
  const result = await proofreadText(text, {
    systemPrompt: `You are a punctuation expert. Fix ONLY punctuation errors like missing commas, incorrect periods, quote marks, etc. Do not change anything else. Return ONLY the corrected text.`
  });
  return result.error || result.corrected;
}

/**
 * Clean up proofreader instance (call on extension unload)
 */
export function destroyProofreader() {
  if (proofreaderInstance) {
    console.log('Destroying Proofreader instance');
    proofreaderInstance.destroy();
    proofreaderInstance = null;
    currentConfig = null;
  }
}

// Export availability check for external use
export { checkProofreaderAvailability };

