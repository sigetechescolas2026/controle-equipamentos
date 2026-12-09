// service-loans.js — SIGE-Tech v51 (Visão Cruzada do Parque entre Professores + Controle da Sala de Informática)

function filterSidebarModules(query) {
  const q = String(query || '').trim().toLowerCase();
  document.querySelectorAll('#mainSidebarNav .nav-btn').forEach(btn => {
    const txt = btn.textContent.toLowerCase();
    btn.style.display = !q || txt.includes(q) ? '' : 'none';
  });
}

function isSchoolManagerOrProati() {
  if (typeof isSuperAdminUser === 'function' && isSuperAdminUser()) return true;
  if (typeof isCurrentUserSchoolAdmin === 'function' && isCurrentUserSchoolAdmin()) return true;
  const r = String(appState?.currentUser?.role || '').toLowerCase();
  return ['super_admin', 'master', 'proati', 'diretor', 'vice', 'coordenador', 'gestao'].includes(r);
}

function renderLoansSelectors() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const classSel = document.getElementById('roomClassSelect');
  const teacherSel = document.getElementById('roomTeacherSelect');
  const dateInp = document.getElementById('roomDateInput');

  if (dateInp && !dateInp.value) {
    dateInp.value = new Date().toISOString().slice(0, 10);
  }

  if (!s) {
    if (classSel) classSel.innerHTML = '<option value="">-- Nenhuma Unidade Escolar --</option>';
    if (teacherSel) teacherSel.innerHTML = '<option value="">-- Nenhum Professor --</option>';
    return;
  }

  const allowedClasses = typeof getAllowedClassesForCurrentUser === 'function'
    ? getAllowedClassesForCurrentUser()
    : (s.classes || []);

  if (classSel) {
    const prev = classSel.value;
    classSel.innerHTML = '<option value="">-- Selecione a Turma --</option>' +
      allowedClasses.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || '-')})</option>`).join('');
    if (prev && allowedClasses.some(c => c.id === prev)) {
      classSel.value = prev;
    } else if (allowedClasses.length === 1) {
      classSel.value = allowedClasses[0].id;
    }
  }

  if (teacherSel) {
    const prevT = teacherSel.value;
    const users = (s.users || []).filter(u => !u.blocked);
    teacherSel.innerHTML = '<option value="">-- Selecione o Professor --</option>' +
      users.map(u => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}${u.subject ? ` (${escapeHtml(u.subject)})` : ''}</option>`).join('');

    if (prevT && users.some(u => u.id === prevT)) {
      teacherSel.value = prevT;
    } else if (appState?.currentUser && users.some(u => u.id === appState.currentUser.id)) {
      teacherSel.value = appState.currentUser.id;
    }
  }
}

function onRoomClassOrDateChange() {
  renderRoomSessionView();
}

function getSelectedLessonsArray() {
  return Array.from(document.querySelectorAll('.room-lesson-chk:checked')).map(c => c.value);
}

function updateRoomStatusStrip() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const equips = s?.equipments || [];
  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v);
  };

  setTxt('roomStatusAvail', equips.filter(e => e.status === 'disponivel').length);
  setTxt('roomStatusInUse', equips.filter(e => e.status === 'emprestado' || e.status === 'posse').length);
  setTxt('roomStatusMaint', equips.filter(e => e.status === 'manutencao').length);
  setTxt('roomStatusDamaged', equips.filter(e => e.status === 'danificado').length);
  setTxt('roomStatusMissing', equips.filter(e => e.status === 'baixado').length);
}

