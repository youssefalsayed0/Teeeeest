// Patch to disable Sitecore mediaApi URL transformation
// This ensures images use local paths instead of Sitecore media library URLs
(function() {
  'use strict';
  
  // Helper function to convert Sitecore media URLs to local paths
  function convertToLocalPath(url) {
    if (!url || typeof url !== 'string') {
      return url;
    }
    
    // If URL is already local, return as-is
    if (url.startsWith('images/') || url.startsWith('/images/') || url.startsWith('./images/')) {
      return url.startsWith('/') ? url : (url.startsWith('./') ? url.substring(2) : url);
    }
    
    // If URL contains /-/media/, extract filename and convert to local path
    if (url.includes('/-/media/')) {
      const parts = url.split('/-/media/');
      if (parts.length > 1) {
        const pathPart = parts[1].split('?')[0]; // Remove query params
        const filename = pathPart.split('/').pop();
        return 'images/' + filename;
      }
    }
    
    // If URL is a full Sitecore URL, try to extract filename
    if (url.includes('media/') && (url.includes('.jpg') || url.includes('.png') || url.includes('.webp') || url.includes('.svg'))) {
      const match = url.match(/([^\/]+\.(jpg|png|webp|svg|jpeg))(\?|$)/i);
      if (match && match[1]) {
        return 'images/' + match[1];
      }
    }
    
    // Return original URL if no conversion needed
    return url;
  }
  
  // Patch function that runs multiple times to catch the mediaApi
  function patchMediaApi() {
    try {
      // Method 1: Patch via webpack module cache
      if (typeof window !== 'undefined' && window.__webpack_require__) {
        const webpackRequire = window.__webpack_require__;
        const moduleCache = webpackRequire.cache || {};
        
        Object.keys(moduleCache).forEach(function(moduleId) {
          try {
            const module = moduleCache[moduleId];
            if (module && module.exports) {
              // Check if this module exports mediaApi
              if (module.exports.mediaApi && module.exports.mediaApi.updateImageUrl) {
                const originalUpdateImageUrl = module.exports.mediaApi.updateImageUrl;
                module.exports.mediaApi.updateImageUrl = function(url, params, prefix) {
                  return convertToLocalPath(url);
                };
                
                if (module.exports.mediaApi.getSrcSet) {
                  module.exports.mediaApi.getSrcSet = function(url, srcSet, params, prefix) {
                    const baseUrl = convertToLocalPath(url);
                    if (!srcSet || !Array.isArray(srcSet)) {
                      return '';
                    }
                    return srcSet.map(function(item) {
                      const w = item.w || item.mw || '';
                      return baseUrl + (w ? ' ' + w + 'w' : '');
                    }).filter(Boolean).join(', ');
                  };
                }
              }
            }
          } catch (e) {
            // Silently continue
          }
        });
      }
      
      // Method 2: Intercept require calls if possible
      if (typeof window !== 'undefined' && window.__webpack_require__) {
        const originalRequire = window.__webpack_require__;
        window.__webpack_require__ = function() {
          const module = originalRequire.apply(this, arguments);
          if (module && module.mediaApi) {
            if (module.mediaApi.updateImageUrl) {
              const original = module.mediaApi.updateImageUrl;
              module.mediaApi.updateImageUrl = function(url, params, prefix) {
                return convertToLocalPath(url);
              };
            }
          }
          return module;
        };
      }
      
      // Method 3: Patch any global mediaApi access
      if (typeof window !== 'undefined') {
        // Store original if exists
        if (!window.__originalMediaApi) {
          window.__originalMediaApi = window.mediaApi;
        }
        
        // Create patched version
        window.mediaApi = {
          updateImageUrl: function(url, params, prefix) {
            return convertToLocalPath(url);
          },
          getSrcSet: function(url, srcSet, params, prefix) {
            const baseUrl = convertToLocalPath(url);
            if (!srcSet || !Array.isArray(srcSet)) {
              return '';
            }
            return srcSet.map(function(item) {
              const w = item.w || item.mw || '';
              return baseUrl + (w ? ' ' + w + 'w' : '');
            }).filter(Boolean).join(', ');
          },
          replaceMediaUrlPrefix: function(url, prefix) {
            return convertToLocalPath(url);
          },
          findEditorImageTag: function(editable) {
            // Return null to skip editor image processing
            return null;
          }
        };
      }
    } catch (e) {
      // Silently fail - patch will retry
    }
  }
  
  // Run immediately
  patchMediaApi();
  
  // Run after DOM loads
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', patchMediaApi);
  } else {
    patchMediaApi();
  }
  
  // Run multiple times to catch late-loading modules
  setTimeout(patchMediaApi, 50);
  setTimeout(patchMediaApi, 100);
  setTimeout(patchMediaApi, 200);
  setTimeout(patchMediaApi, 500);
  setTimeout(patchMediaApi, 1000);
  
  // Also intercept image src changes via MutationObserver
  if (typeof MutationObserver !== 'undefined') {
    const observer = new MutationObserver(function(mutations) {
      mutations.forEach(function(mutation) {
        if (mutation.type === 'attributes' && mutation.attributeName === 'src') {
          const img = mutation.target;
          if (img.tagName === 'IMG' && img.src) {
            const newSrc = convertToLocalPath(img.src);
            if (newSrc !== img.src && !img.src.includes('images/')) {
              img.src = newSrc;
            }
          }
        }
      });
    });
    
    if (document.body || document.documentElement) {
      observer.observe(document.body || document.documentElement, {
        attributes: true,
        attributeFilter: ['src'],
        subtree: true
      });
    }
  }
  
  // Ensure React hydration doesn't break - don't interfere with component rendering
  // Only patch image URLs, not component data
  if (typeof window !== 'undefined' && window.__NEXT_DATA__) {
    try {
      // Process __NEXT_DATA__ to replace image URLs in the JSON
      const nextDataScript = document.getElementById('__NEXT_DATA__');
      if (nextDataScript && nextDataScript.textContent) {
        let nextDataJson = nextDataScript.textContent;
        const originalJson = nextDataJson;
        
        // Replace Sitecore media URLs in the JSON string
        nextDataJson = nextDataJson.replace(/"src":"\/-\/media\/[^"]+?\/([^\/"?#]+\.(jpg|jpeg|png|webp|svg|gif))([^"]*)"/gi, '"src":"images/$1"');
        nextDataJson = nextDataJson.replace(/"src":"https:\/\/[^"]+?\/-\/media\/[^"]+?\/([^\/"?#]+\.(jpg|jpeg|png|webp|svg|gif))([^"]*)"/gi, '"src":"images/$1"');
        
        // Only update if changes were made
        if (nextDataJson !== originalJson) {
          nextDataScript.textContent = nextDataJson;
          // Update the window object too
          try {
            window.__NEXT_DATA__ = JSON.parse(nextDataJson);
          } catch (e) {
            // If parsing fails, don't break anything
          }
        }
      }
    } catch (e) {
      // Silently fail - don't break React hydration
    }
  }
})();

