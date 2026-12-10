// ==========================================================================
// service-loans.js — SIGE-Tech v53 (Controle em Sala & Posse Atual Tempo Real)
// ==========================================================================

window.renderLoansView = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.loans)) s.loans = [];
  if (!Array.isArray(s.classes)) s.classes = [];
  if (!Array.isArray(s.equipments)) s.equipments = [];

  const dateEl = document.getElementById('roomDateInput');
  if (dateEl && !dateEl.value) dateEl.value = todayIsoDate();

  const profEl = document.getElementById('roomTeacherInput');
  if (profEl && !profEl.value) {
    profEl.value = appState.currentSession?.name || '';
  }

  // Popula turmas permitidas
  const classSel = document.getElementById('roomClassSelect');
  if (classSel) {
    const prev = classSel.value;
    const allowed = getAllowedClassesForCurrentUser();
    classSel.innerHTML = '<option value="">Selecione a turma...</option>' +
      allowed.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (prev && allowed.some(c => String(c.id) === String(prev))) classSel.value = prev;
  }

  // Popula aulas
  const slotSel = document.getElementById('roomSlotSelect');
  if (slotSel && slotSel.options.length <= 1) {
    const slots = s.scheduleSlots || [
      { id: 'slot_1', label: '1ª Aula' },
      { id: 'slot_2', label: '2ª Aula' },
      { id: 'slot_3', label: '3ª Aula' },
      { id: 'slot_4', label: '4ª Aula' },
      { id: 'slot_5', label: '5ª Aula' }
    ];
    slotSel.innerHTML = slots.map(sl => `<option value="${escapeHtml(sl.label)}">${escapeHtml(sl.label)}</option>`).join('');
  }

  renderRoomActiveLoansTable();
  renderActivePosseView();
};

window.onRoomClassChange = function () {
  const s = getSchool();
  const classId = document.getElementById('roomClassSelect')?.value || '';
  const stuSel = document.getElementById('roomStudentSelect');
  if (!stuSel) return;
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  const students = cls?.students || [];
  stuSel.innerHTML = '<option value="">Ou selecione o aluno na lista...</option>' +
    students.map(st => `<option value="${escapeHtml(st.ra)}">${escapeHtml(st.name)} (RA: ${escapeHtml(st.ra)})</option>`).join('');
  renderRoomActiveLoansTable();
};

