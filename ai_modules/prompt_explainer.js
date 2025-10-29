// prompt_explainer.js - AI module for explaining text/concepts
// Implements Chrome's built-in Prompt API / Language Model (Gemini Nano)

// Cache language model instance for reuse
let languageModelInstance = null;
let currentConfig = null;
let modelParams = null;

/**
 * Check if Language Model API is available in the browser
 * @param {Object} options - Options to check availability with
 * @returns {Promise<string>} - 'readily', 'after-download', or 'unavailable'
 */
async function checkLanguageModelAvailability(options = {}) {
  if (!('ai' in self && 'languageModel' in self.ai)) {
    console.log('Language Model API not supported in this browser.');
    return 'unavailable';
  }
  
  try {
    const availability = await self.ai.languageModel.capabilities(options);
    console.log('Language Model availability:', availability.available);
    return availability.available;
  } catch (error) {
    console.log('Error checking Language Model availability:', error);
    return 'unavailable';
  }
}

/**
 * Get model parameters (topK, temperature ranges, etc.)
 * @returns {Promise<Object>} - Model parameters
 */
async function getModelParams() {
  if (modelParams) {
    return modelParams;
  }
  
  try {
    modelParams = await self.ai.languageModel.capabilities();
    console.log('Language Model parameters:', modelParams);
    return modelParams;
  } catch (error) {
    console.error('Error getting model parameters:', error);
    // Return defaults if API doesn't support params
    return {
      defaultTopK: 3,
      maxTopK: 128,
      defaultTemperature: 1,
      maxTemperature: 2
    };
  }
}

/**
 * Create or retrieve cached Language Model instance
 * @param {Object} options - Language Model configuration options
 * @returns {Promise<Object>} - Language Model session
 */
async function getLanguageModelInstance(options = {}) {
  const configKey = JSON.stringify(options);
  
  // Return cached instance if config matches
  if (languageModelInstance && currentConfig === configKey) {
    console.log('Using cached Language Model instance');
    return languageModelInstance;
  }
  
  // Destroy old instance if config changed
  if (languageModelInstance) {
    console.log('Destroying old Language Model instance');
    languageModelInstance.destroy();
    languageModelInstance = null;
  }
  
  // Get model parameters
  const params = await getModelParams();
  
  // Create new instance
  console.log('Creating new Language Model instance with options:', options);
  const defaultOptions = {
    topK: options.topK || params.defaultTopK,
    temperature: options.temperature || params.defaultTemperature,
  };
  
  // Add optional parameters if provided
  if (options.signal) {
    defaultOptions.signal = options.signal;
  }
  
  if (options.systemPrompt) {
    defaultOptions.systemPrompt = options.systemPrompt;
  }
  
  if (options.initialPrompts) {
    defaultOptions.initialPrompts = options.initialPrompts;
  }
  
  if (options.expectedInputs) {
    defaultOptions.expectedInputs = options.expectedInputs;
  }
  
  if (options.expectedOutputs) {
    defaultOptions.expectedOutputs = options.expectedOutputs;
  }
  
  if (options.monitor) {
    defaultOptions.monitor = options.monitor;
  }
  
  languageModelInstance = await self.ai.languageModel.create(defaultOptions);
  currentConfig = configKey;
  
  console.log('Language Model session created');
  console.log('Input usage:', languageModelInstance.tokensSoFar, '/', languageModelInstance.maxTokens);
  
  return languageModelInstance;
}

/**
 * Explains or elaborates on text using Chrome's built-in Language Model API
 * 
 * @param {string} text - The text or concept to explain
 * @param {Object} options - Configuration options
 * @param {string} options.level - Explanation level: 'simple', 'detailed', or 'technical' (default: 'detailed')
 * @param {number} options.topK - Top K sampling parameter (default: model default)
 * @param {number} options.temperature - Temperature for randomness (default: model default)
 * @param {string} options.systemPrompt - Custom system prompt
 * @param {Array} options.initialPrompts - Initial conversation context
 * @param {Array} options.expectedInputs - Expected input modalities (e.g., [{ type: 'text', languages: ['en'] }])
 * @param {Array} options.expectedOutputs - Expected output modalities
 * @param {Function} options.monitor - Monitor callback for download progress
 * @param {AbortSignal} options.signal - Optional abort signal for cancellation
 * @param {boolean} options.streaming - Use streaming mode (default: false)
 * @param {Object} options.responseConstraint - JSON schema for structured output
 * @returns {Promise<string>} - The explanation
 */
