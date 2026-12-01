// js/dashboard.js - Contestant Dashboard with Status Display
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

  const DISTRICT_CODES = {
    "ಬೆಂಗಳೂರು ನಗರ":"BLR","ಮೈಸೂರು":"MYS","ಧಾರವಾಡ":"DHR","ಹಾವೇರಿ":"HAV","ಬೆಳಗಾವಿ":"BEL",
    "ಕಲಬುರಗಿ":"KLB","ಬಳ್ಳಾರಿ":"BAL","ರಾಯಚೂರು":"RYC","ಗದಗ":"GAD","ಚಿಕ್ಕಮಗಳೂರು":"CKM",
    "ಶಿವಮೊಗ್ಗ":"SMG","ತುಮಕೂರು":"TMK","ದಕ್ಷಿಣ ಕನ್ನಡ":"DK","ಉಡುಪಿ":"UDP","ಉತ್ತರ ಕನ್ನಡ":"UK",
    "ಕೊಡಗು":"KDG","ಹಾಸನ":"HAS","ಚಾಮರಾಜನಗರ":"CHM","ಮಂಡ್ಯ":"MND","ಚಿತ್ರದುರ್ಗ":"CTD",
    "ದಾವಣಗೆರೆ":"DVG","ಚಿಕ್ಕಬಳ್ಳಾಪುರ":"CBP","ಕೋಲಾರ":"KLR","ಕೊಪ್ಪಳ":"KPL","ಬಾಗಲಕೋಟೆ":"BAG",
    "ಬೀದರ್":"BID","ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ":"BGR","ರಾಮನಗರ":"RMN","ಯಾದಗಿರಿ":"YDG","ವಿಜಯಪುರ":"VJP","ವಿಜಯನಗರ":"VJN"
  };

  // ===== STATUS MAPPING =====
  function getStatusInfo(entry) {
    const status = entry.status || 'submitted';
    const evalStatus = entry.evaluationStatus || '';

    if (status === 'submitted') {
      return { text: 'ಕವನ ಸಲ್ಲಿಕೆಯಾಗಿದೆ', color: '#2ecc71', icon: '✅' };
    }
    if (status === 'allocated') {
      return { text: 'ಕವನ ತೀರ್ಪುಗಾರರಿಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ', color: '#3498db', icon: '📤' };
    }
    if (status === 'evaluated') {
      if (evalStatus === 'selected_prize') {
        return { text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ 🏆', color: '#f1c40f', icon: '🏆' };
      }
      if (evalStatus === 'selected_sankalana') {
        return { text: 'ಕವನ ಸಂಕಲನಕ್ಕೆ ಆಯ್ಕೆಯಾಗಿದೆ 📚', color: '#9b59b6', icon: '📚' };
      }
      if (evalStatus === 'rejected') {
        return { text: 'ತಿರಸ್ಕೃತವಾಗಿದೆ', color: '#e74c3c', icon: '❌' };
      }
      return { text: 'ಮೌಲ್ಯಮಾಪನ ಪೂರ್ಣವಾಗಿದೆ', color: '#95a5a6', icon: '✔️' };
    }
    return { text: 'ಸ್ಥಿತಿ: ' + status, color: '#95a5a6', icon: 'ℹ️' };
  }

  // ===== UI HELPERS =====
  function toggleLoading(s) {
    const el = document.getElementById('loading');
    if (!el) return;
    if (s) el.classList.remove('hidden');
    else setTimeout(function() { el.classList.add('hidden'); }, 100);
  }

  function findUserProfile(authUid) {
    return db.collection('users').where('authUid','==',authUid).limit(1).get()
      .then(snap => snap.empty ? null : { ...snap.docs[0].data() });
  }

  // ===== VALIDATION =====
  function isKannadaOnly(text) {
    if (!text || !text.trim()) return { ok: false, msg: 'ಖಾಲಿ ಇದೆ' };
    if (/[a-zA-Z0-9]/.test(text)) return { ok: false, msg: 'ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರ/ಸಂಖ್ಯೆಗಳಿವೆ' };
    if (!/[\u0C80-\u0CFF]/.test(text)) return { ok: false, msg: 'ಕನ್ನಡ ಅಕ್ಷರಗಳಿಲ್ಲ' };
    return { ok: true };
  }

  function countLines(text) {
    if (!text) return 0;
    return text.split(/\r?\n/).filter(l => l.trim().length > 0).length;
  }

  // Trim poem: remove leading/trailing blank lines AND collapse multiple internal blank lines to one
  function trimPoem(text) {
    if (!text) return '';
    var lines = text.split(/\r?\n/);
    while (lines.length > 0 && lines[0].trim() === '') lines.shift();
    while (lines.length > 0 && lines[lines.length-1].trim() === '') lines.pop();
    // Collapse consecutive blank lines into one
    var result = [];
    var prevBlank = false;
    for (var i = 0; i < lines.length; i++) {
      var isBlank = lines[i].trim() === '';
      if (isBlank && prevBlank) continue; // skip extra blank lines
      result.push(lines[i]);
      prevBlank = isBlank;
    }
    return result.join('\n');
  }

  function generateKavanaId() { return 'KAVANA' + Math.floor(1000 + Math.random() * 9000); }

  // ===== LINE COUNTER =====
  const poemField = document.getElementById('kavana-text');
  const lineCounter = document.getElementById('line-counter');
  if (poemField && lineCounter) {
    poemField.addEventListener('input', function() {
      const n = countLines(this.value);
      lineCounter.textContent = 'ಸಾಲುಗಳು: ' + n + ' / 6';
      if (n > 6) {
        lineCounter.classList.add('over');
        lineCounter.textContent = '⚠️ ಸಾಲುಗಳು: ' + n + ' / 6';
      } else {
        lineCounter.classList.remove('over');
      }
    });
  }

  // ===== RULES TOGGLE =====
  window.toggleRules = function() {
    const c = document.getElementById('rules-content');
    const b = document.getElementById('rules-toggle');
    if (c.classList.contains('hidden')) { c.classList.remove('hidden'); b.textContent = 'less <<'; }
    else { c.classList.add('hidden'); b.textContent = 'more >>'; }
  };

  // ===== DASHBOARD LOADER =====
  async function loadDashboard(uid, profile) {
    try {
      document.getElementById('dash-userid').textContent = profile.userId;
      document.getElementById('dash-name').textContent = profile.name;
      const locationText = (profile.district || '—') + ', ' + (profile.country || '—');
      document.getElementById('dash-district').textContent = locationText;

      const es = await db.collection('entries').where('authUid','==',uid).limit(1).get();
      if (!es.empty) {
        const ed = es.docs[0].data();
        document.getElementById('submission-form-container').classList.add('hidden');
        document.getElementById('receipt-container').classList.remove('hidden');
        document.getElementById('view-poem-title').textContent = ed.kavanaTitle;
        document.getElementById('view-poem-text').textContent = trimPoem(ed.kavanaText);

        // Show status
        const statusInfo = getStatusInfo(ed);
        const statusEl = document.getElementById('status-display');
        if (statusEl) {
          statusEl.innerHTML = '<span style="background:' + statusInfo.color + '; color:#fff; padding:8px 16px; border-radius:20px; font-weight:700; font-size:1rem; display:inline-block;">' + statusInfo.icon + ' ' + statusInfo.text + '</span>';
          statusEl.classList.remove('hidden');
        }
      } else {
        document.getElementById('receipt-container').classList.add('hidden');
        document.getElementById('submission-form-container').classList.remove('hidden');
        const statusEl = document.getElementById('status-display');
        if (statusEl) statusEl.classList.add('hidden');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      toggleLoading(false);
    }
  }

  // ===== AUTH LISTENER =====
  auth.onAuthStateChanged(async function(user) {
    if (!user) {
      window.location.href = 'index.html';
      return;
    }
    toggleLoading(true);
    try {
      const profile = await findUserProfile(user.uid);
      if (!profile) {
        await auth.signOut();
        toggleLoading(false);
        window.location.href = 'index.html';
        return;
      }
      const role = profile.role || 'contestant';
      if (role === 'organizer' || role === 'evaluator' || role === 'judge') {
        window.location.href = 'manage.html';
        return;
      }
      await loadDashboard(user.uid, profile);
    } catch (err) {
      console.error('Auth error:', err);
      toggleLoading(false);
      window.location.href = 'index.html';
    }
  });

  // ===== LOGOUT =====
  window.handleLogout = async function() {
    // Clear cached profile
    try { sessionStorage.removeItem('userProfile'); } catch(e) {}
    toggleLoading(true);
    try {
      await auth.signOut();
      toggleLoading(false);
      window.location.href = 'index.html';
    } catch (err) {
      console.error('Logout error:', err);
      toggleLoading(false);
      window.location.href = 'index.html';
    }
  };

  // ===== FORM SUBMIT =====
  document.getElementById('kavana-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    const title = document.getElementById('kavana-title').value.trim();
    const text = trimPoem(document.getElementById('kavana-text').value);
    const perm = document.querySelector('input[name="permission"]:checked');
    const orig = document.getElementById('check-original').checked;

    const tc = isKannadaOnly(title);
    if (!tc.ok) { alert('⚠️ ಶೀರ್ಷಿಕೆ: ' + tc.msg); return; }
    const xc = isKannadaOnly(text);
    if (!xc.ok) { alert('⚠️ ಕವನ: ' + xc.msg); return; }
    const lines = countLines(text);
    if (lines > 6) { alert('⚠️ ಗರಿಷ್ಠ 6 ಸಾಲುಗಳು. ನಿಮ್ಮ ಕವನದಲ್ಲಿ ' + lines + ' ಸಾಲುಗಳಿವೆ.'); return; }
    if (lines < 1) { alert('⚠️ ಕವನ ಖಾಲಿ ಇದೆ'); return; }
    if (!perm) { alert('ಪ್ರಕಟಣೆ ಒಪ್ಪಿಗೆ ಆಯ್ಕೆಮಾಡಿ'); return; }
    if (!orig) { alert('ನಿಯಮಗಳನ್ನು ಒಪ್ಪಿಕೊಳ್ಳಿ'); return; }

    toggleLoading(true);
    try {
      const profile = await findUserProfile(user.uid);
      const code = DISTRICT_CODES[profile.district] || 'GEN';
      const judgeCode = 'DS-' + code + '-' + Math.floor(100 + Math.random() * 900);
      const kavanaId = generateKavanaId();
      await db.collection('entries').doc(profile.userId).set({
        userId: profile.userId, authUid: user.uid, participantName: profile.name,
        district: profile.district, country: profile.country || '', nationality: profile.nationality || 'bharatheeya',
        kavanaId: kavanaId, kavanaTitle: title, kavanaText: text, judgeCode: judgeCode,
        agreedToPublish: perm.value === 'yes', isOriginalWork: orig,
        status: 'submitted', submittedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      toggleLoading(false);
      alert('✅ ಕವನ ಸಲ್ಲಿಕೆಯಾಗಿದೆ!');
      await loadDashboard(user.uid, profile);
    } catch (err) {
      toggleLoading(false);
      alert('❌ ' + err.message);
    }
  });

})();