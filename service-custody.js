let pendingReturnCustodyId = null;

function generateCustodyTermNumber(school) {
  const year = new Date().getFullYear();
  const count = ((school?.custodies || []).length) + 1;
  return `TC-${year}/${String(count).padStart(4, '0')}`;
}

function renderCustodyView() {
  const s = getSchool();
  function renderCustodyView() {
  const s = getSchool();
  if (!s) return;
  const isAdmin = isCurrentUserAdmin();
  const curUserId = appState.currentUser?.id || '';
  const isAdmin = isCurrentUserAdmin();
  const curUserId = appState.currentUser?.id || '';

  const formCard = document.getElementById('custodyCreateCard');
  if (formCard) {
    formCard.classList.toggle('hidden', !isAdmin);
  }

  const teacherOnlyBanner = document.getElementById('custodyTeacherOnlyBanner');
  if (teacherOnlyBanner) {
    teacherOnlyBanner.classList.toggle('hidden', isAdmin);
  }

  const dateInp = document.getElementById('custodyStartDate');
  if (dateInp && !dateInp.value) {
    dateInp.value = todayIsoDate();
  }

  // Populate teacher/holder dropdown (Admin / Gestão / PROATI / Master)
  const holderSel = document.getElementById('custodyHolderSelect');
  if (holderSel && isAdmin) {
    const prevHolder = holderSel.value;
    const staffUsers = (s.users || [])
      .filter(u => !u.blocked)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    holderSel.innerHTML = '<option value="">-- Selecione o Professor(a) / Servidor(a) --</option>' +
      staffUsers.map(u => {
        const subj = u.subject ? ` — ${u.subject}` : '';
        return `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}${escapeHtml(subj)}</option>`;
      }).join('');
    if (staffUsers.some(u => u.id === prevHolder)) {
      holderSel.value = prevHolder;
    }
  }

  // Populate available equipments for custody (not loaned, not in maintenance, not already in active custody)
  const eqSel = document.getElementById('custodyEquipSelect');
  if (eqSel && isAdmin) {
    const prevEq = eqSel.value;
    const availEqs = (s.equipments || [])
      .filter(e => e.status === 'disponivel' && !isEquipInActiveCustody(s, e.id))
      .sort((a, b) => (a.num || 0) - (b.num || 0));

    if (!availEqs.length) {
      eqSel.innerHTML = '<option value="">Nenhum equipamento disponível para custódia</option>';
    } else {
      eqSel.innerHTML = '<option value="">-- Selecione o equipamento --</option>' +
        availEqs.map(e => {
          const linkNote = e.assignedTeacherName ? ` [Vínculo: ${e.assignedTeacherName}]` : '';
          return `<option value="${escapeHtml(e.id)}">${escapeHtml(formatEquipBadge(e))} | Patr: ${escapeHtml(e.patrimonio || '-')} | Série: ${escapeHtml(e.serial || '-')}${escapeHtml(linkNote)}</option>`;
        }).join('');
      if (availEqs.some(e => e.id === prevEq)) {
        eqSel.value = prevEq;
      }
    }
  }

  // Filter custody list:
  // Gestão / Master / PROATI / Direção sees ALL custodies; regular teacher sees ONLY their own custody
  const statusFilter = document.getElementById('custodyStatusFilter')?.value || 'ativa';
  const searchFilter = (document.getElementById('custodySearchInput')?.value || '').trim().toLowerCase();

  let list = [...(s.custodies || [])];
  if (!isAdmin) {
    list = list.filter(c => c.holderUserId === curUserId);
  }
  if (statusFilter !== 'todos') {
    list = list.filter(c => c.status === statusFilter);
  }
  if (searchFilter) {
    list = list.filter(c => {
      const hay = [
        c.termNumber,
        c.holderName,
        c.holderEmail,
        c.holderRole,
        c.equipBrand,
        String(c.equipNum || ''),
        c.equipPatrimonio,
        c.equipSerial,
        c.accessories
      ].join(' ').toLowerCase();
      return hay.includes(searchFilter);
    });
  }

  const tbody = document.getElementById('custodyTbody');
  if (!tbody) return;

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--muted); padding:18px;">${
      isAdmin
        ? 'Nenhum termo de custódia encontrado para os filtros aplicados.'
        : 'Você não possui equipamentos registrados sob sua custódia no momento.'
    }</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(c => {
    const isActive = c.status === 'ativa';
    const badge = isActive
      ? '<span class="badge b-purple">🛡️ Sob Custódia Ativa</span>'
      : (c.returnCondition === 'avaria'
        ? '<span class="badge b-red">Encerrada (Com Avaria)</span>'
        : '<span class="badge b-green">Encerrada / Devolvida</span>');

    const eqLabel = `#${String(c.equipNum || 0).padStart(2, '0')} — ${c.equipCategory ? c.equipCategory + ' ' : ''}${c.equipBrand || '-'}`;
    const dueStr = c.expectedReturnDate ? `Prev: ${formatDateBr(c.expectedReturnDate)}` : 'Prazo indeterminado / Anual';

    const actionsHtml = `
      <button type="button" class="btn btn-primary btn-sm" onclick="printCustodyTermA4('${escapeHtml(c.id)}')">🖨️ Termo A4</button>
      ${isAdmin && isActive ? `<button type="button" class="btn btn-success btn-sm" onclick="openReturnCustodyModal('${escapeHtml(c.id)}')">✅ Encerrar / Baixa</button>` : ''}
    `;

    return `
      <tr>
        <td><strong>${escapeHtml(c.termNumber || '-')}</strong><br/><small style="color:var(--muted);">Emissão: ${formatDateBr(c.startDate)}</small></td>
        <td><strong>${escapeHtml(c.holderName)}</strong><br/><small style="color:var(--muted);">${escapeHtml(c.holderRole || 'Docente')}${c.holderCpfRg ? ' • Doc: ' + escapeHtml(c.holderCpfRg) : ''}</small></td>
        <td><strong>${escapeHtml(eqLabel)}</strong><br/><small style="color:var(--muted);">Patr: ${escapeHtml(c.equipPatrimonio || '-')} • Série: ${escapeHtml(c.equipSerial || '-')}</small></td>
        <td style="font-size:0.78rem;">${escapeHtml(c.accessories || 'Equipamento padrão')}</td>
        <td style="font-size:0.78rem;">${dueStr}${c.returnedAt ? '<br/><small style="color:var(--success);">Baixa: ' + formatDateTimeBr(c.returnedAt) + '</small>' : ''}</td>
        <td>${badge}</td>
        <td style="white-space:nowrap;">${actionsHtml}</td>
      </tr>`;
  }).join('');
}

