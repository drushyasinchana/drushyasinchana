/**
 * InvoiceEase Pro — Realization Module
 *
 * Renders the realization table, opens the status/TDS modal, and persists
 * payment realization (status, date, TDS, net amount) to Firestore.
 *
 * The reader tolerates both the nested `realization` map and the legacy
 * flat dotted keys (`realization.tds`) produced by earlier writes.
 *
 * @module realization
 */
(function () {
  'use strict';

  function getActiveProfileId() {
    return (
      window.selectedProfileId ||
      window.currentCompanyId ||
      sessionStorage.getItem('activeProfileId') ||
      'COMP001'
    );
  }

  /**
   * Reads a numeric realization value, supporting both the nested map
   * (`realization.tds`) and the legacy flat dotted field (`"realization.tds"`).
   * @param {Object} inv
   * @param {string} key
   * @returns {number}
   */
  function readRealization(inv, key) {
    if (inv.realization && inv.realization[key] != null) {
      return parseFloat(inv.realization[key]) || 0;
    }
    if (inv['realization.' + key] != null) {
      return parseFloat(inv['realization.' + key]) || 0;
    }
    return 0;
  }

  function formatDate(dateInput) {
    if (!dateInput) return '-';
    const d = dateInput.toDate ? dateInput.toDate() : new Date(dateInput);
    if (isNaN(d.getTime())) return '-';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}/${d.getFullYear()}`;
  }

  function toInputDate(ddMmYyyy) {
    if (!ddMmYyyy || ddMmYyyy === '-') return '';
    const parts = ddMmYyyy.split('/');
    if (parts.length !== 3) return '';
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }

  /**
   * Loads invoices for the active profile and renders the realization table.
   */
  window.loadRealizations = async function () {
    const container = document.getElementById('realizationContainer');
    if (!container) return;

    container.innerHTML =
      '<div style="text-align:center;padding:40px;">Loading invoices...</div>';

    try {
      const profileId = getActiveProfileId();
      const snap = await window.InvoiceApp.clientDb
        .collection('invoices')
        .where('profileId', '==', profileId)
        .get();

      const invoices = [];
      snap.forEach((doc) => invoices.push({ id: doc.id, ...doc.data() }));

      invoices.sort((a, b) => {
        const aDate = a.invoiceDate?.toDate
          ? a.invoiceDate.toDate()
          : new Date(a.invoiceDate || 0);
        const bDate = b.invoiceDate?.toDate
          ? b.invoiceDate.toDate()
          : new Date(b.invoiceDate || 0);
        return bDate - aDate;
      });

      const rows = invoices.length
        ? invoices.map(renderInvoiceRow).join('')
        : '<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--muted);">No invoices found.</td></tr>';

      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <h2 style="margin:0;">Invoice Realization
            <span style="font-size:0.6em;color:var(--muted);font-weight:normal;">(${invoices.length})</span>
          </h2>
        </div>
        <div class="table-container" style="max-height:calc(100vh - 250px);overflow-y:auto;">
          <table style="width:100%;border-collapse:collapse;">
            <thead style="position:sticky;top:0;z-index:10;background:var(--bg);">
              <tr>
                <th style="padding:14px;text-align:left;font-weight:600;color:var(--teal-d);border-bottom:2px solid var(--border);">Inv No</th>
                <th style="padding:14px;text-align:left;font-weight:600;color:var(--teal-d);border-bottom:2px solid var(--border);">Customer</th>
                <th style="padding:14px;text-align:left;font-weight:600;color:var(--teal-d);border-bottom:2px solid var(--border);">Date</th>
                <th style="padding:14px;text-align:right;font-weight:600;color:var(--teal-d);border-bottom:2px solid var(--border);">Amount</th>
                <th style="padding:14px;text-align:right;font-weight:600;color:var(--teal-d);border-bottom:2px solid var(--border);">TDS</th>
                <th style="padding:14px;text-align:right;font-weight:600;color:var(--teal-d);border-bottom:2px solid var(--border);">Net</th>
                <th style="padding:14px;text-align:center;font-weight:600;color:var(--teal-d);border-bottom:2px solid var(--border);">Status</th>
                <th style="padding:14px;text-align:center;width:130px;border-bottom:2px solid var(--border);">Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    } catch (err) {
      console.error('Realization load error:', err);
      container.innerHTML = `<div style="color:var(--red);text-align:center;padding:40px;">Error: ${err.message}</div>`;
    }
  };

  /**
   * Renders one invoice row, pulling TDS/Net through the tolerant reader.
   * @param {Object} inv
   * @returns {string}
   */
  function renderInvoiceRow(inv) {
    const status = inv.paymentStatus || 'sent';
    const tds = readRealization(inv, 'tds');
    const netAmount = readRealization(inv, 'netAmount');
    const net = status === 'realized' ? netAmount : 0;

    const invDate = formatDate(inv.invoiceDate);
    const realDate = formatDate(inv.realizationDate);

    const badgeClass =
      status === 'realized'
        ? 'badge-green'
        : status === 'unrealized'
        ? 'badge-amber'
        : 'badge-gray';
    const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);

    const tdsDisplay = tds > 0 ? '₹' + tds.toLocaleString('en-IN') : '-';
    const netDisplay = net > 0 ? '₹' + net.toLocaleString('en-IN') : '-';
    const tdsColor = tds > 0 ? 'var(--red)' : 'var(--muted)';
    const netColor = net > 0 ? 'var(--teal-d)' : 'var(--muted)';

    return `
      <tr>
        <td style="padding:14px;border-bottom:1px solid var(--border);font-weight:600;">${inv.invoiceNumber || '-'}</td>
        <td style="padding:14px;border-bottom:1px solid var(--border);">${inv.customerName || '-'}</td>
        <td style="padding:14px;border-bottom:1px solid var(--border);color:var(--muted);">${invDate}</td>
        <td style="padding:14px;border-bottom:1px solid var(--border);text-align:right;font-weight:600;">₹${parseFloat(inv.grandTotal || 0).toLocaleString('en-IN')}</td>
        <td style="padding:14px;border-bottom:1px solid var(--border);text-align:right;color:${tdsColor};">${tdsDisplay}</td>
        <td style="padding:14px;border-bottom:1px solid var(--border);text-align:right;font-weight:600;color:${netColor};">${netDisplay}</td>
        <td style="padding:14px;border-bottom:1px solid var(--border);text-align:center;">
          <span class="badge ${badgeClass}">${statusLabel}</span>
          ${realDate !== '-' ? `<div style="font-size:0.72rem;color:var(--hint);margin-top:4px;">${realDate}</div>` : ''}
        </td>
        <td style="padding:14px;border-bottom:1px solid var(--border);text-align:center;">
          <button class="btn btn-outline" style="font-size:0.8rem;padding:6px 12px;"
            onclick="window.showRealizationModal('${inv.id}','${status}',${inv.grandTotal || 0},${tds},'${realDate}')">
            Update Status
          </button>
        </td>
      </tr>`;
  }

  /**
   * Opens the realization modal pre-populated with current values.
   * @param {string} invId
   * @param {string} currentStatus
   * @param {number} amount
   * @param {number} currentTds
   * @param {string} currentRealDate
   */
  window.showRealizationModal = function (invId, currentStatus, amount, currentTds, currentRealDate) {
    const existing = document.getElementById('realizationModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'realizationModal';
    modal.className = 'modal';
    modal.style.cssText =
      'display:flex;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:1000;align-items:center;justify-content:center;padding:20px;';

    const dateValue =
      currentStatus === 'realized'
        ? toInputDate(currentRealDate) || new Date().toISOString().split('T')[0]
        : '';

    modal.innerHTML = `
      <div class="modal-content" style="max-width:520px;background:#fff;border-radius:12px;padding:28px;box-shadow:0 10px 30px rgba(0,0,0,.2);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
          <h3 style="margin:0;">Update Payment Status</h3>
          <button class="btn-close" onclick="window.closeRealizationModal()" style="background:none;border:none;font-size:1.5rem;cursor:pointer;color:var(--muted);">&times;</button>
        </div>

        <p style="color:var(--muted);margin-bottom:16px;">Invoice Amount:
          <strong style="color:var(--teal-d);font-size:1.1rem;">₹${amount.toLocaleString('en-IN')}</strong>
        </p>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
          <div class="fg" style="margin-bottom:0;">
            <label style="font-size:0.9rem;font-weight:600;display:block;margin-bottom:6px;">Payment Status</label>
            <select id="realStatus" onchange="window.toggleRealDate()" style="padding:10px;width:100%;border:1.5px solid var(--border);border-radius:8px;font-size:0.95rem;">
              <option value="sent" ${currentStatus === 'sent' ? 'selected' : ''}>Sent (Pending)</option>
              <option value="realized" ${currentStatus === 'realized' ? 'selected' : ''}>Realized (Paid)</option>
              <option value="unrealized" ${currentStatus === 'unrealized' ? 'selected' : ''}>Unrealized (Overdue/Failed)</option>
            </select>
          </div>
          <div class="fg" id="realDateContainer" style="margin-bottom:0;display:${currentStatus === 'realized' ? 'block' : 'none'};">
            <label style="font-size:0.9rem;font-weight:600;display:block;margin-bottom:6px;">Realization Date</label>
            <input type="date" id="realDate" value="${dateValue}" style="padding:10px;width:100%;border:1.5px solid var(--border);border-radius:8px;font-size:0.95rem;"/>
          </div>
        </div>

        <div class="fg" style="margin-bottom:16px;">
          <label style="font-size:0.9rem;font-weight:600;display:block;margin-bottom:6px;">TDS Deducted (₹)</label>
          <div style="display:flex;gap:8px;">
            <input type="number" id="realTds" value="${currentTds || 0}" placeholder="0.00"
              oninput="window.calculateNetRealization(${amount})"
              style="padding:10px;width:100%;border:1.5px solid var(--border);border-radius:8px;font-size:0.95rem;"/>
            <button type="button" onclick="window.autoCalcTds10Percent(${amount})"
              style="padding:0 14px;background:var(--teal-s);color:var(--teal-d);border:1px solid var(--teal);border-radius:8px;font-size:0.8rem;font-weight:600;cursor:pointer;white-space:nowrap;">
              10%
            </button>
          </div>
        </div>

        <div style="background:#f0f9ff;padding:14px;border-radius:8px;text-align:center;margin-bottom:20px;border:1px solid #bae6fd;">
          <div style="font-size:0.8rem;color:var(--muted);margin-bottom:4px;">Net Realization</div>
          <div style="font-size:1.5rem;font-weight:700;color:var(--teal-d);" id="netRealizationDisplay">
            ₹${(amount - (currentTds || 0)).toLocaleString('en-IN')}
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:12px;">
          <button type="button" class="btn btn-outline" onclick="window.closeRealizationModal()">Cancel</button>
          <button type="button" class="btn btn-teal" onclick="window.updateRealizationStatus('${invId}',${amount})">Save</button>
        </div>
      </div>`;

    document.body.appendChild(modal);
  };

  window.toggleRealDate = function () {
    const status = document.getElementById('realStatus').value;
    const container = document.getElementById('realDateContainer');
    if (container) container.style.display = status === 'realized' ? 'block' : 'none';
  };

  window.autoCalcTds10Percent = function (amount) {
    const tdsInput = document.getElementById('realTds');
    if (tdsInput) {
      tdsInput.value = Math.round(amount * 0.1);
      window.calculateNetRealization(amount);
    }
  };

  window.calculateNetRealization = function (amount) {
    const tdsInput = document.getElementById('realTds');
    const display = document.getElementById('netRealizationDisplay');
    if (!tdsInput || !display) return;
    const tds = parseFloat(tdsInput.value) || 0;
    display.textContent = '₹' + (amount - tds).toLocaleString('en-IN');
  };

  window.closeRealizationModal = function () {
    const modal = document.getElementById('realizationModal');
    if (modal) modal.remove();
  };

  /**
   * Persists realization data as a nested `realization` object so future
   * reads are unambiguous, then refreshes the table.
   * @param {string} invId
   * @param {number} amount
   */
  window.updateRealizationStatus = async function (invId, amount) {
    const statusInput = document.getElementById('realStatus');
    const dateInput = document.getElementById('realDate');
    const tdsInput = document.getElementById('realTds');
    if (!statusInput || !tdsInput) return;

    const status = statusInput.value;
    const dateValue = dateInput ? dateInput.value : '';
    const tds = parseFloat(tdsInput.value) || 0;
    const netAmount = amount - tds;

    const payload = {
      paymentStatus: status,
      realization: {
        tds: tds,
        netAmount: netAmount,
        updatedAt: new Date().toISOString(),
      },
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    };

    if (status === 'realized') {
      payload.realizationDate = dateValue
        ? new Date(dateValue)
        : firebase.firestore.FieldValue.serverTimestamp();
    } else {
      payload.realizationDate = null;
    }

    try {
      await window.InvoiceApp.clientDb
        .collection('invoices')
        .doc(invId)
        .set(payload, { merge: true });

      window.closeRealizationModal();
      window.loadRealizations();
    } catch (err) {
      console.error('Realization update error:', err);
      alert('Error: ' + err.message);
    }
  };
})();