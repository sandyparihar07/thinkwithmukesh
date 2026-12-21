/**
 * ThinkWithM — Digital Marketing Training Page (course.html)
 * Interactive 10-Week Practical Curriculum Explorer
 */
document.addEventListener('DOMContentLoaded', () => {
  const DATA = window.THINKWITHM_DATA;
  const TWM = window.THINKWITHM;
  const listEl = document.getElementById('twm-course-list');
  const detailEl = document.getElementById('twm-course-detail');
  if (!listEl || !detailEl) return;

  let activeIdx = 0;

  function render() {
    const mod = DATA.COURSE_MODULES[activeIdx];
    listEl.innerHTML = DATA.COURSE_MODULES.map(
      (m, idx) => `
      <button
        type="button"
        data-mod-idx="${idx}"
        class="w-full text-left p-4 rounded-2xl border transition flex items-center justify-between ${
          activeIdx === idx
            ? 'bg-[#000000] text-white border-[#000000] shadow-md'
            : 'bg-white text-[#000000] border-neutral-200 hover:border-[#000000]'
        }"
      >
        <div>
          <span class="text-xs font-mono font-bold ${activeIdx === idx ? 'text-[#FFCC00]' : 'text-neutral-500'}">
            ${TWM.escapeHtml(m.code)} • ${TWM.escapeHtml(m.duration)}
          </span>
          <div class="font-extrabold text-sm mt-0.5">${TWM.escapeHtml(m.title)}</div>
        </div>
        <i data-lucide="chevron-right" class="w-4 h-4 shrink-0"></i>
      </button>`
    ).join('');

    detailEl.innerHTML = `
      <div class="space-y-4">
        <div class="inline-block px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold">
          ${TWM.escapeHtml(mod.code)} • ${TWM.escapeHtml(mod.duration)}
        </div>
        <h3 class="text-2xl font-extrabold text-[#000000]">${TWM.escapeHtml(mod.title)}</h3>
        <ul class="space-y-2.5 pt-2">
          ${mod.topics
            .map(
              (topic) => `
            <li class="flex items-start gap-2.5 text-sm text-neutral-800">
              <i data-lucide="check-circle-2" class="w-4 h-4 text-[#000000] fill-[#FFCC00] shrink-0 mt-0.5"></i>
              <span>${TWM.escapeHtml(topic)}</span>
            </li>`
            )
            .join('')}
        </ul>
      </div>
      <div class="p-4 rounded-xl bg-[#000000] text-white">
        <div class="text-xs font-bold uppercase text-[#FFCC00]">Hands-On Deliverable</div>
        <div class="text-sm font-semibold mt-1">${TWM.escapeHtml(mod.practicalOutput)}</div>
      </div>
    `;

    TWM.refreshIcons(listEl);
    TWM.refreshIcons(detailEl);

    listEl.querySelectorAll('[data-mod-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeIdx = Number(btn.getAttribute('data-mod-idx'));
        render();
      });
    });
  }

  render();
});
