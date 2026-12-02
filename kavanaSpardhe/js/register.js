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

  // ===== RANDOM PASSWORD GENERATOR =====
  // Format: drushyA@ + 4 random digits (e.g. drushyA@4821)
  function generatePassword() {
    return 'drushyA@' + Math.floor(1000 + Math.random() * 9000);
  }

  function show(id) { const el = document.getElementById(id); if (el) el.classList.remove('hidden'); }
  function hide(id) { const el = document.getElementById(id); if (el) el.classList.add('hidden'); }
  function showError(msg) {
    const el = document.getElementById('reg-error');
    if (el) { el.textContent = '❌ ' + msg; el.classList.remove('hidden'); window.scrollTo(0, 0); }
  }
  function toggleLoading(s) {
    const el = document.getElementById('loading');
    if (!el) return;
    if (s) el.classList.remove('hidden');
    else setTimeout(function() { el.classList.add('hidden'); }, 100);
  }
  function capitalizeName(name) {
    return name.split(/\s+/).map(function(w) {
      if (!w) return w;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join(' ');
  }
  function buildBaseId(name, mobile) {
    const L = name.replace(/\s+/g, '').toUpperCase();
    return 'Drushya' + (L[0]||'X') + (L[2]||L[L.length-1]||'X') + (mobile[0]||'0') + (mobile[4]||'0') + (mobile[8]||'0');
  }

  function capitalizeName(name) {
    return name.split(/\s+/).map(function(w) {
      if (!w) return w;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join(' ');
  }

  // NEW: Function to check if name is English only
  function isEnglishName(name) {
    // Allows only English letters (a-z, A-Z), spaces, dots, and hyphens
    return /^[a-zA-Z\s.\-]+$/.test(name);
  }

  async function checkCompetition() {
    try {
      const snap = await db.collection('competitions').where('isOpen','==',true).limit(1).get();
      if (snap.empty) { hide('register-container'); show('closed-container'); return null; }
      const comp = { id: snap.docs[0].id, ...snap.docs[0].data() };
      hide('closed-container'); show('register-container');
      return comp;
    } catch (err) {
      console.warn('Comp check failed:', err.message);
      hide('closed-container'); show('register-container');
      return { id: 'COMP-2026-01' };
    }
  }

  async function isMobileRegistered(mobile) {
    try {
      const snap = await db.collection('users').where('mobile','==',mobile).limit(1).get();
      return !snap.empty;
    } catch (err) { return false; }
  }

  // ===== REGISTER WITH RANDOM PASSWORD =====
  async function registerUser(name, mobile, nationality, district, country, comp) {
    let userId = buildBaseId(name, mobile);
    const randomPass = generatePassword();   // unique per user
    let attempt = 0;

    while (attempt < 30) {
      try {
        await auth.createUserWithEmailAndPassword(uidToEmail(userId), randomPass);
        break;
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          userId = buildBaseId(name, mobile) + Math.floor(10 + Math.random() * 90);
          attempt++;
        } else throw err;
      }
    }
    const user = auth.currentUser;
    if (!user) throw new Error('Auth failed');

    const profile = {
      userId,
      authUid: user.uid,
      name,
      mobile,
      nationality,
      district,
      country,
      password: randomPass,                 // stored for admin lookup/reset
      competitionId: comp.id,
      role: 'contestant',
      status: 'active',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    await db.collection('users').doc(userId).set(profile);
    return { userId: userId, password: randomPass };
  }

  async function init() { await checkCompetition(); }

  document.getElementById('register-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    hide('reg-error');

    const rawName = document.getElementById('reg-name').value.trim();
    
    // NEW: Validate that name is in English
    if (!isEnglishName(rawName)) {
      showError('⚠️ ಹೆಸರು: ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಮಾತ್ರ ಬರೆಯಿರಿ (Name must be in English only)');
      return;
    }

    const name = capitalizeName(rawName);
    const mobile = document.getElementById('reg-mobile').value.trim();
    const nationality = document.querySelector('input[name="nationality"]:checked').value;
    const district = document.getElementById('reg-district').value;

    let country;
    if (nationality === 'bharatheeya') {
      country = 'India';
    } else {
      country = document.getElementById('reg-country').value.trim();
    }

    if (name.length < 3) { showError('ಹೆಸರು ತುಂಬಾ ಚಿಕ್ಕದಾಗಿದೆ'); return; }

    if (nationality === 'bharatheeya') {
      if (!/^[0-9]{10}$/.test(mobile)) { showError('ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ನಿಖರ 10 ಅಂಕೆಗಳಿರಬೇಕು'); return; }
    } else {
      if (!/^[0-9]{10,15}$/.test(mobile)) { showError('NRI ಮೊಬೈಲ್ ಸಂಖ್ಯೆ 10-15 ಅಂಕೆಗಳಿರಬೇಕು'); return; }
    }

    if (!district) { showError('ಮೂಲ ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ'); return; }
    if (nationality === 'anivaasi' && country.length < 2) { showError('NRI ಗಳು ಪ್ರಸ್ತುತ ದೇಶ ನಮೂದಿಸಿ'); return; }

    toggleLoading(true);
    try {
      const comp = await checkCompetition();
      if (!comp) { toggleLoading(false); showError('ನೋಂದಣಿ ಮುಚ್ಚಿದೆ'); return; }

      const isDup = await isMobileRegistered(mobile);
      if (isDup) { toggleLoading(false); showError('ಈ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ನೋಂದಣಿಯಾಗಿದೆ'); return; }

      const result = await registerUser(name, mobile, nationality, district, country, comp);
      toggleLoading(false);

      hide('register-container');
      show('success-container');
      document.getElementById('success-userid').textContent = result.userId;
      document.getElementById('success-password').textContent = result.password;

      await auth.signOut();
    } catch (err) {
      toggleLoading(false);
      console.error(err);
      let msg = err.message || 'ನೋಂದಣಿ ವಿಫಲ';
      if (err.code === 'auth/email-already-in-use') msg = 'User ID ಘರ್ಷಣೆ — ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ';
      showError(msg);
    }
  });

  init();
})();