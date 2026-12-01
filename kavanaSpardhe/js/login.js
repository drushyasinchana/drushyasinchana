// js/login.js - Fast Login (no spinner on redirect, profile cached)
(function() {
  'use strict';

  const firebaseConfig = {
    apiKey: "AIzaSyA4k19SW6VyiNQtqO41mcE2JO05SdWncJU",
    authDomain: "drushyasinchana-7dd80.firebaseapp.com",
    projectId: "drushyasinchana-7dd80",
    storageBucket: "drushyasinchana-7dd80.firebasestorage.app",
    messagingSenderId: "1067835046050",
    appId: "1:1067835046050:web:31423b7cf955dcdcdf7ffb"
  };

  firebase.initializeApp(firebaseConfig);
  const db = firebase.firestore();
  const auth = firebase.auth();
  const uidToEmail = (u) => u.toLowerCase().trim() + '@drushya.local';

  let redirecting = false;

  function showError(msg) {
    const el = document.getElementById('login-error');
    if (el) { el.textContent = '❌ ' + msg; el.classList.remove('hidden'); window.scrollTo(0,0); }
  }
  function hideError() {
    const el = document.getElementById('login-error');
    if (el) el.classList.add('hidden');
  }
  function toggleLoading(s) {
    const el = document.getElementById('loading');
    if (!el) return;
    if (s) el.classList.remove('hidden');
    else setTimeout(function(){ el.classList.add('hidden'); }, 50);
  }

  // Find profile — uses sessionStorage cache for speed
  async function findUserProfile(authUid) {
    // Check cache first
    const cached = sessionStorage.getItem('userProfile');
    if (cached) {
      try {
        const p = JSON.parse(cached);
        if (p.authUid === authUid) return p;
      } catch(e) {}
    }
    const snap = await db.collection('users').where('authUid','==',authUid).limit(1).get();
    if (snap.empty) return null;
    const profile = { ...snap.docs[0].data() };
    try { sessionStorage.setItem('userProfile', JSON.stringify(profile)); } catch(e) {}
    return profile;
  }

  // Redirect WITHOUT showing spinner (faster UX)
  function goToProfile(user) {
    if (!user || redirecting) return;
    redirecting = true;
    // Don't show loading — just redirect silently
    findUserProfile(user.uid).then(function(profile) {
      if (!profile) {
        redirecting = false;
        auth.signOut();
        showError('ಖಾತೆ ಪ್ರೊಫೈಲ್ ಕಂಡುಬಂದಿಲ್ಲ. ಮತ್ತೆ ನೋಂದಣಿ ಮಾಡಿ.');
        return;
      }
      const role = profile.role || 'contestant';
      if (role === 'organizer' || role === 'evaluator' || role === 'judge') {
        window.location.href = 'manage.html';
      } else {
        window.location.href = 'dashboard.html';
      }
    }).catch(function(err) {
      console.error('goToProfile error:', err);
      redirecting = false;
      let msg = 'ಲಾಗಿನ್ ನಂತರ ದೋಷ';
      if (err.code === 'permission-denied') msg = 'Firestore ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ.';
      else if (err.message) msg = 'ದೋಷ: ' + err.message;
      showError(msg);
    });
  }

  // Persistent listener
  auth.onAuthStateChanged(function(user) {
    if (user) {
      goToProfile(user);
    } else {
      redirecting = false;
      toggleLoading(false);
    }
  });

  document.getElementById('login-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    hideError();
    const userId = document.getElementById('login-userid').value.trim();
    const password = document.getElementById('login-password').value;

    if (!userId) { showError('User ID ನಮೂದಿಸಿ'); return; }
    if (!password) { showError('ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ'); return; }

    toggleLoading(true);
    try {
      await auth.signInWithEmailAndPassword(uidToEmail(userId), password);
      goToProfile(auth.currentUser);
    } catch (err) {
      toggleLoading(false);
      let msg = 'ತಪ್ಪಾದ User ID ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್';
      if (err.code === 'auth/user-not-found') msg = 'User ID ಕಂಡುಬಂದಿಲ್ಲ.';
      else if (err.code === 'auth/wrong-password') msg = 'ತಪ್ಪಾದ ಪಾಸ್‌ವರ್ಡ್.';
      else if (err.code === 'auth/invalid-email') msg = 'ತಪ್ಪಾದ User ID ಫಾರ್ಮ್ಯಾಟ್.';
      else if (err.code === 'auth/too-many-requests') msg = 'ಹಲವು ಪ್ರಯತ್ನಗಳು. ಸ್ವಲ್ಪ ಕಾಯಿರಿ.';
      showError(msg);
    }
  });
})();