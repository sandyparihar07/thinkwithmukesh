/**
 * ThinkWithM — Business Consulting Page (consulting.html)
 * Interactive Growth Bottleneck Diagnostic
 */
document.addEventListener('DOMContentLoaded', () => {
  const DATA = window.THINKWITHM_DATA;
  const TWM = window.THINKWITHM;
  const root = document.getElementById('twm-diagnostic');
  if (!root) return;

  let selectedStage = 'leads';

  function render() {
    const current = DATA.DIAGNOSTICS[selectedStage];
    const encodedNote = encodeURIComponent(`Consulting Diagnostic: ${current.label}`);

    root.innerHTML = `
      <div class="rounded-3xl bg-white border-2 border-[#000000] shadow-lg p-6 md:p-8">
        <div class="pb-6 border-b border-neutral-200">
          <span class="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FFCC00] text-[#000000]">
            Interactive Growth Diagnostic
          </span>
          <h3 class="text-xl md:text-2xl font-extrabold text-[#000000] mt-2 font-display">
            What is your biggest marketing bottleneck right now?
          </h3>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 my-6">
          ${Object.entries(DATA.DIAGNOSTICS)
            .map(([key, item]) => {
              const active = selectedStage === key;
              return `<button
                type="button"
                data-diag-key="${key}"
                class="p-4 rounded-2xl text-left border-2 transition-all ${
                  active
                    ? 'border-[#000000] bg-[#000000] text-white shadow-md'
                    : 'border-neutral-200 bg-[#F7F7F7] text-[#000000] hover:border-[#000000]'
                }"
              >
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold uppercase ${active ? 'text-[#FFCC00]' : 'text-neutral-500'}">
                    Bottleneck
                  </span>
                  ${active ? '<i data-lucide="check-circle-2" class="w-4 h-4 text-[#FFCC00]"></i>' : ''}
                </div>
                <div class="font-bold text-sm mt-1.5">${TWM.escapeHtml(item.label)}</div>
              </button>`;
            })
            .join('')}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-[#F7F7F7] rounded-2xl p-5 md:p-6">
          <div class="lg:col-span-4 flex flex-col items-center text-center bg-white rounded-2xl p-5 border border-neutral-200">
            ${TWM.buildBattiSirMarkup({ view: 'three-quarter', framing: 'half', pose: 'idea', bulbOn: true, size: 135 })}
            <div class="text-xs font-extrabold uppercase tracking-wider text-neutral-500 mt-2">
              Batti Sir’s Diagnosis
            </div>
            <p class="text-sm font-semibold text-[#000000] mt-1.5 italic">
              ${TWM.escapeHtml(current.battiDiagnosis)}
            </p>
          </div>

          <div class="lg:col-span-8 space-y-4">
            <div>
              <div class="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                Common Symptom
              </div>
              <p class="text-sm md:text-base text-neutral-800 mt-1">
                ${TWM.escapeHtml(current.symptom)}
              </p>
            </div>

            <div>
              <div class="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                Recommended 3-Step Strategic Focus
              </div>
              <ul class="mt-2 space-y-2">
                ${current.roadmap
                  .map(
                    (step, idx) => `
                  <li class="flex items-start gap-2.5 text-sm text-[#000000] font-medium">
                    <span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#FFCC00] text-[#000000] text-xs font-extrabold shrink-0 mt-0.5">
                      ${idx + 1}
                    </span>
                    <span>${TWM.escapeHtml(step)}</span>
                  </li>`
                  )
                  .join('')}
              </ul>
            </div>

            <div class="pt-2">
              <a
                href="contact.html?journey=consulting&note=${encodedNote}"
                class="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#000000] text-white font-bold text-sm hover:bg-neutral-800 transition"
              >
                <span>Schedule Strategy Review</span>
                <i data-lucide="arrow-right" class="w-4 h-4 text-[#FFCC00]"></i>
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
    TWM.refreshIcons(root);

    root.querySelectorAll('[data-diag-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedStage = btn.getAttribute('data-diag-key');
        render();
      });
    });
  }

  render();
});