function renderRoomSessionView() {
  updateRoomStatusStrip();
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const tbody = document.getElementById('roomSessionTableBody');
  if (!tbody) return;

  if (!s) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px;">Selecione ou cadastre uma Unidade Escolar para iniciar.</td></tr>';
    return;
  }

  const classId = document.getElementById('roomClassSelect')?.value || '';
  const dateStr = document.getElementById('roomDateInput')?.value || new Date().toISOString().slice(0, 10);
  const cls = (s.classes || []).find(c => c.id === classId);

  const equips = s.equipments || [];
  const unavailableCount = equips.filter(e => ['manutencao', 'danificado', 'baixado'].includes(e.status)).length;
  const loans = (s.loans || []).filter(l => l.classId === classId && String(l.checkoutAt || '').startsWith(dateStr));

  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v);
  };
  setTxt('roomKpiStudents', cls ? (cls.students || []).length : 0);
  setTxt('roomKpiInUse', loans.filter(l => l.status === 'ativo').length);
  setTxt('roomKpiReturned', loans.filter(l => l.status === 'devolvido').length);
  setTxt('roomKpiUnavailable', unavailableCount);

  if (!classId) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px;">Selecione uma turma acima para registrar ou acompanhar os empréstimos da aula.</td></tr>';
    return;
  }

  if (!loans.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:20px;">Nenhum equipamento registrado para esta turma na data selecionada.</td></tr>';
    return;
  }

  tbody.innerHTML = loans.map(l => {
    const isReturned = l.status === 'devolvido';
    const lessonsText = Array.isArray(l.lessons) && l.lessons.length ? l.lessons.join(', ') : (l.scheduleLabel || 'Aula');
    return `
      <tr>
        <td><strong>${escapeHtml(l.patrimony)}</strong><br/><small class="muted-hint">${escapeHtml(l.equipModel || '')}</small></td>
        <td><strong>${escapeHtml(l.studentName)}</strong><br/><small class="muted-hint">RA: ${escapeHtml(l.studentRa || '-')} ${l.callNumber ? `• Nº ${l.callNumber}` : ''}</small></td>
        <td>${escapeHtml(l.className || '-')}</td>
        <td><span class="badge badge-info">${escapeHtml(lessonsText)}</span></td>
        <td>
          ${isReturned
            ? `<span class="badge badge-success">Devolvido</span><br/><small class="muted-hint">${typeof formatDateTimeBr === 'function' ? formatDateTimeBr(l.returnedAt) : l.returnedAt}</small>`
            : `<span class="badge badge-warning">Em Uso</span><br/><small class="muted-hint">Retirada: ${typeof formatDateTimeBr === 'function' ? formatDateTimeBr(l.checkoutAt) : l.checkoutAt}</small>`}
        </td>
        <td>
          ${!isReturned
            ? `<button type="button" class="btn btn-success btn-xs" onclick="returnSingleLoan('${escapeHtml(l.id)}')">↩️ Devolver</button>`
            : '<span class="muted-hint">Concluído</span>'}
        </td>
      </tr>
    `;
  }).join('');
}

