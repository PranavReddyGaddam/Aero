// summarizer.js - AI module for text summarization
// Implements Chrome's built-in Summarizer API (Gemini Nano)

// Cache summarizer instance for reuse
let summarizerInstance = null;
let currentConfig = null;

/**
 * Check if Summarizer API is available in the browser
 * @param {Object} options - Options to check availability with
 * @returns {Promise<string>} - 'readily', 'after-download', or 'unavailable'
 */
async function checkSummarizerAvailability(options = {}) {
  if (!('ai' in self && 'summarizer' in self.ai)) {
    console.log('Summarizer API not supported in this browser.');
    return 'unavailable';
  }
  
  try {
    const availability = await self.ai.summarizer.capabilities(options);
    console.log('Summarizer availability:', availability.available);
    return availability.available;
  } catch (error) {
    console.log('Error checking Summarizer availability:', error);
    return 'unavailable';
  }
}

/**
 * Create or retrieve cached Summarizer instance
 * @param {Object} options - Summarizer configuration options
 * @returns {Promise<Object>} - Summarizer instance
 */
async function getSummarizerInstance(options = {}) {
  const configKey = JSON.stringify(options);
  
  // Return cached instance if config matches
  if (summarizerInstance && currentConfig === configKey) {
    console.log('Using cached Summarizer instance');
    return summarizerInstance;
  }
  
  // Destroy old instance if config changed
  if (summarizerInstance) {
    console.log('Destroying old Summarizer instance');
    summarizerInstance.destroy();
    summarizerInstance = null;
  }
  
  // Create new instance
  console.log('Creating new Summarizer instance with options:', options);
  const defaultOptions = {
    sharedContext: options.sharedContext || 'This is Aero, a Chrome AI assistant that helps summarize text content.',
    type: options.type || 'key-points',        // 'key-points' | 'tldr' | 'teaser' | 'headline'
    format: options.format || 'markdown',      // 'markdown' | 'plain-text'
    length: options.length || 'medium',        // 'short' | 'medium' | 'long'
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
  
  // Add download progress monitor if provided
  if (options.monitor) {
    defaultOptions.monitor = options.monitor;
  }
  
  summarizerInstance = await self.ai.summarizer.create(defaultOptions);
  currentConfig = configKey;
  
  console.log('Summarizer session created');
  
  return summarizerInstance;
}

/**
 * Summarizes the provided text using Chrome's built-in Summarizer API
 * 
 * @param {string} text - The text to summarize
 * @param {Object} options - Configuration options
 * @param {string} options.type - Summary type: 'key-points', 'tldr', 'teaser', or 'headline' (default: 'key-points')
 * @param {string} options.format - Output format: 'markdown' or 'plain-text' (default: 'markdown')
 * @param {string} options.length - Summary length: 'short', 'medium', or 'long' (default: 'medium')
 * @param {string} options.sharedContext - Shared context for all summaries
 * @param {string} options.context - Per-request context
 * @param {Array<string>} options.expectedInputLanguages - Expected input languages
 * @param {Array<string>} options.expectedContextLanguages - Expected context languages
 * @param {string} options.outputLanguage - Target output language
 * @param {Function} options.monitor - Monitor callback for download progress
 * @param {AbortSignal} options.signal - Optional abort signal for cancellation
 * @param {boolean} options.streaming - Use streaming mode (default: false)
 * @returns {Promise<string>} - The summarized text
 */
export async function summarizeText(text, options = {}) {
  console.log('Summarizer: Processing text (length:', text.length, 'chars)');
  console.log('Summarizer: Options:', options);
  
  // Validate input
  if (!text || text.trim().length === 0) {
    return 'Please provide text to summarize.';
  }
  
  try {
    // Check availability with the requested configuration
    const availability = await checkSummarizerAvailability({
      type: options.type,
      format: options.format,
      length: options.length,
      expectedInputLanguages: options.expectedInputLanguages,
      outputLanguage: options.outputLanguage
    });
    
    if (availability === 'unavailable') {
      return `Summarizer API is not available in this browser.

Please ensure you're using:
- Chrome 138+ (Canary/Dev/Beta)
- Enable flags at chrome://flags:
  • #optimization-guide-on-device-model
  • #summarization-api-for-gemini-nano
- Restart Chrome after enabling flags`;
    }
    
    if (availability === 'after-download') {
      return `Summarizer API model is downloading...

The on-device summarization model needs to be downloaded first.
This may take a few minutes depending on your connection.
Please try again in a moment.`;
    }
    
    // Create summarizer instance with user options
    const summarizer = await getSummarizerInstance({
      type: options.type,
      format: options.format,
      length: options.length,
      sharedContext: options.sharedContext,
      expectedInputLanguages: options.expectedInputLanguages,
      expectedContextLanguages: options.expectedContextLanguages,
      outputLanguage: options.outputLanguage,
      monitor: options.monitor
    });
    
    // Prepare summarize options
    const summarizeOptions = {};
    if (options.context) {
      summarizeOptions.context = options.context;
    }
    if (options.signal) {
      summarizeOptions.signal = options.signal;
    }
    
    // Use streaming mode if requested
    if (options.streaming) {
      return await summarizeTextStreaming(summarizer, text, summarizeOptions);
    }
    
    // Standard non-streaming mode
    console.log('Summarizer: Calling summarize()');
    const summary = await summarizer.summarize(text, summarizeOptions);
    
    console.log('Summarizer: Summarization complete');
    console.log('Summarizer: Original length:', text.length, '→ Summary length:', summary.length);
    
    return summary;
    
  } catch (error) {
    console.error('Summarizer API error:', error);
    
    // Handle abort errors gracefully
    if (error.name === 'AbortError') {
      return 'Summarization was cancelled by user.';
    }
    
    // Return user-friendly error message
    return `Error summarizing text: ${error.message}

This might happen if:
- The API is still initializing
- The text is too long or too short
- Resource limits were exceeded

Please try again with different text.`;
  }
}

/**
 * Summarizes text using streaming mode for real-time updates
 * 
 * @param {Object} summarizer - Summarizer instance
 * @param {string} text - The text to summarize
 * @param {Object} summarizeOptions - Summarize options (context, signal)
 * @returns {Promise<string>} - The complete summary
 */
async function summarizeTextStreaming(summarizer, text, summarizeOptions) {
  console.log('Summarizer: Using streaming mode');
  
  let accumulated = '';
  const stream = summarizer.summarizeStreaming(text, summarizeOptions);
  
  for await (const chunk of stream) {
    accumulated += chunk;
    console.log('Summarizer: Streamed chunk length:', chunk.length);
    
    // For streaming mode in extension context, we return the final result
    // In a real-time UI, you'd emit events or use callbacks here
  }
  
  console.log('Summarizer: Streaming complete');
  return accumulated;
}

/**
 * Convenience functions for specific summary types
 */

/**
 * Generate key points summary
 * @param {string} text - The text to summarize
 * @param {string} length - 'short', 'medium', or 'long'
 * @returns {Promise<string>}
 */
export async function summarizeKeyPoints(text, length = 'medium') {
  return summarizeText(text, {
    type: 'key-points',
    format: 'markdown',
    length: length,
    context: 'Extract the most important key points from this text.'
  });
}

/**
 * Generate TL;DR (Too Long; Didn't Read) summary
 * @param {string} text - The text to summarize
 * @returns {Promise<string>}
 */
export async function summarizeTLDR(text) {
  return summarizeText(text, {
    type: 'tldr',
    format: 'plain-text',
    length: 'short',
    context: 'Create a concise TL;DR summary of this text.'
  });
}

/**
 * Generate teaser summary (preview/intro)
 * @param {string} text - The text to summarize
 * @returns {Promise<string>}
 */
export async function summarizeTeaser(text) {
  return summarizeText(text, {
    type: 'teaser',
    format: 'plain-text',
    length: 'short',
    context: 'Create an engaging teaser that makes people want to read the full text.'
  });
}

/**
 * Generate headline
 * @param {string} text - The text to summarize
 * @returns {Promise<string>}
 */
export async function generateHeadline(text) {
  return summarizeText(text, {
    type: 'headline',
    format: 'plain-text',
    length: 'short',
    context: 'Generate a clear, concise headline for this text.'
  });
}

/**
 * Summarize article or blog post
 * @param {string} articleText - The article text
 * @returns {Promise<string>}
 */
export async function summarizeArticle(articleText) {
  return summarizeText(articleText, {
    type: 'key-points',
    format: 'markdown',
    length: 'medium',
    sharedContext: 'These are articles, blog posts, or news content.',
    context: 'Summarize the main points of this article in a structured format.'
  });
}

/**
 * Summarize email or message
 * @param {string} emailText - The email text
 * @returns {Promise<string>}
 */
export async function summarizeEmail(emailText) {
  return summarizeText(emailText, {
    type: 'tldr',
    format: 'plain-text',
    length: 'short',
    sharedContext: 'These are email messages or communications.',
    context: 'Summarize the key points and action items from this email.'
  });
}

/**
 * Summarize meeting notes or transcript
 * @param {string} notesText - The meeting notes text
 * @returns {Promise<string>}
 */
export async function summarizeMeeting(notesText) {
  return summarizeText(notesText, {
    type: 'key-points',
    format: 'markdown',
    length: 'medium',
    sharedContext: 'These are meeting notes, transcripts, or discussions.',
    context: 'Extract key points, decisions, and action items from these meeting notes.'
  });
}

/**
 * Summarize code or documentation
 * @param {string} codeText - The code or documentation text
 * @returns {Promise<string>}
 */
export async function summarizeCode(codeText) {
  return summarizeText(codeText, {
    type: 'key-points',
    format: 'markdown',
    length: 'medium',
    sharedContext: 'These are code snippets, documentation, or technical content.',
    context: 'Explain what this code does and its key functionality.'
  });
}

/**
 * Summarize with download progress monitoring
 * @param {string} text - Text to summarize
 * @param {Object} options - Summarization options
 * @param {Function} progressCallback - Callback for progress updates
 * @returns {Promise<string>}
 */
export async function summarizeWithProgress(text, options = {}, progressCallback) {
  return summarizeText(text, {
    ...options,
    monitor: (m) => {
      m.addEventListener('downloadprogress', (e) => {
        const percent = Math.round(e.loaded * 100);
        console.log(`Summarizer: Model download progress: ${percent}%`);
        if (progressCallback) {
          progressCallback(percent);
        }
      });
    }
  });
}

/**
 * Batch summarize multiple texts
 * @param {Array<string>} texts - Array of texts to summarize
 * @param {Object} options - Summarization options
 * @returns {Promise<Array<string>>} - Array of summaries
 */
export async function batchSummarize(texts, options = {}) {
  console.log(`Summarizer: Batch summarizing ${texts.length} texts`);
  
  const summaries = [];
  for (const text of texts) {
    const summary = await summarizeText(text, options);
    summaries.push(summary);
  }
  
  return summaries;
}

/**
 * Summarize with multiple types (comprehensive summary)
 * @param {string} text - Text to summarize
 * @returns {Promise<Object>} - Object with different summary types
 */
export async function summarizeComprehensive(text) {
  console.log('Summarizer: Creating comprehensive summary with multiple types');
  
  const [headline, tldr, keyPoints, teaser] = await Promise.all([
    generateHeadline(text),
    summarizeTLDR(text),
    summarizeKeyPoints(text),
    summarizeTeaser(text)
  ]);
  
  return {
    headline,
    tldr,
    keyPoints,
    teaser,
    originalLength: text.length
  };
}

/**
 * Auto-adjust summary length based on input length
 * @param {string} text - Text to summarize
 * @param {Object} options - Additional options
 * @returns {Promise<string>}
 */
export async function summarizeAuto(text, options = {}) {
  const length = text.length;
  
  let summaryLength;
  if (length < 500) {
    summaryLength = 'short';
  } else if (length < 2000) {
    summaryLength = 'medium';
  } else {
    summaryLength = 'long';
  }
  
  console.log(`Summarizer: Auto-selected length '${summaryLength}' for ${length} character text`);
  
  return summarizeText(text, {
    ...options,
    length: summaryLength
  });
}

/**
 * Clean up summarizer instance (call on extension unload)
 */
export function destroySummarizer() {
  if (summarizerInstance) {
    console.log('Destroying Summarizer instance');
    summarizerInstance.destroy();
    summarizerInstance = null;
    currentConfig = null;
  }
}

// Export availability check for external use
export { checkSummarizerAvailability };

