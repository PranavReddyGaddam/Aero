// rewriter.js - AI module for text rewriting
// Implements Chrome's built-in Rewriter API (Gemini Nano)

// Cache rewriter instance for reuse
let rewriterInstance = null;
let currentConfig = null;

/**
 * Check if Rewriter API is available in the browser
 * @returns {Promise<string>} - 'readily', 'after-download', or 'unavailable'
 */
async function checkRewriterAvailability() {
  if (!('ai' in self && 'rewriter' in self.ai)) {
    console.log('Rewriter API not supported in this browser.');
    return 'unavailable';
  }
  
  try {
    const availability = await self.ai.rewriter.capabilities();
    console.log('Rewriter availability:', availability.available);
    return availability.available;
  } catch (error) {
    console.log('Error checking Rewriter availability:', error);
    return 'unavailable';
  }
}

/**
 * Create or retrieve cached Rewriter instance
 * @param {Object} options - Rewriter configuration options
 * @returns {Promise<Object>} - Rewriter instance
 */
async function getRewriterInstance(options = {}) {
  const configKey = JSON.stringify(options);
  
  // Return cached instance if config matches
  if (rewriterInstance && currentConfig === configKey) {
    console.log('Using cached Rewriter instance');
    return rewriterInstance;
  }
  
  // Destroy old instance if config changed
  if (rewriterInstance) {
    console.log('Destroying old Rewriter instance');
    rewriterInstance.destroy();
    rewriterInstance = null;
  }
  
  // Create new instance
  console.log('Creating new Rewriter instance with options:', options);
  const defaultOptions = {
    tone: options.tone || 'as-is',          // 'as-is' | 'more-formal' | 'more-casual'
    format: options.format || 'as-is',      // 'plain-text' | 'markdown' | 'as-is'
    length: options.length || 'as-is',      // 'shorter' | 'as-is' | 'longer'
    sharedContext: options.sharedContext || 'This is Aero, a Chrome AI assistant that helps rewrite text to improve clarity and tone.',
  };
  
  // Add optional language parameters if provided
  if (options.expectedInputLanguages) {
    defaultOptions.expectedInputLanguages = options.expectedInputLanguages;
  }
  if (options.expectedContextLanguages) {
    defaultOptions.expectedContextLanguages = options.expectedContextLanguages;
  }
  if (options.outputLanguage) {
    defaultOptions.outputLanguage = options.outputLanguage;
  }
  
  rewriterInstance = await self.ai.rewriter.create(defaultOptions);
  currentConfig = configKey;
  
  return rewriterInstance;
}

/**
 * Rewrites the provided text using Chrome's built-in Rewriter API
 * 
 * @param {string} text - The text to rewrite
 * @param {Object} options - Configuration options
 * @param {string} options.tone - Rewriting tone: 'as-is', 'more-formal', or 'more-casual' (default: 'as-is')
 * @param {string} options.format - Output format: 'plain-text', 'markdown', or 'as-is' (default: 'as-is')
 * @param {string} options.length - Output length: 'shorter', 'as-is', or 'longer' (default: 'as-is')
 * @param {string} options.context - Optional additional context for rewriting
 * @param {AbortSignal} options.signal - Optional abort signal for cancellation
 * @param {boolean} options.streaming - Use streaming mode (default: false)
 * @returns {Promise<string>} - The rewritten text
 */
export async function rewriteText(text, options = {}) {
  console.log('Rewriter: Processing text:', text);
  console.log('Rewriter: Options:', options);
  
  try {
    // Check availability
    const availability = await checkRewriterAvailability();
    
    if (availability === 'unavailable') {
      return `Rewriter API is not available in this browser.

Please ensure you're using:
- Chrome 127+ (Canary/Dev/Beta)
- Enable flags at chrome://flags:
  • #optimization-guide-on-device-model
  • #prompt-api-for-gemini-nano
- Restart Chrome after enabling flags`;
    }
    
    if (availability === 'after-download') {
      return `Rewriter API model is downloading...

The on-device AI model needs to be downloaded first.
This may take a few minutes depending on your connection.
Please try again in a moment.`;
    }
    
    // Create rewriter instance with user options
    const rewriter = await getRewriterInstance({
      tone: options.tone,
      format: options.format,
      length: options.length,
      sharedContext: options.sharedContext,
      expectedInputLanguages: options.expectedInputLanguages,
      expectedContextLanguages: options.expectedContextLanguages,
      outputLanguage: options.outputLanguage
    });
    
    // Prepare rewrite options
    const rewriteOptions = {};
    if (options.context) {
      rewriteOptions.context = options.context;
    }
    if (options.signal) {
      rewriteOptions.signal = options.signal;
    }
    
    // Use streaming mode if requested
    if (options.streaming) {
      return await rewriteTextStreaming(rewriter, text, rewriteOptions);
    }
    
    // Standard non-streaming mode
    console.log('Rewriter: Calling rewrite()');
    const result = await rewriter.rewrite(text, rewriteOptions);
    
    console.log('Rewriter: Rewriting complete');
    console.log('Rewriter: Finish reason:', result.finishReason);
    
    // Handle different finish reasons
    if (result.finishReason === 'length') {
      return result + '\n\n(Output was truncated due to length limit)';
    }
    
    if (result.finishReason === 'content_filter') {
      return 'Content rewriting was blocked by content filter.\nPlease try rephrasing your text.';
    }
    
    return result;
    
  } catch (error) {
    console.error('Rewriter API error:', error);
    
    // Handle abort errors gracefully
    if (error.name === 'AbortError') {
      return 'Rewriting was cancelled by user.';
    }
    
    // Return user-friendly error message
    return `Error rewriting text: ${error.message}

This might happen if:
- The API is still initializing
- The text is too complex
- Resource limits were exceeded

Please try again with simpler text.`;
  }
}