export async function explainPrompt(text, options = {}) {
  console.log('Explainer: Processing text:', text);
  console.log('Explainer: Options:', options);
  
  try {
    // Check availability
    const availability = await checkLanguageModelAvailability(options);
    
    if (availability === 'unavailable') {
      return `Language Model API is not available in this browser.

Please ensure you're using:
- Chrome 127+ (Canary/Dev/Beta)
- Enable flags at chrome://flags:
  • #optimization-guide-on-device-model
  • #prompt-api-for-gemini-nano
- Restart Chrome after enabling flags`;
    }
    
    if (availability === 'after-download') {
      return `Language Model API is downloading...

The on-device AI model needs to be downloaded first.
This may take a few minutes depending on your connection.
Please try again in a moment.`;
    }
    
    // Determine explanation level
    const level = options.level || 'detailed';
    const systemPrompt = options.systemPrompt || getSystemPromptForLevel(level);
    
    // Create language model session
    const session = await getLanguageModelInstance({
      topK: options.topK,
      temperature: options.temperature,
      systemPrompt: systemPrompt,
      initialPrompts: options.initialPrompts,
      expectedInputs: options.expectedInputs || [{ type: 'text' }],
      expectedOutputs: options.expectedOutputs || [{ type: 'text' }],
      monitor: options.monitor,
      signal: options.signal
    });
    
    // Create the explanation prompt
    const prompt = createExplanationPrompt(text, level);
    
    // Prepare prompt options
    const promptOptions = {};
    if (options.signal) {
      promptOptions.signal = options.signal;
    }
    if (options.responseConstraint) {
      promptOptions.responseConstraint = options.responseConstraint;
      promptOptions.omitResponseConstraintInput = options.omitResponseConstraintInput || true;
    }
    
    // Use streaming mode if requested
    if (options.streaming) {
      return await explainPromptStreaming(session, prompt, promptOptions);
    }
    
    // Standard non-streaming mode
    console.log('Explainer: Calling prompt()');
    const result = await session.prompt(prompt, promptOptions);
    
    console.log('Explainer: Explanation complete');
    console.log('Explainer: Tokens used:', session.tokensSoFar, '/', session.maxTokens);
    
    return result.trim();
    
  } catch (error) {
    console.error('Language Model API error:', error);
    
    // Handle abort errors gracefully
    if (error.name === 'AbortError') {
      return 'Explanation was cancelled by user.';
    }
    
    // Handle not supported errors (modality/language)
    if (error.name === 'NotSupportedError') {
      return 'The requested modality or language is not supported.\nPlease try with text in a supported language.';
    }
    
    // Return user-friendly error message
    return `Error generating explanation: ${error.message}

This might happen if:
- The API is still initializing
- The prompt is too complex
- Token limits were exceeded

Please try again with simpler input.`;
  }
}

/**
 * Streaming explanation for real-time updates
 * @param {Object} session - Language Model session
 * @param {string} prompt - The prompt to explain
 * @param {Object} promptOptions - Prompt options
 * @returns {Promise<string>} - The complete explanation
 */
async function explainPromptStreaming(session, prompt, promptOptions) {
  console.log('Explainer: Using streaming mode');
  
  let accumulated = '';
  const stream = session.promptStreaming(prompt, promptOptions);
  
  for await (const chunk of stream) {
    accumulated = chunk;
    console.log('Explainer: Streamed chunk length:', chunk.length);
    
    // For streaming mode in extension context, we return the final result
    // In a real-time UI, you'd emit events or use callbacks here
  }
  
  console.log('Explainer: Streaming complete');
  return accumulated;
}

/**
 * Get system prompt based on explanation level
 * @param {string} level - The explanation level
 * @returns {string} - System prompt
 */
function getSystemPromptForLevel(level) {
  switch (level) {
    case 'simple':
      return 'You are a helpful teacher explaining concepts to beginners. Use simple language, avoid jargon, and provide clear, easy-to-understand explanations with everyday examples.';
    
    case 'technical':
      return 'You are an expert providing technical explanations. Use precise terminology, include technical details, and assume the reader has advanced knowledge of the subject.';
    
    case 'detailed':
    default:
      return 'You are a knowledgeable assistant providing detailed explanations. Balance technical accuracy with accessibility, include relevant examples, and structure your explanation clearly.';
  }
}

/**
 * Create explanation prompt based on text and level
 * @param {string} text - The text to explain
 * @param {string} level - The explanation level
 * @returns {string} - The formatted prompt
 */
function createExplanationPrompt(text, level) {
  const levelInstructions = {
    simple: 'Explain this in simple terms that anyone can understand',
    detailed: 'Provide a comprehensive explanation with examples',
    technical: 'Give a detailed technical explanation with precise terminology'
  };
  
  const instruction = levelInstructions[level] || levelInstructions.detailed;
  
  return `${instruction}:

${text}`;
}

/**
 * Convenience functions for common explanation tasks
 */

/**
 * Explain concept in simple terms
 * @param {string} concept - The concept to explain
 * @returns {Promise<string>}
 */
