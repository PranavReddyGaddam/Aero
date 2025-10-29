# Aero – The Universal Chrome AI Assistant

A Manifest V3 Chrome Extension that integrates with Chrome's built-in AI APIs (Prompt, Summarizer, Writer, Rewriter, Translator, and Proofreader).

## Current Status

This is a **scaffold/framework** with placeholder functions. The actual AI API calls using `window.ai.*` are NOT yet implemented. All AI modules return mock responses with TODO comments indicating where real implementations should go.

## Project Structure

```
Aero/
├── manifest.json           # Extension manifest (Manifest V3)
├── background.js           # Service worker, context menus, message handling
├── router.js               # Intent detection and routing logic
├── content.js              # Content script for inline results
├── popup.html              # Extension popup UI
├── popup.js                # Popup interaction logic
├── styles.css              # Styling for popup and inline elements
├── ai_modules/             # AI module implementations (all placeholders)
│   ├── summarizer.js       # Text summarization
│   ├── rewriter.js         # Text rewriting
│   ├── translator.js       # Text translation
│   ├── proofreader.js      # Grammar/spelling correction
│   ├── writer.js           # Content generation
│   └── prompt_explainer.js # Concept explanation
├── icon16.png              # TODO: Add 16x16 icon
├── icon48.png              # TODO: Add 48x48 icon
└── icon128.png             # TODO: Add 128x128 icon
```

## Setup Instructions

### 1. Add Extension Icons

You need to create three icon files:
- `icon16.png` (16x16 pixels)
- `icon48.png` (48x48 pixels)
- `icon128.png` (128x128 pixels)

Place these in the root directory. You can use any design tool or online icon generator.

### 2. Load Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top-right corner)
3. Click "Load unpacked"
4. Select the `Aero` folder
5. The extension should now appear in your extensions list

### 3. Test the Scaffold

Once loaded, you can:
- Click the extension icon to open the popup
- Enter text and select an action (all return placeholder responses)
- Right-click on any webpage text and select "Aero → Enhance with AI"
- See placeholder responses displayed inline

## What's Implemented

- Full Manifest V3 structure
- Service worker (background.js)
- Context menu integration
- Message passing between components
- Popup UI with action selection
- Content script for inline results
- Routing system (router.js)
- All 6 AI module files with function stubs
- Modern, responsive styling
- Error handling and loading states

## What's NOT Implemented (TODO)

All AI modules contain placeholder functions with `// TODO` comments. You need to implement:

### 1. **Intent Classification** (router.js)
```javascript
// TODO: Implement using window.ai.languageModel() or window.ai.prompt()
const session = await window.ai.languageModel.create();
const result = await session.prompt("Classify this intent...");
```

### 2. **Summarizer API** (ai_modules/summarizer.js)
```javascript
// TODO: Implement using window.ai.summarizer
const summarizer = await window.ai.summarizer.create();
const summary = await summarizer.summarize(text);
```

### 3. **Rewriter API** (ai_modules/rewriter.js)
```javascript
// TODO: Implement using window.ai.rewriter
const rewriter = await window.ai.rewriter.create({ tone: 'formal' });
const rewritten = await rewriter.rewrite(text);
```

### 4. **Translator API** (ai_modules/translator.js)
```javascript
// TODO: Implement using window.ai.translator
const translator = await window.ai.translator.create({
  sourceLanguage: 'en',
  targetLanguage: 'es'
});
const translated = await translator.translate(text);
```

### 5. **Proofreader** (ai_modules/proofreader.js)
```javascript
// TODO: Use window.ai.languageModel() with proofreading prompt
```

### 6. **Writer API** (ai_modules/writer.js)
```javascript
// TODO: Implement using window.ai.writer or window.ai.languageModel
```

### 7. **Prompt Explainer** (ai_modules/prompt_explainer.js)
```javascript
// TODO: Use window.ai.languageModel() with explanation prompt
```

### 8. **Text Replacement** (content.js)
```javascript
// TODO: Implement logic to replace selected text inline in the page
```

## Features

### Popup Interface
- Text input area
- Action dropdown (auto-detect, summarize, rewrite, translate, etc.)
- Run button with loading state
- Result display with copy/clear actions
- Persistent text storage (remembers last input)

### Context Menu
- Right-click on selected text
- Access "Aero → Enhance with AI" submenu
- Direct actions: Summarize, Rewrite, Translate, Proofread, Explain

### Inline Results
- Beautiful modal popup with results
- Shows original text and AI result side-by-side
- Copy and replace buttons
- Smooth animations

## Required Chrome Features

This extension requires Chrome's experimental AI features. To enable them:

1. Use Chrome Canary or Dev channel
2. Enable flags at `chrome://flags`:
   - `#optimization-guide-on-device-model`
   - `#prompt-api-for-gemini-nano`
3. Restart Chrome

## Notes

- All functions are async and return Promises
- Error handling is in place but may need refinement
- Storage API is used to persist user input
- CSS is modern and responsive
- No external dependencies required

## Next Steps

1. Add icon files (icon16.png, icon48.png, icon128.png)
2. Test the extension scaffold
3. Implement real AI API calls in each module
4. Test with Chrome's built-in AI features
5. Refine error handling and edge cases
6. Add additional features (settings, history, etc.)

---

**Ready to load and test!**

All placeholder functions will return mock text with clear TODO indicators showing where you need to add the real Chrome AI API calls.

