// ==========================================================================
// service-labels.js — SIGE-Tech v53 (Etiquetas QR Code de Tombamento A4)
// ==========================================================================

window.renderLabelsView = function () {
  const s = getSchool();
  const grid = document.getElementById('qrLabelsPreviewGrid');
  if (!grid) return;
  if (!s || !(s.equipments || []).length) {
    grid.innerHTML = '<p class="muted-hint">Cadastre equipamentos no Inventário Geral para gerar as etiquetas QR Code.</p>';
    return;
  }

  grid.innerHTML = s.equipments.map(eq => {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(eq.patrimony)}`;
    return `
      <div style="border:1.5px dashed #334155;border-radius:8px;padding:10px;background:#fff;display:flex;align-items:center;gap:10px;">
        <img src="${qrUrl}" alt="QR ${escapeHtml(eq.patrimony)}" style="width:68px;height:68px;" />
        <div style="font-size:11px;line-height:1.35;">
          <strong style="font-size:13px;color:#092544;">EQUIPAMENTO #${String(eq.num || 0).padStart(2, '0')}</strong><br/>
          <span>Patrimônio: <code>${escapeHtml(eq.patrimony)}</code></span><br/>
          <span>${escapeHtml([eq.brand, eq.model].filter(Boolean).join(' ') || eq.category)}</span><br/>
          <small class="muted-hint">${escapeHtml(s.name)}</small>
        </div>
      </div>
    `;
  }).join('');
};
