// Disable API request for EDocumentRequest button
// This prevents the "انقر هنا لتحميل الملف" button from sending requests to api/sitecore/EDocumentRequest/RequestDocument
(function() {
  'use strict';
  
  // Intercept fetch API calls
  if (typeof window !== 'undefined' && window.fetch) {
    const originalFetch = window.fetch;
    window.fetch = function(url, options) {
      // Block requests to EDocumentRequest endpoint
      if (typeof url === 'string' && url.includes('api/sitecore/EDocumentRequest/RequestDocument')) {
        console.log('Blocked EDocumentRequest API call:', url);
        // Return a rejected promise to prevent the request
        return Promise.reject(new Error('EDocumentRequest API call blocked'));
      }
      // Allow all other requests
      return originalFetch.apply(this, arguments);
    };
  }
  
  // Intercept XMLHttpRequest
  if (typeof window !== 'undefined' && window.XMLHttpRequest) {
    const OriginalXHR = window.XMLHttpRequest;
    window.XMLHttpRequest = function() {
      const xhr = new OriginalXHR();
      const originalOpen = xhr.open;
      
      xhr.open = function(method, url, async, user, password) {
        // Block requests to EDocumentRequest endpoint
        if (typeof url === 'string' && url.includes('api/sitecore/EDocumentRequest/RequestDocument')) {
          console.log('Blocked EDocumentRequest XHR call:', url);
          // Override send to prevent the request
          xhr.send = function() {
            // Do nothing - prevent the request
            return;
          };
          return;
        }
        // Allow all other requests
        return originalOpen.apply(this, arguments);
      };
      
      return xhr;
    };
  }
  
  // Also intercept button clicks directly
  if (typeof document !== 'undefined') {
    function disableButton() {
      // Find the button by its text content
      const buttons = document.querySelectorAll('button.arb-btn-primary, button[class*="arb-btn"]');
      buttons.forEach(function(button) {
        const text = button.textContent || button.innerText || '';
        if (text.includes('انقر هنا لتحميل الملف') || text.includes('تحميل الملف')) {
          // Remove any existing click handlers
          const newButton = button.cloneNode(true);
          button.parentNode.replaceChild(newButton, button);
          
          // Add a disabled click handler that does nothing
          newButton.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            console.log('EDocumentRequest button click blocked');
            return false;
          }, true);
          
          // Also disable the button visually
          newButton.disabled = false; // Keep it enabled visually but block functionality
          newButton.style.cursor = 'not-allowed';
          newButton.setAttribute('data-disabled-api', 'true');
        }
      });
    }
    
    // Run immediately
    disableButton();
    
    // Run after DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', disableButton);
    }
    
    // Also use MutationObserver to catch dynamically added buttons
    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
          if (mutation.addedNodes && mutation.addedNodes.length > 0) {
            mutation.addedNodes.forEach(function(node) {
              if (node.nodeType === Node.ELEMENT_NODE) {
                if (node.tagName === 'BUTTON' || node.querySelector && node.querySelector('button')) {
                  disableButton();
                }
              }
            });
          }
        });
      });
      
      if (document.body || document.documentElement) {
        observer.observe(document.body || document.documentElement, {
          childList: true,
          subtree: true
        });
      }
    }
    
    // Run multiple times to catch late-loading components
    setTimeout(disableButton, 100);
    setTimeout(disableButton, 500);
    setTimeout(disableButton, 1000);
    setTimeout(disableButton, 2000);
  }
  
})();