/**
 * Rewrites text using streaming mode for real-time updates
 * 
 * @param {Object} rewriter - Rewriter instance
 * @param {string} text - The text to rewrite
 * @param {Object} rewriteOptions - Rewrite options (context, signal)
 * @returns {Promise<string>} - The complete rewritten text
 */
async function rewriteTextStreaming(rewriter, text, rewriteOptions) {
  console.log('Rewriter: Using streaming mode');
  
  let accumulated = '';
  const stream = rewriter.rewriteStreaming(text, rewriteOptions);
  
  for await (const chunk of stream) {
    accumulated = chunk;
    console.log('Rewriter: Streamed chunk length:', chunk.length);
    
    // For streaming mode in extension context, we return the final result
    // In a real-time UI, you'd emit events or use callbacks here
  }
  
  console.log('Rewriter: Streaming complete');
  return accumulated;
}

/**
 * Convenience functions for common rewriting tasks
 */

/**
 * Make text more formal and professional
 * @param {string} text - The text to formalize
 * @param {string} context - Optional context
 * @returns {Promise<string>}
 */
export async function makeMoreFormal(text, context = '') {
  return rewriteText(text, {
    tone: 'more-formal',
    format: 'as-is',
    length: 'as-is',
    context: context || 'Make this text sound more professional and formal.'
  });
}

/**
 * Make text more casual and friendly
 * @param {string} text - The text to casualize
 * @param {string} context - Optional context
 * @returns {Promise<string>}
 */
export async function makeMoreCasual(text, context = '') {
  return rewriteText(text, {
    tone: 'more-casual',
    format: 'as-is',
    length: 'as-is',
    context: context || 'Make this text sound more casual and friendly.'
  });
}

/**
 * Make text shorter and more concise
 * @param {string} text - The text to shorten
 * @returns {Promise<string>}
 */
export async function makeShorter(text) {
  return rewriteText(text, {
    tone: 'as-is',
    format: 'as-is',
    length: 'shorter',
    context: 'Make this text more concise while keeping the key information.'
  });
}

/**
 * Make text longer and more detailed
 * @param {string} text - The text to expand
 * @returns {Promise<string>}
 */
export async function makeLonger(text) {
  return rewriteText(text, {
    tone: 'as-is',
    format: 'as-is',
    length: 'longer',
    context: 'Expand this text with more details and examples.'
  });
}

/**
 * Rewrite for better clarity and readability
 * @param {string} text - The text to improve
 * @returns {Promise<string>}
 */
export async function improveCLarity(text) {
  return rewriteText(text, {
    tone: 'as-is',
    format: 'as-is',
    length: 'as-is',
    context: 'Rewrite this to be clearer and more readable while maintaining the original meaning.'
  });
}

/**
 * Rewrite email to sound more polite and professional
 * @param {string} emailText - The email text
 * @returns {Promise<string>}
 */
export async function rewriteEmailPolite(emailText) {
  return rewriteText(emailText, {
    tone: 'more-formal',
    format: 'plain-text',
    length: 'as-is',
    context: 'Rewrite this email to sound polite, respectful, and professional.'
  });
}

/**
 * Rewrite customer feedback to be constructive
 * @param {string} feedback - The feedback text
 * @returns {Promise<string>}
 */
export async function rewriteFeedbackConstructive(feedback) {
  return rewriteText(feedback, {
    tone: 'more-formal',
    format: 'plain-text',
    length: 'as-is',
    context: 'Rewrite this feedback to be constructive, respectful, and solution-oriented.'
  });
}

/**
 * Clean up rewriter instance (call on extension unload)
 */
export function destroyRewriter() {
  if (rewriterInstance) {
    console.log('Destroying Rewriter instance');
    rewriterInstance.destroy();
    rewriterInstance = null;
    currentConfig = null;
  }
}

// Export availability check for external use
export { checkRewriterAvailability };

