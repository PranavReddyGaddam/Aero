// router.js - Intelligent routing system for AI modules
// Detects user intent and routes to appropriate AI module

import { summarizeText } from './ai_modules/summarizer.js';
import { rewriteText } from './ai_modules/rewriter.js';
import { translateText } from './ai_modules/translator.js';
import { proofreadText } from './ai_modules/proofreader.js';
import { writeText } from './ai_modules/writer.js';
import { explainPrompt } from './ai_modules/prompt_explainer.js';

/**
 * Main routing function - detects intent and calls appropriate AI module
 * @param {string} selectedContent - The text selected by the user
 * @param {string} explicitAction - Optional explicit action override
 * @returns {Promise<string>} - The processed result from the AI module
 */
export async function detectIntent(selectedContent, explicitAction = null) {
  console.log('Router: Detecting intent for:', selectedContent);
  
  let intent = explicitAction;
  
  // If no explicit action provided, classify the intent
  if (!intent) {
    intent = await classifyIntent(selectedContent);
  }
  
  console.log('Router: Detected intent:', intent);
  
  // Route to appropriate module based on intent
  switch (intent) {
    case 'summarize':
      return await summarizeText(selectedContent);
    
    case 'rewrite':
      return await rewriteText(selectedContent);
    
    case 'translate':
      return await translateText(selectedContent);
    
    case 'proofread':
      return await proofreadText(selectedContent);
    
    case 'explain':
      return await explainPrompt(selectedContent);
    
    case 'write':
      return await writeText(selectedContent);
    
    default:
      return await summarizeText(selectedContent); // Default fallback
  }
}

/**
 * Classifies user intent using Chrome's Prompt API
 * TODO: Implement this using window.ai.languageModel() or window.ai.prompt()
 * This should analyze the selected text and determine the best action
 * 
 * @param {string} content - The content to classify
 * @returns {Promise<string>} - The detected intent (summarize, rewrite, translate, etc.)
 */
async function classifyIntent(content) {
  // TODO: Implement intent classification using Chrome's Prompt API
  // Example pseudo-code:
  // const session = await window.ai.languageModel.create();
  // const prompt = `Analyze this text and determine if the user wants to:
  //   - summarize (make it shorter)
  //   - rewrite (improve the writing)
  //   - translate (convert to another language)
  //   - proofread (fix errors)
  //   - explain (get an explanation)
  //   - write (generate new content)
  //   Text: ${content}
  //   Return only one word: summarize, rewrite, translate, proofread, explain, or write`;
  // const result = await session.prompt(prompt);
  // return result.toLowerCase().trim();
  
  // PLACEHOLDER: For now, default to summarize
  console.log('Placeholder: Intent classification not yet implemented');
  return 'summarize';
}

export { classifyIntent };

