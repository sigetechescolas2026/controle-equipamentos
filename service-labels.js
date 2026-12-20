// ==========================================================================
// service-labels.js — SIGE-Tech v71 (Etiquetas PIMACO & Térmica + QR Offline)
// Consome helpers unificados do service-db.js (compatível com Janelas Flutuantes)
// ==========================================================================

(function () {
  const LABEL_PRESETS = {
    pimaco_21: { name: 'PIMACO A4 — 21 etiquetas/folha (3×7 • 63,5 × 38,1 mm)', hint: 'Padrão principal: <strong>PIMACO A4 — 21 etiquetas (3×7 • 63,5 × 38,1 mm)</strong>.', isThermal: false, cols: 3, rows: 7, perPage: 21, pageW: '210mm', pageH: '297mm', marginTop: '15.1mm', marginLeft: '7.2mm', colGap: '2.5mm', rowGap: '0mm', labelW: '63.5mm', labelH: '38.1mm' },
    pimaco_30: { name: 'PIMACO A4 — 30 etiquetas/folha (3×10 • 66,7 × 25,4 mm)', hint: 'Compacto: <strong>PIMACO A4 — 30 etiquetas (3×10 • 66,7 × 25,4 mm)</strong>.', isThermal: false, cols: 3, rows: 10, perPage: 30, pageW: '210mm', pageH: '297mm', marginTop: '12.7mm', marginLeft: '4.8mm', colGap: '3.2mm', rowGap: '0mm', labelW: '66.7mm', labelH: '25.4mm' },
    pimaco_14: { name: 'PIMACO A4 — 14 etiquetas/folha (2×7 • 99,1 × 38,1 mm)', hint: 'Largo: <strong>PIMACO A4 — 14 etiquetas (2×7 • 99,1 × 38,1 mm)</strong>.', isThermal: false, cols: 2, rows: 7, perPage: 14, pageW: '210mm', pageH: '297mm', marginTop: '15.1mm', marginLeft: '4.7mm', colGap: '2.5mm', rowGap: '0mm', labelW: '99.1mm', labelH: '38.1mm' },
    thermal_50x30: { name: 'Impressora Térmica — Rolo 50 × 30 mm', hint: 'Etiqueta térmica: <strong>50 × 30 mm</strong> (Elgin, Argox, Zebra).', isThermal: true, cols: 1, rows: 1, perPage: 1, pageW: '50mm', pageH: '30mm', marginTop: '0mm', marginLeft: '0mm', colGap: '0mm', rowGap: '0mm', labelW: '50mm', labelH: '30mm' },
    thermal_80x40: { name: 'Impressora Térmica — Rolo 80 × 40 mm', hint: 'Etiqueta térmica: <strong>80 × 40 mm</strong>.', isThermal: true, cols: 1, rows: 1, perPage: 1, pageW: '80mm', pageH: '40mm', marginTop: '0mm', marginLeft: '0mm', colGap: '0mm', rowGap: '0mm', labelW: '80mm', labelH: '40mm' }
  };

  const qrCache = new Map();
  window.generateOfflineQrDataUrl = function (payloadText, sizePx = 120) {
    const cleanText = String(payloadText || 'SIGE-TECH').trim() || 'SIGE-TECH';
    const key = `${sizePx}::${cleanText}`;
    if (qrCache.has(key)) return qrCache.get(key);
    try {
      if (typeof window.QRCode === 'function') {
        const div = document.createElement('div');
        div.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
        document.body.appendChild(div);
        new window.QRCode(div, { text: cleanText, width: sizePx, height: sizePx, colorDark: '#000', colorLight: '#fff', correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0 });
        const url = div.querySelector('canvas')?.toDataURL('image/png') || div.querySelector('img')?.src || '';
        div.remove();
        if (url.startsWith('data:')) { qrCache.set(key, url); return url; }
      }
    } catch (e) {}
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff" stroke="#000" stroke-width="4"/><text x="50" y="55" font-family="monospace" font-size="10" text-anchor="middle">${cleanText.slice(0, 12)}</text></svg>`);
  };

  function getActiveLabelFormat() {
    const val = window.getActiveEl('labelFormatSelect')?.value;
    return LABEL_PRESETS[val] || LABEL_PRESETS.pimaco_21;
  }

  function getFilteredEquipments() {
    const s = window.getSchool();
    const all = window.getUnifiedEquipments(s);
    const q = (window.getActiveEl('labelFilterInput')?.value || '').trim().toLowerCase();
    return { school: s, items: q ? all.filter(eq => [eq.num, eq.number, eq.patrimony, eq.serial, eq.serialNumber, eq.brand, eq.model, eq.category].join(' ').toLowerCase().includes(q)) : all };
  }

  function buildSingleLabelHtml(eq, school, preset) {
    const numStr = String(eq.num || eq.number || 0).padStart(2, '0');
    const patRaw = String(eq.patrimony || '').trim();
    const serRaw = String(eq.serial || eq.serialNumber || '').trim();
    const qrPayload = (patRaw && patRaw !== '-') ? patRaw : (serRaw || `EQUIP-${numStr}`);
    const patDisplay = (patRaw && patRaw !== '-') ? window.escapeHtml(patRaw) : (serRaw ? `S/N: ${window.escapeHtml(serRaw)}` : 'S/P');
    const isCompact = preset.labelH === '25.4mm' || preset.labelH === '30mm';
    return `
      <div style="display:flex;align-items:center;gap:2.5mm;width:100%;height:100%;padding:1.8mm 2.2mm;box-sizing:border-box;overflow:hidden;font-family:Arial,sans-serif;color:#0f172a;background:#fff;">
        <img src="${window.generateOfflineQrDataUrl(qrPayload, 180)}" alt="QR #${numStr}" style="width:${isCompact ? '19mm' : '24mm'};height:${isCompact ? '19mm' : '24mm'};flex-shrink:0;object-fit:contain;" />
        <div style="min-width:0;flex:1;line-height:1.22;overflow:hidden;">
          <div style="font-size:${isCompact ? '8.5pt' : '10pt'};font-weight:900;color:#06223b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">EQUIPAMENTO #${numStr}</div>
          <div style="font-size:${isCompact ? '6.8pt' : '7.6pt'};font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Patr: <code>${patDisplay}</code></div>
          <div style="font-size:${isCompact ? '6.8pt' : '7.6pt'};color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.escapeHtml([eq.brand, eq.model].filter(Boolean).join(' ') || eq.category || 'EQUIPAMENTO')}</div>
          <div style="font-size:${isCompact ? '5.6pt' : '6.2pt'};font-weight:700;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${window.escapeHtml((school?.name || 'UNIDADE ESCOLAR').toUpperCase())}</div>
        </div>
      </div>`;
  }

  window.renderLabelsView = function () {
    const grids = window.getAllEls('qrLabelsPreviewGrid');
    if (!grids.length) return;
    const preset = getActiveLabelFormat();
    window.getAllEls('labelFormatInfoHint').forEach(el => { el.innerHTML = preset.hint; });
    const { school: s, items } = getFilteredEquipments();
    if (!s || !items.length) {
      grids.forEach(g => { g.innerHTML = '<div class="card-box"><p class="muted-hint">Nenhum equipamento encontrado para gerar etiquetas.</p></div>'; });
      return;
    }
    const skip = Math.max(0, Math.min(29, Number(window.getActiveEl('labelSkipSlotsInput')?.value || 0)));
    const previewCols = preset.isThermal ? 'repeat(auto-fill, minmax(230px, 1fr))' : `repeat(${preset.cols}, minmax(220px, 1fr))`;
    let slotsHtml = '';
    if (!preset.isThermal && skip > 0) {
      for (let i = 0; i < skip; i++) slotsHtml += `<div style="border:1px dashed #cbd5e1;border-radius:6px;background:#f8fafc;min-height:92px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:11px;">Posição #${i + 1} (Pulada)</div>`;
    }
    slotsHtml += items.map(eq => `<div style="border:1.5px dashed #334155;border-radius:6px;background:#fff;overflow:hidden;min-height:92px;">${buildSingleLabelHtml(eq, s, preset)}</div>`).join('');
    const html = `<div style="margin-bottom:8px;font-size:12px;color:#475569;font-weight:700;">Prontas: <strong>${items.length}</strong> etiqueta(s) • <strong>${window.escapeHtml(preset.name)}</strong></div><div style="display:grid;grid-template-columns:${previewCols};gap:10px;">${slotsHtml}</div>`;
    grids.forEach(g => { g.innerHTML = html; });
  };

  window.printLabelsSheet = function () {
    const preset = getActiveLabelFormat();
    const { school: s, items } = getFilteredEquipments();
    if (!s || !items.length) { alert('Não há etiquetas para imprimir.'); return; }
    const win = window.open('', '_blank', 'width=980,height=780');
    if (!win) { alert('Permita pop-ups para imprimir as etiquetas.'); return; }
    let pagesHtml = '';
    if (preset.isThermal) {
      pagesHtml = items.map(eq => `<div style="width:${preset.pageW};height:${preset.pageH};page-break-after:always;overflow:hidden;">${buildSingleLabelHtml(eq, s, preset)}</div>`).join('');
    } else {
      const skip = Math.max(0, Math.min(preset.perPage - 1, Number(window.getActiveEl('labelSkipSlotsInput')?.value || 0)));
      const allCells = [...Array.from({ length: skip }, () => null), ...items];
      for (let i = 0; i < allCells.length; i += preset.perPage) {
        const chunk = allCells.slice(i, i + preset.perPage);
        while (chunk.length < preset.perPage) chunk.push(null);
        pagesHtml += `<div style="width:${preset.pageW};height:${preset.pageH};padding-top:${preset.marginTop};padding-left:${preset.marginLeft};display:grid;grid-template-columns:repeat(${preset.cols},${preset.labelW});grid-template-rows:repeat(${preset.rows},${preset.labelH});column-gap:${preset.colGap};row-gap:${preset.rowGap};page-break-after:always;">${chunk.map(eq => `<div style="width:${preset.labelW};height:${preset.labelH};overflow:hidden;">${eq ? buildSingleLabelHtml(eq, s, preset) : ''}</div>`).join('')}</div>`;
      }
    }
    win.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${window.escapeHtml(preset.name)}</title><style>@page{size:${preset.isThermal ? preset.pageW + ' ' + preset.pageH : 'A4 portrait'};margin:0;}*{box-sizing:border-box;margin:0;padding:0;}</style></head><body onload="window.print()">${pagesHtml}</body></html>`);
    win.document.close();
  };
})();
