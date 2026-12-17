// js/dashboard.js - Fixed: real competition title + clean dropdown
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

  let userEntriesByComp = {};
  let competitionNames = {};
  let currentSelectedCompId = null;

  const MIN_FONT = 12, MAX_FONT = 28, DEFAULT_FONT = 16;
  let currentFontSize = DEFAULT_FONT;

  window.changeFontSize = function(delta) {
    const textarea = document.getElementById('kavana-text');
    if (!textarea) return;
    currentFontSize = Math.max(MIN_FONT, Math.min(MAX_FONT, currentFontSize + delta));
    textarea.style.fontSize = currentFontSize + 'px';
    const display = document.getElementById('font-size-display');
    if (display) display.textContent = currentFontSize + 'px';
  };

  // ===== STATUS MAPPING (Updated for user-facing display) =====
function getStatusInfo(entry) {
  const status = entry.status || 'submitted';
  const evalStatus = entry.evaluationStatus || '';
  const judgeStatusText = entry.judgeStatusText || '';
  const notes = entry.judgeNotes || entry.evaluationNotes || '';

  // ===== SUBMITTED =====
  if (status === 'submitted') {
    return {
      text: 'ಕವನ ಸಲ್ಲಿಕೆಯಾಗಿದೆ',
      color: '#2ecc71',
      icon: '✅',
      subtext: '',
      notes: ''
    };
  }

  // ===== ALLOCATED =====
  if (status === 'allocated') {
    return {
      text: 'ತೀರ್ಪುಗಾರರಿಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ',
      color: '#3498db',
      icon: '📤',
      subtext: 'ತೀರ್ಪು ಬಾಕಿ ಇದೆ',
      notes: ''
    };
  }

  // ===== ORGANIZER REJECTED =====
  if (status === 'evaluated' && entry.compSelected === false) {
    return {
      text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿಲ್ಲ',
      color: '#e74c3c',
      icon: '❌',
      subtext: '',
      notes: notes ? 'ಕಾರಣ: ' + notes : ''
    };
  }

  // ===== ORGANIZER CONSIDERED (no judge decision yet) =====
  if (status === 'evaluated' && entry.compSelected === true) {
    return {
      text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ',
      color: '#f39c12',
      icon: '⏳',
      subtext: 'ತೀರ್ಪುಗಾರರ ತೀರ್ಪು ಬಾಕಿ',
      notes: ''
    };
  }

  // ===== JUDGE EVALUATED =====
  if (status === 'judge_evaluated') {
    const hasUttama = entry.judgeUttama === true;
    const hasPrashasti = entry.judgePrashasti === true;
    const hasSankalana = entry.judgeSankalana === true;

    // Case 1: Selected for BOTH
    if ((hasUttama || hasPrashasti) && hasSankalana) {
      const prizeWord = hasPrashasti ? 'ಪ್ರಶಸ್ತಿಗೆ' : 'ಉತ್ತಮ';
      return {
        text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ — ' + prizeWord + ' ಮತ್ತು ಕವನಸಂಕಲನಕ್ಕೆ ಆಯ್ಕೆ',
        color: '#f1c40f',
        icon: '🏆📚',
        subtext: 'ಅಭಿನಂದನೆಗಳು! ಎರಡೂ ವಿಭಾಗಗಳಲ್ಲಿ ಆಯ್ಕೆಯಾಗಿದೆ.',
        notes: notes ? 'ಟಿಪ್ಪಣಿ: ' + notes : ''
      };
    }

    // Case 2: Selected for PRIZE/UTTAMA only
    if (hasUttama || hasPrashasti) {
      const prizeWord = hasPrashasti ? 'ಪ್ರಶಸ್ತಿಗೆ' : 'ಉತ್ತಮ';
      return {
        text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ — ' + prizeWord + ' ಆಯ್ಕೆ',
        color: '#f1c40f',
        icon: '🏆',
        subtext: 'ಅಭಿನಂದನೆಗಳು!',
        notes: notes ? 'ಟಿಪ್ಪಣಿ: ' + notes : ''
      };
    }

    // Case 3: Selected for SANKALANA only
    if (hasSankalana) {
      return {
        text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ — ಕವನಸಂಕಲನಕ್ಕೆ ಆಯ್ಕೆ',
        color: '#9b59b6',
        icon: '📚',
        subtext: 'ಅಭಿನಂದನೆಗಳು! ನಿಮ್ಮ ಕವನ ಸಂಕಲನದಲ್ಲಿ ಪ್ರಕಟವಾಗುತ್ತದೆ.',
        notes: notes ? 'ಟಿಪ್ಪಣಿ: ' + notes : ''
      };
    }

    // ===== Case 4: CONSIDERED BUT NOT SELECTED FOR ANYTHING =====
    // This is the scenario you asked about
    return {
      text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ',
      color: '#e67e22',  // Orange (not red — it's not a rejection)
      icon: '🙏',
      subtext: 'ಭಾಗವಹಿಸಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು. ಈ ಬಾರಿ ಆಯ್ಕೆಯಾಗಿಲ್ಲ, ಮುಂದಿನ ಸ್ಪರ್ಧೆಯಲ್ಲಿ ಪ್ರಯತ್ನಿಸಿ!',
      notes: notes ? 'ತೀರ್ಪುಗಾರರ ಟಿಪ್ಪಣಿ: ' + notes : ''
    };
  }

  // ===== FALLBACK =====
  return {
    text: 'ಸ್ಥಿತಿ: ' + status,
    color: '#95a5a6',
    icon: 'ℹ️',
    subtext: '',
    notes: ''
  };
}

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

  async function getOpenCompetition() {
    try {
      const snap = await db.collection('competitions').where('isOpen','==',true).limit(1).get();
      if (snap.empty) return { isOpen: false, competitionId: null, competitionName: null };
      const doc = snap.docs[0];
      const data = doc.data();
      return { isOpen: true, competitionId: doc.id, competitionName: data.title || data.name || doc.id };
    } catch (err) {
      console.warn('Competition check failed:', err.message);
      return { isOpen: true, competitionId: 'COMP-2026-01', competitionName: 'ಕವನ ಸ್ಪರ್ಧೆ 2026' };
    }
  }

  // ===== GET ALL COMPETITIONS (sorted by createdAt, newest first) =====
  async function getAllCompetitions() {
    try {
      const snap = await db.collection('competitions').orderBy('createdAt','desc').get();
      const names = {};
      const ordered = [];
      snap.forEach(doc => {
        const data = doc.data();
        const name = data.title || data.name || doc.id;
        names[doc.id] = name;
        ordered.push(doc.id);
      });
      return { names, ordered };
    } catch (err) {
      // Fallback without orderBy
      try {
        const snap2 = await db.collection('competitions').get();
        const names = {};
        const ordered = [];
        snap2.forEach(doc => {
          const data = doc.data();
          names[doc.id] = data.title || data.name || doc.id;
          ordered.push(doc.id);
        });
        return { names, ordered };
      } catch (err2) {
        console.warn('Failed to load competitions:', err2);
        return { names: {}, ordered: [] };
      }
    }
  }

  // ===== GET USER ENTRIES — maps legacy entries to most recent competition =====
  async function getUserEntries(authUid, fallbackCompId) {
    try {
      const snap = await db.collection('entries').where('authUid','==',authUid).get();
      const entries = {};
      snap.forEach(doc => {
        const data = doc.data();
        let compId = data.competitionId;

        // FIX: If entry has no competitionId, assign to fallback (most recent competition)
        if (!compId) {
          compId = fallbackCompId || 'legacy';
          // Also update the entry in Firestore so next time it's correct
          doc.ref.update({ competitionId: compId }).catch(() => {});
        }

        entries[compId] = { id: doc.id, ...data };
      });
      return entries;
    } catch (err) {
      console.error('Entry lookup error:', err);
      return {};
    }
  }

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

  function trimPoem(text) {
    if (!text) return '';
    var lines = text.split(/\r?\n/);
    while (lines.length > 0 && lines[0].trim() === '') lines.shift();
    while (lines.length > 0 && lines[lines.length-1].trim() === '') lines.pop();
    var result = [];
    var prevBlank = false;
    for (var i = 0; i < lines.length; i++) {
      var isBlank = lines[i].trim() === '';
      if (isBlank && prevBlank) continue;
      result.push(lines[i]);
      prevBlank = isBlank;
    }
    return result.join('\n');
  }

  function generateKavanaId() { return 'KAVANA' + Math.floor(1000 + Math.random() * 9000); }

  const poemField = document.getElementById('kavana-text');
  const lineCounter = document.getElementById('line-counter');
  if (poemField && lineCounter) {
    poemField.addEventListener('input', function() {
      const n = countLines(this.value);
      lineCounter.textContent = 'ಸಾಲುಗಳು: ' + n + ' / 6';
      if (n > 6) { lineCounter.classList.add('over'); lineCounter.textContent = '⚠️ ಸಾಲುಗಳು: ' + n + ' / 6'; }
      else lineCounter.classList.remove('over');
    });
  }

  window.toggleRules = function() {
    const c = document.getElementById('rules-content');
    const b = document.getElementById('rules-toggle');
    if (c.classList.contains('hidden')) { c.classList.remove('hidden'); b.textContent = 'less <<'; }
    else { c.classList.add('hidden'); b.textContent = 'more >>'; }
  };