async function handleRoomRegisterOrReturn() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const classId = document.getElementById('roomClassSelect')?.value || '';
  const teacherId = document.getElementById('roomTeacherSelect')?.value || '';
  const dateStr = document.getElementById('roomDateInput')?.value || new Date().toISOString().slice(0, 10);
  const equipCode = (document.getElementById('roomEquipCodeInput')?.value || '').trim().toLowerCase();
  const studentCode = (document.getElementById('roomStudentCodeInput')?.value || '').trim().toLowerCase();
  const notes = (document.getElementById('roomNotesInput')?.value || '').trim();
  const lessons = getSelectedLessonsArray();

  if (!equipCode) {
    notify('Bipe ou digite o código/patrimônio do equipamento.', 'warning');
    document.getElementById('roomEquipCodeInput')?.focus();
    return;
  }

  const equip = (s.equipments || []).find(e =>
    String(e.patrimony || '').toLowerCase() === equipCode ||
    String(e.serial || '').toLowerCase() === equipCode ||
    String(e.id || '').toLowerCase() === equipCode
  );

  if (!equip) {
    notify(`Equipamento "${equipCode}" não encontrado no inventário desta escola.`, 'error');
    return;
  }

  // Se o equipamento já está emprestado, verifica se é devolução ou conflito com outro professor
  const activeLoan = (s.loans || []).find(l => l.equipId === equip.id && l.status === 'ativo');
  if (activeLoan) {
    const canReturn = isSchoolManagerOrProati() || !classId || activeLoan.classId === classId;
    if (!canReturn) {
      notify(
        `⚠️ Equipamento "${equip.patrimony}" está em uso na turma "${activeLoan.className}" com ${activeLoan.teacherName} (${(activeLoan.lessons || []).join(', ')}).`,
        'error'
      );
      return;
    }
    await returnSingleLoan(activeLoan.id);
    document.getElementById('roomEquipCodeInput').value = '';
    document.getElementById('roomStudentCodeInput').value = '';
    document.getElementById('roomEquipCodeInput').focus();
    return;
  }

  if (equip.status !== 'disponivel') {
    notify(`Equipamento "${equip.patrimony}" está indisponível (Status: ${equip.status}).`, 'error');
    return;
  }

  if (!classId) {
    notify('Selecione a Turma antes de registrar a retirada.', 'warning');
    return;
  }
  if (!lessons.length) {
    notify('Marque pelo menos uma aula (1ª a 7ª Aula).', 'warning');
    return;
  }

  const cls = (s.classes || []).find(c => c.id === classId);
  if (!cls) return;

  let student = null;
  let callNumber = '';
  if (studentCode) {
    const studentsList = cls.students || [];
    const byIndex = parseInt(studentCode, 10);
    if (!isNaN(byIndex) && String(byIndex) === studentCode && studentsList[byIndex - 1]) {
      student = studentsList[byIndex - 1];
      callNumber = String(byIndex);
    } else {
      const idx = studentsList.findIndex(st =>
        String(st.ra || '').toLowerCase() === studentCode ||
        String(st.id || '').toLowerCase() === studentCode ||
        String(st.name || '').toLowerCase().includes(studentCode)
      );
      if (idx >= 0) {
        student = studentsList[idx];
        callNumber = String(idx + 1);
      }
    }
  }

  if (!student && studentCode) {
    notify(`Aluno "${studentCode}" não localizado na turma ${cls.name}.`, 'error');
    return;
  }

  const teacherObj = (s.users || []).find(u => u.id === teacherId) || appState?.currentUser;
  const nowIso = `${dateStr}T${new Date().toTimeString().slice(0, 8)}`;

  const newLoan = {
    id: 'loan_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    equipId: equip.id,
    patrimony: equip.patrimony,
    equipModel: `${equip.category || ''} ${equip.model || ''}`.trim(),
    studentId: student ? student.id : '',
    studentName: student ? student.name : 'Uso Coletivo / Sala',
    studentRa: student ? (student.ra || '-') : '-',
    callNumber,
    classId: cls.id,
    className: cls.name,
    teacherId: teacherObj?.id || '',
    teacherName: teacherObj?.name || 'Docente',
    subject: teacherObj?.subject || '',
    lessons,
    notes,
    checkoutAt: nowIso,
    returnedAt: '',
    status: 'ativo'
  };

  equip.status = 'emprestado';
  if (!Array.isArray(s.loans)) s.loans = [];
  s.loans.unshift(newLoan);

  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('equipments', [{
      id: equip.id,
      school_id: s.id,
      patrimony: equip.patrimony,
      serial: equip.serial || '',
      category: equip.category || '',
      brand: equip.brand || '',
      model: equip.model || '',
      location: equip.location || '',
      status: 'emprestado'
    }]);
    await sbUpsert('loans', [{
      id: newLoan.id,
      school_id: s.id,
      equip_id: newLoan.equipId,
      patrimony: newLoan.patrimony,
      student_name: newLoan.studentName,
      student_ra: newLoan.studentRa,
      class_id: newLoan.classId,
      class_name: newLoan.className,
      teacher_name: newLoan.teacherName,
      lessons: newLoan.lessons.join(', '),
      checkout_at: newLoan.checkoutAt,
      status: 'ativo'
    }]);
  }

  appendAuditLog('RETIRADA_SALA', equip.patrimony, newLoan.teacherName, s.name, `${newLoan.studentName} • ${cls.name} (${lessons.join(', ')})`);

  document.getElementById('roomEquipCodeInput').value = '';
  document.getElementById('roomStudentCodeInput').value = '';
  document.getElementById('roomNotesInput').value = '';
  document.getElementById('roomEquipCodeInput').focus();

  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify(`✅ ${equip.patrimony} alocado para ${newLoan.studentName} (${cls.name})!`, 'success');
}

