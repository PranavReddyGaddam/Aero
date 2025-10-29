// writer.js - AI module for content generation/writing
// Implements Chrome's built-in Writer API (Gemini Nano)

// Cache writer instance for reuse
let writerInstance = null;
let currentConfig = null;

/**
 * Check if Writer API is available in the browser
 * @returns {Promise<string>} - 'readily', 'after-download', or 'unavailable'
 */
async function checkWriterAvailability() {
  if (!('ai' in self && 'writer' in self.ai)) {
    console.log('Writer API not supported in this browser.');
    return 'unavailable';
  }
  
  try {
    const availability = await self.ai.writer.capabilities();
    console.log('Writer availability:', availability.available);
    return availability.available;
  } catch (error) {
    console.log('Error checking Writer availability:', error);
    return 'unavailable';
  }
}

/**
 * Create or retrieve cached Writer instance
 * @param {Object} options - Writer configuration options
 * @returns {Promise<Object>} - Writer instance
 */
async function getWriterInstance(options = {}) {
  const configKey = JSON.stringify(options);
  
  // Return cached instance if config matches
  if (writerInstance && currentConfig === configKey) {
    console.log('Using cached Writer instance');
    return writerInstance;
  }
  
  // Destroy old instance if config changed
  if (writerInstance) {
    console.log('Destroying old Writer instance');
    writerInstance.destroy();
    writerInstance = null;
  }
  
  // Create new instance
  console.log('Creating new Writer instance with options:', options);
  const defaultOptions = {
    tone: options.tone || 'neutral',        // 'neutral' | 'formal' | 'casual'
    format: options.format || 'plain-text', // 'plain-text' | 'markdown'
    length: options.length || 'medium',     // 'short' | 'medium' | 'long'
    sharedContext: options.sharedContext || 'This is Aero, a Chrome AI assistant that helps with writing tasks.',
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
  
  writerInstance = await self.ai.writer.create(defaultOptions);
  currentConfig = configKey;
  
  return writerInstance;
}

/**
 * Generates new content based on a prompt using Chrome's built-in Writer API
 * 
 * @param {string} prompt - The writing prompt or instruction
 * @param {Object} options - Configuration options
 * @param {string} options.tone - Writing tone: 'neutral', 'formal', or 'casual' (default: 'neutral')
 * @param {string} options.format - Output format: 'plain-text' or 'markdown' (default: 'plain-text')
 * @param {string} options.length - Output length: 'short', 'medium', or 'long' (default: 'medium')
 * @param {string} options.context - Optional additional context for the generation
 * @param {AbortSignal} options.signal - Optional abort signal for cancellation
 * @param {boolean} options.streaming - Use streaming mode (default: false)
 * @returns {Promise<string>} - The generated text
 */
export async function writeText(prompt, options = {}) {
  console.log('Writer: Generating content for prompt:', prompt);
  console.log('Writer: Options:', options);
  
  try {
    // Check availability
    const availability = await checkWriterAvailability();
    
    if (availability === 'unavailable') {
      return `Writer API is not available in this browser.

Please ensure you're using:
- Chrome 127+ (Canary/Dev/Beta)
- Enable flags at chrome://flags:
  • #optimization-guide-on-device-model
  • #prompt-api-for-gemini-nano
- Restart Chrome after enabling flags`;
    }
    
    if (availability === 'after-download') {
      return `Writer API model is downloading...

The on-device AI model needs to be downloaded first.
This may take a few minutes depending on your connection.
Please try again in a moment.`;
    }
    
    // Create writer instance with user options
    const writer = await getWriterInstance({
      tone: options.tone,
      format: options.format,
      length: options.length,
      sharedContext: options.sharedContext,
      expectedInputLanguages: options.expectedInputLanguages,
      expectedContextLanguages: options.expectedContextLanguages,
      outputLanguage: options.outputLanguage
    });
    
    // Prepare write options
    const writeOptions = {};
    if (options.context) {
      writeOptions.context = options.context;
    }
    if (options.signal) {
      writeOptions.signal = options.signal;
    }
    
    // Use streaming mode if requested
    if (options.streaming) {
      return await writeTextStreaming(writer, prompt, writeOptions);
    }
    
    // Standard non-streaming mode
    console.log('Writer: Calling write() with prompt');
    const result = await writer.write(prompt, writeOptions);
    
    console.log('Writer: Generation complete');
    console.log('Writer: Finish reason:', result.finishReason);
    
    // Handle different finish reasons
    if (result.finishReason === 'length') {
      return result + '\n\n(Output was truncated due to length limit)';
    }
    
    if (result.finishReason === 'content_filter') {
      return 'Content generation was blocked by content filter.\nPlease try rephrasing your request.';
    }
    
    return result;
    
  } catch (error) {
    console.error('Writer API error:', error);
    
    // Handle abort errors gracefully
    if (error.name === 'AbortError') {
      return 'Generation was cancelled by user.';
    }
    
    // Return user-friendly error message
    return `Error generating content: ${error.message}

This might happen if:
- The API is still initializing
- The prompt is too complex
- Resource limits were exceeded

Please try again with a simpler prompt.`;
  }
}

/**
 * Generates content using streaming mode for real-time updates
 * 
 * @param {Object} writer - Writer instance
 * @param {string} prompt - The writing prompt
 * @param {Object} writeOptions - Write options (context, signal)
 * @returns {Promise<string>} - The complete generated text
 */
async function writeTextStreaming(writer, prompt, writeOptions) {
  console.log('Writer: Using streaming mode');
  
  let accumulated = '';
  const stream = writer.writeStreaming(prompt, writeOptions);
  
  for await (const chunk of stream) {
    accumulated = chunk;
    console.log('Writer: Streamed chunk length:', chunk.length);
    
    // For streaming mode in extension context, we return the final result
    // In a real-time UI, you'd emit events or use callbacks here
  }
  
  console.log('Writer: Streaming complete');
  return accumulated;
}

/**
 * Convenience function for specific writing tasks
 */

/**
 * Generate an email
 * @param {string} prompt - Email description or context
 * @param {string} tone - 'formal' or 'casual'
 * @returns {Promise<string>}
 */
export async function writeEmail(prompt, tone = 'formal') {
  return writeText(prompt, {
    tone: tone,
    format: 'plain-text',
    length: 'medium',
    context: 'Write a professional email based on this request.'
  });
}

/**
 * Generate an article or blog post
 * @param {string} prompt - Article topic or outline
 * @returns {Promise<string>}
 */
export async function writeArticle(prompt) {
  return writeText(prompt, {
    tone: 'neutral',
    format: 'markdown',
    length: 'long',
    context: 'Write a well-structured article with clear sections.'
  });
}

/**
 * Generate social media content
 * @param {string} prompt - Post idea or topic
 * @returns {Promise<string>}
 */
export async function writeSocialPost(prompt) {
  return writeText(prompt, {
    tone: 'casual',
    format: 'plain-text',
    length: 'short',
    context: 'Write engaging social media content that is concise and impactful.'
  });
}

/**
 * Expand or elaborate on existing text
 * @param {string} text - Text to expand
 * @returns {Promise<string>}
 */
export async function expandText(text) {
  return writeText(`Expand and elaborate on this: ${text}`, {
    tone: 'neutral',
    format: 'plain-text',
    length: 'medium',
    context: 'Expand the given text with more details and examples.'
  });
}

/**
 * Clean up writer instance (call on extension unload)
 */
export function destroyWriter() {
  if (writerInstance) {
    console.log('Destroying Writer instance');
    writerInstance.destroy();
    writerInstance = null;
    currentConfig = null;
  }
}

// Export availability check for external use
export { checkWriterAvailability };

