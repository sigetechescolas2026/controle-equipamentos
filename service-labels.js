function renderLabelsView() {
  const s = getSchool();
  const grid = document.getElementById('labelsPreviewGrid');
  const countBadge = document.getElementById('labelsCountBadge');
  const brandSel = document.getElementById('labelBrandFilter');
  const searchTxt = (document.getElementById('labelSearchInput')?.value || '').trim().toLowerCase();
  if (!grid) return;

  const allEqs = getVisibleEquipmentsForCurrentUser(s);

  if (brandSel) {
    const prev = brandSel.value || 'ALL';
    const brands = [...new Set(allEqs.map(e => String(e.brand || '').trim()).filter(Boolean))].sort();
    brandSel.innerHTML = '<option value="ALL">Todas as Marcas / Modelos</option>' +
      brands.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
    if (prev === 'ALL' || brands.includes(prev)) brandSel.value = prev;
  }

  const chosenBrand = brandSel?.value || 'ALL';
  let filtered = allEqs.filter(eq => {
    if (chosenBrand !== 'ALL' && String(eq.brand || '').trim() !== chosenBrand) return false;
    if (searchTxt) {
      const hay = `#${eq.num} ${eq.brand} ${eq.category} ${eq.patrimonio} ${eq.serial} ${eq.imei}`.toLowerCase();
      if (!hay.includes(searchTxt)) return false;
    }
    return true;
  }).sort((a, b) => (a.num || 0) - (b.num || 0));

  if (countBadge) countBadge.textContent = `${filtered.length} etiqueta(s)`;

  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; color:var(--muted); padding:20px;">Nenhum equipamento encontrado para gerar etiquetas.</div>';
    return;
  }

  grid.innerHTML = filtered.map(eq => buildEquipLabelHtml(s, eq)).join('');
}

function buildEquipLabelHtml(school, eq) {
  const numStr = String(eq.num || 0).padStart(2, '0');
  const qrPayload = `SIGE-EQ|${school.cie || '0'}|#${numStr}|${eq.patrimonio || eq.serial || eq.id}`;
  const qrSvg = buildStudentQrSvg(qrPayload, 64);

  return `
    <div class="equip-label-card">
      <div class="el-top">
        <span class="el-school">${escapeHtml(school.name)}</span>
        <span class="el-num">#${numStr}</span>
      </div>
      <div class="el-body">
        <div class="el-info">
          <div class="el-cat">${escapeHtml(eq.category || 'EQUIPAMENTO')}</div>
          <div class="el-brand">${escapeHtml(eq.brand || '-')}</div>
          <div class="el-meta">Patrimônio: <strong>${escapeHtml(eq.patrimonio || '-')}</strong></div>
          <div class="el-meta">Série: ${escapeHtml(eq.serial || '-')}</div>
        </div>
        <div class="el-qr">${qrSvg}</div>
      </div>
      <div class="el-foot">
        <span>CIE: ${escapeHtml(school.cie || '-')}</span>
        <span>Uso Pedagógico / Institucional</span>
      </div>
    </div>
  `;
}

function printEquipLabelsA4() {
  const s = getSchool();
  const brandSel = document.getElementById('labelBrandFilter')?.value || 'ALL';
  const searchTxt = (document.getElementById('labelSearchInput')?.value || '').trim().toLowerCase();
  const filtered = getVisibleEquipmentsForCurrentUser(s).filter(eq => {
    if (brandSel !== 'ALL' && String(eq.brand || '').trim() !== brandSel) return false;
    if (searchTxt) {
      const hay = `#${eq.num} ${eq.brand} ${eq.category} ${eq.patrimonio} ${eq.serial}`.toLowerCase();
      if (!hay.includes(searchTxt)) return false;
    }
    return true;
  }).sort((a, b) => (a.num || 0) - (b.num || 0));

  if (!filtered.length) {
    notify('Nenhuma etiqueta selecionada para impressão.', 'warning');
    return;
  }

  const cardsHtml = filtered.map(eq => buildEquipLabelHtml(s, eq)).join('');
  const win = window.open('', '_blank', 'width=1024,height=760');
  if (!win) return;

  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<title>Etiquetas Patrimoniais - ${escapeHtml(s.name)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm; }
  * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
  body { margin: 0; background: #fff; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
  .equip-label-card {
    border: 1.5px solid #0b3b6e; border-radius: 8px; overflow: hidden;
    page-break-inside: avoid; break-inside: avoid; background: #fff;
  }
  .el-top {
    background: #0b3b6e; color: #fff; padding: 4px 7px; display: flex;
    justify-content: space-between; align-items: center; font-size: 8px; font-weight: 700;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .el-num { background: #f59e0b; color: #0f172a; padding: 1px 5px; border-radius: 4px; font-weight: 800; }
  .el-body { padding: 6px 7px; display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .el-cat { font-size: 7px; color: #0284c7; font-weight: 800; }
  .el-brand { font-size: 9.5px; font-weight: 800; color: #0f172a; margin: 2px 0; }
  .el-meta { font-size: 7.5px; color: #334155; }
  .el-foot {
    background: #f1f5f9; border-top: 1px solid #cbd5e1; padding: 3px 7px;
    font-size: 7px; color: #475569; display: flex; justify-content: space-between;
  }
</style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
  <script>window.onload = function(){ window.print(); };<\/script>
</body>
</html>`);
  win.document.close();
}
