// content.js - Content script injected into web pages
// Handles text selection, highlighting, and inline result display

console.log('Aero content script loaded');

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script received message:', request);
  
  if (request.type === 'DISPLAY_RESULT') {
    displayInlineResult(request.result, request.originalText);
    sendResponse({ success: true });
  }
});

/**
 * Display AI result inline on the page
 * @param {string} result - The AI-generated result
 * @param {string} originalText - The original selected text
 */
function displayInlineResult(result, originalText) {
  // Remove any existing result popup
  const existingPopup = document.getElementById('aero-result-popup');
  if (existingPopup) {
    existingPopup.remove();
  }
  
  // Create result popup
  const popup = document.createElement('div');
  popup.id = 'aero-result-popup';
  popup.className = 'aero-popup';
  
  // Check if original text needs truncation (more than 3 lines, roughly ~150 chars)
  const needsTruncation = originalText.length > 150;
  const truncatedText = needsTruncation ? originalText.substring(0, 150) + '...' : originalText;
  
  // Add content - AI result first, then original text
  popup.innerHTML = `
    <div class="aero-popup-header">
      <span class="aero-popup-title">Aero AI Result</span>
      <button class="aero-popup-close" id="aero-close-btn">×</button>
    </div>
    <div class="aero-popup-content">
      <div class="aero-result">
        <strong>AI Result:</strong>
        <p>${escapeHtml(result)}</p>
      </div>
      <div class="aero-original">
        <strong>Original Text:</strong>
        <p id="aero-original-text" class="aero-original-collapsed">${escapeHtml(truncatedText)}</p>
        ${needsTruncation ? '<button class="aero-show-more-btn" id="aero-show-more-btn">Show more</button>' : ''}
      </div>
    </div>
    <div class="aero-popup-footer">
      <button class="aero-btn" id="aero-copy-btn">Copy Result</button>
      <button class="aero-btn" id="aero-replace-btn">Replace Text</button>
    </div>
  `;
  
  // Position popup to the right of the selected text
  const selection = window.getSelection();
  if (selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    
    // Calculate popup width (450px + some padding)
    const popupWidth = 460;
    const viewportWidth = window.innerWidth;
    const spaceOnRight = viewportWidth - rect.right;
    
    // Position to the right if there's space, otherwise to the left
    if (spaceOnRight >= popupWidth) {
      // Position to the right
      popup.style.top = `${window.scrollY + rect.top}px`;
      popup.style.left = `${window.scrollX + rect.right + 20}px`;
    } else {
      // Position to the left
      popup.style.top = `${window.scrollY + rect.top}px`;
      popup.style.left = `${window.scrollX + rect.left - popupWidth - 20}px`;
    }
    
    // Ensure popup doesn't go off-screen vertically
    const popupTop = window.scrollY + rect.top;
    if (popupTop < window.scrollY) {
      popup.style.top = `${window.scrollY + 20}px`;
    }
  }
  
  document.body.appendChild(popup);
  
  // Add event listeners
  document.getElementById('aero-close-btn').addEventListener('click', () => {
    popup.remove();
  });
  
  document.getElementById('aero-copy-btn').addEventListener('click', () => {
    copyToClipboard(result);
    showNotification('Copied to clipboard!');
  });
  
  document.getElementById('aero-replace-btn').addEventListener('click', () => {
    replaceSelectedText(result);
    popup.remove();
  });
  
  // Add show more/less toggle functionality if needed
  if (needsTruncation) {
    const showMoreBtn = document.getElementById('aero-show-more-btn');
    const originalTextEl = document.getElementById('aero-original-text');
    let isExpanded = false;
    
    showMoreBtn.addEventListener('click', () => {
      isExpanded = !isExpanded;
      
      if (isExpanded) {
        originalTextEl.textContent = originalText;
        originalTextEl.classList.remove('aero-original-collapsed');
        showMoreBtn.textContent = 'Show less';
      } else {
        originalTextEl.textContent = truncatedText;
        originalTextEl.classList.add('aero-original-collapsed');
        showMoreBtn.textContent = 'Show more';
      }
    });
  }
}

/**
 * Copy text to clipboard
 * @param {string} text - Text to copy
 */
function copyToClipboard(text) {
  navigator.clipboard.writeText(text).catch(err => {
    console.error('Failed to copy text:', err);
  });
}

/**
 * Replace selected text with new content
 * TODO: Implement logic to replace the selected text inline in the page
 * This may require content-editable detection and DOM manipulation
 * @param {string} newText - The new text to insert
 */
function replaceSelectedText(newText) {
  // TODO: Implement text replacement logic
  // Check if the selection is in a content-editable area or input field
  // If so, replace the text; otherwise, show a notification
  console.log('Placeholder: Replace text functionality not yet implemented');
  showNotification('Text replacement not yet implemented');
}

/**
 * Show a temporary notification
 * @param {string} message - The message to display
 */
function showNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'aero-notification';
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.classList.add('aero-notification-fadeout');
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

/**
 * Escape HTML to prevent XSS
 * @param {string} text - Text to escape
 * @returns {string} - Escaped text
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// TODO: Add logic to highlight selected text when context menu is opened
// TODO: Add keyboard shortcuts for quick AI actions (e.g., Ctrl+Shift+A)