function showReceiptFor(entry) {
  const receiptContainer = document.getElementById('receipt-container');
  receiptContainer.classList.remove('hidden');

  document.getElementById('view-poem-title').textContent = entry.kavanaTitle || '—';
  document.getElementById('view-poem-text').textContent = trimPoem(entry.kavanaText) || '—';

  const statusInfo = getStatusInfo(entry);
  const statusEl = document.getElementById('status-display');
  if (statusEl) {
    let html = '<div style="text-align:center;">';
    html += '<span style="background:' + statusInfo.color + '; color:#fff; padding:10px 20px; border-radius:20px; font-weight:700; font-size:1rem; display:inline-block;">' + statusInfo.icon + ' ' + statusInfo.text + '</span>';

    // Show subtext (encouragement message)
    if (statusInfo.subtext) {
      html += '<div style="margin-top:12px; padding:10px; background:rgba(230,126,34,.15); border-radius:8px; font-size:.9rem; color:#fbbf24; font-weight:600;">' + statusInfo.subtext + '</div>';
    }

    // Show notes if any
    if (statusInfo.notes) {
      html += '<div style="margin-top:8px; padding:10px; background:rgba(10,37,64,.5); border-radius:8px; font-size:.85rem; color:#e0f2fe; font-style:italic;">' + statusInfo.notes + '</div>';
    }

    html += '</div>';
    statusEl.innerHTML = html;
    statusEl.classList.remove('hidden');
  }
}
  // ===== POPULATE DROPDOWN (CLEAN: only competition title, no status) =====
  function populateCompetitionDropdown() {
    const select = document.getElementById('competition-select');
    select.innerHTML = '';

    const compIds = Object.keys(userEntriesByComp);
    if (compIds.length === 0) return;

    compIds.forEach(compId => {
      const compName = competitionNames[compId] || compId;
      const option = document.createElement('option');
      option.value = compId;
      // FIX: Only show competition name, no status
      option.textContent = compName;
      select.appendChild(option);
    });

    currentSelectedCompId = compIds[0];
    select.value = currentSelectedCompId;
  }

  window.onCompetitionChange = function() {
    const select = document.getElementById('competition-select');
    const compId = select.value;
    if (!compId || !userEntriesByComp[compId]) return;
    currentSelectedCompId = compId;
    showReceiptFor(userEntriesByComp[compId]);
  };

  // ===== SMART DASHBOARD LOADER =====
  async function loadDashboard(uid, profile) {
    try {
      document.getElementById('dash-userid').textContent = profile.userId;
      document.getElementById('dash-name').textContent = profile.name;
      const locationText = (profile.district || '—') + ', ' + (profile.country || '—');
      document.getElementById('dash-district').textContent = locationText;

      // Step 1: Get open competition
      const comp = await getOpenCompetition();

      // Step 2: Get all competitions (ordered)
      const compData = await getAllCompetitions();
      competitionNames = compData.names;

      // Step 3: Get user entries — use most recent competition as fallback for legacy
      const fallbackCompId = compData.ordered[0] || comp.competitionId;
      const userEntries = await getUserEntries(uid, fallbackCompId);
      userEntriesByComp = userEntries;

      const formContainer = document.getElementById('submission-form-container');
      const closedBanner = document.getElementById('competition-closed');
      const receiptContainer = document.getElementById('receipt-container');
      const compSelector = document.getElementById('competition-selector');
      const closedTitle = document.getElementById('closed-title');

      const hasEntries = Object.keys(userEntries).length > 0;

      console.log('Competition names:', competitionNames);
      console.log('User entries keys:', Object.keys(userEntries));

      if (hasEntries) {
        closedBanner.classList.add('hidden');
        formContainer.classList.add('hidden');
        compSelector.classList.remove('hidden');
        receiptContainer.classList.remove('hidden');

        populateCompetitionDropdown();
        showReceiptFor(userEntries[currentSelectedCompId]);

      } else if (!comp.isOpen) {
        compSelector.classList.add('hidden');
        formContainer.classList.add('hidden');
        receiptContainer.classList.add('hidden');
        closedBanner.classList.remove('hidden');

        const compName = comp.competitionName || 'ಸ್ಪರ್ಧೆ';
        closedTitle.textContent = '⏰ ' + compName + ' ಅವಧಿ ಮುಗಿದಿದೆ';

      } else {
        compSelector.classList.add('hidden');
        closedBanner.classList.add('hidden');
        receiptContainer.classList.add('hidden');
        formContainer.classList.remove('hidden');
        const statusEl = document.getElementById('status-display');
        if (statusEl) statusEl.classList.add('hidden');
      }
    } catch (err) {
      console.error('Dashboard load error:', err);
      alert('Error: ' + err.message);
    } finally {
      toggleLoading(false);
    }
  }

  auth.onAuthStateChanged(async function(user) {
    if (!user) { window.location.href = 'index.html'; return; }
    toggleLoading(true);
    try {
      const profile = await findUserProfile(user.uid);
      if (!profile) { await auth.signOut(); toggleLoading(false); window.location.href = 'index.html'; return; }
      const role = profile.role || 'contestant';
      if (role === 'organizer' || role === 'evaluator' || role === 'judge') { window.location.href = 'manage.html'; return; }
      await loadDashboard(user.uid, profile);
    } catch (err) {
      console.error('Auth error:', err);
      toggleLoading(false);
      window.location.href = 'index.html';
    }
  });

  window.handleLogout = async function() {
    try { sessionStorage.removeItem('userProfile'); } catch(e) {}
    toggleLoading(true);
    try { await auth.signOut(); toggleLoading(false); window.location.href = 'index.html'; }
    catch (err) { console.error('Logout error:', err); toggleLoading(false); window.location.href = 'index.html'; }
  };

  document.getElementById('kavana-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    const comp = await getOpenCompetition();
    if (!comp.isOpen) {
      const compName = comp.competitionName || 'ಸ್ಪರ್ಧೆ';
      alert('⏰ ' + compName + ' ಅವಧಿ ಮುಗಿದಿದೆ. ಮುಂದಿನ ಸ್ಪರ್ಧೆಯ ಅವಧಿ ತಿಳಿಸಲಾಗುವುದು.');
      window.location.reload();
      return;
    }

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
        userId: profile.userId,
        authUid: user.uid,
        participantName: profile.name,
        district: profile.district,
        country: profile.country || '',
        nationality: profile.nationality || 'bharatheeya',
        competitionId: comp.competitionId,
        kavanaId: kavanaId,
        kavanaTitle: title,
        kavanaText: text,
        judgeCode: judgeCode,
        agreedToPublish: perm.value === 'yes',
        isOriginalWork: orig,
        status: 'submitted',
        submittedAt: firebase.firestore.FieldValue.serverTimestamp()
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