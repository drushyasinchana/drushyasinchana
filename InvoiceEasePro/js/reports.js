/**
 * InvoiceEase Pro — Reports & Analytics
 *
 * Period-filtered sales report with realization bifurcation (realized /
 * pending), TDS tracking, and net-received totals. Exports to CSV and PDF.
 *
 * Uses the same tolerant realization reader as realization.js so both
 * screens display the same values regardless of how the data was saved.
 *
 * @module reports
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
   * @param {string} key - 'tds' | 'netAmount'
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

  /**
   * Resolves the [startDate, endDate, label] tuple for the chosen period.
   */
  function resolvePeriod(periodType, selectedYear, selectedMonth) {
    if (periodType === 'yearly') {
      return {
        start: new Date(selectedYear, 3, 1, 0, 0, 0),
        end: new Date(selectedYear + 1, 2, 31, 23, 59, 59),
        label: `FY ${selectedYear}-${String(selectedYear + 1).slice(-2)} (Yearly)`,
      };
    }
    if (periodType === 'month') {
      const actualYear = selectedMonth < 4 ? selectedYear + 1 : selectedYear;
      const idx = selectedMonth - 1;
      return {
        start: new Date(actualYear, idx, 1, 0, 0, 0),
        end: new Date(actualYear, idx + 1, 0, 23, 59, 59),
        label: `${new Date(0, idx).toLocaleString('default', { month: 'long' })} ${actualYear}`,
      };
    }
    const q = parseInt(periodType.slice(1), 10);
    const cfg = {
      1: { s: 3, e: 5, ed: 30, ey: 0 },
      2: { s: 6, e: 8, ed: 30, ey: 0 },
      3: { s: 9, e: 11, ed: 31, ey: 0 },
      4: { s: 0, e: 2, ed: 31, ey: 1 },
    }[q];
    const startYear = selectedYear + (cfg.s < 3 ? 1 : 0);
    const endYear = selectedYear + cfg.ey;
    return {
      start: new Date(startYear, cfg.s, 1, 0, 0, 0),
      end: new Date(endYear, cfg.e, cfg.ed, 23, 59, 59),
      label: `Q${q} ${endYear}`,
    };
  }

  window.toggleReportPeriod = function () {
    const t = document.getElementById('repPeriodType').value;
    document.getElementById('repMonthContainer').style.display =
      t === 'month' ? 'block' : 'none';
  };

  /**
   * Renders the filter controls and customer dropdown.
   */
  window.loadReports = async function () {
    const c = document.getElementById('reportsContainer');
    c.innerHTML = '<div style="text-align:center;padding:40px;">Loading report options...</div>';
    try {
      const profileId = getActiveProfileId();
      const custSnap = await window.InvoiceApp.clientDb
        .collection('customers')
        .where('profileId', '==', profileId)
        .where('isActive', '==', true)
        .get();

      let customerOptions = '<option value="">All Customers</option>';
      custSnap.forEach((d) => {
        customerOptions += `<option value="${d.id}">${d.data().customerName}</option>`;
      });

      const now = new Date();
      const cy = now.getFullYear();
      const cm = now.getMonth() + 1;
      const monthOptions = Array.from({ length: 12 }, (_, i) => {
        const val = i + 1;
        const name = new Date(0, i).toLocaleString('default', { month: 'long' });
        return `<option value="${val}" ${val === cm ? 'selected' : ''}>${name}</option>`;
      }).join('');

      c.innerHTML = `
        <div class="card">
          <h3 style="margin-bottom:20px;">Sales Report Generator</h3>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr auto;gap:12px;align-items:end;margin-bottom:24px;">
            <div class="fg" style="margin-bottom:0;">
              <label style="font-size:0.85rem;">Financial Year</label>
              <select id="repYear" style="padding:10px;border:1px solid var(--border);border-radius:6px;width:100%;">
                <option value="${cy - 1}">${cy - 1}-${String(cy).slice(-2)}</option>
                <option value="${cy}" selected>${cy}-${String(cy + 1).slice(-2)}</option>
                <option value="${cy + 1}">${cy + 1}-${String(cy + 2).slice(-2)}</option>
              </select>
            </div>
            <div class="fg" style="margin-bottom:0;">
              <label style="font-size:0.85rem;">Period</label>
              <select id="repPeriodType" onchange="window.toggleReportPeriod()" style="padding:10px;border:1px solid var(--border);border-radius:6px;width:100%;">
                <option value="yearly">Yearly (Full FY)</option>
                <option value="month">Month</option>
                <option value="q1">Q1 (Apr-Jun)</option>
                <option value="q2">Q2 (Jul-Sep)</option>
                <option value="q3">Q3 (Oct-Dec)</option>
                <option value="q4">Q4 (Jan-Mar)</option>
              </select>
            </div>
            <div class="fg" id="repMonthContainer" style="margin-bottom:0;">
              <label style="font-size:0.85rem;">Month</label>
              <select id="repMonth" style="padding:10px;border:1px solid var(--border);border-radius:6px;width:100%;">${monthOptions}</select>
            </div>
            <div class="fg" style="margin-bottom:0;">
              <label style="font-size:0.85rem;">Customer</label>
              <select id="repCustomer" style="padding:10px;border:1px solid var(--border);border-radius:6px;width:100%;">${customerOptions}</select>
            </div>
            <button class="btn btn-teal" onclick="generateReport()" style="padding:10px 20px;height:42px;">Generate</button>
          </div>
          <div id="reportResult">
            <div style="text-align:center;color:var(--muted);padding:40px;border:2px dashed var(--border);border-radius:8px;">
              Select filters and click Generate to view report.
            </div>
          </div>
        </div>`;
    } catch (e) {
      console.error('Load reports error:', e);
      c.innerHTML = '<div style="color:var(--red);text-align:center;padding:40px;">Error loading reports</div>';
    }
  };

  /**
   * Builds the dataset and renders summary cards + table.
   */
  window.generateReport = async function () {
    const c = document.getElementById('reportResult');
    const yearStr = document.getElementById('repYear').value;
    const periodType = document.getElementById('repPeriodType').value;
    const monthStr = document.getElementById('repMonth').value;
    const customerId = document.getElementById('repCustomer').value;
    const selectedYear = parseInt(yearStr, 10);
    const selectedMonth = parseInt(monthStr, 10);
    c.innerHTML = '<div style="text-align:center;padding:20px;">Generating report...</div>';

    try {
      const { start: startDate, end: endDate, label: periodLabel } = resolvePeriod(
        periodType,
        selectedYear,
        selectedMonth
      );

      const profileId = getActiveProfileId();
      const snap = await window.InvoiceApp.clientDb
        .collection('invoices')
        .where('profileId', '==', profileId)
        .get();

      const filteredInvoices = [];
      let totalRevenue = 0;
      let realizedTotal = 0;
      let unrealizedTotal = 0;
      let totalTds = 0;
      let totalNet = 0;

      snap.forEach((doc) => {
        const inv = doc.data();
        const invDate = inv.invoiceDate?.toDate
          ? inv.invoiceDate.toDate()
          : new Date(inv.invoiceDate);
        if (invDate >= startDate && invDate <= endDate && (!customerId || inv.customerId === customerId)) {
          filteredInvoices.push({ id: doc.id, ...inv });
          const amt = parseFloat(inv.grandTotal || 0);
          totalRevenue += amt;
          const status = inv.paymentStatus || 'sent';
          if (status === 'realized') {
            realizedTotal += amt;
            const tds = readRealization(inv, 'tds');
            const net = readRealization(inv, 'netAmount') || (amt - tds);
            totalTds += tds;
            totalNet += net;
          } else {
            unrealizedTotal += amt;
          }
        }
      });

      filteredInvoices.sort((a, b) => {
        const aD = a.invoiceDate?.toDate ? a.invoiceDate.toDate() : new Date(a.invoiceDate || 0);
        const bD = b.invoiceDate?.toDate ? b.invoiceDate.toDate() : new Date(b.invoiceDate || 0);
        return bD - aD;
      });

      if (filteredInvoices.length === 0) {
        c.innerHTML = `<div style="text-align:center;padding:40px;color:var(--muted);"><h3>No Invoices Found</h3><p>No invoices match the selected filters.</p></div>`;
        return;
      }

      const rows = filteredInvoices.map(renderReportRow).join('');

      c.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h4 style="margin:0;">${periodLabel} Report</h4>
          <div style="display:flex;gap:10px;">
            <button class="btn btn-outline" onclick="exportReportCSV()" style="font-size:0.85rem;">Export CSV</button>
            <button class="btn btn-outline" onclick="exportReportPDF()" style="font-size:0.85rem;">Export PDF</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:15px;margin-bottom:15px;padding:15px;background:var(--bg);border-radius:8px;border:1px solid var(--border);">
          <div style="text-align:center;"><div style="font-size:0.75rem;color:var(--muted);">Total Revenue</div><div style="font-size:1.2rem;font-weight:700;color:var(--ink);">₹${totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div></div>
          <div style="text-align:center;border-left:1px solid var(--border);"><div style="font-size:0.75rem;color:var(--muted);">Realized (Gross)</div><div style="font-size:1.2rem;font-weight:700;color:#00838F;">₹${realizedTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div></div>
          <div style="text-align:center;border-left:1px solid var(--border);"><div style="font-size:0.75rem;color:var(--muted);">Pending</div><div style="font-size:1.2rem;font-weight:700;color:#E65100;">₹${unrealizedTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div></div>
          <div style="text-align:center;border-left:1px solid var(--border);"><div style="font-size:0.75rem;color:var(--muted);">TDS Deducted</div><div style="font-size:1.2rem;font-weight:700;color:#C62828;">₹${totalTds.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div></div>
          <div style="text-align:center;border-left:1px solid var(--border);"><div style="font-size:0.75rem;color:var(--muted);">Net Received</div><div style="font-size:1.2rem;font-weight:700;color:#2E7D32;">₹${totalNet.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div></div>
        </div>
        <div style="border:1px solid var(--border);border-radius:8px;background:#fff;max-height:450px;overflow-y:auto;">
          <table style="width:100%;border-collapse:collapse;">
            <thead style="position:sticky;top:0;z-index:10;background:var(--bg);box-shadow:0 2px 4px rgba(0,0,0,0.05);">
              <tr>
                <th style="padding:12px;text-align:left;font-weight:600;color:var(--ink2);">Inv No</th>
                <th style="padding:12px;text-align:left;font-weight:600;color:var(--ink2);">Customer</th>
                <th style="padding:12px;text-align:left;font-weight:600;color:var(--ink2);">Inv Date</th>
                <th style="padding:12px;text-align:right;font-weight:600;color:var(--ink2);">Amount</th>
                <th style="padding:12px;text-align:right;font-weight:600;color:var(--ink2);">TDS</th>
                <th style="padding:12px;text-align:right;font-weight:600;color:var(--ink2);">Net</th>
                <th style="padding:12px;text-align:left;font-weight:600;color:var(--ink2);">Realized On</th>
                <th style="padding:12px;text-align:center;font-weight:600;color:var(--ink2);">Status</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;

      window.currentReportData = filteredInvoices;
      window.reportMeta = {
        periodLabel,
        totalRevenue,
        realizedTotal,
        unrealizedTotal,
        totalTds,
        totalNet,
        companyName: window.InvoiceApp.companyName || 'Company Name',
      };
    } catch (e) {
      console.error('Report generation error:', e);
      c.innerHTML = `<div style="color:var(--red);text-align:center;padding:40px;">Error: ${e.message}</div>`;
    }
  };

  /**
   * Renders one report row.
   * @param {Object} inv
   * @returns {string}
   */
  function renderReportRow(inv) {
    const status = inv.paymentStatus || 'sent';
    const tds = readRealization(inv, 'tds');
    const net = status === 'realized'
      ? (readRealization(inv, 'netAmount') || (parseFloat(inv.grandTotal || 0) - tds))
      : 0;
    const badge = status === 'realized' ? 'badge-green' : status === 'unrealized' ? 'badge-amber' : 'badge-gray';
    const realOn = status === 'realized' ? formatDate(inv.realizationDate) : '-';
    return `
      <tr style="border-bottom:1px solid var(--border);">
        <td style="padding:12px;font-weight:500;">${inv.invoiceNumber}</td>
        <td style="padding:12px;">${inv.customerName}</td>
        <td style="padding:12px;color:var(--muted);">${formatDate(inv.invoiceDate)}</td>
        <td style="padding:12px;text-align:right;font-weight:600;">₹${parseFloat(inv.grandTotal || 0).toFixed(2)}</td>
        <td style="padding:12px;text-align:right;color:${tds > 0 ? 'var(--red)' : 'var(--muted)'};">${tds > 0 ? '₹' + tds.toFixed(2) : '-'}</td>
        <td style="padding:12px;text-align:right;font-weight:600;color:${net > 0 ? 'var(--teal-d)' : 'var(--muted)'};">${net > 0 ? '₹' + net.toFixed(2) : '-'}</td>
        <td style="padding:12px;color:var(--muted);">${realOn}</td>
        <td style="padding:12px;text-align:center;"><span class="badge ${badge}">${status.toUpperCase()}</span></td>
      </tr>`;
  }

  /**
   * Exports the current dataset to CSV.
   */
  window.exportReportCSV = function () {
    if (!window.currentReportData) return;
    let csv = 'Invoice No,Customer,Invoice Date,Amount,TDS,Net,Realized On,Status\n';
    window.currentReportData.forEach((inv) => {
      const status = inv.paymentStatus || 'sent';
      const tds = readRealization(inv, 'tds');
      const net = status === 'realized'
        ? (readRealization(inv, 'netAmount') || (parseFloat(inv.grandTotal || 0) - tds))
        : 0;
      const realOn = status === 'realized' ? formatDate(inv.realizationDate) : '-';
      csv += `${inv.invoiceNumber},"${(inv.customerName || '').replace(/,/g, ' ')}",${formatDate(inv.invoiceDate)},${(inv.grandTotal || 0).toFixed(2)},${tds.toFixed(2)},${net.toFixed(2)},${realOn},${status}\n`;
    });
    downloadFile(csv, `Report_${window.reportMeta.periodLabel.replace(/[^a-zA-Z0-9]/g, '_')}.csv`, 'text/csv');
  };

/**
 * Exports the current dataset to PDF with corrected column layout.
 * - Customer name wraps to 2 lines
 * - Proper gaps between all columns (no overlap)
 * - "Realized On" header
 * - No space after "Rs."
 */
window.exportReportPDF = function () {
  if (!window.currentReportData) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const { periodLabel, totalRevenue, realizedTotal, unrealizedTotal, totalTds, totalNet, companyName } = window.reportMeta;

  // Header
  doc.setFillColor(0, 131, 143);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont(undefined, 'bold');
  doc.text('SALES REPORT', 105, 15, { align: 'center' });
  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  doc.text(`Period: ${periodLabel}`, 105, 23, { align: 'center' });

  // Company name (wrap to 2 lines if long)
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  const companyLines = doc.splitTextToSize(companyName, 180);
  doc.text(companyLines, 15, 40);
  const companyBottomY = 40 + (companyLines.length * 5);

  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 15, companyBottomY + 4);
  doc.text(`Invoices: ${window.currentReportData.length}`, 15, companyBottomY + 9);

  // Summary box
  const summaryY = companyBottomY + 14;
  doc.setFillColor(240, 248, 250);
  doc.rect(15, summaryY, 180, 22, 'F');
  doc.setFont(undefined, 'bold');
  doc.setFontSize(9);
  doc.setTextColor(0, 0, 0);
  doc.text('Total: Rs.' + totalRevenue.toFixed(2), 20, summaryY + 8);
  doc.setTextColor(0, 131, 143);
  doc.text('Realized: Rs.' + realizedTotal.toFixed(2), 80, summaryY + 8);
  doc.setTextColor(230, 81, 0);
  doc.text('Pending: Rs.' + unrealizedTotal.toFixed(2), 140, summaryY + 8);
  doc.setTextColor(198, 40, 40);
  doc.text('TDS: Rs.' + totalTds.toFixed(2), 20, summaryY + 16);
  doc.setTextColor(46, 125, 50);
  doc.text('Net Received: Rs.' + totalNet.toFixed(2), 80, summaryY + 16);

  // Table header - adjusted x positions for proper spacing
  let y = summaryY + 30;
  const drawHeader = () => {
    doc.setFillColor(0, 131, 143);
    doc.rect(15, y - 7, 180, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont(undefined, 'bold');
    doc.text('Inv No', 17, y - 2);
    doc.text('Customer', 42, y - 2);
    doc.text('Inv Date', 92, y - 2);
    doc.text('Amount', 125, y - 2, { align: 'right' });
    doc.text('TDS', 145, y - 2, { align: 'right' });
    doc.text('Net', 163, y - 2, { align: 'right' });
    doc.text('Realized On', 182, y - 2, { align: 'right' });
    y += 5;
    doc.setFont(undefined, 'normal');
    doc.setTextColor(0, 0, 0);
  };
  drawHeader();

  window.currentReportData.forEach((inv, index) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
      drawHeader();
    }

    // Alternating row background
    if (index % 2 === 0) {
      doc.setFillColor(248, 248, 248);
      doc.rect(15, y - 4, 180, 8, 'F');
    }

    const status = (inv.paymentStatus || 'sent').toLowerCase();
    const tds = readRealization(inv, 'tds');
    const net = status === 'realized'
      ? (readRealization(inv, 'netAmount') || (parseFloat(inv.grandTotal || 0) - tds))
      : 0;
    const realOn = status === 'realized' ? formatDate(inv.realizationDate) : '-';

    // Inv No
    doc.text(inv.invoiceNumber || '-', 17, y);

    // Customer name - wrap to 2 lines (max 42mm width)
    const customerLines = doc.splitTextToSize(inv.customerName || '-', 42);
    const maxLines = Math.min(customerLines.length, 2);
    for (let i = 0; i < maxLines; i++) {
      doc.text(customerLines[i], 42, y + (i * 3.5));
    }

    // Inv Date
    doc.text(formatDate(inv.invoiceDate), 92, y);

    // Amount, TDS, Net, Realized On (right-aligned)
    doc.text('Rs.' + parseFloat(inv.grandTotal || 0).toFixed(2), 125, y, { align: 'right' });
    doc.text(tds > 0 ? 'Rs.' + tds.toFixed(2) : '-', 145, y, { align: 'right' });
    doc.text(net > 0 ? 'Rs.' + net.toFixed(2) : '-', 163, y, { align: 'right' });
    doc.text(realOn, 182, y, { align: 'right' });

    // Increase row height if customer name has 2 lines
    const rowHeight = maxLines === 2 ? 8 : 5;
    y += rowHeight;
  });

  // Footer
  for (let i = 1; i <= doc.internal.getNumberOfPages(); i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(128, 128, 128);
    doc.text(`Page ${i} of ${doc.internal.getNumberOfPages()}`, 105, 290, { align: 'center' });
  }

  doc.save(`Sales_Report_${periodLabel.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
};


  function downloadFile(content, fileName, mimeType) {
    const a = document.createElement('a');
    const blob = new Blob([content], { type: mimeType });
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
  }
})();