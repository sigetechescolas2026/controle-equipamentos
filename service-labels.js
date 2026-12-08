// service-labels.js — Etiquetas Patrimoniais QR Code (SIGE-Tech v48)
let selectedLabelEquipIds = new Set();

function renderLabelsView() {
  const s = getSchool();
  if (!s) return;
  const filter = document.getElementById('labelsFilterSelect')?.value || 'ALL';
  const checklist = document.getElementById('labelsEquipChecklist');
  if (!checklist) return;

  const equips = (s.equipments || []).filter(eq => {
    if (filter === 'disponivel') return eq.status === 'disponivel';
    if (filter === 'sala') return (eq.usageMode || 'sala') === 'sala';
    return true;
  });

  if (selectedLabelEquipIds.size === 0 && equips.length > 0 && !checklist.dataset.init) {
    equips.forEach(eq => selectedLabelEquipIds.add(eq.id));
    checklist.dataset.init = '1';
  }

  checklist.innerHTML = equips.map(eq => {
    const checked = selectedLabelEquipIds.has(eq.id) ? 'checked' : '';
    return `<label style="display:inline-flex; align-items:center; gap:6px; padding:6px 10px; border:1px solid #cbd5e1; border-radius:8px; background:#fff; font-size:0.8rem; cursor:pointer;">
      <input type="checkbox" ${checked} onchange="toggleLabelEquip('${escapeHtml(eq.id)}', this.checked)" />
      <strong>#${String(eq.num || 0).padStart(2, '0')}</strong> ${escapeHtml(eq.brand || eq.category || '')}
    </label>`;
  }).join('');

  renderLabelsPreview();
}

function toggleLabelEquip(id, checked) {
  if (checked) selectedLabelEquipIds.add(id);
  else selectedLabelEquipIds.delete(id);
  renderLabelsPreview();
}

function selectAllEquipsForLabels(selectAll) {
  const s = getSchool();
  if (!s) return;
  selectedLabelEquipIds.clear();
  if (selectAll) (s.equipments || []).forEach(eq => selectedLabelEquipIds.add(eq.id));
  renderLabelsView();
}

function buildLabelCardHtml(school, eq, compact = false) {
  const numStr = String(eq.num || 0).padStart(2, '0');
  const qrPayload = `SIGE|${school?.cie || ''}|EQ:${numStr}|PAT:${eq.patrimonio || ''}|SN:${eq.serial || ''}`;
  const qrSvg = typeof buildStudentQrSvg === 'function' ? buildStudentQrSvg(qrPayload, compact ? 54 : 68) : '';
  return `<div style="border:1.5px solid #0a2540; border-radius:10px; padding:${compact ? '8px' : '11px'}; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:10px; break-inside:avoid;">
    <div style="min-width:0;">
      <div style="font-size:0.68rem; font-weight:800; color:#0a2540; text-transform:uppercase;">${escapeHtml(school?.name || 'SIGE-Tech')}</div>
      <div style="font-size:1.05rem; font-weight:900; color:#0a2540; margin:2px 0;">EQUIP. #${numStr}</div>
      <div style="font-size:0.78rem; font-weight:700; color:#1e293b;">${escapeHtml(eq.category || '')} ${escapeHtml(eq.brand || '')}</div>
      <div style="font-size:0.7rem; color:#475569; font-family:monospace; margin-top:2px;">PAT: ${escapeHtml(eq.patrimonio || '-')} | S/N: ${escapeHtml(eq.serial || '-')}</div>
    </div>
    <div style="flex-shrink:0;">${qrSvg}</div>
  </div>`;
}

function renderLabelsPreview() {
  const s = getSchool();
  const grid = document.getElementById('labelsPreviewGrid');
  if (!s || !grid) return;
  const compact = document.getElementById('labelsSizeSelect')?.value === 'compacta';
  const selected = (s.equipments || []).filter(eq => selectedLabelEquipIds.has(eq.id));
  if (selected.length === 0) {
    grid.innerHTML = '<div style="color:#64748b; font-size:0.85rem;">Selecione ao menos um equipamento acima para visualizar as etiquetas.</div>';
    return;
  }
  grid.innerHTML = selected.map(eq => buildLabelCardHtml(s, eq, compact)).join('');
}

function printEquipmentLabelsBatch() {
  const s = getSchool();
  if (!s) return;
  const compact = document.getElementById('labelsSizeSelect')?.value === 'compacta';
  const selected = (s.equipments || []).filter(eq => selectedLabelEquipIds.has(eq.id));
  if (selected.length === 0) {
    notify('Marque ao menos um equipamento para imprimir.', 'warning');
    return;
  }
  const cols = compact ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)';
  const html = `<div style="display:grid; grid-template-columns:${cols}; gap:10px;">
    ${selected.map(eq => buildLabelCardHtml(s, eq, compact)).join('')}
  </div>`;
  openInstitutionalPrintWindow('Etiquetas Patrimoniais QR', html);
}
