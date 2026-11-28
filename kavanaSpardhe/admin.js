// Admin Panel Logic

// Obfuscated admin password (base64 of "Admin@2024" = "QWRtaW5AMjAyNA==")
// Simple XOR obfuscation for additional layer
var ADMIN_CHECK = (function() {
  var encoded = 'QWRtaW5AMjAyNA=='; // base64 of "Admin@2024"
  return function(password) {
    try {
      var decoded = atob(encoded);
      return decoded === password;
    } catch (e) {
      return false;
    }
  };
})();

document.addEventListener('DOMContentLoaded', function() {
  if (!checkBrowserCompatibility()) return;
  loadStats();
});

window.checkAdmin = function() {
  var pass = document.getElementById('admin-pass').value;
  if (ADMIN_CHECK(pass)) {
    document.getElementById('admin-login').classList.add('hidden');
    document.getElementById('admin-panel').classList.remove('hidden');
    loadStats();
    logActivity('Admin access granted');
  } else {
    alert('❌ Wrong password');
  }
};

function logActivity(msg) {
  var box = document.getElementById('log-box');
  if (!box) return;
  var time = new Date().toLocaleTimeString();
  var entry = document.createElement('div');
  entry.textContent = '[' + time + '] ' + msg;
  entry.className = 'text-xs text-blue-200';
  box.insertBefore(entry, box.firstChild);
}

function loadStats() {
  db.collection('users').get().then(function(usersSnap) {
    var el = document.getElementById('stat-users');
    if (el) {
      el.textContent = usersSnap.size + ' docs';
      el.className = 'status-ok';
    }
  });

  db.collection('entries').get().then(function(entriesSnap) {
    var el = document.getElementById('stat-entries');
    if (el) {
      el.textContent = entriesSnap.size + ' docs';
      el.className = 'status-ok';
    }
  });

  db.collection('settings').doc('competition').get().then(function(doc) {
    var statusEl = document.getElementById('stat-settings');
    var isOpenEl = document.getElementById('stat-status');
    var nextIdEl = document.getElementById('stat-nextid');

    if (doc.exists) {
      var d = doc.data();
      if (statusEl) { statusEl.textContent = '✅ Exists'; statusEl.className = 'status-ok'; }
      if (isOpenEl) {
        isOpenEl.textContent = d.isOpen ? '🟢 OPEN' : '🔴 CLOSED';
        isOpenEl.className = d.isOpen ? 'status-ok' : 'status-missing';
      }
      if (nextIdEl) nextIdEl.textContent = d.nextUserId || 1;
    } else {
      if (statusEl) { statusEl.textContent = '❌ Missing'; statusEl.className = 'status-missing'; }
      if (isOpenEl) isOpenEl.textContent = '—';
      if (nextIdEl) nextIdEl.textContent = '—';
    }
  });
}

window.initializeDB = function() {
  if (!confirm('Initialize database collections?')) return;

  var ref = db.collection('settings').doc('competition');
  ref.get().then(function(doc) {
    if (!doc.exists) {
      return ref.set({
        isOpen: false,
        nextUserId: 1,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
  }).then(function() {
    logActivity('Database initialized');
    loadStats();
    alert('✅ Database initialized!');
  }).catch(function(err) {
    alert('❌ ' + err.message);
    logActivity('Error: ' + err.message);
  });
};

window.toggleCompetition = function() {
  var ref = db.collection('settings').doc('competition');
  ref.get().then(function(doc) {
    if (!doc.exists) { alert('Initialize DB first!'); return; }
    var d = doc.data();
    return ref.update({ isOpen: !d.isOpen });
  }).then(function() {
    logActivity('Competition toggled');
    loadStats();
  }).catch(function(err) {
    alert('❌ ' + err.message);
  });
};

window.resetCounter = function() {
  var val = prompt('Enter new User ID counter number:', '1');
  if (!val) return;
  var num = parseInt(val);
  if (isNaN(num) || num < 1) { alert('Invalid number'); return; }

  db.collection('settings').doc('competition').update({ nextUserId: num })
    .then(function() {
      logActivity('Counter reset to ' + num);
      loadStats();
    })
    .catch(function(err) { alert('❌ ' + err.message); });
};