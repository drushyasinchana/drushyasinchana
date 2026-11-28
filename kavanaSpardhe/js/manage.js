// Manage Panel Logic - Evaluators, Judges, Organizers

var currentUserData = null;

document.addEventListener('DOMContentLoaded', function() {
  if (!checkBrowserCompatibility()) return;

  auth.onAuthStateChanged(function(user) {
    if (!user) {
      showView('login-view-m');
      return;
    }

    db.collection('users').doc(user.uid).get().then(function(doc) {
      if (!doc.exists) {
        auth.signOut();
        showView('login-view-m');
        return;
      }

      currentUserData = { uid: user.uid };
      var data = doc.data();
      for (var key in data) {
        if (data.hasOwnProperty(key)) currentUserData[key] = data[key];
      }

      var role = currentUserData.role;

      if (role === 'contestant') {
        showView('denied-view');
      } else {
        document.getElementById('user-name').textContent = currentUserData.name;
        document.getElementById('user-role').textContent = currentUserData.userId + ' • ' + role.toUpperCase();
        showView('dashboard-view-m');

        // Hide all panels
        var panels = ['organizer-panel', 'evaluator-panel', 'judge-panel'];
        for (var i = 0; i < panels.length; i++) {
          document.getElementById(panels[i]).classList.add('hidden');
        }

        // Show relevant panels
        if (role === 'organizer') {
          document.getElementById('organizer-panel').classList.remove('hidden');
          loadOrganizerEntries();
          loadCompStatus();
        }
        if (role === 'evaluator' || role === 'organizer') {
          document.getElementById('evaluator-panel').classList.remove('hidden');
          loadEvaluatorEntries();
        }
        if (role === 'judge' || role === 'organizer') {
          document.getElementById('judge-panel').classList.remove('hidden');
          loadJudgeEntries();
        }
      }
    });
  });

  // Login form
  var loginForm = document.getElementById('login-form-m');
  if (loginForm) {
    loginForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var userId = document.getElementById('login-userid').value.trim().toUpperCase();
      var password = document.getElementById('login-password').value;

      if (!userId || !password) { alert('Enter both fields'); return; }
      loginUser(userId, password,
        function() { /* Auth state handles redirect */ },
        function(err) { alert('❌ ' + err); }
      );
    });
  }
});

window.doLogout = doLogout;

// ===== ORGANIZER FUNCTIONS =====
function loadCompStatus() {
  db.collection('settings').doc('competition').get().then(function(doc) {
    var el = document.getElementById('comp-status');
    if (doc.exists) {
      el.textContent = doc.data().isOpen ? '🟢 OPEN' : '🔴 CLOSED';
    }
  });
}

window.toggleComp = function() {
  var ref = db.collection('settings').doc('competition');
  ref.get().then(function(doc) {
    if (!doc.exists) return;
    var d = doc.data();
    return ref.update({ isOpen: !d.isOpen });
  }).then(function() {
    loadCompStatus();
    alert('Competition status updated');
  });
};

function loadOrganizerEntries() {
  var filter = document.getElementById('filter-status').value;
  db.collection('entries').get().then(function(snap) {
    var container = document.getElementById('org-entries-list');
    container.innerHTML = '';
    var count = 0;

    snap.forEach(function(docSnap) {
      var e = docSnap.data();
      if (filter !== 'all' && e.status !== filter) return;
      count++;

      var card = document.createElement('div');
      card.className = 'entry-card status-' + e.status;

      var html = '<div class="flex justify-between items-start mb-2">';
      html += '<div>';
      html += '<p class="font-mono font-bold text-orange-400">' + escapeHtml(e.judgeCode || '—') + '</p>';
      html += '<p class="text-sm text-white font-bold">' + escapeHtml(e.kavanaTitle) + '</p>';
      html += '<p class="text-xs text-blue-200">' + escapeHtml(e.userId) + ' • ' + escapeHtml(e.district) + '</p>';
      html += '</div>';
      html += '<span class="text-xs bg-blue-900 px-2 py-1 rounded">' + escapeHtml(e.status) + '</span>';
      html += '</div>';
      html += '<p class="text-sm text-gray-200 mb-2">' + escapeHtml(e.kavanaText).substring(0, 200) + '...</p>';
      html += '<div class="flex space-x-2 flex-wrap">';

      if (e.status === 'evaluator_selected') {
        html += '<button onclick="approveEntry(\'' + docSnap.id + '\')" class="btn-green px-3 py-1 rounded text-xs">✓ Approve</button>';
      }
      if (e.status !== 'rejected') {
        html += '<button onclick="rejectEntry(\'' + docSnap.id + '\')" class="btn-red px-3 py-1 rounded text-xs">✗ Reject</button>';
      }

      html += '</div>';
      card.innerHTML = html;
      container.appendChild(card);
    });

    if (count === 0) {
      container.innerHTML = '<p class="text-blue-200 text-sm text-center py-4">No entries</p>';
    }
  });
}

window.approveEntry = function(id) {
  db.collection('entries').doc(id).update({
    status: 'organizer_approved',
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }).then(function() { loadOrganizerEntries(); });
};

window.rejectEntry = function(id) {
  var reason = prompt('Rejection reason (optional):');
  db.collection('entries').doc(id).update({
    status: 'rejected',
    rejectionReason: reason || '',
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }).then(function() { loadOrganizerEntries(); });
};

