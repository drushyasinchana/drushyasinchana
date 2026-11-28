// Security & Anti-Hacking Measures
// Loaded on every page

(function() {
  'use strict';

  // ===== 1. DISABLE RIGHT-CLICK =====
  document.addEventListener('contextmenu', function(e) {
    e.preventDefault();
    return false;
  });

  // ===== 2. DISABLE KEYBOARD SHORTCUTS =====
  document.addEventListener('keydown', function(e) {
    // F12
    if (e.key === 'F12' || e.keyCode === 123) {
      e.preventDefault();
      return false;
    }
    // Ctrl+Shift+I (DevTools)
    if (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.keyCode === 73)) {
      e.preventDefault();
      return false;
    }
    // Ctrl+Shift+J (Console)
    if (e.ctrlKey && e.shiftKey && (e.key === 'J' || e.keyCode === 74)) {
      e.preventDefault();
      return false;
    }
    // Ctrl+Shift+C (Inspect)
    if (e.ctrlKey && e.shiftKey && (e.key === 'C' || e.keyCode === 67)) {
      e.preventDefault();
      return false;
    }
    // Ctrl+U (View Source)
    if (e.ctrlKey && (e.key === 'u' || e.key === 'U' || e.keyCode === 85)) {
      e.preventDefault();
      return false;
    }
    // Ctrl+S (Save)
    if (e.ctrlKey && (e.key === 's' || e.key === 'S' || e.keyCode === 83)) {
      e.preventDefault();
      return false;
    }
    // Ctrl+A (Select All) - optional, can be removed if needed
    // if (e.ctrlKey && (e.key === 'a' || e.keyCode === 65)) {
    //   e.preventDefault();
    //   return false;
    // }
  });

  // ===== 3. DISABLE TEXT SELECTION on sensitive areas =====
  var sensitiveElements = document.querySelectorAll('input, textarea, .no-select');
  for (var i = 0; i < sensitiveElements.length; i++) {
    sensitiveElements[i].addEventListener('selectstart', function(e) {
      e.preventDefault();
    });
  }

  // ===== 4. DISABLE DRAG =====
  document.addEventListener('dragstart', function(e) {
    e.preventDefault();
  });

  // ===== 5. DETECT DEVTOOLS OPEN (basic) =====
  var devtoolsOpen = false;
  var threshold = 160;
  
  function checkDevTools() {
    var widthThreshold = window.outerWidth - window.innerWidth > threshold;
    var heightThreshold = window.outerHeight - window.innerHeight > threshold;
    
    if (widthThreshold || heightThreshold) {
      if (!devtoolsOpen) {
        devtoolsOpen = true;
        // Optional: redirect or show warning
        // window.location.href = 'index.html';
      }
    } else {
      devtoolsOpen = false;
    }
  }
  
  // Check periodically (every 1 second)
  setInterval(checkDevTools, 1000);

  // ===== 6. LOGIN RATE LIMITING =====
  window.checkLoginAttempts = function(maxAttempts, lockoutMinutes) {
    var attempts = parseInt(localStorage.getItem('loginAttempts') || '0');
    var lockoutUntil = parseInt(localStorage.getItem('lockoutUntil') || '0');
    var now = Date.now();

    if (now < lockoutUntil) {
      var minutesLeft = Math.ceil((lockoutUntil - now) / 60000);
      alert('⚠️ Too many failed attempts. Try again in ' + minutesLeft + ' minutes.');
      return false;
    }

    if (attempts >= maxAttempts) {
      localStorage.setItem('lockoutUntil', now + (lockoutMinutes * 60 * 1000));
      localStorage.setItem('loginAttempts', '0');
      alert('⚠️ Account locked for ' + lockoutMinutes + ' minutes due to failed attempts.');
      return false;
    }

    return true;
  };

  window.recordFailedLogin = function() {
    var attempts = parseInt(localStorage.getItem('loginAttempts') || '0');
    localStorage.setItem('loginAttempts', (attempts + 1).toString());
  };

  window.resetLoginAttempts = function() {
    localStorage.setItem('loginAttempts', '0');
    localStorage.setItem('lockoutUntil', '0');
  };

  // ===== 7. INPUT SANITIZATION =====
  window.sanitizeInput = function(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  };

  // ===== 8. PREVENT IFRAME EMBEDDING (Clickjacking) =====
  if (window.top !== window.self) {
    window.top.location = window.self.location;
  }

})();