async function returnSingleLoan(loanId) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const loan = (s.loans || []).find(l => l.id === loanId);
  if (!loan || loan.status === 'devolvido') return;

  loan.status = 'devolvido';
  loan.returnedAt = new Date().toISOString();

  const equip = (s.equipments || []).find(e => e.id === loan.equipId);
  if (equip && equip.status === 'emprestado') {
    equip.status = 'disponivel';
  }

  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('loans', [{
      id: loan.id,
      school_id: s.id,
      equip_id: loan.equipId,
      patrimony: loan.patrimony,
      student_name: loan.studentName,
      student_ra: loan.studentRa,
      class_id: loan.classId,
      class_name: loan.className,
      teacher_name: loan.teacherName,
      checkout_at: loan.checkoutAt,
      returned_at: loan.returnedAt,
      status: 'devolvido'
    }]);
    if (equip) {
      await sbUpsert('equipments', [{
        id: equip.id,
        school_id: s.id,
        patrimony: equip.patrimony,
        status: equip.status
      }]);
    }
  }

  appendAuditLog('DEVOLUCAO_SALA', loan.patrimony, appState?.currentUser?.name || 'Sistema', s.name, `Devolvido por ${loan.studentName} (${loan.className})`);
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify(`↩️ Equipamento ${loan.patrimony} devolvido com sucesso!`, 'success');
}

async function returnAllRoomLoans() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const classId = document.getElementById('roomClassSelect')?.value || '';
  const dateStr = document.getElementById('roomDateInput')?.value || new Date().toISOString().slice(0, 10);
  if (!s || !classId) {
    notify('Selecione a turma primeiro.', 'warning');
    return;
  }

  const active = (s.loans || []).filter(l => l.classId === classId && l.status === 'ativo' && String(l.checkoutAt || '').startsWith(dateStr));
  if (!active.length) {
    notify('Não há equipamentos pendentes de devolução nesta turma/data.', 'info');
    return;
  }

  if (!confirm(`Confirmar devolução em lote de ${active.length} equipamento(s) desta turma?`)) return;

  for (const l of active) {
    await returnSingleLoan(l.id);
  }
}

