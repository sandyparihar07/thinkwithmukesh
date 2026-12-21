/**
 * ThinkWithM — Corporate Training Page (corporate.html)
 * Custom Corporate Workshop Configurator
 */
document.addEventListener('DOMContentLoaded', () => {
  const sizeSelect = document.getElementById('corp-team-size');
  const focusSelect = document.getElementById('corp-focus');
  const formatSelect = document.getElementById('corp-format');
  const summaryEl = document.getElementById('corp-blueprint-summary');
  const applyBtn = document.getElementById('corp-apply-btn');
  const formMount = document.getElementById('corporate-enquiry-form');

  if (!sizeSelect || !focusSelect || !formatSelect || !summaryEl || !applyBtn) return;

  const updateSummary = () => {
    const focus = focusSelect.value;
    const teamSize = sizeSelect.value;
    const format = formatSelect.value;
    summaryEl.innerHTML = `Selected Blueprint: <strong class="text-[#FFCC00]">${window.THINKWITHM.escapeHtml(focus)}</strong> for <strong>${window.THINKWITHM.escapeHtml(teamSize)}</strong> (${window.THINKWITHM.escapeHtml(format)})`;
  };

  sizeSelect.addEventListener('change', updateSummary);
  focusSelect.addEventListener('change', updateSummary);
  formatSelect.addEventListener('change', updateSummary);
  updateSummary();

  applyBtn.addEventListener('click', () => {
    const note = `Corporate Workshop: ${focusSelect.value} | ${sizeSelect.value} | ${formatSelect.value}`;
    window.THINKWITHM.applyEnquiryContext('corporate', note, 'corporate-enquiry-form');
    formMount?.scrollIntoView({ behavior: window.THINKWITHM.isReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  });
});
