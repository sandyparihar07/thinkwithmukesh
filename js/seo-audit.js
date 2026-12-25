/**
 * ThinkWithM — Free SEO Audit Page Controller & PDF Report Generator
 */
(function () {
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  let lastAudit = null;

  function scoreColor(score) {
    if (score >= 80) return { text: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-300', label: 'Good' };
    if (score >= 55) return { text: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-300', label: 'Needs Work' };
    return { text: 'text-red-600', bg: 'bg-red-50', border: 'border-red-300', label: 'Critical' };
  }

  function statusBadge(status) {
    if (status === 'pass') return '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">Pass</span>';
    if (status === 'warning') return '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">Warning</span>';
    return '<span class="px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-extrabold uppercase">Error</span>';
  }

  function renderResults(data) {
    lastAudit = data;
    const el = document.getElementById('seo-audit-results');
    const c = scoreColor(data.score);

    // Show a preview of top 4 issues/checks (locked teaser encourages PDF download)
    const sorted = [...(data.checks || [])].sort((a, b) => {
      const rank = { error: 0, warning: 1, pass: 2 };
      return (rank[a.status] ?? 2) - (rank[b.status] ?? 2);
    });
    const previewChecks = sorted.slice(0, 4);
    const remainingCount = Math.max(0, sorted.length - previewChecks.length);

    el.innerHTML = `
      <div class="rounded-3xl bg-[#000000] text-white p-6 sm:p-10 shadow-xl space-y-8">
        <div class="flex flex-col md:flex-row items-center justify-between gap-6">
          <div class="text-center md:text-left space-y-2 min-w-0">
            <span class="inline-block px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-[11px] font-extrabold uppercase">
              Audit Complete • ${esc(data.domain)}
            </span>
            <h2 class="text-2xl sm:text-3xl font-extrabold font-display">
              Your SEO Score: <span class="text-[#FFCC00]">${data.score}/100</span>
            </h2>
            <p class="text-xs sm:text-sm text-neutral-300 break-all">${esc(data.url)} • Response time: ${(data.load_ms / 1000).toFixed(2)}s</p>
          </div>

          <div class="w-28 h-28 rounded-full border-8 border-[#FFCC00] flex flex-col items-center justify-center shrink-0 bg-white/5">
            <span class="text-3xl font-extrabold font-display leading-none">${data.score}</span>
            <span class="text-[10px] font-bold uppercase tracking-wider text-[#FFCC00] mt-1">${c.label}</span>
          </div>
        </div>

        <!-- Summary Counters -->
        <div class="grid grid-cols-3 gap-3 sm:gap-5">
          <div class="rounded-2xl bg-red-500/15 border border-red-400/40 p-4 text-center">
            <div class="text-2xl sm:text-3xl font-extrabold text-red-400">${data.errors_count}</div>
            <div class="text-xs font-bold text-red-200 mt-0.5">Errors Found</div>
          </div>
          <div class="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-4 text-center">
            <div class="text-2xl sm:text-3xl font-extrabold text-amber-300">${data.warnings_count}</div>
            <div class="text-xs font-bold text-amber-100 mt-0.5">Warnings</div>
          </div>
          <div class="rounded-2xl bg-emerald-500/15 border border-emerald-400/40 p-4 text-center">
            <div class="text-2xl sm:text-3xl font-extrabold text-emerald-400">${data.passed_count}</div>
            <div class="text-xs font-bold text-emerald-100 mt-0.5">Passed Checks</div>
          </div>
        </div>

        <!-- Download Report CTA -->
        <div class="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-white/15">
          <p class="text-xs sm:text-sm text-neutral-300 text-center sm:text-left">
            Get all <strong>${data.total_checks} detailed checks</strong> and step-by-step fix recommendations in a shareable PDF report.
          </p>
          <button
            type="button"
            id="seo-download-trigger"
            class="px-6 py-3.5 rounded-2xl bg-[#FFCC00] text-[#000000] font-extrabold text-sm hover:brightness-95 transition shadow-md inline-flex items-center gap-2 shrink-0"
          >
            <i data-lucide="download" class="w-4 h-4"></i>
            <span>Download Full Report</span>
          </button>
        </div>
      </div>

      <!-- Preview Findings -->
      <div class="space-y-4">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-lg font-extrabold text-[#000000] font-display">Top Findings Preview</h3>
          <span class="text-xs font-bold text-neutral-500">Showing ${previewChecks.length} of ${data.total_checks} checks</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${previewChecks
            .map(
              (chk) => `
            <div class="rounded-2xl bg-[#F7F7F7] border border-neutral-200 p-5 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-extrabold text-[#000000]">${esc(chk.name)}</span>
                ${statusBadge(chk.status)}
              </div>
              <p class="text-xs text-neutral-600 leading-relaxed">${esc(chk.detail)}</p>
            </div>`
            )
            .join('')}
        </div>
        ${
          remainingCount > 0
            ? `
          <div class="rounded-2xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-6 text-center space-y-3">
            <div class="text-sm font-extrabold text-[#000000]">
              + ${remainingCount} more checks &amp; exact fix steps locked in your full PDF report
            </div>
            <button
              type="button"
              id="seo-download-trigger-2"
              class="px-6 py-3 rounded-xl bg-[#000000] text-[#FFCC00] font-extrabold text-xs sm:text-sm hover:opacity-90 transition inline-flex items-center gap-2"
            >
              <i data-lucide="lock-open" class="w-4 h-4"></i>
              <span>Unlock Full PDF Report</span>
            </button>
          </div>`
            : ''
        }
      </div>
    `;
    el.classList.remove('hidden');
    if (window.THINKWITHM && window.THINKWITHM.refreshIcons) window.THINKWITHM.refreshIcons(el);

    el.querySelectorAll('#seo-download-trigger, #seo-download-trigger-2').forEach((btn) => {
      btn.addEventListener('click', openModal);
    });
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openModal() {
    const bd = document.getElementById('seo-modal-backdrop');
    bd?.classList.remove('hidden');
    document.getElementById('seo-lead-error')?.classList.add('hidden');
    setTimeout(() => document.getElementById('seo-lead-email')?.focus(), 50);
  }

  function closeModal() {
    document.getElementById('seo-modal-backdrop')?.classList.add('hidden');
  }

  function generatePdfReport(audit, email) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error('PDF generator failed to load. Please refresh and try again.');
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 40;
    const contentW = pageW - margin * 2;
    let y = 0;

    // Header Banner
    doc.setFillColor(0, 0, 0);
    doc.rect(0, 0, pageW, 112, 'F');
    doc.setFillColor(255, 204, 0);
    doc.rect(0, 108, pageW, 4, 'F');

    doc.setTextColor(255, 204, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('THINKWITHM  •  FREE WEBSITE SEO AUDIT REPORT', margin, 36);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text(audit.domain, margin, 66);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(210, 210, 210);
    doc.text(`URL: ${audit.url}`, margin, 84);
    doc.text(`Generated: ${new Date(audit.audited_at).toLocaleString('en-IN')}  •  Prepared for: ${email}`, margin, 98);

    y = 136;

    // Score & KPI Summary Boxes
    const boxW = (contentW - 24) / 4;
    const kpis = [
      { label: 'SEO SCORE', val: `${audit.score}/100`, fill: [255, 204, 0], fg: [0, 0, 0] },
      { label: 'ERRORS', val: String(audit.errors_count), fill: [254, 226, 226], fg: [185, 28, 28] },
      { label: 'WARNINGS', val: String(audit.warnings_count), fill: [254, 243, 199], fg: [161, 98, 7] },
      { label: 'PASSED', val: String(audit.passed_count), fill: [209, 250, 229], fg: [4, 120, 87] },
    ];
    kpis.forEach((k, i) => {
      const x = margin + i * (boxW + 8);
      doc.setFillColor(...k.fill);
      doc.roundedRect(x, y, boxW, 62, 8, 8, 'F');
      doc.setTextColor(...k.fg);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.text(k.val, x + boxW / 2, y + 32, { align: 'center' });
      doc.setFontSize(8);
      doc.text(k.label, x + boxW / 2, y + 48, { align: 'center' });
    });

    y += 88;
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`Detailed SEO Audit Findings (${audit.total_checks} Checks)`, margin, y);
    y += 18;

    const sorted = [...(audit.checks || [])].sort((a, b) => {
      const rank = { error: 0, warning: 1, pass: 2 };
      return (rank[a.status] ?? 2) - (rank[b.status] ?? 2);
    });

    sorted.forEach((chk) => {
      const detailLines = doc.splitTextToSize(String(chk.detail || ''), contentW - 24);
      const fixLines = chk.status === 'pass' ? [] : doc.splitTextToSize(`Fix: ${chk.fix}`, contentW - 24);
      const cardH = 32 + detailLines.length * 12 + (fixLines.length ? fixLines.length * 12 + 6 : 0);

      if (y + cardH > pageH - 54) {
        doc.addPage();
        y = 40;
      }

      doc.setFillColor(247, 247, 247);
      doc.setDrawColor(220, 220, 220);
      doc.roundedRect(margin, y, contentW, cardH, 6, 6, 'FD');

      const pill =
        chk.status === 'pass'
          ? { text: 'PASS', bg: [209, 250, 229], fg: [4, 120, 87] }
          : chk.status === 'warning'
            ? { text: 'WARNING', bg: [254, 243, 199], fg: [161, 98, 7] }
            : { text: 'ERROR', bg: [254, 226, 226], fg: [185, 28, 28] };

      doc.setFillColor(...pill.bg);
      doc.roundedRect(pageW - margin - 66, y + 9, 54, 15, 4, 4, 'F');
      doc.setTextColor(...pill.fg);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text(pill.text, pageW - margin - 39, y + 19, { align: 'center' });

      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(`${chk.name}  (${chk.category})`, margin + 12, y + 20);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(70, 70, 70);
      doc.text(detailLines, margin + 12, y + 34);

      if (fixLines.length) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 15, 15);
        doc.text(fixLines, margin + 12, y + 34 + detailLines.length * 12 + 4);
      }

      y += cardH + 10;
    });

    // Footer CTA
    if (y + 68 > pageH - 36) {
      doc.addPage();
      y = 40;
    }
    doc.setFillColor(0, 0, 0);
    doc.roundedRect(margin, y + 8, contentW, 56, 8, 8, 'F');
    doc.setTextColor(255, 204, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Want us to fix these issues for you?', margin + 16, y + 30);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Book a free strategy call at https://www.thinkwithm.com/contact.html  |  hello@thinkwithm.com', margin + 16, y + 48);

    const safeDomain = audit.domain.replace(/[^a-z0-9.-]/gi, '-');
    doc.save(`ThinkWithM-SEO-Audit-${safeDomain}.pdf`);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('seo-audit-form');
    const urlInput = document.getElementById('seo-audit-url');
    const btn = document.getElementById('seo-audit-btn');
    const errBox = document.getElementById('seo-audit-error');
    const loading = document.getElementById('seo-audit-loading');
    const results = document.getElementById('seo-audit-results');

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawUrl = urlInput.value.trim();
      if (!rawUrl) return;
      errBox.classList.add('hidden');
      results.classList.add('hidden');
      loading.classList.remove('hidden');
      btn.disabled = true;

      try {
        const res = await fetch('/api/seo-audit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: rawUrl }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not analyse that website.');
        renderResults(data);
      } catch (err) {
        errBox.textContent = err.message || 'Audit failed. Please check the URL and try again.';
        errBox.classList.remove('hidden');
      } finally {
        loading.classList.add('hidden');
        btn.disabled = false;
      }
    });

    // Modal controls
    const backdrop = document.getElementById('seo-modal-backdrop');
    document.getElementById('seo-modal-close')?.addEventListener('click', closeModal);
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    // Email lead submission -> save to Supabase -> download PDF
    const leadForm = document.getElementById('seo-lead-form');
    const leadErr = document.getElementById('seo-lead-error');
    const leadBtn = document.getElementById('seo-lead-submit');
    leadForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!lastAudit) return;
      const email = document.getElementById('seo-lead-email').value.trim();
      leadErr.classList.add('hidden');
      leadBtn.disabled = true;
      const prev = leadBtn.innerHTML;
      leadBtn.innerHTML = '<span>Preparing PDF…</span>';

      try {
        const res = await fetch('/api/email-leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            website_url: lastAudit.url,
            seo_score: lastAudit.score,
            errors_count: lastAudit.errors_count,
            warnings_count: lastAudit.warnings_count,
            passed_count: lastAudit.passed_count,
            source: 'seo-audit',
            report_json: lastAudit,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not save your email. Please try again.');

        generatePdfReport(lastAudit, email);
        closeModal();
      } catch (err) {
        leadErr.textContent = err.message || 'Something went wrong. Please try again.';
        leadErr.classList.remove('hidden');
      } finally {
        leadBtn.disabled = false;
        leadBtn.innerHTML = prev;
      }
    });
  });
})();