// ==================== POSSE ATUAL (VISÃO GLOBAL DO PARQUE POR TURMA, AULA E PROFESSOR) ====================
function renderActiveLoans() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const tbody = document.getElementById('activeLoansTableBody');
  const badge = document.getElementById('activeLoansCountBadge');
  if (!tbody) return;

  if (!s) {
    if (badge) badge.textContent = '0';
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:20px;">Nenhuma Unidade Escolar selecionada.</td></tr>';
    return;
  }

  const allActive = (s.loans || []).filter(l => l.status === 'ativo');
  if (badge) badge.textContent = String(allActive.length);

  // Preenche filtros dinâmicos de Turma e Professor
  const classFilter = document.getElementById('activeLoansClassFilter');
  const teacherFilter = document.getElementById('activeLoansTeacherFilter');
  if (classFilter) {
    const prevC = classFilter.value;
    const uniqueClasses = [...new Set(allActive.map(l => l.className).filter(Boolean))];
    classFilter.innerHTML = '<option value="">Todas as Turmas</option>' +
      uniqueClasses.map(cn => `<option value="${escapeHtml(cn)}">${escapeHtml(cn)}</option>`).join('');
    if (prevC && uniqueClasses.includes(prevC)) classFilter.value = prevC;
  }
  if (teacherFilter) {
    const prevT = teacherFilter.value;
    const uniqueTeachers = [...new Set(allActive.map(l => l.teacherName).filter(Boolean))];
    teacherFilter.innerHTML = '<option value="">Todos os Professores</option>' +
      uniqueTeachers.map(tn => `<option value="${escapeHtml(tn)}">${escapeHtml(tn)}</option>`).join('');
    if (prevT && uniqueTeachers.includes(prevT)) teacherFilter.value = prevT;
  }

  const q = (document.getElementById('activeLoansSearch')?.value || '').trim().toLowerCase();
  const fClass = classFilter?.value || '';
  const fTeacher = teacherFilter?.value || '';
  const fLesson = document.getElementById('activeLoansLessonFilter')?.value || '';

  const isManager = isSchoolManagerOrProati();
  const myAllowedClassIds = new Set(
    typeof getAllowedClassesForCurrentUser === 'function'
      ? getAllowedClassesForCurrentUser().map(c => c.id)
      : []
  );

  let filtered = allActive.filter(l => {
    const lessonsStr = Array.isArray(l.lessons) ? l.lessons.join(', ') : (l.scheduleLabel || '');
    if (fClass && l.className !== fClass) return false;
    if (fTeacher && l.teacherName !== fTeacher) return false;
    if (fLesson && !lessonsStr.includes(fLesson)) return false;
    if (q) {
      const hay = `${l.patrimony} ${l.equipModel} ${l.className} ${l.teacherName} ${lessonsStr} ${isManager || myAllowedClassIds.has(l.classId) ? l.studentName : ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:20px;">Nenhum equipamento em uso encontrado com os filtros atuais.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(l => {
    const canManageThisLoan = isManager || myAllowedClassIds.has(l.classId);
    const lessonsStr = Array.isArray(l.lessons) && l.lessons.length ? l.lessons.join(', ') : (l.scheduleLabel || 'Em aula');

    // Proteção LGPD: se for professor de outra turma, mostra apenas a alocação institucional sem expor dados do aluno alheio
    const studentColumnHtml = canManageThisLoan
      ? `<strong>${escapeHtml(l.studentName)}</strong><br/><small class="muted-hint">RA: ${escapeHtml(l.studentRa || '-')}</small>`
      : `<span class="badge badge-warning">🔒 Alocado em outra sala</span>`;

    const actionColumnHtml = canManageThisLoan
      ? `<button type="button" class="btn btn-success btn-xs" onclick="returnSingleLoan('${escapeHtml(l.id)}')">↩️ Devolver</button>`
      : `<span class="muted-hint" title="Apenas o docente da turma ou a Gestão/PROATI pode dar baixa">Em uso</span>`;

    return `
      <tr>
        <td>${canManageThisLoan ? `<input type="checkbox" class="active-loan-chk" value="${escapeHtml(l.id)}" />` : ''}</td>
        <td><strong>${escapeHtml(l.patrimony)}</strong><br/><small class="muted-hint">${escapeHtml(l.equipModel || '')}</small></td>
        <td><strong>${escapeHtml(l.className || '-')}</strong></td>
        <td><span class="badge badge-info">${escapeHtml(lessonsStr)}</span><br/><small class="muted-hint">${typeof formatDateTimeBr === 'function' ? formatDateTimeBr(l.checkoutAt) : l.checkoutAt}</small></td>
        <td><strong>${escapeHtml(l.teacherName || '-')}</strong>${l.subject ? `<br/><small class="muted-hint">${escapeHtml(l.subject)}</small>` : ''}</td>
        <td>${studentColumnHtml}</td>
        <td>${actionColumnHtml}</td>
      </tr>
    `;
  }).join('');
}

function toggleSelectAllActiveLoans(checked) {
  document.querySelectorAll('.active-loan-chk').forEach(chk => {
    chk.checked = !!checked;
  });
}

async function bulkReturnSelectedLoans() {
  const ids = Array.from(document.querySelectorAll('.active-loan-chk:checked')).map(c => c.value);
  if (!ids.length) {
    notify('Selecione pelo menos um equipamento marcado na lista para devolver.', 'warning');
    return;
  }
  if (!confirm(`Confirmar a devolução de ${ids.length} equipamento(s) selecionado(s)?`)) return;
  for (const id of ids) {
    await returnSingleLoan(id);
  }
}

function printRoomControlSheet() {
  window.print();
}
