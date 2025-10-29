// background.js - Service Worker for Chrome Extension
// Handles context menu creation and message passing between components

import { detectIntent } from './router.js';

// Create context menu on installation
chrome.runtime.onInstalled.addListener(() => {
  console.log('Aero Extension Installed');
  
  // Create main context menu item
  chrome.contextMenus.create({
    id: 'aero-main',
    title: 'Aero → Enhance with AI',
    contexts: ['selection', 'image', 'page']
  });
  
  // Create sub-menu items for specific actions
  chrome.contextMenus.create({
    id: 'aero-summarize',
    parentId: 'aero-main',
    title: 'Summarize',
    contexts: ['selection']
  });
  
  chrome.contextMenus.create({
    id: 'aero-rewrite',
    parentId: 'aero-main',
    title: 'Rewrite',
    contexts: ['selection']
  });
  
  chrome.contextMenus.create({
    id: 'aero-translate',
    parentId: 'aero-main',
    title: 'Translate',
    contexts: ['selection']
  });
  
  chrome.contextMenus.create({
    id: 'aero-proofread',
    parentId: 'aero-main',
    title: 'Proofread',
    contexts: ['selection']
  });
  
  chrome.contextMenus.create({
    id: 'aero-explain',
    parentId: 'aero-main',
    title: 'Explain',
    contexts: ['selection']
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  console.log('Context menu clicked:', info.menuItemId);
  
  let selectedContent = info.selectionText || '';
  let action = null;
  
  // Determine action from menu item ID
  if (info.menuItemId.includes('summarize')) {
    action = 'summarize';
  } else if (info.menuItemId.includes('rewrite')) {
    action = 'rewrite';
  } else if (info.menuItemId.includes('translate')) {
    action = 'translate';
  } else if (info.menuItemId.includes('proofread')) {
    action = 'proofread';
  } else if (info.menuItemId.includes('explain')) {
    action = 'explain';
  }
  
  // If specific action is selected, use it; otherwise detect intent
  let result;
  if (action) {
    result = await detectIntent(selectedContent, action);
  } else {
    result = await detectIntent(selectedContent);
  }
  
  // Send result to content script for display
  chrome.tabs.sendMessage(tab.id, {
    type: 'DISPLAY_RESULT',
    result: result,
    originalText: selectedContent
  });
});

// Handle messages from popup.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Message received in background:', request);
  
  if (request.type === 'PROCESS_AI_REQUEST') {
    // Process AI request from popup
    const { text, action } = request;
    
    detectIntent(text, action)
      .then(result => {
        sendResponse({ success: true, result: result });
      })
      .catch(error => {
        console.error('Error processing AI request:', error);
        sendResponse({ success: false, error: error.message });
      });
    
    // Return true to indicate we'll send response asynchronously
    return true;
  }
});

console.log('Background service worker loaded');

