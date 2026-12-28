// js/dashboard.js - Tabbed layout: Active + Previous competitions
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

  // ===== STATE =====
  let userEntriesByComp = {};
  let competitionNames = {};
  let openCompetitionId = null;
  let openCompData = null;

  // ===== STATUS MAPPING =====
  function getStatusInfo(entry) {
    const status = entry.status || 'submitted';
//    const notes = entry.judgeNotes || entry.evaluationNotes || '';
const notes= entry.evaluationNotes || '';

    if (status === 'submitted') {
      return { text: 'ಕವನ ಸಲ್ಲಿಕೆಯಾಗಿದೆ', color: '#2ecc71', icon: '✅', subtext: '', notes: '' };
    }
    if (status === 'allocated') {
      return { text: 'ತೀರ್ಪುಗಾರರಿಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ', color: '#3498db', icon: '📤', subtext: 'ತೀರ್ಪು ಬಾಕಿ ಇದೆ', notes: '' };
    }
    if (status === 'evaluated') {
      if (entry.compSelected === false) {
        return { text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿಲ್ಲ', color: '#e74c3c', icon: '❌', subtext: '', notes: notes ? 'ಕಾರಣ: ' + notes : '' };
      }
      return { text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ', color: '#f39c12', icon: '⏳', subtext: 'ತೀರ್ಪುಗಾರರ ತೀರ್ಪು ಬಾಕಿ', notes: '' };
    }
    if (status === 'judge_evaluated') {
      const hasUttama = entry.judgeUttama === true;
      const hasPrashasti = entry.judgePrashasti === true;
      const hasSankalana = entry.judgeSankalana === true;

      if ((hasUttama || hasPrashasti) && hasSankalana) {
        const prizeWord = hasPrashasti ? 'ಪ್ರಶಸ್ತಿಗೆ' : 'ಉತ್ತಮ';
        return { text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ — ' + prizeWord + ' ಮತ್ತು ಕವನಸಂಕಲನಕ್ಕೆ ಆಯ್ಕೆ', color: '#f1c40f', icon: '🏆📚', subtext: 'ಅಭಿನಂದನೆಗಳು! ಎರಡೂ ವಿಭಾಗಗಳಲ್ಲಿ ಆಯ್ಕೆಯಾಗಿದೆ.', notes: notes ? 'ಟಿಪ್ಪಣಿ: ' + notes : '' };
      }
      if (hasUttama || hasPrashasti) {
        const prizeWord = hasPrashasti ? 'ಪ್ರಶಸ್ತಿಗೆ' : 'ಉತ್ತಮ';
        return { text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ — ' + prizeWord + ' ಆಯ್ಕೆ', color: '#f1c40f', icon: '🏆', subtext: 'ಅಭಿನಂದನೆಗಳು!', notes: notes ? 'ಟಿಪ್ಪಣಿ: ' + notes : '' };
      }
      if (hasSankalana) {
        return { text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ — ಕವನಸಂಕಲನಕ್ಕೆ ಆಯ್ಕೆ', color: '#9b59b6', icon: '📚', subtext: 'ಕವನಸಂಕಲನದ ಆಯ್ಕೆ ಪಟ್ಟಿಯಲ್ಲಿದೆ.', notes: notes ? 'ಟಿಪ್ಪಣಿ: ' + notes : '' };
      }
      return { text: 'ಸ್ಪರ್ಧೆಗೆ ಪರಿಗಣಿಸಲಾಗಿದೆ', color: '#e67e22', icon: '🙏', subtext: 'ಭಾಗವಹಿಸಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು. ಈ ಬಾರಿ ಅಂತಿಮ ಆಯ್ಕೆಯಾಗಿಲ್ಲ, ಮುಂದಿನ ಸ್ಪರ್ಧೆಯಲ್ಲಿ ಪ್ರಯತ್ನಿಸಿ!', notes: notes ? 'ತೀರ್ಪುಗಾರರ ಟಿಪ್ಪಣಿ: ' + notes : '' };
    }
    return { text: 'ಸ್ಥಿತಿ: ' + status, color: '#95a5a6', icon: 'ℹ️', subtext: '', notes: '' };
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
      const snap = await db.collection('competitions').get();
      let openComp = null;
      snap.forEach(doc => {
        const data = doc.data();
        if (data.isOpen) {
          openComp = { competitionId: doc.id, competitionName: data.title || data.name || doc.id, endDate: data.endDate || null };
        }
      });
      if (openComp) return { isOpen: true, ...openComp };
      return { isOpen: false, competitionId: null, competitionName: null, endDate: null };
    } catch (err) {
      console.warn('Competition check failed:', err.message);
      return { isOpen: true, competitionId: 'COMP-2026-01', competitionName: 'ಕವನ ಸ್ಪರ್ಧೆ 2026', endDate: null };
    }
  }

  async function getAllCompetitions() {
    try {
      const snap = await db.collection('competitions').get();
      const names = {};
      snap.forEach(doc => {
        const data = doc.data();
        names[doc.id] = data.title || data.name || doc.id;
      });
      return { names };
    } catch (err) {
      return { names: {} };
    }
  }

  async function getUserEntries(authUid, fallbackCompId) {
    try {
      const snap = await db.collection('entries').where('authUid','==',authUid).get();
      const entries = {};
      snap.forEach(doc => {
        const data = doc.data();
        let compId = data.competitionId;
        if (!compId) {
          compId = fallbackCompId || 'legacy';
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

  function formatDateKannada(dateStr) {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const months = ['ಜನವರಿ','ಫೆಬ್ರವರಿ','ಮಾರ್ಚ್','ಏಪ್ರಿಲ್','ಮೇ','ಜೂನ್','ಜುಲೈ','ಆಗಸ್ಟ್','ಸೆಪ್ಟೆಂಬರ್','ಅಕ್ಟೋಬರ್','ನವೆಂಬರ್','ಡಿಸೆಂಬರ್'];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }

  // ===== LINE COUNTER =====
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

  // ===== TAB SWITCHING =====
  window.switchTab = function(tab) {
    const tabActive = document.getElementById('tab-active');
    const tabPrev = document.getElementById('tab-previous');
    const panelActive = document.getElementById('panel-active');
    const panelPrev = document.getElementById('panel-previous');

    if (tab === 'active') {
      tabActive.classList.add('active');
      tabPrev.classList.remove('active');
      panelActive.classList.remove('hidden');
      panelPrev.classList.add('hidden');
    } else {
      tabPrev.classList.add('active');
      tabActive.classList.remove('active');
      panelPrev.classList.remove('hidden');
      panelActive.classList.add('hidden');
    }
  };

  // ===== RENDER STATUS BADGE =====
  function renderStatusBadge(container, statusInfo) {
    let html = '';
    html += '<span style="background:' + statusInfo.color + '; color:#fff; padding:10px 20px; border-radius:20px; font-weight:700; font-size:1rem; display:inline-block;">' + statusInfo.icon + ' ' + statusInfo.text + '</span>';
    if (statusInfo.subtext) {
      html += '<div style="margin-top:12px; padding:10px; background:rgba(230,126,34,.15); border-radius:8px; font-size:.9rem; color:#fbbf24; font-weight:600;">' + statusInfo.subtext + '</div>';
    }
    if (statusInfo.notes) {
      html += '<div style="margin-top:8px; padding:10px; background:rgba(10,37,64,.5); border-radius:8px; font-size:.85rem; color:#e0f2fe; font-style:italic;">' + statusInfo.notes + '</div>';
    }
    container.innerHTML = html;
  }

  // ===== POPULATE PREVIOUS DROPDOWN =====
  function populatePreviousDropdown() {
    const select = document.getElementById('prev-comp-select');
    select.innerHTML = '<option value="">-- ಆಯ್ಕೆ ಮಾಡಿ --</option>';

    const prevCompIds = Object.keys(userEntriesByComp).filter(id => id !== openCompetitionId);

    if (prevCompIds.length === 0) {
      document.getElementById('prev-empty-msg').classList.remove('hidden');
      document.getElementById('prev-receipt-container').classList.add('hidden');
      document.querySelector('.prev-select-card').classList.add('hidden');
      document.getElementById('prev-count').textContent = '0';
      return;
    }

    document.getElementById('prev-empty-msg').classList.add('hidden');
    document.querySelector('.prev-select-card').classList.remove('hidden');
    document.getElementById('prev-count').textContent = prevCompIds.length;

    // Sort by competition name
    prevCompIds.sort((a,b) => {
      const na = competitionNames[a] || a;
      const nb = competitionNames[b] || b;
      return nb.localeCompare(na);
    });

    prevCompIds.forEach(compId => {
      const compName = competitionNames[compId] || compId;
      const option = document.createElement('option');
      option.value = compId;
      option.textContent = compName;
      select.appendChild(option);
    });

    // Auto-select first
    select.value = prevCompIds[0];
    onPrevCompChange();
  }

  // ===== PREVIOUS COMPETITION CHANGE =====
  window.onPrevCompChange = function() {
    const select = document.getElementById('prev-comp-select');
    const compId = select.value;
    const receiptContainer = document.getElementById('prev-receipt-container');

    if (!compId || !userEntriesByComp[compId]) {
      receiptContainer.classList.add('hidden');
      return;
    }

    const entry = userEntriesByComp[compId];
    const compName = competitionNames[compId] || compId;
    const statusInfo = getStatusInfo(entry);

    document.getElementById('prev-comp-title').textContent = '📚 ' + compName;
    renderStatusBadge(document.getElementById('prev-status-display'), statusInfo);
    document.getElementById('prev-view-poem-title').textContent = entry.kavanaTitle || '—';
    document.getElementById('prev-view-poem-text').textContent = trimPoem(entry.kavanaText) || '—';

    receiptContainer.classList.remove('hidden');
  };

  // ===== SMART DASHBOARD LOADER =====
  async function loadDashboard(uid, profile) {
    try {
      document.getElementById('dash-userid').textContent = profile.userId;
      document.getElementById('dash-name').textContent = profile.name;
      const locationText = (profile.district || '—') + ', ' + (profile.country || '—');
      document.getElementById('dash-district').textContent = locationText;

      const openComp = await getOpenCompetition();
      openCompetitionId = openComp.isOpen ? openComp.competitionId : null;
      openCompData = openComp;

      const [compData, userEntries] = await Promise.all([
        getAllCompetitions(),
        getUserEntries(uid, openCompetitionId)
      ]);
      competitionNames = compData.names;
      userEntriesByComp = userEntries;

      // ===== ACTIVE TAB =====
      const activeHeader = document.getElementById('active-comp-header');
      const activeFormContainer = document.getElementById('active-form-container');
      const activeReceiptContainer = document.getElementById('active-receipt-container');
      const activeStatusDisplay = document.getElementById('active-status-display');
      const closedBanner = document.getElementById('competition-closed');

      if (openComp.isOpen) {
        activeHeader.classList.remove('hidden');
        document.getElementById('active-comp-name').textContent = openComp.competitionName;
        const deadlineStr = openComp.endDate ? formatDateKannada(openComp.endDate) : null;
        document.getElementById('active-comp-deadline').textContent = deadlineStr ? '⏰ ಅಂತಿಮ ದಿನಾಂಕ: ' + deadlineStr : '⏰ ಸ್ಪರ್ಧೆ ತೆರೆದಿದೆ';
        closedBanner.classList.add('hidden');

        const activeEntry = userEntries[openComp.competitionId];
        if (activeEntry) {
          activeFormContainer.classList.add('hidden');
          activeReceiptContainer.classList.remove('hidden');
          const statusInfo = getStatusInfo(activeEntry);
          renderStatusBadge(activeStatusDisplay, statusInfo);
          activeStatusDisplay.classList.remove('hidden');
          document.getElementById('active-view-poem-title').textContent = activeEntry.kavanaTitle || '—';
          document.getElementById('active-view-poem-text').textContent = trimPoem(activeEntry.kavanaText) || '—';
        } else {
          activeFormContainer.classList.remove('hidden');
          activeReceiptContainer.classList.add('hidden');
          activeStatusDisplay.classList.add('hidden');
        }
      } else {
        activeHeader.classList.add('hidden');
        activeFormContainer.classList.add('hidden');
        activeReceiptContainer.classList.add('hidden');
        closedBanner.classList.remove('hidden');
        const allCompIds = Object.keys(competitionNames);
        const lastCompName = allCompIds.length > 0 ? competitionNames[allCompIds[allCompIds.length-1]] : 'ಸ್ಪರ್ಧೆ';
        document.getElementById('closed-title').textContent = '⏰ ' + lastCompName + ' ಅವಧಿ ಮುಗಿದಿದೆ';
      }

      // ===== PREVIOUS TAB =====
      populatePreviousDropdown();

    } catch (err) {
      console.error('Dashboard load error:', err);
      alert('Error: ' + err.message);
    } finally {
      toggleLoading(false);
    }
  }

  // ===== AUTH LISTENER =====
  auth.onAuthStateChanged(async function(user) {
    if (!user) { window.location.href = 'index.html'; return; }
    toggleLoading(true);
    try {
      const profile = await findUserProfile(user.uid);
      if (!profile) { await auth.signOut(); toggleLoading(false); window.location.href = 'index.html'; return; }
      const role = profile.role || 'contestant';
      if (role === 'organizer' || role === 'evaluator' || role === 'judge' || role === 'admin') {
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

  window.handleLogout = async function() {
    try { sessionStorage.removeItem('userProfile'); } catch(e) {}
    toggleLoading(true);
    try { await auth.signOut(); toggleLoading(false); window.location.href = 'index.html'; }
    catch (err) { console.error('Logout error:', err); toggleLoading(false); window.location.href = 'index.html'; }
  };

  // ===== FORM SUBMIT =====
  document.getElementById('kavana-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return;

    const comp = await getOpenCompetition();
    if (!comp.isOpen) {
      alert('⏰ ' + (comp.competitionName || 'ಸ್ಪರ್ಧೆ') + ' ಅವಧಿ ಮುಗಿದಿದೆ. ಮುಂದಿನ ಸ್ಪರ್ಧೆಯ ಅವಧಿ ತಿಳಿಸಲಾಗುವುದು.');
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
      const entryDocId = comp.competitionId + '_' + profile.userId;

      await db.collection('entries').doc(entryDocId).set({
        userId: profile.userId,
        authUid: user.uid,
        participantName: profile.name,
        district: profile.district,
        country: profile.country || '',
        nationality: profile.nationality || 'bharatheeya',
        competitionId: comp.competitionId,
        entryDocId: entryDocId,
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