async function registerCustody(event) {
  event.preventDefault();
  if (!isCurrentUserAdmin()) {
    notify('Apenas a Gestão Escolar / Master / PROATI pode registrar Termos de Custódia.', 'error');
    return;
  }
  const s = getSchool();
  if (!s || !s.id) {
    notify('Nenhuma Unidade Escolar selecionada.', 'error');
    return;
  }

  const holderUserId = (document.getElementById('custodyHolderSelect')?.value || '').trim();
  const equipId = (document.getElementById('custodyEquipSelect')?.value || '').trim();
  const holderCpfRg = (document.getElementById('custodyHolderDoc')?.value || '').trim();
  const startDate = document.getElementById('custodyStartDate')?.value || todayIsoDate();
  const expectedReturnDate = document.getElementById('custodyExpectedReturn')?.value || '';
  const accessories = (document.getElementById('custodyAccessories')?.value || '').trim() || 'Carregador original e cabo de força';
  const conditionNotes = (document.getElementById('custodyNotes')?.value || '').trim() || 'Equipamento testado e em perfeito estado de funcionamento';

  if (!holderUserId || !equipId) {
    notify('Selecione o Professor(a) detentor e o Equipamento.', 'error');
    return;
  }

  const holder = (s.users || []).find(u => u.id === holderUserId);
  const eq = (s.equipments || []).find(e => e.id === equipId);
  if (!holder || !eq) {
    notify('Professor ou equipamento não encontrado.', 'error');
    return;
  }

  if (eq.status !== 'disponivel' || isEquipInActiveCustody(s, eq.id)) {
    notify('Este equipamento já está emprestado, em manutenção ou sob outra custódia ativa.', 'error');
    return;
  }

  const nowIso = new Date().toISOString();
  const termNumber = generateCustodyTermNumber(s);
  const issuerName = appState.currentUser?.name || appState.currentUser?.email || 'Gestão Escolar';

  const custodyItem = {
    id: 'cust_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    termNumber,
    status: 'ativa',
    holderUserId: holder.id,
    holderName: holder.name,
    holderEmail: holder.email || '',
    holderRole: holder.subject ? `Professor(a) — ${holder.subject}` : (holder.role || 'Servidor(a)'),
    holderCpfRg,
    equipId: eq.id,
    equipNum: eq.num,
    equipCategory: eq.category || 'EQUIPAMENTO',
    equipBrand: eq.brand || '',
    equipPatrimonio: eq.patrimonio || '-',
    equipSerial: eq.serial || '-',
    equipImei: eq.imei || '',
    equipEan: eq.ean || '',
    startDate,
    expectedReturnDate,
    accessories,
    conditionNotes,
    issuedBy: issuerName,
    createdAt: nowIso,
    updatedAt: nowIso,
    returnedAt: null,
    returnCondition: '',
    returnNotes: ''
  };

  // Update equipment state so it NEVER shows as available to anyone else
  eq.status = 'custodia';
  eq.assignedTeacherId = holder.id;
  eq.assignedTeacherName = holder.name;

  s.custodies.unshift(custodyItem);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('equipments', [{
      id: eq.id,
      school_id: s.id,
      num: eq.num,
      brand: eq.brand,
      department: eq.department,
      classroom_only: !!eq.classroomOnly,
      patrimonio: eq.patrimonio,
      serial: eq.serial,
      status: 'custodia',
      note: serializeEquipNote(eq)
    }]);
    await syncCustodyToSupabase(s.id, custodyItem);
  }

  appendAuditLog(
    'CUSTODIA_EMISSAO',
    formatEquipBadge(eq),
    holder.name,
    termNumber,
    `Termo de Custódia emitido por ${issuerName} | Acessórios: ${accessories}`
  );

  document.getElementById('custodyForm')?.reset();
  const dInp = document.getElementById('custodyStartDate');
  if (dInp) dInp.value = todayIsoDate();

  renderCustodyView();
  renderLoanFormOptions();
  renderDashboard();
  renderInventory();
  notify(`Termo de Custódia ${termNumber} emitido para ${holder.name}!`, 'success');
}

