// service-labels.js — SIGE-Tech v53 — Etiquetas Patrimoniais QR Code (5 Formatos Oficiais)
let selectedLabelEquipIds = new Set();

const LABEL_FORMATS = {
  pimaco21: { name: 'Pimaco A4 — 21 etiquetas (63,5 × 38,1 mm)', cols: 3, width: '63.5mm', height: '38.1mm', qr: 52, thermal: false },
  pimaco33: { name: 'Pimaco A4 — 33 etiquetas (63,5 × 25,4 mm)', cols: 3, width: '63.5mm', height: '25.4mm', qr: 40, thermal: false },
  pimaco14: { name: 'Pimaco A4 — 14 etiquetas (99,1 × 38,1 mm)', cols: 2, width: '99.1mm', height: '38.1mm', qr: 58, thermal: false },
  termica50x30: { name: 'Etiqueta Térmica (50 × 30 mm)', cols: 1, width: '50mm', height: '30mm', qr: 44, thermal: true },
  termica40x25: { name: 'Etiqueta Térmica (40 × 25 mm)', cols: 1, width: '40mm', height: '25mm', qr: 36, thermal: true }
};

function getFilteredEquipsForLabels() {
  const s = getSchool();
  if (!s) return [];
  const q = (document.getElementById('labelsSearchInput')?.value || '').trim().toLowerCase();
  const cat = document.getElementById('labelsCategoryFilter')?.value || '';
  return (s.equipments || []).filter(eq => {
    if (cat && String(eq.category || '').toLowerCase() !== cat.toLowerCase()) return false;
    if (q) {
      const hay = `${eq.num || ''} ${eq.patrimony || eq.patrimonio || ''} ${eq.serial || ''} ${eq.model || ''} ${eq.brand || ''} ${eq.location || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

window.renderLabelsView = function () {
  const s = getSchool();
  const grid = document.getElementById('labelsPreviewGrid');
  if (!s || !grid) return;

  const equips = getFilteredEquipsForLabels();
  if (selectedLabelEquipIds.size === 0 && equips.length > 0 && !grid.dataset.init) {
    equips.forEach(eq => selectedLabelEquipIds.add(String(eq.id)));
    grid.dataset.init = '1';
  }

  const fmtKey = document.getElementById('labelsLayoutSelect')?.value || 'pimaco21';
  if (!equips.length) {
    grid.innerHTML = '<div style="color:#64748b; font-size:0.85rem; padding:16px;">Nenhum equipamento encontrado para gerar etiquetas.</div>';
    return;
  }

  grid.innerHTML = equips.map(eq => {
    const idStr = String(eq.id);
    const checked = selectedLabelEquipIds.has(idStr) ? 'checked' : '';
    return `
      <div style="display:flex; flex-direction:column; gap:6px; padding:8px; border:1px solid #cbd5e1; border-radius:10px; background:#f8fafc;">
        <label style="display:flex; align-items:center; gap:6px; font-size:0.8rem; font-weight:700; cursor:pointer;">
          <input type="checkbox" ${checked} onchange="toggleLabelEquip('${escapeHtml(idStr)}', this.checked)" />
          Selecionar #${String(eq.num || 0).padStart(2, '0')} (${escapeHtml(eq.patrimony || eq.patrimonio || 'S/P')})
        </label>
        ${buildLabelCardHtml(s, eq, fmtKey)}
      </div>
    `;
  }).join('');
};

window.toggleLabelEquip = function (id, checked) {
  const idStr = String(id);
  if (checked) selectedLabelEquipIds.add(idStr);
  else selectedLabelEquipIds.delete(idStr);
};

window.toggleSelectAllLabels = function (selectAll) {
  const equips = getFilteredEquipsForLabels();
  selectedLabelEquipIds.clear();
  if (selectAll) {
    equips.forEach(eq => selectedLabelEquipIds.add(String(eq.id)));
  }
  renderLabelsView();
};

function buildLabelCardHtml(school, eq, fmtKey) {
  const fmt = LABEL_FORMATS[fmtKey] || LABEL_FORMATS.pimaco21;
  const numStr = String(eq.num || 0).padStart(2, '0');
  const pat = eq.patrimony || eq.patrimonio || '-';
  const qrPayload = `SIGE|${school?.cie || ''}|EQ:${numStr}|PAT:${pat}|SN:${eq.serial || ''}`;
  const qrSvg = typeof buildStudentQrSvg === 'function' ? buildStudentQrSvg(qrPayload, fmt.qr) : '';
  return `<div style="width:${fmt.width}; height:${fmt.height}; border:1px solid #0a2540; border-radius:4px; padding:3mm; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:4px; box-sizing:border-box; overflow:hidden; page-break-inside:avoid;">
    <div style="min-width:0; line-height:1.15;">
      <div style="font-size:7pt; font-weight:800; color:#0a2540; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(school?.name || 'SIGE-Tech')}</div>
      <div style="font-size:10pt; font-weight:900; color:#0a2540;">EQUIP. #${numStr}</div>
      <div style="font-size:7.5pt; font-weight:700; color:#1e293b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(eq.category || '')} ${escapeHtml(eq.brand || '')}</div>
      <div style="font-size:6.5pt; color:#475569; font-family:monospace;">PAT:${escapeHtml(pat)} | SN:${escapeHtml(eq.serial || '-')}</div>
    </div>
    <div style="flex-shrink:0;">${qrSvg}</div>
  </div>`;
}

window.printSelectedEquipmentLabels = function () {
  const s = getSchool();
  if (!s) return;
  const fmtKey = document.getElementById('labelsLayoutSelect')?.value || 'pimaco21';
  const fmt = LABEL_FORMATS[fmtKey] || LABEL_FORMATS.pimaco21;
  const selected = (s.equipments || []).filter(eq => selectedLabelEquipIds.has(String(eq.id)));
  if (!selected.length) {
    notify('Marque ao menos um equipamento para imprimir.', 'warning');
    return;
  }
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return;
  const pageCss = fmt.thermal
    ? `@page { size: ${fmt.width} ${fmt.height}; margin: 0; } body { margin: 0; }`
    : `@page { size: A4 portrait; margin: 8mm; } body { margin: 0; } .sheet { display: grid; grid-template-columns: repeat(${fmt.cols}, ${fmt.width}); gap: 2mm; }`;
  win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${escapeHtml(fmt.name)}</title><style>${pageCss} * { font-family: Arial, sans-serif; }</style></head><body><div class="sheet">${selected.map(eq => buildLabelCardHtml(s, eq, fmtKey)).join('')}</div><script>window.onload=()=>window.print();<\/script></body></html>`);
  win.document.close();
};
window.printEquipmentLabelsBatch = window.printSelectedEquipmentLabels;