export async function explainSimple(concept) {
  return explainPrompt(concept, { level: 'simple' });
}

/**
 * Explain concept in technical terms
 * @param {string} concept - The concept to explain
 * @returns {Promise<string>}
 */
export async function explainTechnical(concept) {
  return explainPrompt(concept, { level: 'technical' });
}

/**
 * Explain code snippet
 * @param {string} code - The code to explain
 * @param {string} language - Programming language (optional)
 * @returns {Promise<string>}
 */
export async function explainCode(code, language = '') {
  const langInfo = language ? ` (${language})` : '';
  return explainPrompt(`${code}`, {
    level: 'technical',
    systemPrompt: `You are a programming expert. Explain what this code${langInfo} does, how it works, and any important details about its implementation. Be clear and thorough.`
  });
}

/**
 * Explain error message
 * @param {string} errorMessage - The error message
 * @returns {Promise<string>}
 */
export async function explainError(errorMessage) {
  return explainPrompt(errorMessage, {
    level: 'detailed',
    systemPrompt: 'You are a debugging expert. Explain what this error means, why it might occur, and suggest how to fix it. Be practical and helpful.'
  });
}

/**
 * Answer a question
 * @param {string} question - The question to answer
 * @returns {Promise<string>}
 */
export async function answerQuestion(question) {
  return explainPrompt(question, {
    level: 'detailed',
    systemPrompt: 'You are a helpful assistant. Answer the question clearly, accurately, and concisely. Provide examples if helpful.'
  });
}

/**
 * Define a term or concept
 * @param {string} term - The term to define
 * @returns {Promise<string>}
 */
export async function defineTerm(term) {
  return explainPrompt(term, {
    level: 'detailed',
    systemPrompt: 'You are a dictionary and encyclopedia. Provide a clear, accurate definition of the term, including its usage, origin if relevant, and examples.'
  });
}

/**
 * Compare and contrast concepts
 * @param {string} concept1 - First concept
 * @param {string} concept2 - Second concept
 * @returns {Promise<string>}
 */
export async function compareConceptes(concept1, concept2) {
  return explainPrompt(`Compare and contrast: ${concept1} vs ${concept2}`, {
    level: 'detailed',
    systemPrompt: 'You are an analytical expert. Compare and contrast the given concepts, highlighting their similarities, differences, pros, cons, and use cases.'
  });
}

/**
 * Provide examples of a concept
 * @param {string} concept - The concept
 * @returns {Promise<string>}
 */
export async function provideExamples(concept) {
  return explainPrompt(concept, {
    level: 'detailed',
    systemPrompt: 'You are an educator. Provide clear, practical examples that illustrate the concept. Include diverse examples from different contexts.'
  });
}

/**
 * Summarize and explain key points
 * @param {string} text - The text to summarize and explain
 * @returns {Promise<string>}
 */
export async function summarizeAndExplain(text) {
  return explainPrompt(text, {
    level: 'detailed',
    systemPrompt: 'You are an analyst. First summarize the main points, then explain each key point in detail. Structure your response clearly.'
  });
}

/**
 * General purpose prompt function (direct access to Language Model)
 * @param {string} prompt - The prompt text
 * @param {Object} options - Full options object
 * @returns {Promise<string>}
 */
export async function sendPrompt(prompt, options = {}) {
  return explainPrompt(prompt, {
    ...options,
    systemPrompt: options.systemPrompt || 'You are a helpful AI assistant.'
  });
}

/**
 * Clone current session for parallel tasks
 * @param {Object} options - Options for the cloned session
 * @returns {Promise<Object>} - New session instance
 */
export async function cloneSession(options = {}) {
  if (!languageModelInstance) {
    throw new Error('No active session to clone. Create a session first.');
  }
  
  console.log('Cloning Language Model session');
  return await languageModelInstance.clone(options);
}

/**
 * Get session usage information
 * @returns {Object} - Usage stats { tokensSoFar, maxTokens, tokensLeft }
 */
export function getSessionUsage() {
  if (!languageModelInstance) {
    return { tokensSoFar: 0, maxTokens: 0, tokensLeft: 0 };
  }
  
  return {
    tokensSoFar: languageModelInstance.tokensSoFar,
    maxTokens: languageModelInstance.maxTokens,
    tokensLeft: languageModelInstance.tokensLeft
  };
}

/**
 * Clean up language model instance (call on extension unload)
 */
export function destroyLanguageModel() {
  if (languageModelInstance) {
    console.log('Destroying Language Model instance');
    languageModelInstance.destroy();
    languageModelInstance = null;
    currentConfig = null;
  }
}

// Export availability check and params getter for external use
export { checkLanguageModelAvailability, getModelParams };

