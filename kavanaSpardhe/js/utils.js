// Shared Utilities - Validation, UI Helpers, Browser Check

// ===== BROWSER COMPATIBILITY CHECK =====
function checkBrowserCompatibility() {
  var isOldBrowser = false;
  var message = '';

  // Check for modern features
  if (!window.Promise) {
    isOldBrowser = true;
    message = 'Your browser is too old. Please update Chrome or Safari.';
  } else if (!window.fetch) {
    isOldBrowser = true;
    message = 'Please update your browser for the best experience.';
  }

  if (isOldBrowser) {
    document.body.innerHTML = '<div style="padding:40px;text-align:center;font-family:sans-serif;">' +
      '<h2>⚠️ Browser Update Required</h2>' +
      '<p>' + message + '</p>' +
      '<p>Please update to Chrome 55+ or Safari 10.1+</p>' +
      '<p><a href="https://www.google.com/chrome/" style="color:blue;">Download Chrome</a></p>' +
      '</div>';
    return false;
  }
  return true;
}

// ===== UI HELPERS =====
function showView(viewId) {
  var views = ['home-view', 'register-view', 'login-view', 'dashboard-view',
               'admin-login', 'admin-panel', 'login-view-m', 'denied-view', 'dashboard-view-m'];
  for (var i = 0; i < views.length; i++) {
    var el = document.getElementById(views[i]);
    if (el) el.classList.add('hidden');
  }
  var target = document.getElementById(viewId);
  if (target) {
    target.classList.remove('hidden');
    window.scrollTo(0, 0);
  }
}

function toggleLoading(show) {
  var el = document.getElementById('loading');
  if (el) {
    if (show) el.classList.remove('hidden');
    else el.classList.add('hidden');
  }
}

// ===== KANNADA VALIDATION =====
function isValidKannada(text) {
  if (!text || !text.trim()) {
    return { valid: false, msg: 'ದಯವಿಟ್ಟು ಕವನವನ್ನು ನಮೂದಿಸಿ.' };
  }
  // Must contain Kannada Unicode characters
  if (!/[\u0C80-\u0CFF]/.test(text)) {
    return { valid: false, msg: 'ದಯವಿಟ್ಟು ಕನ್ನಡ ಯೂನಿಕೋಡ್ ಅಕ್ಷರಗಳನ್ನು ಮಾತ್ರ ಬಳಸಿ.' };
  }
  // Must NOT contain English letters
  if (/[a-zA-Z]/.test(text)) {
    return { valid: false, msg: 'ದಯವಿಟ್ಟು ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳನ್ನು (A-Z) ಬಳಸಬೇಡಿ.' };
  }
  return { valid: true };
}

// ===== JUDGE CODE GENERATOR =====
function generateJudgeCode(district) {
  var code = DISTRICT_CODES[district] || 'GEN';
  var randomNum = Math.floor(100 + Math.random() * 900);
  return 'DS-' + code + '-' + randomNum;
}

// ===== MOBILE VALIDATION =====
function isValidMobile(mobile) {
  return /^[0-9]{10}$/.test(mobile);
}

// ===== ESCAPE HTML (prevent XSS) =====
function escapeHtml(text) {
  if (!text) return '';
  var map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}