window.registerRoomLoanOrReturn = function (event) {
  if (event) event.preventDefault();
  const s = getSchool();
  if (!s) { alert('Nenhuma Unidade Escolar selecionada.'); return; }

  const classId = document.getElementById('roomClassSelect')?.value || '';
  const date = document.getElementById('roomDateInput')?.value || todayIsoDate();
  const teacher = (document.getElementById('roomTeacherInput')?.value || appState.currentSession?.name || '').trim();
  const slot = document.getElementById('roomSlotSelect')?.value || '1ª Aula';
  const equipCode = (document.getElementById('roomEquipCodeInput')?.value || '').trim();
  const studentCode = (document.getElementById('roomStudentCodeInput')?.value || document.getElementById('roomStudentSelect')?.value || '').trim();

  if (!equipCode) {
    alert('Bipe ou digite o Patrimônio / Número do Equipamento.');
    return;
  }

  // Busca equipamento por patrimônio exato ou número (#01, 1, etc.)
  const cleanNum = equipCode.replace(/^#/, '');
  const eq = (s.equipments || []).find(e =>
    String(e.patrimony || '').toLowerCase() === equipCode.toLowerCase() ||
    String(e.num) === cleanNum
  );

  if (!eq) {
    alert(`Equipamento "${equipCode}" não encontrado no inventário desta escola.`);
    return;
  }

  // Se o equipamento JÁ está em uso em sala, realiza DEVOLUÇÃO automática!
  const activeLoan = (s.loans || []).find(l => String(l.equipId) === String(eq.id) && l.status === 'ativo');
  if (activeLoan) {
    activeLoan.status = 'devolvido';
    activeLoan.returnedAt = new Date().toISOString();
    eq.status = 'disponivel';
    appendAuditLog('DEVOLUCAO_SALA', eq.patrimony, teacher, activeLoan.className, `Aluno: ${activeLoan.studentName}`);
    saveAppState();
    document.getElementById('roomEquipCodeInput').value = '';
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify(`Equipamento #${eq.num} devolvido com sucesso!`, 'success');
    return;
  }

  if (eq.status === 'manutencao' || eq.status === 'baixado') {
    alert(`Equipamento #${eq.num} está marcado como "${eq.status}" e não pode ser emprestado.`);
    return;
  }
  if (isEquipInActiveCustody(s, eq.id)) {
    alert(`Equipamento #${eq.num} está vinculado a um Termo de Posse individual.`);
    return;
  }
  if (!classId) {
    alert('Selecione a Turma antes de registrar a retirada.');
    return;
  }

  const cls = (s.classes || []).find(c => String(c.id) === String(classId));
  let studentName = 'Uso Coletivo / Não informado';
  let studentRa = studentCode || '-';
  if (studentCode && cls?.students) {
    const st = cls.students.find(x =>
      String(x.ra).toLowerCase() === studentCode.toLowerCase() ||
      String(x.name).toLowerCase().includes(studentCode.toLowerCase())
    );
    if (st) {
      studentName = st.name;
      studentRa = st.ra;
    } else {
      studentName = studentCode;
    }
  }

  if (!Array.isArray(s.loans)) s.loans = [];
  s.loans.unshift({
    id: 'loan_' + Date.now(),
    equipId: eq.id,
    equipNum: eq.num,
    patrimony: eq.patrimony,
    equipLabel: formatEquipBadge(eq),
    classId: cls.id,
    className: cls.name,
    studentName,
    studentRa,
    teacher: teacher || 'Docente',
    date,
    slot,
    status: 'ativo',
    createdAt: new Date().toISOString()
  });

  eq.status = 'em_uso';
  appendAuditLog('RETIRADA_SALA', eq.patrimony, teacher, cls.name, `Aluno: ${studentName} (${slot})`);
  saveAppState();

  document.getElementById('roomEquipCodeInput').value = '';
  document.getElementById('roomStudentCodeInput').value = '';
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify(`Equipamento #${eq.num} entregue para ${studentName}!`, 'success');
};

window.returnSingleLoan = function (loanId) {
  const s = getSchool();
  if (!s) return;
  const loan = (s.loans || []).find(l => String(l.id) === String(loanId));
  if (!loan || loan.status !== 'ativo') return;
  loan.status = 'devolvido';
  loan.returnedAt = new Date().toISOString();
  const eq = (s.equipments || []).find(e => String(e.id) === String(loan.equipId));
  if (eq && eq.status === 'em_uso') eq.status = 'disponivel';
  appendAuditLog('DEVOLUCAO_SALA', loan.patrimony, loan.teacher, loan.className, `Aluno: ${loan.studentName}`);
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Devolução registrada!', 'success');
};

window.returnAllActiveLoans = function () {
  const s = getSchool();
  if (!s) return;
  const active = (s.loans || []).filter(l => l.status === 'ativo');
  if (!active.length) { notify('Não há equipamentos em uso no momento.', 'info'); return; }
  if (!confirm(`Confirmar devolução em lote de ${active.length} equipamento(s) em uso?`)) return;

  active.forEach(l => {
    l.status = 'devolvido';
    l.returnedAt = new Date().toISOString();
    const eq = (s.equipments || []).find(e => String(e.id) === String(l.equipId));
    if (eq && eq.status === 'em_uso') eq.status = 'disponivel';
  });
  appendAuditLog('DEVOLUCAO_LOTE', '-', appState.currentSession?.name || 'Admin', s.name, `${active.length} equipamentos devolvidos`);
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify(`${active.length} equipamento(s) devolvido(s)!`, 'success');
};

window.renderRoomActiveLoansTable = function () {
  const s = getSchool();
  const tbody = document.getElementById('roomLoansTableBody');
  if (!tbody) return;
  const active = (s?.loans || []).filter(l => l.status === 'ativo');
  if (!active.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum equipamento em uso nas salas no momento.</td></tr>';
    return;
  }
  tbody.innerHTML = active.map(l => `
    <tr>
      <td><strong>#${String(l.equipNum || 0).padStart(2, '0')}</strong> <small>(${escapeHtml(l.patrimony)})</small></td>
      <td>${escapeHtml(l.studentName)}<br/><small class="muted-hint">RA: ${escapeHtml(l.studentRa)}</small></td>
      <td>${escapeHtml(l.className)}</td>
      <td>${escapeHtml(l.slot)}</td>
      <td>${escapeHtml(l.teacher)}</td>
      <td><button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${l.id}')">↩️ Devolver</button></td>
    </tr>
  `).join('');
};

window.renderActivePosseView = function () {
  const s = getSchool();
  const tbody = document.getElementById('activePosseTableBody');
  const homeSummary = document.getElementById('homeActivePosseContainer');
  const active = (s?.loans || []).filter(l => l.status === 'ativo');

  if (tbody) {
    if (!active.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Todo o parque disponível está livre na base.</td></tr>';
    } else {
      tbody.innerHTML = active.map(l => `
        <tr>
          <td><strong>${escapeHtml(l.equipLabel)}</strong></td>
          <td>${escapeHtml(l.studentName)} (${escapeHtml(l.studentRa)})</td>
          <td>${escapeHtml(l.className)}</td>
          <td>${escapeHtml(l.teacher)}</td>
          <td>${escapeHtml(l.slot)} • ${formatDateBr(l.date)}</td>
          <td><button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${l.id}')">Devolver</button></td>
        </tr>
      `).join('');
    }
  }

  if (homeSummary) {
    if (!active.length) {
      homeSummary.innerHTML = '<p class="muted-hint" style="margin:0;">Nenhum equipamento alocado em sala neste momento.<br/>Todo o parque disponível está livre.</p>';
    } else {
      homeSummary.innerHTML = `<p style="margin:0;"><strong>${active.length} equipamento(s) em uso agora:</strong> ` +
        active.slice(0, 8).map(l => `<span class="badge badge-warning" style="margin-right:4px;">#${String(l.equipNum).padStart(2, '0')} (${escapeHtml(l.className)})</span>`).join('') +
        `</p>`;
    }
  }
};