function openReturnCustodyModal(custodyId) {
  if (!isCurrentUserAdmin()) {
    notify('Apenas a Gestão Escolar / Master / PROATI pode encerrar uma custódia.', 'error');
    return;
  }
  const s = getSchool();
  const item = (s.custodies || []).find(c => c.id === custodyId);
  if (!item || item.status !== 'ativa') return;

  pendingReturnCustodyId = custodyId;
  const info = document.getElementById('returnCustodyModalInfo');
  if (info) {
    info.innerHTML = `
      <strong>Termo:</strong> ${escapeHtml(item.termNumber)} (Emitido em ${formatDateBr(item.startDate)})<br/>
      <strong>Detentor(a):</strong> ${escapeHtml(item.holderName)}<br/>
      <strong>Equipamento:</strong> #${String(item.equipNum || 0).padStart(2, '0')} — ${escapeHtml(item.equipBrand)} (Patr: ${escapeHtml(item.equipPatrimonio || '-')})<br/>
      <strong>Acessórios entregues:</strong> ${escapeHtml(item.accessories || '-')}
    `;
  }
  const condSel = document.getElementById('returnCustodyCondition');
  const noteInp = document.getElementById('returnCustodyNotes');
  const keepLinkChk = document.getElementById('returnCustodyKeepExclusive');
  if (condSel) condSel.value = 'ok';
  if (noteInp) noteInp.value = '';
  if (keepLinkChk) keepLinkChk.checked = false;
  document.getElementById('returnCustodyModal')?.classList.remove('hidden');
}