window.changeRole = function() {
  var targetId = document.getElementById('role-userid').value.trim().toUpperCase();
  var newRole = document.getElementById('role-select').value;
  if (!targetId) { alert('Enter User ID'); return; }

  db.collection('users').where('userId', '==', targetId).get().then(function(snap) {
    if (snap.empty) { alert('User not found'); return; }
    var userDoc = snap.docs[0];
    return db.collection('users').doc(userDoc.id).update({ role: newRole });
  }).then(function() {
    alert('✅ ' + targetId + ' role changed to ' + newRole);
    document.getElementById('role-userid').value = '';
  }).catch(function(err) { alert('❌ ' + err.message); });
};

// ===== EVALUATOR FUNCTIONS =====
function loadEvaluatorEntries() {
  db.collection('entries').where('status', '==', 'submitted').get().then(function(snap) {
    var container = document.getElementById('eval-entries-list');
    container.innerHTML = '';
    var count = 0;

    snap.forEach(function(docSnap) {
      count++;
      var e = docSnap.data();
      var card = document.createElement('div');
      card.className = 'entry-card status-submitted';

      var html = '<div class="mb-2">';
      html += '<p class="font-mono font-bold text-orange-400">' + escapeHtml(e.judgeCode) + '</p>';
      html += '<p class="text-sm text-white font-bold">' + escapeHtml(e.kavanaTitle) + '</p>';
      html += '<p class="text-xs text-blue-200">' + escapeHtml(e.district) + '</p>';
      html += '</div>';
      html += '<p class="text-sm text-gray-200 mb-3" style="white-space:pre-wrap;">' + escapeHtml(e.kavanaText) + '</p>';
      html += '<div class="space-y-2">';
      html += '<input type="text" id="eval-comment-' + docSnap.id + '" placeholder="Comment (optional)" class="text-sm">';
      html += '<div class="flex space-x-2">';
      html += '<button onclick="evalAction(\'' + docSnap.id + '\', \'evaluator_selected\')" class="btn-green flex-1 py-2 rounded text-sm">✓ Select</button>';
      html += '<button onclick="evalAction(\'' + docSnap.id + '\', \'rejected\')" class="btn-red flex-1 py-2 rounded text-sm">✗ Reject</button>';
      html += '</div></div>';

      card.innerHTML = html;
      container.appendChild(card);
    });

    if (count === 0) {
      container.innerHTML = '<p class="text-blue-200 text-sm text-center py-4">No entries to evaluate ✅</p>';
    }
  });
}

window.evalAction = function(id, newStatus) {
  var commentEl = document.getElementById('eval-comment-' + id);
  var comment = commentEl ? commentEl.value : '';

  db.collection('entries').doc(id).update({
    status: newStatus,
    evaluatorComment: comment,
    evaluatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }).then(function() {
    loadEvaluatorEntries();
    if (currentUserData && currentUserData.role === 'organizer') loadOrganizerEntries();
  });
};

// ===== JUDGE FUNCTIONS =====
function loadJudgeEntries() {
  db.collection('entries').where('status', '==', 'organizer_approved').get().then(function(snap) {
    var container = document.getElementById('judge-entries-list');
    container.innerHTML = '';
    var count = 0;

    snap.forEach(function(docSnap) {
      count++;
      var e = docSnap.data();
      var card = document.createElement('div');
      card.className = 'entry-card status-approved';

      var html = '<div class="mb-2">';
      html += '<p class="font-mono font-bold text-orange-400">' + escapeHtml(e.judgeCode) + '</p>';
      html += '<p class="text-sm text-white font-bold">' + escapeHtml(e.kavanaTitle) + '</p>';
      html += '<p class="text-xs text-blue-200">' + escapeHtml(e.district) + '</p>';
      html += '</div>';
      html += '<p class="text-sm text-gray-200 mb-3" style="white-space:pre-wrap;">' + escapeHtml(e.kavanaText) + '</p>';
      html += '<div class="space-y-2">';
      html += '<input type="number" id="score-' + docSnap.id + '" min="0" max="100" placeholder="Score (0-100)" class="text-sm">';
      html += '<input type="text" id="score-comment-' + docSnap.id + '" placeholder="Judge comment" class="text-sm">';
      html += '<button onclick="submitScore(\'' + docSnap.id + '\')" class="btn-indigo w-full py-2 rounded text-sm">Submit Score</button>';
      html += '</div>';

      card.innerHTML = html;
      container.appendChild(card);
    });

    if (count === 0) {
      container.innerHTML = '<p class="text-blue-200 text-sm text-center py-4">No entries approved for judging yet</p>';
    }
  });
}

window.submitScore = function(id) {
  var scoreEl = document.getElementById('score-' + id);
  var commentEl = document.getElementById('score-comment-' + id);
  var score = parseInt(scoreEl.value);
  var comment = commentEl ? commentEl.value : '';

  if (isNaN(score) || score < 0 || score > 100) {
    alert('Enter valid score 0-100');
    return;
  }

  db.collection('entries').doc(id).update({
    judgeScore: score,
    judgeComment: comment,
    status: 'final_selected',
    judgedAt: firebase.firestore.FieldValue.serverTimestamp(),
    judgedBy: currentUserData.userId
  }).then(function() {
    alert('✅ Score ' + score + ' submitted');
    loadJudgeEntries();
    if (currentUserData && currentUserData.role === 'organizer') loadOrganizerEntries();
  });
};