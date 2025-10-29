// popup.js - Handles popup UI interactions and message passing

document.addEventListener('DOMContentLoaded', () => {
  console.log('Popup loaded');
  
  // Get DOM elements
  const inputText = document.getElementById('input-text');
  const actionSelect = document.getElementById('action-select');
  const runAiBtn = document.getElementById('run-ai-btn');
  const resultSection = document.getElementById('result-section');
  const resultDiv = document.getElementById('result');
  const loadingDiv = document.getElementById('loading');
  const errorDiv = document.getElementById('error');
  const copyResultBtn = document.getElementById('copy-result-btn');
  const clearResultBtn = document.getElementById('clear-result-btn');
  
  // Handle "Run AI" button click
  runAiBtn.addEventListener('click', async () => {
    const text = inputText.value.trim();
    const action = actionSelect.value;
    
    // Validate input
    if (!text) {
      showError('Please enter some text to process');
      return;
    }
    
    // Show loading state
    showLoading();
    hideError();
    hideResult();
    
    try {
      // Send message to background script
      const response = await chrome.runtime.sendMessage({
        type: 'PROCESS_AI_REQUEST',
        text: text,
        action: action === 'auto' ? null : action
      });
      
      if (response.success) {
        showResult(response.result);
      } else {
        showError(response.error || 'An error occurred');
      }
    } catch (error) {
      console.error('Error processing AI request:', error);
      showError('Failed to process request: ' + error.message);
    } finally {
      hideLoading();
    }
  });
  
  // Handle "Copy" button click
  copyResultBtn.addEventListener('click', () => {
    const resultText = resultDiv.textContent;
    navigator.clipboard.writeText(resultText)
      .then(() => {
        // Show feedback
        copyResultBtn.textContent = '✓ Copied!';
        setTimeout(() => {
          copyResultBtn.textContent = 'Copy';
        }, 2000);
      })
      .catch(err => {
        console.error('Failed to copy:', err);
        showError('Failed to copy to clipboard');
      });
  });
  
  // Handle "Clear" button click
  clearResultBtn.addEventListener('click', () => {
    hideResult();
    inputText.value = '';
    actionSelect.value = 'auto';
  });
  
  // Allow Enter key to submit (with Shift+Enter for new line)
  inputText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      runAiBtn.click();
    }
  });
  
  // Helper functions for UI state management
  function showLoading() {
    loadingDiv.classList.remove('hidden');
    runAiBtn.disabled = true;
  }
  
  function hideLoading() {
    loadingDiv.classList.add('hidden');
    runAiBtn.disabled = false;
  }
  
  function showResult(text) {
    resultDiv.textContent = text;
    resultSection.classList.remove('hidden');
  }
  
  function hideResult() {
    resultSection.classList.add('hidden');
    resultDiv.textContent = '';
  }
  
  function showError(message) {
    errorDiv.textContent = message;
    errorDiv.classList.remove('hidden');
  }
  
  function hideError() {
    errorDiv.classList.add('hidden');
    errorDiv.textContent = '';
  }
  
  // Load saved text from storage (optional feature)
  chrome.storage.local.get(['lastInput'], (result) => {
    if (result.lastInput) {
      inputText.value = result.lastInput;
    }
  });
  
  // Save text to storage on input
  inputText.addEventListener('input', () => {
    chrome.storage.local.set({ lastInput: inputText.value });
  });
});