async function confirmReturnCustody() {
  if (!pendingReturnCustodyId || !isCurrentUserAdmin()) return;
  const s = getSchool();
  const item = (s.custodies || []).find(c => c.id === pendingReturnCustodyId);
  if (!item) return;

  const condition = document.getElementById('returnCustodyCondition')?.value || 'ok';
  const notes = (document.getElementById('returnCustodyNotes')?.value || '').trim();
  const keepExclusive = Boolean(document.getElementById('returnCustodyKeepExclusive')?.checked);

  if (condition === 'avaria' && !notes) {
    notify('Descreva a avaria ou ausência de acessório constatada na devolução.', 'error');
    return;
  }

  const nowIso = new Date().toISOString();
  item.status = 'encerrada';
  item.returnedAt = nowIso;
  item.updatedAt = nowIso;
  item.returnCondition = condition;
  item.returnNotes = notes;

  const eq = (s.equipments || []).find(e => e.id === item.equipId);
  if (eq) {
    eq.status = condition === 'ok' ? 'disponivel' : 'manutencao';
    if (!keepExclusive) {
      eq.assignedTeacherId = '';
      eq.assignedTeacherName = '';
    }
    if (notes) {
      eq.note = `[Baixa Custódia ${formatDateBr(nowIso)}] ${notes}`;
    }
  }

  saveStateLocalOnly();

  if (hasSupabase()) {
    await syncCustodyToSupabase(s.id, item);
    if (eq) {
      await sbUpsert('equipments', [{
        id: eq.id,
        school_id: s.id,
        num: eq.num,
        brand: eq.brand,
        department: eq.department,
        classroom_only: !!eq.classroomOnly,
        patrimonio: eq.patrimonio,
        serial: eq.serial,
        status: eq.status,
        note: serializeEquipNote(eq)
      }]);
    }
  }

  appendAuditLog(
    condition === 'ok' ? 'CUSTODIA_BAIXA_OK' : 'CUSTODIA_BAIXA_AVARIA',
    eq ? formatEquipBadge(eq) : `#${item.equipNum} ${item.equipBrand}`,
    item.holderName,
    item.termNumber,
    condition === 'ok' ? 'Custódia encerrada sem avarias' : `Custódia encerrada com avaria: ${notes}`
  );

  pendingReturnCustodyId = null;
  closeModal('returnCustodyModal');
  renderCustodyView();
  renderLoanFormOptions();
  renderDashboard();
  renderInventory();
  notify(
    condition === 'ok'
      ? `Custódia ${item.termNumber} encerrada! Equipamento liberado.`
      : `Custódia ${item.termNumber} encerrada com avaria! Equipamento enviado para Manutenção.`,
    condition === 'ok' ? 'success' : 'warning'
  );
}

