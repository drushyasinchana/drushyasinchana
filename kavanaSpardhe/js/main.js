// Main Page Logic - Registration, Login, Dashboard, Submission

document.addEventListener('DOMContentLoaded', function() {
  if (!checkBrowserCompatibility()) return;

  // Auth state listener
  handleAuthStateChange(function(uid, userData) {
    if (userData) {
      loadDashboard(uid, userData);
    } else {
      showView('home-view');
    }
  });

  // Register form
  var regForm = document.getElementById('register-form');
  if (regForm) {
    regForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var name = document.getElementById('reg-name').value.trim();
      var mobile = document.getElementById('reg-mobile').value.trim();
      var district = document.getElementById('reg-district').value;
      var password = document.getElementById('reg-password').value;

      if (!name || !mobile || !district || !password) {
        alert('Please fill all fields');
        return;
      }
      if (password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
      }

      registerUser(name, mobile, district, password,
        function(userId) {
          alert('✅ ನೋಂದಣಿ ಯಶಸ್ವಿ!\n\nನಿಮ್ಮ User ID: ' + userId + '\n\n⚠️ ಈ ID ಅನ್ನು ಲಾಗಿನ್‌ಗೆ ಬಳಸಿ.');
        },
        function(err) {
          alert('❌ ' + err);
        }
      );
    });
  }

  // Login form
  var loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var userId = document.getElementById('login-userid').value.trim().toUpperCase();
      var password = document.getElementById('login-password').value;

      if (!userId || !password) {
        alert('Enter User ID and Password');
        return;
      }

      loginUser(userId, password,
        function() { /* Auth state change handles redirect */ },
        function(err) { alert('❌ ' + err); }
      );
    });
  }

  // Poem submission form
  var kavanaForm = document.getElementById('kavana-form');
  if (kavanaForm) {
    kavanaForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var user = auth.currentUser;
      if (!user) { alert('Please login'); return; }

      var title = document.getElementById('kavana-title').value.trim();
      var text = document.getElementById('kavana-text').value;
      var permission = document.querySelector('input[name="permission"]:checked');
      var isOriginal = document.getElementById('check-original').checked;

      if (!permission) {
        alert('Please select publication permission');
        return;
      }
      if (!isOriginal) {
        alert('Please confirm original work declaration');
        return;
      }

      var validation = isValidKannada(text);
      if (!validation.valid) {
        alert('⚠️ ' + validation.msg);
        return;
      }

      toggleLoading(true);

      // Get user data for district
      db.collection('users').doc(user.uid).get().then(function(doc) {
        if (!doc.exists) { toggleLoading(false); return; }
        var userData = doc.data();
        var district = userData.district;
        var judgeCode = generateJudgeCode(district);

        // Check if already submitted
        return db.collection('entries').doc(user.uid).get().then(function(entryDoc) {
          if (entryDoc.exists) {
            toggleLoading(false);
            alert('⚠️ You have already submitted a poem');
            loadDashboard(user.uid, userData);
            return;
          }

          // Save entry
          return db.collection('entries').doc(user.uid).set({
            userId: userData.userId,
            participantName: userData.name,
            district: district,
            kavanaTitle: sanitizeInput(title),
            kavanaText: text,
            judgeCode: judgeCode,
            agreedToPublish: permission.value === 'yes',
            isOriginalWork: isOriginal,
            status: 'submitted',
            submittedAt: firebase.firestore.FieldValue.serverTimestamp()
          }).then(function() {
            toggleLoading(false);
            alert('✅ ಕವನ ಸಲ್ಲಿಕೆಯಾಗಿದೆ!');
            loadDashboard(user.uid, userData);
          });
        });
      }).catch(function(err) {
        toggleLoading(false);
        alert('Error: ' + err.message);
      });
    });
  }
});

function loadDashboard(uid, userData) {
  document.getElementById('dash-name').textContent = userData.name;
  document.getElementById('dash-district').textContent = userData.district + ' • ' + userData.userId;
  document.getElementById('dash-mobile').textContent = userData.mobile;
  document.getElementById('dash-email').textContent = userData.userId + '@drushya.local';

  db.collection('settings').doc('competition').get().then(function(doc) {
    var isOpen = doc.exists ? doc.data().isOpen : false;
    var banner = document.getElementById('status-banner');

    if (!isOpen) {
      banner.innerHTML = '⏳ ಸ್ಪರ್ಧೆ ಶೀಘ್ರದಲ್ಲೇ ಆರಂಭ';
      banner.className = 'blue-card rounded-xl p-4 text-center font-bold text-blue-200';
      document.getElementById('submission-form-container').classList.add('hidden');
      document.getElementById('receipt-container').classList.add('hidden');
    } else {
      banner.innerHTML = '✅ ಸ್ಪರ್ಧೆ ತೆರೆದಿದೆ!';
      banner.className = 'blue-card rounded-xl p-4 text-center font-bold text-orange-400';

      return db.collection('entries').doc(uid).get().then(function(entryDoc) {
        if (entryDoc.exists) {
          document.getElementById('submission-form-container').classList.add('hidden');
          document.getElementById('receipt-container').classList.remove('hidden');
          document.getElementById('receipt-userid').textContent = userData.userId;
          document.getElementById('receipt-code').textContent = entryDoc.data().judgeCode;
        } else {
          document.getElementById('submission-form-container').classList.remove('hidden');
          document.getElementById('receipt-container').classList.add('hidden');
        }
      });
    }
  }).then(function() {
    showView('dashboard-view');
  }).catch(function(err) {
    alert('Error loading dashboard: ' + err.message);
  });
}

// Make logout available globally
window.handleLogout = doLogout;