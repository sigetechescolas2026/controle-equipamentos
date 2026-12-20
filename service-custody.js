// ==========================================================================
// service-custody.js — SIGE-Tech v71 (Termo de Posse, Pré-visualização e PDF)
// Consome helpers unificados do service-db.js
// ==========================================================================

(function () {
  function isEquipAvailableForCustody(status) {
    return window.normalizeEquipStatus(status) === 'disponivel';
  }

  function normalizeCustodyFilter(val) {
    const v = String(val || 'all').toLowerCase().trim();
    if (v === 'active' || v === 'ativo') return 'ativo';
    if (v === 'returned' || v === 'devolvido') return 'devolvido';
    return 'all';
  }

  function getFullEquipIdentification(eq, custodyRecord) {
    if (!eq && !custodyRecord) return { numLabel: '-', category: 'Equipamento', brandModel: '-', patrimony: '', serial: '', fullInline: 'Equipamento não identificado' };
    const numVal = eq?.num ?? eq?.number ?? custodyRecord?.equipNum;
    const num = numVal != null && numVal !== '' ? `#${String(numVal).padStart(2, '0')}` : '';
    const category = String(eq?.category || custodyRecord?.equipCategory || 'Equipamento').trim();
    const brandModel = [String(eq?.brand || custodyRecord?.equipBrand || '').trim(), String(eq?.model || custodyRecord?.equipModel || '').trim()].filter(Boolean).join(' ');
    const patrimony = String(eq?.patrimony || eq?.patrimonio || custodyRecord?.patrimony || '').trim();
    const serial = String(eq?.serial || eq?.serie || eq?.serialNumber || eq?.sn || custodyRecord?.serial || '').trim();
    const parts = [];
    if (num) parts.push(num);
    parts.push(`[${category}]`);
    if (brandModel) parts.push(brandModel);
    if (patrimony) parts.push(`Patrimônio: ${patrimony}`);
    if (serial) parts.push(`S/N: ${serial}`);
    return { numLabel: num || '-', category, brandModel: brandModel || '-', patrimony, serial, fullInline: parts.join(' • ') };
  }

  function buildTermDocumentHtml(custody, eq, school) {
    const info = getFullEquipIdentification(eq, custody);
    const schoolName = window.escapeHtml(school?.name || 'UNIDADE ESCOLAR ESTADUAL');
    const respName = window.escapeHtml(custody?.responsibleName || 'Servidor(a)');
    const startDate = window.formatDateBr(custody?.startDate);
    const endDate = custody?.endDate ? window.formatDateBr(custody.endDate) : 'Em vigência (Indeterminado)';
    const statusText = custody?.status === 'ativo' ? 'SOB POSSE ATIVA' : 'DEVOLVIDO / ENCERRADO';
    const brasaoUrl = school?.branding?.brasaoUrl || school?.brasaoUrl || '';
    return `
      <div id="printableCustodyTermSheet" style="background:#fff;color:#0f172a;font-family:Arial,sans-serif;padding:24px 28px;border:1px solid #cbd5e1;border-radius:8px;max-width:780px;margin:0 auto;line-height:1.45;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:2px solid #092544;padding-bottom:12px;margin-bottom:16px;">
          <div style="display:flex;align-items:center;gap:12px;">
            ${brasaoUrl ? `<img src="${brasaoUrl}" alt="Brasão" style="width:54px;height:58px;object-fit:contain;" />` : ''}
            <div>
              <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;">Governo do Estado de São Paulo • Secretaria da Educação</div>
              <div style="font-size:15px;font-weight:900;color:#092544;text-transform:uppercase;">${schoolName}</div>
              <div style="font-size:11px;color:#334155;"><strong>CIE:</strong> ${window.escapeHtml(school?.cie || '-')} | <strong>D.E.:</strong> ${window.escapeHtml(school?.de || 'Diretoria de Ensino')}</div>
            </div>
          </div>
          <div style="text-align:right;"><div style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:4px;background:${custody?.status === 'ativo' ? '#fef3c7' : '#dcfce7'};color:${custody?.status === 'ativo' ? '#92400e' : '#166534'};">${statusText}</div></div>
        </div>
        <h2 style="text-align:center;font-size:16px;color:#092544;margin:0 0 16px 0;">TERMO DE POSSE, GUARDA E RESPONSABILIDADE DE EQUIPAMENTO</h2>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:14px;">
          <tr><td style="border:1px solid #cbd5e1;padding:6px 10px;"><strong>Responsável:</strong> ${respName}</td><td style="border:1px solid #cbd5e1;padding:6px 10px;"><strong>Cargo:</strong> ${window.escapeHtml(String(custody?.responsibleRole || 'Servidor').toUpperCase())}</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 10px;"><strong>E-mail:</strong> ${window.escapeHtml(custody?.responsibleEmail || '-')}</td><td style="border:1px solid #cbd5e1;padding:6px 10px;"><strong>Retirada:</strong> ${startDate}</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 10px;" colspan="2"><strong>Equipamento:</strong> ${window.escapeHtml(info.fullInline)}</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 10px;" colspan="2"><strong>Situação / Devolução:</strong> ${endDate}</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px 10px;" colspan="2"><strong>Observações:</strong> ${window.escapeHtml(custody?.notes || 'Nenhuma observação adicional.')}</td></tr>
        </table>
        <p style="font-size:11.5px;color:#1e293b;background:#f8fafc;border:1px solid #cbd5e1;padding:10px;border-radius:4px;">Declaro ter recebido o equipamento acima em perfeito estado de funcionamento, assumindo responsabilidade por sua guarda, zelo e devolução ao término do uso ou vínculo funcional.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:28px;text-align:center;font-size:11.5px;margin-top:34px;">
          <div><div style="border-top:1px solid #0f172a;padding-top:5px;font-weight:700;">${respName}</div><div style="color:#64748b;font-size:10.5px;">Recebedor(a)</div></div>
          <div><div style="border-top:1px solid #0f172a;padding-top:5px;font-weight:700;">Direção Escolar / PROATI</div><div style="color:#64748b;font-size:10.5px;">${schoolName}</div></div>
        </div>
      </div>`;
  }

  let activePreviewHtml = '', activePreviewTitle = 'Termo de Posse';

  function ensureCustodyPreviewModal() {
    let modal = document.getElementById('custodyPreviewModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'custodyPreviewModal';
    modal.className = 'modal-backdrop hidden';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:860px;width:95vw;padding:0;overflow:hidden;">
        <div style="background:#092544;color:#fff;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;">
          <strong style="font-size:14px;">📄 Pré-visualização do Termo de Posse</strong>
          <div style="display:flex;gap:8px;">
            <button type="button" onclick="printCurrentCustodyPreview()" class="btn btn-warning btn-sm">🖨️ Imprimir Termo</button>
            <button type="button" onclick="closeModal('custodyPreviewModal')" class="btn btn-secondary btn-sm">✖ Fechar</button>
          </div>
        </div>
        <div id="custodyPreviewModalBody" style="padding:18px;overflow-y:auto;background:#e2e8f0;max-height:78vh;"></div>
      </div>`;
    document.body.appendChild(modal);
    return modal;
  }

  window.printCurrentCustodyPreview = function () {
    if (!activePreviewHtml) return;
    const win = window.open('', '_blank', 'width=900,height=780');
    if (!win) { alert('Permita pop-ups para imprimir o termo.'); return; }
    win.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${window.escapeHtml(activePreviewTitle)}</title></head><body onload="window.print()">${activePreviewHtml}</body></html>`);
    win.document.close();
  };

  window.openCustodyTermPreview = function (custodyId) {
    const s = window.getSchool();
    const custody = (s?.custodies || []).find(c => String(c.id) === String(custodyId));
    if (!custody) { window.notify('Registro do termo não encontrado.', 'error'); return; }
    const eq = window.getUnifiedEquipments(s).find(e => String(e.id) === String(custody.equipId)) || null;
    activePreviewHtml = buildTermDocumentHtml(custody, eq, s);
    activePreviewTitle = `Termo de Posse - ${custody.responsibleName || 'Servidor'}`;
    ensureCustodyPreviewModal();
    document.getElementById('custodyPreviewModalBody').innerHTML = activePreviewHtml;
    window.openModal('custodyPreviewModal');
  };

  window.createCustodyTerm = function (event) {
    if (event) event.preventDefault();
    const s = window.getSchool();
    if (!s) return;
    const form = event?.target?.closest('form');
    const equipId = (form?.querySelector('#custodyEquipSelect') || window.getActiveEl('custodyEquipSelect'))?.value;
    const userId = (form?.querySelector('#custodyUserSelect') || window.getActiveEl('custodyUserSelect'))?.value;
    const startDate = (form?.querySelector('#custodyStartDateInput') || window.getActiveEl('custodyStartDateInput'))?.value || window.todayIsoDate();
    const notes = ((form?.querySelector('#custodyNotesInput') || window.getActiveEl('custodyNotesInput'))?.value || '').trim();
    if (!equipId || !userId) { alert('Selecione o equipamento disponível e o servidor responsável.'); return; }

    const eq = window.getUnifiedEquipments(s).find(e => String(e.id) === String(equipId));
    const usr = (s.users || []).find(u => String(u.id) === String(userId));
    if (!eq || !usr) { alert('Equipamento ou servidor não encontrado.'); return; }

    if (!Array.isArray(s.custodies)) s.custodies = [];
    const newTerm = {
      id: 'term_' + Date.now(), equipId: eq.id, equipNum: eq.num ?? eq.number ?? '', equipCategory: eq.category || 'Equipamento',
      equipBrand: eq.brand || '', equipModel: eq.model || '', patrimony: eq.patrimony || eq.patrimonio || '',
      serial: eq.serial || eq.serialNumber || eq.sn || '', userId: usr.id, responsibleName: usr.name,
      responsibleEmail: usr.email || '', responsibleRole: usr.role || '', startDate, endDate: null, notes, status: 'ativo'
    };
    s.custodies.unshift(newTerm);
    eq.status = 'posse';
    window.appendAuditLog('TERMO_POSSE_EMITIDO', eq.patrimony || eq.serial || `#${eq.num}`, usr.name, s.name, `${eq.category || ''} ${eq.brand || ''} ${eq.model || ''}`.trim());
    window.saveAppState();
    window.getAllEls('custodyNotesInput').forEach(el => { el.value = ''; });
    window.renderCustodyView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify('Termo de Posse emitido com sucesso!', 'success');
    window.openCustodyTermPreview(newTerm.id);
  };

  window.returnCustodyTerm = function (custodyId) {
    const s = window.getSchool();
    const c = (s?.custodies || []).find(item => String(item.id) === String(custodyId));
    if (!c || !confirm(`Confirmar a devolução do equipamento sob posse de ${c.responsibleName}?`)) return;
    c.status = 'devolvido'; c.endDate = window.todayIsoDate();
    const eq = window.getUnifiedEquipments(s).find(e => String(e.id) === String(c.equipId));
    if (eq && window.normalizeEquipStatus(eq.status) === 'posse') eq.status = 'disponivel';
    window.appendAuditLog('TERMO_POSSE_DEVOLVIDO', c.patrimony || c.serial || '-', c.responsibleName, s.name, 'Equipamento devolvido à escola');
    window.saveAppState();
    window.renderCustodyView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify('Devolução registrada com sucesso!', 'success');
  };

  window.renderCustodyView = function () {
    const s = window.getSchool();
    const tbodies = window.getAllEls('custodyTableBody');
    if (!s || !tbodies.length) return;
    const equips = window.getUnifiedEquipments(s);
    window.getAllEls('custodyStartDateInput').forEach(el => { if (!el.value) el.value = window.todayIsoDate(); });

    const availEquips = equips.filter(e => isEquipAvailableForCustody(e.status) && !window.isEquipInActiveCustody(s, e.id));
    const equipOptionsHtml = availEquips.length
      ? '<option value="">Selecione o equipamento...</option>' + availEquips.map(eq => `<option value="${window.escapeHtml(eq.id)}">${window.escapeHtml(getFullEquipIdentification(eq).fullInline)}</option>`).join('')
      : '<option value="">Nenhum equipamento disponível</option>';
    window.getAllEls('custodyEquipSelect').forEach(sel => {
      const prev = sel.value; sel.innerHTML = equipOptionsHtml;
      if (prev && availEquips.some(e => String(e.id) === String(prev))) sel.value = prev;
    });

    const activeUsers = (s.users || []).filter(u => !u.blocked);
    const userOptionsHtml = activeUsers.length
      ? '<option value="">Selecione o servidor...</option>' + activeUsers.map(u => `<option value="${window.escapeHtml(u.id)}">${window.escapeHtml(u.name)} (${window.escapeHtml(u.role || 'servidor')})</option>`).join('')
      : '<option value="">Nenhum servidor cadastrado</option>';
    window.getAllEls('custodyUserSelect').forEach(sel => {
      const prev = sel.value; sel.innerHTML = userOptionsHtml;
      if (prev && activeUsers.some(u => String(u.id) === String(prev))) sel.value = prev;
    });

    const statusFilter = normalizeCustodyFilter(window.getActiveEl('custodyStatusFilter')?.value || 'all');
    const searchQ = (window.getActiveEl('custodySearchInput')?.value || '').trim().toLowerCase();
    const list = (s.custodies || []).filter(c => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (searchQ) {
        const eq = equips.find(e => String(e.id) === String(c.equipId));
        if (!`${getFullEquipIdentification(eq, c).fullInline} ${c.responsibleName || ''} ${c.notes || ''}`.toLowerCase().includes(searchQ)) return false;
      }
      return true;
    });

    const rowsHtml = !list.length
      ? '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:16px;">Nenhum termo de posse encontrado.</td></tr>'
      : list.map(c => {
          const info = getFullEquipIdentification(equips.find(e => String(e.id) === String(c.equipId)), c);
          const isAtivo = c.status === 'ativo';
          return `
            <tr>
              <td><div style="font-weight:800;">${window.escapeHtml(info.numLabel)} [${window.escapeHtml(info.category)}] ${window.escapeHtml(info.brandModel)}</div><div style="font-size:11.5px;color:#334155;">${info.patrimony ? `Patr: <code>${window.escapeHtml(info.patrimony)}</code>` : ''} ${info.serial ? `S/N: <code>${window.escapeHtml(info.serial)}</code>` : ''}</div></td>
              <td><strong>${window.escapeHtml(c.responsibleName || '-')}</strong></td>
              <td><div>${window.formatDateBr(c.startDate)}</div><div style="font-size:11px;color:#64748b;">${c.endDate ? `Devolvido: ${window.formatDateBr(c.endDate)}` : 'Em vigência'}</div></td>
              <td><span class="badge" style="background:${isAtivo ? '#fef3c7' : '#dcfce7'};color:${isAtivo ? '#92400e' : '#166534'};">${isAtivo ? 'Sob Posse Ativa' : 'Devolvido'}</span></td>
              <td style="white-space:nowrap;">
                <button type="button" class="btn btn-secondary btn-sm" onclick="openCustodyTermPreview('${window.escapeHtml(c.id)}')">👁️ Ver / Imprimir</button>
                ${isAtivo ? `<button type="button" class="btn btn-success btn-sm" onclick="returnCustodyTerm('${window.escapeHtml(c.id)}')">↩️ Devolver</button>` : ''}
              </td>
            </tr>`;
        }).join('');
    tbodies.forEach(tb => { tb.innerHTML = rowsHtml; });
  };
})();