function printCustodyTermA4(custodyId) {
  const s = getSchool();
  const c = (s.custodies || []).find(x => x.id === custodyId);
  if (!c) return;

  if (!isCurrentUserAdmin() && c.holderUserId !== appState.currentUser?.id) {
    notify('Você não possui permissão para visualizar este Termo de Custódia.', 'error');
    return;
  }

  const bodyHtml = `
    <div style="border:1px solid #cbd5e1; border-radius:8px; padding:12px; margin-bottom:12px; background:#f8fafc;">
      <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
        <span><strong>Nº DO TERMO:</strong> ${escapeHtml(c.termNumber)}</span>
        <span><strong>SITUAÇÃO:</strong> ${c.status === 'ativa' ? 'CUSTÓDIA ATIVA' : 'ENCERRADA EM ' + formatDateBr(c.returnedAt)}</span>
      </div>
      <div><strong>DETENTOR(A) / RESPONSÁVEL:</strong> ${escapeHtml(c.holderName)}</div>
      <div><strong>FUNÇÃO / VÍNCULO:</strong> ${escapeHtml(c.holderRole || 'Servidor(a)')} ${c.holderCpfRg ? `• <strong>RG/CPF:</strong> ${escapeHtml(c.holderCpfRg)}` : ''}</div>
      <div><strong>E-MAIL INSTITUCIONAL:</strong> ${escapeHtml(c.holderEmail || '-')}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th colspan="2">IDENTIFICAÇÃO PATRIMONIAL DO EQUIPAMENTO SOB GUARDA</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="width:50%;"><strong>Identificação Interna:</strong> #${String(c.equipNum || 0).padStart(2, '0')} — ${escapeHtml(c.equipCategory || 'EQUIPAMENTO')}</td>
          <td style="width:50%;"><strong>Marca / Modelo:</strong> ${escapeHtml(c.equipBrand || '-')}</td>
        </tr>
        <tr>
          <td><strong>Nº de Patrimônio:</strong> ${escapeHtml(c.equipPatrimonio || '-')}</td>
          <td><strong>Nº de Série (S/N):</strong> ${escapeHtml(c.equipSerial || '-')}</td>
        </tr>
        <tr>
          <td><strong>IMEI / Código EAN:</strong> ${escapeHtml(c.equipImei || '-')} / ${escapeHtml(c.equipEan || '-')}</td>
          <td><strong>Data de Entrega:</strong> ${formatDateBr(c.startDate)} ${c.expectedReturnDate ? `• <strong>Previsão Devolução:</strong> ${formatDateBr(c.expectedReturnDate)}` : ''}</td>
        </tr>
        <tr>
          <td colspan="2"><strong>Acessórios Entregues:</strong> ${escapeHtml(c.accessories || '-')}</td>
        </tr>
        <tr>
          <td colspan="2"><strong>Estado de Conservação na Entrega:</strong> ${escapeHtml(c.conditionNotes || '-')}</td>
        </tr>
      </tbody>
    </table>

    <div style="margin-top:14px; font-size:10.5px; line-height:1.55; text-align:justify; border:1px solid #e2e8f0; padding:12px; border-radius:8px;">
      <p style="margin-bottom:8px;"><strong>CLÁUSULA DE RESPONSABILIDADE E GUARDA:</strong></p>
      <p style="margin-bottom:6px;">1. Declaro ter recebido da Unidade Escolar <strong>${escapeHtml(s.name)}</strong> o equipamento tecnológico acima descrito, em perfeitas condições de uso e funcionamento, assumindo total responsabilidade pela sua guarda, conservação, zelo e utilização exclusivamente para fins pedagógicos e institucionais.</p>
      <p style="margin-bottom:6px;">2. Comprometo-me a comunicar imediatamente à Direção Escolar / PROATI qualquer defeito técnico, dano físico, perda, furto ou extravio, sendo vedado o empréstimo ou transferência do bem a terceiros sem autorização formal da Gestão Escolar.</p>
      <p style="margin-bottom:0;">3. Comprometo-me a restituir o equipamento e todos os seus acessórios ao término do período letivo, ao fim do prazo estipulado ou sempre que solicitado pela Administração da Unidade Escolar.</p>
    </div>

    <div style="margin-top:38px; display:flex; justify-content:space-around; gap:30px;">
      <div style="width:45%; border-top:1px solid #334155; text-align:center; padding-top:5px; font-size:10px;">
        <strong>${escapeHtml(c.holderName)}</strong><br/>Assinatura do(a) Detentor(a) da Custódia
      </div>
      <div style="width:45%; border-top:1px solid #334155; text-align:center; padding-top:5px; font-size:10px;">
        <strong>${escapeHtml(c.issuedBy || 'Gestão Escolar')}</strong><br/>Direção Escolar / PROATI
      </div>
    </div>
  `;

  openInstitutionalPrintWindow(
    'TERMO DE GUARDA, CUSTÓDIA E RESPONSABILIDADE DE EQUIPAMENTO',
    `Documento Patrimonial Oficial • ${c.termNumber}`,
    bodyHtml
  );
}
