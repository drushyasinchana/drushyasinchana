/* ═════════════════════════════════════════════════════
INVOICEEASE PRO - REMINDERS
Features: Linked to Customer, Regenerate Invoice Action
Profile-Aware
══════════════════════════════════════════════════════ */
function getActiveProfileId() {
  return window.selectedProfileId || window.currentCompanyId || sessionStorage.getItem('activeProfileId') || 'COMP001';
}

window.loadReminders = async function() {
  console.log(' Loading reminders...');
  const c = document.getElementById('remindersContainer');
  if (!c) return;
  c.innerHTML = '<div style="text-align:center;padding:40px;">Loading reminders...</div>';

  try {
    const profileId = getActiveProfileId();
    const snap = await window.InvoiceApp.clientDb.collection('reminders')
      .where('profileId', '==', profileId)
      .get();

    const reminders = [];
    snap.forEach(doc => reminders.push({ id: doc.id, ...doc.data() }));
    reminders.sort((a, b) => (a.nextDueDate?.toMillis ? a.nextDueDate.toMillis() : 0) - (b.nextDueDate?.toMillis ? b.nextDueDate.toMillis() : 0));

    let h = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <h2 style="margin:0;">Reminders <span style="font-size:0.6em;color:var(--muted);font-weight:normal;">(${reminders.length})</span></h2>
        <button class="btn btn-teal" onclick="showReminderModal()">+ Add Reminder</button>
      </div>
      <div class="table-container" style="max-height: calc(100vh - 250px); overflow-y: auto;">
        <table style="width:100%; border-collapse:collapse;">
          <thead style="position:sticky; top:0; z-index:10; background:var(--bg);">
            <tr>
              <th style="padding:14px; text-align:left; font-weight:600; color:var(--teal-d); border-bottom:2px solid var(--border);">Reminder Name</th>
              <th style="padding:14px; text-align:left; font-weight:600; color:var(--teal-d); border-bottom:2px solid var(--border);">Customer</th>
              <th style="padding:14px; text-align:left; font-weight:600; color:var(--teal-d); border-bottom:2px solid var(--border);">Frequency</th>
              <th style="padding:14px; text-align:left; font-weight:600; color:var(--teal-d); border-bottom:2px solid var(--border);">Due Date</th>
              <th style="padding:14px; text-align:center; width:150px; border-bottom:2px solid var(--border);">Actions</th>
            </tr>
          </thead>
          <tbody>`;

    if (reminders.length === 0) {
      h += '<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--muted);">No reminders set.</td></tr>';
    } else {
      reminders.forEach(r => {
        const dueDate = r.nextDueDate?.toDate ? r.nextDueDate.toDate().toLocaleDateString('en-IN') : (r.nextDueDate ? new Date(r.nextDueDate).toLocaleDateString('en-IN') : '-');
        const customerName = r.customerName || '<span style="color:var(--hint)">All Customers</span>';
        
        h += `
          <tr>
            <td style="padding:14px; border-bottom:1px solid var(--border); font-weight:600;">${r.reminderName}</td>
            <td style="padding:14px; border-bottom:1px solid var(--border);">${customerName}</td>
            <td style="padding:14px; border-bottom:1px solid var(--border); text-transform:capitalize;">${r.frequency || 'Custom'}</td>
            <td style="padding:14px; border-bottom:1px solid var(--border);">${dueDate}</td>
            <td style="padding:14px; border-bottom:1px solid var(--border); text-align:center;">
              ${r.customerId ? `<button class="btn btn-outline" style="font-size:0.8rem;padding:6px 12px;margin-right:5px;" onclick="regenerateInvoice('${r.customerId}')" title="Generate Invoice for this Customer">🧾 Generate</button>` : ''}
              <button class="btn-icon" onclick="showReminderModal('${r.id}')" title="Edit">✏️</button>
              <button class="btn-icon" onclick="deleteReminder('${r.id}')" title="Delete" style="color:var(--red);">🗑️</button>
            </td>
          </tr>`;
      });
    }
    h += '</tbody></table></div>';
    c.innerHTML = h;
  } catch (e) {
    console.error('Reminders load error:', e);
    c.innerHTML = `<div style="color:var(--red);text-align:center;padding:40px;">Error: ${e.message}</div>`;
  }
};

window.showReminderModal = async function(id) {
  const modal = document.createElement('div');
  modal.id = 'reminderModal';
  modal.className = 'modal';

  let data = {};
  if (id) {
    const doc = await window.InvoiceApp.clientDb.collection('reminders').doc(id).get();
    if (doc.exists) data = doc.data() || {};
  }

  // Fetch Customers for Dropdown
  const profileId = getActiveProfileId();
  let customerOptions = '<option value="">-- Select Customer (Optional) --</option>';
  try {
    const custSnap = await window.InvoiceApp.clientDb.collection('customers')
      .where('profileId', '==', profileId)
      .where('isActive', '==', true)
      .get();
    custSnap.forEach(d => {
      const c = d.data();
      const selected = (data.customerId === d.id) ? 'selected' : '';
      customerOptions += `<option value="${d.id}" data-name="${c.customerName}" ${selected}>${c.customerName}</option>`;
    });
  } catch(e) { console.warn('Could not load customers for reminder', e); }

  const dueVal = data.nextDueDate?.toDate ? data.nextDueDate.toDate().toISOString().split('T')[0] : (data.nextDueDate ? new Date(data.nextDueDate).toISOString().split('T')[0] : '');

  modal.innerHTML = `
    <div class="modal-content" style="max-width:500px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
        <h3 style="margin:0;">${id ? 'Edit' : 'Add'} Reminder</h3>
        <button class="btn-close" onclick="closeModal('reminderModal')">&times;</button>
      </div>
      <form onsubmit="saveReminder(event, '${id || ''}')">
        <div class="fg" style="margin-bottom:16px;">
          <label>Reminder Name *</label>
          <input id="remName" required value="${data.reminderName || ''}" maxlength="50" style="padding:10px;width:100%;border:1.5px solid var(--border);border-radius:8px;font-size:0.95rem;"/>
        </div>
        <div class="fg" style="margin-bottom:16px;">
          <label>Target Customer</label>
          <select id="remCustomer" style="padding:10px;width:100%;border:1.5px solid var(--border);border-radius:8px;font-size:0.95rem;">
            ${customerOptions}
          </select>
        </div>
        <div class="fg" style="margin-bottom:16px;">
          <label>Frequency</label>
          <select id="remFreq" style="padding:10px;width:100%;border:1.5px solid var(--border);border-radius:8px;font-size:0.95rem;">
            <option value="monthly" ${data.frequency==='monthly'?'selected':''}>Monthly</option>
            <option value="quarterly" ${data.frequency==='quarterly'?'selected':''}>Quarterly</option>
            <option value="yearly" ${data.frequency==='yearly'?'selected':''}>Yearly</option>
            <option value="custom" ${data.frequency==='custom'?'selected':''}>Custom</option>
          </select>
        </div>
        <div class="fg" style="margin-bottom:20px;">
          <label>Next Due Date *</label>
          <input type="date" id="remDate" required value="${dueVal}" style="padding:10px;width:100%;border:1.5px solid var(--border);border-radius:8px;font-size:0.95rem;"/>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:12px;">
          <button type="button" class="btn btn-outline" onclick="closeModal('reminderModal')">Cancel</button>
          <button type="submit" class="btn btn-teal"> Save</button>
        </div>
      </form>
    </div>`;

  document.body.appendChild(modal);
  modal.style.display = 'flex';
};

window.saveReminder = async function(e, id) {
  e.preventDefault();
  const profileId = getActiveProfileId();
  const companyId = window.InvoiceApp.companyId;

  const reminderName = document.getElementById('remName').value.trim();
  const customerId = document.getElementById('remCustomer').value;
  const customerName = document.getElementById('remCustomer').options[document.getElementById('remCustomer').selectedIndex]?.text || '';
  const frequency = document.getElementById('remFreq').value;
  const nextDueDate = document.getElementById('remDate').value;

  if (!reminderName || !nextDueDate) { alert('Name and Date are required'); return; }

  const docId = id || `${companyId}_${profileId}_${Date.now().toString().slice(-6)}`;
  const data = {
    companyId, profileId, reminderName, customerId, customerName, frequency,
    nextDueDate: new Date(nextDueDate),
    isActive: true,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  };
  if (!id) data.createdAt = firebase.firestore.FieldValue.serverTimestamp();

  try {
    await window.InvoiceApp.clientDb.collection('reminders').doc(docId).set(data, { merge: true });
    closeModal('reminderModal');
    window.loadReminders();
    alert('✅ Reminder saved!');
  } catch (err) {
    console.error('Save error:', err);
    alert('❌ Error: ' + err.message);
  }
};

window.deleteReminder = async function(id) {
  if (!confirm('Delete this reminder?')) return;
  try {
    await window.InvoiceApp.clientDb.collection('reminders').doc(id).delete();
    window.loadReminders();
  } catch (e) { alert('Delete failed: ' + e.message); }
};

// ✅ Helper: Open Invoice Modal for a specific Customer
window.regenerateInvoice = function(customerId) {
  // Switch to Invoices Tab
  const navItem = document.querySelector('.nav-item[onclick*="invoices"]');
  if(navItem) nav(navItem.getAttribute('onclick').split("'")[1], navItem);
  
  // Wait slightly for modal to exist, then trigger create with customer
  setTimeout(async () => {
    if (typeof window.showInvoiceModal === 'function') {
      window.showInvoiceModal(null, { customerId: customerId }); // Pre-select customer
    }
  }, 100);
};

// ✅ Login Alert Checker
window.checkRemindersOnLogin = async function() {
  try {
    const profileId = getActiveProfileId();
    const snap = await window.InvoiceApp.clientDb.collection('reminders')
      .where('profileId', '==', profileId)
      .where('isActive', '==', true)
      .get();

    const today = new Date();
    today.setHours(0,0,0,0);
    const warningDate = new Date();
    warningDate.setDate(today.getDate() + 3);

    let alerts = [];
    snap.forEach(doc => {
      const r = doc.data();
      const due = r.nextDueDate?.toDate ? r.nextDueDate.toDate() : new Date(r.nextDueDate);
      if (due >= today && due <= warningDate) {
        const daysLeft = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
        alerts.push(`<strong>${r.reminderName}</strong> (Due: ${due.toLocaleDateString('en-IN')})`);
      }
    });

    if (alerts.length > 0) {
      const banner = document.createElement('div');
      banner.id = 'reminderAlertBanner';
      banner.style.cssText = 'position:fixed; top:0; left:0; right:0; background:#FF9800; color:#fff; padding:12px 20px; z-index:9999; display:flex; justify-content:space-between; align-items:center; box-shadow:0 2px 8px rgba(0,0,0,0.2); font-size:0.95rem;';
      banner.innerHTML = `<div>⏰ <strong>Upcoming Reminders:</strong> ${alerts.join(' • ')}</div><button onclick="this.parentElement.remove()" style="background:none;border:none;color:#fff;font-size:1.2rem;cursor:pointer;padding:0 5px;">&times;</button>`;
      document.body.appendChild(banner);
      setTimeout(() => { if(banner.parentElement) banner.remove(); }, 10000);
    }
  } catch (e) {
    console.warn('Reminder check failed:', e);
  }
};