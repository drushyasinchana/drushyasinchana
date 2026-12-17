// js/allocate.js - Allocation of considered kavanás to judges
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

  let currentUserData = null;
  let allEntries = [];
  let judges = [];
  let districts = [];
  let selectedIds = new Set();
  let currentMode = 'bulk';

  function toggleLoading(s) {
    const el = document.getElementById('loading');
    if (!el) return;
    if (s) el.classList.remove('hidden');
    else setTimeout(function() { el.classList.add('hidden'); }, 100);
  }

  function show(id) {
    ['login-view','dashboard-view'].forEach(v => {
      const e = document.getElementById(v);
      if (e) e.classList.add('hidden');
    });
    const t = document.getElementById(id);
    if (t) t.classList.remove('hidden');
  }

  // ===== LOGIN =====
  window.doLogin = async function() {
    const uid = document.getElementById('login-userid').value.trim().toUpperCase();
    const pw = document.getElementById('login-password').value;
    if (!uid || !pw) { alert('User ID ಮತ್ತು Password ನಮೂದಿಸಿ'); return; }
    try {
      await auth.signInWithEmailAndPassword(uid.toLowerCase() + '@drushya.local', pw);
    } catch (e) {
      const el = document.getElementById('login-error');
      el.textContent = '❌ ' + (e.code === 'auth/user-not-found' ? 'User ID ಕಂಡುಬಂದಿಲ್ಲ' : 'ತಪ್ಪಾದ ಪಾಸ್‌ವರ್ಡ್');
      el.classList.remove('hidden');
    }
  };

  window.doLogout = () => auth.signOut().then(() => show('login-view'));

  auth.onAuthStateChanged(async function(user) {
    if (!user) { show('login-view'); return; }
    toggleLoading(true);
    try {
      const snap = await db.collection('users').where('authUid','==',user.uid).limit(1).get();
      if (snap.empty) { auth.signOut(); toggleLoading(false); show('login-view'); return; }
      currentUserData = { uid: user.uid, ...snap.docs[0].data() };
      const role = currentUserData.role || 'contestant';
      if (role !== 'organizer' && role !== 'admin') {
        alert('Access denied. Organizer only.');
        auth.signOut();
        toggleLoading(false);
        show('login-view');
        return;
      }
      document.getElementById('user-name').textContent = currentUserData.name;
      document.getElementById('user-role').textContent = currentUserData.userId + ' • ' + role.toUpperCase();
      show('dashboard-view');
      await loadAllData();
    } catch (err) {
      console.error('Auth error:', err);
      toggleLoading(false);
    }
  });

  // ===== LOAD DATA =====
  async function loadAllData() {
    try {
      // Load judges
      const judgeSnap = await db.collection('users').where('role','in',['judge','evaluator']).get();
      judges = [];
      judgeSnap.forEach(d => {
        const j = d.data();
        if (j.status !== 'inactive') judges.push(j);
      });
      judges.sort((a,b) => (a.userId||'').localeCompare(b.userId||''));

      // Populate judge dropdowns
      const bulkSel = document.getElementById('bulk-judge');
      const distSel = document.getElementById('district-judge');
      bulkSel.innerHTML = '<option value="">-- ತೀರ್ಪುಗಾರ ಆಯ್ಕೆ --</option>';
      distSel.innerHTML = '<option value="">-- ತೀರ್ಪುಗಾರ ಆಯ್ಕೆ --</option>';
      judges.forEach(j => {
        const opt = '<option value="' + j.userId + '">' + j.userId + ' — ' + j.name + '</option>';
        bulkSel.insertAdjacentHTML('beforeend', opt);
        distSel.insertAdjacentHTML('beforeend', opt);
      });

      // Load entries (all, we'll filter client-side)
      const entrySnap = await db.collection('entries').get();
      allEntries = [];
      const districtSet = new Set();
      entrySnap.forEach(d => {
        const e = { id: d.id, ...d.data() };
        allEntries.push(e);
        if (e.district) districtSet.add(e.district);
      });
      districts = Array.from(districtSet).sort();

      // Populate district dropdown
      const districtSel = document.getElementById('district-select');
      districtSel.innerHTML = '<option value="">-- ಜಿಲ್ಲೆ ಆಯ್ಕೆ --</option>';
      districts.forEach(d => {
        districtSel.insertAdjacentHTML('beforeend', '<option value="' + d + '">' + d + '</option>');
      });

      renderKavanaList();
      updateStats();
    } catch (err) {
      console.error('Load error:', err);
      alert('ದೋಷ: ' + err.message);
    } finally {
      toggleLoading(false);
    }
  }

  // ===== GET CONSIDERED ENTRIES =====
  function getConsideredEntries() {
    return allEntries.filter(e => e.compSelected === true);
  }

  // ===== RENDER LIST =====
  function renderKavanaList() {
    const container = document.getElementById('kavana-list');
    const empty = document.getElementById('empty-list');
    container.innerHTML = '';

    let entries = getConsideredEntries();

    // Filter by district if in district mode
    if (currentMode === 'district') {
      const dist = document.getElementById('district-select').value;
      if (dist) {
        entries = entries.filter(e => e.district === dist);
      } else {
        entries = [];
      }
    }

    if (entries.length === 0) {
      empty.classList.remove('hidden');
      updateSelectionCount();
      return;
    }
    empty.classList.add('hidden');

    entries.forEach(e => {
      const isAllocated = !!e.assignedJudge;
      const isJudgeEvaluated = e.status === 'judge_evaluated';
      const isSelected = selectedIds.has(e.id);

      let badgeHtml = '';
      if (isJudgeEvaluated) {
        badgeHtml = '<span class="kavana-badge badge-judge-eval">⚖️ ತೀರ್ಪು ಪೂರ್ಣ</span>';
      } else if (isAllocated) {
        badgeHtml = '<span class="kavana-badge badge-allocated">📤 ' + e.assignedJudge + ' ಗೆ ಹಂಚಿಕೆ</span>';
      } else {
        badgeHtml = '<span class="kavana-badge badge-considered">✅ ಪರಿಗಣಿಸಿದೆ</span>';
      }

      const item = document.createElement('div');
      item.className = 'kavana-item' + (isAllocated ? ' allocated' : '');
      item.innerHTML = `
        <input type="checkbox" ${isSelected ? 'checked' : ''} ${isJudgeEvaluated ? 'disabled' : ''} data-id="${e.id}" onchange="toggleSelect('${e.id}', this.checked)">
        <div class="kavana-info">
          <div class="kavana-id">${e.kavanaId || e.id}</div>
          <div class="kavana-title">${e.kavanaTitle || '—'}</div>
          <div class="kavana-meta">👤 ${e.participantName || '—'} • 📍 ${e.district || '—'}</div>
          ${badgeHtml}
        </div>
      `;
      container.appendChild(item);
    });

    updateSelectionCount();
  }

  // ===== SELECTION =====
  window.toggleSelect = function(id, checked) {
    if (checked) selectedIds.add(id);
    else selectedIds.delete(id);
    updateSelectionCount();
  };

  window.toggleSelectAll = function() {
    let entries = getConsideredEntries();
    if (currentMode === 'district') {
      const dist = document.getElementById('district-select').value;
      if (dist) entries = entries.filter(e => e.district === dist);
      else entries = [];
    }
    const allocatable = entries.filter(e => e.status !== 'judge_evaluated');
    const allSelected = allocatable.every(e => selectedIds.has(e.id));
    allocatable.forEach(e => {
      if (allSelected) selectedIds.delete(e.id);
      else selectedIds.add(e.id);
    });
    renderKavanaList();
  };

  function updateSelectionCount() {
    const el = document.getElementById('selection-count');
    if (el) el.textContent = selectedIds.size + ' ಆಯ್ಕೆ';
  }

  // ===== MODE SWITCH =====
  window.switchMode = function(mode) {
    currentMode = mode;
    document.getElementById('tab-bulk').classList.toggle('active', mode === 'bulk');
    document.getElementById('tab-district').classList.toggle('active', mode === 'district');
    document.getElementById('bulk-mode').classList.toggle('hidden', mode !== 'bulk');
    document.getElementById('district-mode').classList.toggle('hidden', mode !== 'district');
    selectedIds.clear();
    renderKavanaList();
  };

  window.onDistrictChange = function() {
    const dist = document.getElementById('district-select').value;
    const countText = document.getElementById('district-count-text');
    if (!dist) {
      countText.textContent = 'ಆಯ್ಕೆ ಮಾಡಿದ ಜಿಲ್ಲೆಯ ಎಲ್ಲಾ ಪರಿಗಣಿಸಿದ ಕವನಗಳು ಹಂಚಿಕೆಯಾಗುತ್ತವೆ';
    } else {
      const count = getConsideredEntries().filter(e => e.district === dist && e.status !== 'judge_evaluated').length;
      countText.textContent = `📊 ${dist}: ${count} ಕವನಗಳು ಹಂಚಿಕೆಗೆ ಲಭ್ಯ`;
    }
    selectedIds.clear();
    renderKavanaList();
  };

  // ===== ALLOCATE =====
  window.doAllocate = async function() {
    let judgeId = '';
    let entryIds = [];

    if (currentMode === 'bulk') {
      judgeId = document.getElementById('bulk-judge').value;
      entryIds = Array.from(selectedIds);
      if (!judgeId) { alert('⚠️ ತೀರ್ಪುಗಾರರನ್ನು ಆಯ್ಕೆ ಮಾಡಿ'); return; }
      if (entryIds.length === 0) { alert('⚠️ ಕನಿಷ್ಠ ಒಂದು ಕವನ ಆಯ್ಕೆ ಮಾಡಿ'); return; }
    } else {
      judgeId = document.getElementById('district-judge').value;
      const dist = document.getElementById('district-select').value;
      if (!judgeId) { alert('⚠️ ತೀರ್ಪುಗಾರರನ್ನು ಆಯ್ಕೆ ಮಾಡಿ'); return; }
      if (!dist) { alert('⚠️ ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆ ಮಾಡಿ'); return; }
      entryIds = getConsideredEntries().filter(e => e.district === dist && e.status !== 'judge_evaluated').map(e => e.id);
      if (entryIds.length === 0) { alert('⚠️ ಈ ಜಿಲ್ಲೆಯಲ್ಲಿ ಹಂಚಿಕೆಗೆ ಕವನಗಳಿಲ್ಲ'); return; }
    }

    const judge = judges.find(j => j.userId === judgeId);
    const msg = `⚠️ ${entryIds.length} ಕವನಗಳನ್ನು ${judgeId} (${judge ? judge.name : ''}) ಅವರಿಗೆ ಹಂಚಿಕೆ ಮಾಡಲಾಗುವುದು. ಮುಂದುವರಿಸಿ?`;
    if (!confirm(msg)) return;

    toggleLoading(true);
    try {
      const batch = db.batch();
      entryIds.forEach(id => {
        const ref = db.collection('entries').doc(id);
        batch.update(ref, {
          assignedJudge: judgeId,
          assignedJudgeName: judge ? judge.name : '',
          allocatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          allocatedBy: currentUserData.userId,
          status: 'allocated'
        });
      });
      await batch.commit();
      alert('✅ ' + entryIds.length + ' ಕವನಗಳು ' + judgeId + ' ಗೆ ಹಂಚಿಕೆಯಾಗಿದೆ!');
      // Refresh local data
      entryIds.forEach(id => {
        const e = allEntries.find(x => x.id === id);
        if (e) { e.assignedJudge = judgeId; e.status = 'allocated'; }
      });
      selectedIds.clear();
      renderKavanaList();
      updateStats();
    } catch (err) {
      console.error('Allocate error:', err);
      alert('❌ ಹಂಚಿಕೆ ವಿಫಲ: ' + err.message);
    } finally {
      toggleLoading(false);
    }
  };

  // ===== STATS =====
  function updateStats() {
    const considered = getConsideredEntries();
    const allocated = considered.filter(e => !!e.assignedJudge).length;
    const pending = considered.length - allocated;
    document.getElementById('s-considered').textContent = considered.length;
    document.getElementById('s-allocated').textContent = allocated;
    document.getElementById('s-pending').textContent = pending;
  }

})();