// ==========================================================================
// service-custody.js — SIGE-Tech v53 (Termos de Posse e Guarda Individual)
// ==========================================================================

window.renderCustodyView = function () {
  const s = getSchool();
  if (!s) return;

  if (!Array.isArray(s.custodies)) s.custodies = [];
  if (!Array.isArray(s.equipments)) s.equipments = [];
  if (!Array.isArray(s.users)) s.users = [];

  const isAdmin = isCurrentUserAdmin();
  const curUserId = appState.currentUser?.id || appState.currentSession?.userId || '';

  // 1. Preenche data padrão de hoje no formulário
  const dateInput = document.getElementById('custodyStartDateInput');
  if (dateInput && !dateInput.value && typeof todayIsoDate === 'function') {
    dateInput.value = todayIsoDate();
  }

  // 2. Popula seletor de equipamentos disponíveis (que não estão em manutenção ou já sob posse)
  const equipSel = document.getElementById('custodyEquipSelect');
  if (equipSel) {
    const prevVal = equipSel.value;
    const availableEquips = s.equipments.filter(eq => {
      if (eq.status === 'manutencao' || eq.status === 'baixado') return false;
      const inCustody = typeof isEquipInActiveCustody === 'function'
        ? isEquipInActiveCustody(s, eq.id)
        : s.custodies.some(c => String(c.equipId) === String(eq.id) && c.status === 'ativo');
      return !inCustody;
    });

    equipSel.innerHTML = '<option value="">Selecione um equipamento disponível...</option>' +
      availableEquips.map(eq => {
        const label = typeof formatEquipBadge === 'function'
          ? formatEquipBadge(eq)
          : `#${eq.num || ''} [${eq.patrimony || ''}] ${eq.brand || ''} ${eq.model || ''}`.trim();
        return `<option value="${eq.id}">${escapeHtml(label)}</option>`;
      }).join('');

    if (prevVal && availableEquips.some(e => String(e.id) === String(prevVal))) {
      equipSel.value = prevVal;
    }
  }

  // 3. Popula seletor de servidores / responsáveis
  const userSel = document.getElementById('custodyUserSelect');
  if (userSel) {
    const prevUser = userSel.value;
    const eligibleUsers = isAdmin
      ? s.users.filter(u => !u.blocked)
      : s.users.filter(u => String(u.id) === String(curUserId));

    userSel.innerHTML = '<option value="">Selecione o servidor / responsável...</option>' +
      eligibleUsers.map(u => `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.role || 'Docente')})</option>`).join('');

    if (prevUser && eligibleUsers.some(u => String(u.id) === String(prevUser))) {
      userSel.value = prevUser;
    } else if (!isAdmin && curUserId) {
      userSel.value = curUserId;
    }
  }

  // 4. Renderiza tabela de termos de posse ativos e histórico
  const tbody = document.getElementById('custodyTableBody');
  if (!tbody) return;

  const filterStatus = document.getElementById('custodyStatusFilter')?.value || 'ativo';
  const searchTxt = (document.getElementById('custodySearchInput')?.value || '').trim().toLowerCase();

  let list = s.custodies.slice();
  if (!isAdmin) {
    list = list.filter(c => String(c.userId) === String(curUserId));
  }
  if (filterStatus !== 'todos') {
    list = list.filter(c => c.status === filterStatus);
  }
  if (searchTxt) {
    list = list.filter(c =>
      String(c.equipLabel || '').toLowerCase().includes(searchTxt) ||
      String(c.userName || '').toLowerCase().includes(searchTxt) ||
      String(c.notes || '').toLowerCase().includes(searchTxt)
    );
  }

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:16px;">Nenhum Termo de Posse encontrado para os filtros selecionados.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(c => {
    const isAtivo = c.status === 'ativo';
    const startFmt = typeof formatDateBr === 'function' ? formatDateBr(c.startDate) : (c.startDate || '-');
    const endFmt = c.endDate ? (typeof formatDateBr === 'function' ? formatDateBr(c.endDate) : c.endDate) : 'Em vigência';
    const statusBadge = isAtivo
      ? '<span class="badge badge-warning">Sob Posse Ativa</span>'
      : '<span class="badge badge-success">Devolvido</span>';

    return `
      <tr>
        <td><strong>${escapeHtml(c.equipLabel || '-')}</strong></td>
        <td>${escapeHtml(c.userName || '-')}</td>
        <td>${escapeHtml(startFmt)}</td>
        <td>${escapeHtml(endFmt)}</td>
        <td>${statusBadge}</td>
        <td>
          <button type="button" class="btn btn-outline btn-sm" onclick="printCustodyTerm('${c.id}')">🖨️ Termo</button>
          ${isAtivo && isAdmin ? `<button type="button" class="btn btn-success btn-sm" onclick="returnCustodyItem('${c.id}')">↩️ Devolver</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
};

