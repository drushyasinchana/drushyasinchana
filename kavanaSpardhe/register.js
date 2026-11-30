// register.js - Registration Page Logic
// DrushyaSinchana Kavana Spardhe

(function() {
  'use strict';

  // ===== FIREBASE CONFIG =====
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
  const COMMON_PASS = "drushyA@1234";
  const uidToEmail = (u) => u.toLowerCase().trim() + '@drushya.local';

  // ===== UI HELPERS =====
  function show(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function hide(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function showError(msg) {
    const el = document.getElementById('reg-error');
    if (el) {
      el.textContent = '❌ ' + msg;
      el.classList.remove('hidden');
      window.scrollTo(0, 0);
    }
  }

  function hideError() {
    const el = document.getElementById('reg-error');
    if (el) el.classList.add('hidden');
  }

  function toggleLoading(s) {
    const el = document.getElementById('loading');
    if (!el) return;
    if (s) {
      el.classList.remove('hidden');
    } else {
      // Safety timeout to prevent permanent hang
      setTimeout(function() {
        el.classList.add('hidden');
      }, 100);
    }
  }

  // ===== USER ID GENERATOR =====
  // Drushya + 1st & 3rd letter of name + 1st, 5th, 9th digit of mobile
  function buildBaseId(name, mobile) {
    const letters = name.replace(/\s+/g, '').toUpperCase();
    const l1 = letters[0] || 'X';
    const l3 = letters[2] || letters[letters.length - 1] || 'X';
    const m1 = mobile[0] || '0';
    const m5 = mobile[4] || '0';
    const m9 = mobile[8] || '0';
    return 'Drushya' + l1 + l3 + m1 + m5 + m9;
  }

  // ===== CHECK COMPETITION STATUS =====
  async function checkCompetition() {
    try {
      const snap = await db.collection('competitions')
        .where('isOpen', '==', true)
        .limit(1)
        .get();

      if (snap.empty) {
        hide('register-container');
        show('closed-container');
        document.getElementById('status-banner').textContent = '⏳ ನೋಂದಣಿ ಮುಚ್ಚಿದೆ';
        document.getElementById('status-banner').className = 'blue-card rounded-xl p-3 text-center font-bold text-sm mb-4 text-blue-200';
        return null;
      }

      const comp = { id: snap.docs[0].id, ...snap.docs[0].data() };
      document.getElementById('status-banner').textContent = '✅ ನೋಂದಣಿ ತೆರೆದಿದೆ (' + comp.id + ')';
      document.getElementById('status-banner').className = 'blue-card rounded-xl p-3 text-center font-bold text-sm mb-4 text-orange-400';
      hide('closed-container');
      show('register-container');
      return comp;
    } catch (err) {
      console.error('Competition check error:', err);
      document.getElementById('status-banner').textContent = '⚠️ ದೋಷ ಸಂಭವಿಸಿದೆ';
      return null;
    }
  }

  // ===== CHECK DUPLICATE MOBILE =====
  async function isMobileRegistered(mobile) {
    const snap = await db.collection('users')
      .where('mobile', '==', mobile)
      .limit(1)
      .get();
    return !snap.empty;
  }

  // ===== REGISTER USER =====
  async function registerUser(name, mobile, district, comp) {
    // Step 1: Generate unique User ID
    let userId = buildBaseId(name, mobile);
    let attempt = 0;

    while (attempt < 30) {
      try {
        await auth.createUserWithEmailAndPassword(uidToEmail(userId), COMMON_PASS);
        break; // Success
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          // Add random 2-digit suffix and retry
          userId = buildBaseId(name, mobile) + Math.floor(10 + Math.random() * 90);
          attempt++;
        } else {
          throw err;
        }
      }
    }

    const user = auth.currentUser;
    if (!user) throw new Error('Authentication failed');

    // Step 2: Save profile to users/ collection
    await db.collection('users').doc(userId).set({
      userId: userId,
      authUid: user.uid,
      name: name,
      mobile: mobile,
      district: district,
      competitionId: comp.id,
      role: 'contestant',
      status: 'active',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    return userId;
  }

  // ===== INIT ON LOAD =====
  async function init() {
    await checkCompetition();
  }

  // ===== FORM SUBMISSION =====
  document.getElementById('register-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    hideError();

    const name = document.getElementById('reg-name').value.trim();
    const mobile = document.getElementById('reg-mobile').value.trim();
    const district = document.getElementById('reg-district').value;

    // Validation
    if (name.length < 3) {
      showError('ಹೆಸರು ತುಂಬಾ ಚಿಕ್ಕದಾಗಿದೆ (ಕನಿಷ್ಠ 3 ಅಕ್ಷರ)');
      return;
    }
    if (!/^[0-9]{10}$/.test(mobile)) {
      showError('10 ಅಂಕೆಗಳ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ');
      return;
    }
    if (!district) {
      showError('ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ');
      return;
    }

    toggleLoading(true);

    try {
      // Re-check competition is still open
      const comp = await checkCompetition();
      if (!comp) {
        toggleLoading(false);
        showError('ನೋಂದಣಿ ಮುಚ್ಚಿದೆ');
        return;
      }

      // Check duplicate mobile
      const isDup = await isMobileRegistered(mobile);
      if (isDup) {
        toggleLoading(false);
        showError('ಈ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ನೋಂದಣಿಯಾಗಿದೆ');
        return;
      }

      // Register
      const userId = await registerUser(name, mobile, district, comp);

      toggleLoading(false);

      // Show success
      document.getElementById('success-userid').textContent = userId;
      hide('register-container');
      show('success-container');

      // Sign out so they can login fresh
      await auth.signOut();

    } catch (err) {
      toggleLoading(false);
      console.error('Registration error:', err);

      let msg = err.message || 'ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ';
      if (err.code === 'auth/email-already-in-use') {
        msg = 'User ID ಘರ್ಷಣೆ — ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ';
      } else if (err.code === 'auth/weak-password') {
        msg = 'ಪಾಸ್‌ವರ್ಡ್ ದುರ್ಬಲವಾಗಿದೆ';
      } else if (err.code === 'permission-denied') {
        msg = 'ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ';
      }

      showError(msg);
    }
  });

  // ===== START =====
  init();

})();