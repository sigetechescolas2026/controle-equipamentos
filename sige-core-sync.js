function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getUnifiedEquipments(school) {
    if (!school) return [];
    if (!Array.isArray(school.equipments)) school.equipments = [];
    if (Array.isArray(school.inventory) && school.inventory.length > 0 && school.equipments.length === 0) {
      school.equipments = school.inventory.map((it, i) => ({
        id: it.id || `eq_mig_${Date.now()}_${i}`,
        num: Number(it.num || it.number || i + 1),
        patrimony: it.patrimony || '',
        category: it.category || 'NOTEBOOK',
        brand: it.brand || '',
        model: it.model || '',
        serial: it.serial || it.serialNumber || '',
        invoiceNumber: it.invoiceNumber || it.notaFiscal || '',
        status: it.status || 'disponivel',
        warrantyHistory: it.warrantyHistory || []
      }));
      school.inventory = [];
    }
    return school.equipments;
  }

  window.renderInventoryView = function () {
    ensureInvoiceFieldsInForms();
    hookInventorySaveFunctions();

    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return;
    const listAll = getUnifiedEquipments(s);

    const searchInput = getVisibleById('inventorySearchInput') || getVisibleById('invSearchInput');
    const statusSelect = getVisibleById('inventoryStatusFilter') || getVisibleById('invStatusFilter');

    const term = (searchInput?.value || '').toLowerCase().trim();
    const statusFilter = (statusSelect?.value || 'all').trim();

    if (searchInput && !searchInput.dataset.sigeEquipBound) {
      searchInput.dataset.sigeEquipBound = '1';
      searchInput.addEventListener('input', () => window.renderInventoryView());
    }
    if (statusSelect && !statusSelect.dataset.sigeEquipBound) {
      statusSelect.dataset.sigeEquipBound = '1';
      statusSelect.addEventListener('change', () => window.renderInventoryView());
    }

    const filtered = listAll.filter(item => {
      const stNorm = String(item.status || 'disponivel');
      if (statusFilter && statusFilter !== 'all' && statusFilter !== 'todos') {
        const isFunc = ['disponivel', 'Funcionando'].includes(stNorm);
        const isMaint = ['manutencao', 'Em Manutenção'].includes(stNorm);
        const isDef = ['Com Defeito'].includes(stNorm);
        const isBaix = ['baixado', 'Baixado'].includes(stNorm);
        if (statusFilter === 'Funcionando' && !isFunc) return false;
        if (statusFilter === 'Em Manutenção' && !isMaint) return false;
        if (statusFilter === 'Com Defeito' && !isDef) return false;
        if (statusFilter === 'Baixado' && !isBaix) return false;
      }
      if (!term) return true;
      const hay = [
        item.num, item.number, item.patrimony, item.category,
        item.brand, item.model, item.serial, item.serialNumber,
        item.invoiceNumber, item.notaFiscal
      ].join(' ').toLowerCase();
      return hay.includes(term);
    });

    // Remove banners duplicados antigos e atualiza apenas o contador oficial
    document.querySelectorAll('.inv-count-banner').forEach(el => el.remove());
    document.querySelectorAll('#inventoryCountLabel, .sige-equip-count').forEach(el => {
      el.innerHTML = `Exibindo <strong>${filtered.length}</strong> de <strong>${listAll.length}</strong> equipamento(s) cadastrado(s)`;
    });

    const tbodies = Array.from(document.querySelectorAll('#inventoryTableBody'));
    if (!tbodies.length) return;

    const rowsHtml = !filtered.length
      ? `<tr><td colspan="8" style="text-align:center;padding:18px;color:#64748b;">Nenhum equipamento encontrado.</td></tr>`
      : filtered.map(item => {
          const nVal = item.num || item.number || 0;
          const numStr = nVal ? `#${String(nVal).padStart(2, '0')}` : '-';
          const patStr = esc(item.patrimony || '-');
          const catStr = esc((item.category || 'EQUIPAMENTO').toUpperCase());
          const brandModel = esc([item.brand, item.model].filter(Boolean).join(' / ') || '-');
          const serialStr = esc(item.serial || item.serialNumber || '-');
          const nfStr = esc(item.invoiceNumber || item.notaFiscal || '-');
          const curStatus = ['disponivel', 'Funcionando'].includes(item.status) ? 'Funcionando'
            : ['manutencao', 'Em Manutenção'].includes(item.status) ? 'Em Manutenção'
            : ['baixado', 'Baixado'].includes(item.status) ? 'Baixado'
            : (item.status || 'Funcionando');
          const historyCount = Array.isArray(item.warrantyHistory) ? item.warrantyHistory.length : 0;

          return `
            <tr data-equip-id="${esc(item.id)}">
              <td style="font-weight:800;color:#0f172a;white-space:nowrap;">${numStr}</td>
              <td style="white-space:nowrap;">${patStr}</td>
              <td style="font-weight:700;">${catStr}</td>
              <td>${brandModel}</td>
              <td style="font-family:monospace;font-weight:700;">
                ${serialStr}
                ${historyCount > 0 ? `<div style="font-size:10.5px;color:#b45309;font-family:Arial,sans-serif;">🔄 ${historyCount} troca(s) em garantia</div>` : ''}
              </td>
              <td style="font-size:12px;color:#334155;">${nfStr}</td>
              <td>
                <select data-sige-action="change-equip-status" data-equip-id="${esc(item.id)}" style="padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;font-size:12px;font-weight:600;">
                  <option value="Funcionando" ${curStatus === 'Funcionando' ? 'selected' : ''}>✅ Funcionando</option>
                  <option value="Em Manutenção" ${curStatus === 'Em Manutenção' ? 'selected' : ''}>🛠️ Em Manutenção</option>
                  <option value="Com Defeito" ${curStatus === 'Com Defeito' ? 'selected' : ''}>⚠️ Com Defeito</option>
                  <option value="Baixado" ${curStatus === 'Baixado' ? 'selected' : ''}>🚫 Baixado</option>
                </select>
              </td>
              <td style="white-space:nowrap;">
                <div style="display:flex;gap:5px;align-items:center;flex-wrap:nowrap;">
                  <button type="button" data-sige-action="edit-equip" data-equip-id="${esc(item.id)}" style="background:#e2e8f0;color:#0f172a;border:1px solid #cbd5e1;border-radius:6px;padding:4px 9px;font-size:11.5px;font-weight:700;cursor:pointer;">✏️ Editar</button>
                  <button type="button" data-sige-action="warranty-equip" data-equip-id="${esc(item.id)}" style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:6px;padding:4px 9px;font-size:11.5px;font-weight:700;cursor:pointer;">🛡️ Garantia</button>
                  ${historyCount > 0 ? `<button type="button" data-sige-action="history-equip" data-equip-id="${esc(item.id)}" style="background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;border-radius:6px;padding:4px 8px;font-size:11.5px;font-weight:700;cursor:pointer;">📜 Histórico (${historyCount})</button>` : ''}
                  <button type="button" data-sige-action="delete-equip" data-equip-id="${esc(item.id)}" style="background:#dc2626;color:#ffffff;border:none;border-radius:6px;padding:4px 9px;font-size:11.5px;font-weight:700;cursor:pointer;">🗑️ Excluir</button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

    tbodies.forEach(tbody => { tbody.innerHTML = rowsHtml; });
  };