window.createCustodyTerm = function (event) {
  if (event) event.preventDefault();
  const s = getSchool();
  if (!s) {
    alert('Selecione ou cadastre uma Unidade Escolar primeiro.');
    return;
  }
  if (!Array.isArray(s.custodies)) s.custodies = [];

  const equipId = document.getElementById('custodyEquipSelect')?.value || '';
  const userId = document.getElementById('custodyUserSelect')?.value || '';
  const startDate = document.getElementById('custodyStartDateInput')?.value || (typeof todayIsoDate === 'function' ? todayIsoDate() : new Date().toISOString().slice(0, 10));
  const notes = (document.getElementById('custodyNotesInput')?.value || '').trim();

  if (!equipId || !userId) {
    alert('Selecione o equipamento e o servidor responsável pelo Termo de Posse.');
    return;
  }

  const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
  const usr = (s.users || []).find(u => String(u.id) === String(userId));
  if (!eq || !usr) {
    alert('Equipamento ou usuário inválido.');
    return;
  }

  const equipLabel = typeof formatEquipBadge === 'function'
    ? formatEquipBadge(eq)
    : `#${eq.num || ''} [${eq.patrimony || ''}] ${eq.brand || ''} ${eq.model || ''}`.trim();

  const record = {
    id: 'cus_' + Date.now(),
    equipId: eq.id,
    equipLabel,
    patrimony: eq.patrimony || eq.patrimonio || '',
    userId: usr.id,
    userName: usr.name,
    userEmail: usr.email || '',
    startDate,
    endDate: '',
    notes,
    status: 'ativo',
    createdAt: new Date().toISOString()
  };

  s.custodies.unshift(record);
  eq.status = 'posse';

  if (typeof appendAuditLog === 'function') {
    appendAuditLog('TERMO_POSSE_EMITIDO', record.patrimony, usr.name, equipLabel, notes || 'Guarda individual registrada');
  }
  if (typeof saveAppState === 'function') saveAppState();

  const notesEl = document.getElementById('custodyNotesInput');
  if (notesEl) notesEl.value = '';

  renderCustodyView();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof showToast === 'function') showToast('Termo de Posse registrado com sucesso!', 'success');
};

window.returnCustodyItem = function (custodyId) {
  const s = getSchool();
  if (!s) return;
  const item = (s.custodies || []).find(c => String(c.id) === String(custodyId));
  if (!item || item.status !== 'ativo') return;

  if (!confirm(`Confirmar a devolução do equipamento "${item.equipLabel}" que estava sob posse de ${item.userName}?`)) {
    return;
  }

  item.status = 'devolvido';
  item.endDate = typeof todayIsoDate === 'function' ? todayIsoDate() : new Date().toISOString().slice(0, 10);

  const eq = (s.equipments || []).find(e => String(e.id) === String(item.equipId));
  if (eq && eq.status === 'posse') {
    eq.status = 'disponivel';
  }

  if (typeof appendAuditLog === 'function') {
    appendAuditLog('TERMO_POSSE_DEVOLVIDO', item.patrimony, item.userName, item.equipLabel, 'Equipamento devolvido ao inventário');
  }
  if (typeof saveAppState === 'function') saveAppState();

  renderCustodyView();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof showToast === 'function') showToast('Equipamento devolvido e liberado no inventário!', 'success');
};

window.printCustodyTerm = function (custodyId) {
  const s = getSchool();
  if (!s) return;
  const item = (s.custodies || []).find(c => String(c.id) === String(custodyId));
  if (!item) return;

  const startFmt = typeof formatDateBr === 'function' ? formatDateBr(item.startDate) : item.startDate;
  const win = window.open('', '_blank', 'width=820,height=680');
  if (!win) {
    alert('Permita pop-ups no navegador para imprimir o Termo de Posse.');
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8" />
      <title>Termo de Posse - ${escapeHtml(item.equipLabel)}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 36px; color: #1e293b; line-height: 1.6; }
        h1 { font-size: 18px; text-align: center; text-transform: uppercase; border-bottom: 2px solid #092544; padding-bottom: 10px; }
        .meta { background: #f8fafc; border: 1px solid #cbd5e1; padding: 14px; border-radius: 6px; margin: 18px 0; }
        .sigs { display: flex; justify-content: space-between; margin-top: 70px; gap: 30px; }
        .sig-box { flex: 1; border-top: 1px solid #334155; text-align: center; padding-top: 8px; font-size: 13px; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <h1>Termo de Responsabilidade e Guarda de Equipamento Escolar</h1>
      <p><strong>Unidade Escolar:</strong> ${escapeHtml(s.name)} — <strong>CIE:</strong> ${escapeHtml(s.cie || '-')}</p>
      <p><strong>Diretoria de Ensino:</strong> ${escapeHtml(s.de || '-')}</p>
      <div class="meta">
        <p><strong>Equipamento / Patrimônio:</strong> ${escapeHtml(item.equipLabel)}</p>
        <p><strong>Responsável pela Guarda:</strong> ${escapeHtml(item.userName)} (${escapeHtml(item.userEmail || '-')})</p>
        <p><strong>Data de Retirada:</strong> ${escapeHtml(startFmt)}</p>
        <p><strong>Observações / Acessórios:</strong> ${escapeHtml(item.notes || 'Sem observações adicionais.')}</p>
      </div>
      <p>Declaro ter recebido o equipamento acima especificado em perfeitas condições de funcionamento, comprometendo-me a zelar pela sua guarda, conservação e uso exclusivamente institucional/pedagógico, devolvendo-o à Unidade Escolar quando solicitado ou ao término do período letivo.</p>
      <div class="sigs">
        <div class="sig-box">${escapeHtml(item.userName)}<br/>Responsável Recebedor</div>
        <div class="sig-box">PROATI / Direção Escolar<br/>${escapeHtml(s.name)}</div>
      </div>
      <p style="margin-top:28px;text-align:center;">
        <button onclick="window.print()" style="padding:10px 20px;font-size:14px;cursor:pointer;">🖨️ Imprimir Termo</button>
      </p>
    </body>
    </html>
  `);
  win.document.close();
};
