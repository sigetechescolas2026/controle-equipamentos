// service-loans.js — SIGE-Tech v51 (Múltiplas Aulas da Grade, Múltiplas Turmas e Importação da Reserva do Dia)
function isEquipInActiveCustody(school, equipId) {
  if (!school || !equipId) return false;
  return (school.custodies || []).some(c => c.status === 'ativa' && c.equipId === equipId);
}

function getActiveCustodyForEquip(school, equipId) {
  if (!school || !equipId) return null;
  return (school.custodies || []).find(c => c.status === 'ativa' && c.equipId === equipId) || null;
}

let pendingReturnLoanId = null;

function todayIsoDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateBr(isoStr) {
  if (!isoStr) return '-';
  const parts = String(isoStr).split('T')[0].split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return isoStr;
}

function formatDateTimeBr(isoStr) {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function formatEquipBadge(eq) {
  if (!eq) return 'Equipamento';
  const numStr = String(eq.num || 0).padStart(2, '0');
  const catStr = String(eq.category || '').trim();
  const brandStr = String(eq.brand || '').trim();
  const label = catStr && !brandStr.toUpperCase().startsWith(catStr.toUpperCase())
    ? `${catStr} ${brandStr}`
    : (brandStr || catStr || 'EQUIPAMENTO');
  return `#${numStr} — ${label}`;
}

function setLoanDefaultDate() {
  const inp = document.getElementById('loanDate');
  if (inp && !inp.value) inp.value = todayIsoDate();
}

function getLoanTargetMode() {
  return document.getElementById('loanTargetMode')?.value || 'aluno';
}

function onLoanTargetModeChange() {
  const mode = getLoanTargetMode();
  const studentFields = document.getElementById('loanStudentFieldsWrap');
  const teacherFields = document.getElementById('loanTeacherFieldsWrap');
  const activeTitle = document.getElementById('activeLoansPanelTitle');
  const activeHint = document.getElementById('activeLoansPanelHint');

  if (mode === 'professor') {
    if (studentFields) studentFields.classList.add('hidden');
    if (teacherFields) teacherFields.classList.remove('hidden');
    if (activeTitle) activeTitle.textContent = '👩‍🏫 Equipamentos Entregues a Professores (Em Uso)';
    if (activeHint) activeHint.textContent = 'Cada professor possui vínculo exclusivo com equipamentos disponíveis.';
  } else {
    if (studentFields) studentFields.classList.remove('hidden');
    if (teacherFields) teacherFields.classList.add('hidden');
    if (activeTitle) activeTitle.textContent = '⏳ Empréstimos Ativos (Aguardando Devolução)';
    if (activeHint) activeHint.textContent = 'Selecione múltiplas aulas da grade e turmas vinculadas para o registro.';
  }

  renderLoanFormOptions();
  renderActiveLoans();
}

function renderLoanScheduleCheckboxes() {
  const box = document.getElementById('loanScheduleSlotsBox');
  if (!box) return;
  const slots = typeof getSchoolScheduleSlots === 'function' ? getSchoolScheduleSlots() : [];
  const prevChecked = new Set(Array.from(document.querySelectorAll('input[name="loanSlotCheck"]:checked')).map(el => el.value));

  box.innerHTML = slots.map(sl => {
    const labelFull = `${sl.label} (${sl.start}–${sl.end})`;
    const checked = prevChecked.has(labelFull) ? 'checked' : '';
    return `<label style="display:inline-flex; align-items:center; gap:5px; padding:4px 8px; border:1px solid #cbd5e1; border-radius:6px; background:#fff; font-size:0.75rem; cursor:pointer;">
      <input type="checkbox" name="loanSlotCheck" value="${escapeHtml(labelFull)}" data-slot-id="${escapeHtml(sl.id)}" ${checked} />
      <span><strong>${escapeHtml(sl.label)}</strong> <small style="color:#64748b;">${escapeHtml(sl.start)}–${escapeHtml(sl.end)}</small></span>
    </label>`;
  }).join('');
}

function renderLoanMultiClassesCheckboxes() {
  const box = document.getElementById('loanMultiClassesBox');
  if (!box) return;
  const allowedClasses = getAllowedClassesForCurrentUser();
  const prevChecked = new Set(Array.from(document.querySelectorAll('input[name="loanExtraClassCheck"]:checked')).map(el => el.value));

  if (allowedClasses.length <= 1) {
    box.innerHTML = '<span style="font-size:0.75rem; color:#64748b;">Turma única selecionada acima.</span>';
    return;
  }
  box.innerHTML = allowedClasses.map(c => {
    const checked = prevChecked.has(c.id) ? 'checked' : '';
    return `<label style="display:inline-flex; align-items:center; gap:4px; padding:3px 7px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc; font-size:0.75rem; cursor:pointer;">
      <input type="checkbox" name="loanExtraClassCheck" value="${escapeHtml(c.id)}" ${checked} onchange="onLoanClassChange()" />
      <span>${escapeHtml(c.name)}</span>
    </label>`;
  }).join('');
}

function importTodayBookingToLoan() {
  const s = getSchool();
  if (!s) return;
  const dateStr = document.getElementById('loanDate')?.value || todayIsoDate();
  const uid = appState.currentUser?.id || '';
  const todayBookings = (s.bookings || []).filter(b => b.status === 'ativa' && b.date === dateStr);

  if (!todayBookings.length) {
    notify('Nenhuma reserva agendada para esta data.', 'warning');
    return;
  }

  const chosen = todayBookings.find(b => b.teacherId === uid) || todayBookings[0];
  const classSel = document.getElementById('loanClassSelect');
  if (classSel && chosen.classId) {
    classSel.value = chosen.classId;
    onLoanClassChange();
  }

  const slotIds = new Set(chosen.slotIds || []);
  document.querySelectorAll('input[name="loanSlotCheck"]').forEach(cb => {
    cb.checked = slotIds.has(cb.dataset.slotId);
  });

  notify(`Reserva importada: ${chosen.teacherName} • ${chosen.className} (${chosen.qty} aparelho(s))`, 'success');
}

function renderLoanFormOptions() {
  const s = getSchool();
  if (!s) return;
  const mode = getLoanTargetMode();
  const classSel = document.getElementById('loanClassSelect');
  const teacherSelect = document.getElementById('loanBorrowerTeacherSelect');
  const equipSel = document.getElementById('loanEquipSelect');

  renderLoanScheduleCheckboxes();
  renderLoanMultiClassesCheckboxes();

  if (classSel) {
    const allowedClasses = getAllowedClassesForCurrentUser();
    const prevVal = classSel.value;

    if (!allowedClasses.length) {
      classSel.innerHTML = '<option value="">Nenhuma turma vinculada ao seu perfil — solicite à Gestão</option>';
    } else {
      classSel.innerHTML = allowedClasses
        .map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')})</option>`)
        .join('');
      if (allowedClasses.some(c => c.id === prevVal)) {
        classSel.value = prevVal;
      }
    }
  }

  if (teacherSelect) {
    const prevTeacherId = teacherSelect.value;
    const staffUsers = (s.users || [])
      .filter(u => !u.blocked)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    if (!staffUsers.length) {
      teacherSelect.innerHTML = '<option value="">Nenhum professor/servidor cadastrado</option>';
    } else {
      teacherSelect.innerHTML = '<option value="">-- Selecione o Professor(a) / Servidor(a) --</option>' +
        staffUsers.map(u => {
          const subjLabel = u.subject ? ` — ${u.subject}` : '';
          return `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}${escapeHtml(subjLabel)}</option>`;
        }).join('');
      if (staffUsers.some(u => u.id === prevTeacherId)) {
        teacherSelect.value = prevTeacherId;
      } else if (appState.currentUser && staffUsers.some(u => u.id === appState.currentUser.id)) {
        teacherSelect.value = appState.currentUser.id;
      }
    }
  }

  if (equipSel) {
    const prevEq = equipSel.value;
    const curUserId = appState.currentUser?.id || '';
    const isAdmin = isCurrentUserAdmin();
    const availableEqs = (s.equipments || [])
      .filter(e => {
        if (e.status !== 'disponivel') return false;
        if (isEquipInActiveCustody(s, e.id)) return false;
        if (mode === 'aluno') {
          if (e.assignedTeacherId) return false;
        } else if (mode === 'professor') {
          const selectedTeacherId = document.getElementById('loanBorrowerTeacherSelect')?.value || curUserId;
          if (e.assignedTeacherId && e.assignedTeacherId !== selectedTeacherId && !isAdmin) return false;
        }
        return true;
      })
      .sort((a, b) => (a.num || 0) - (b.num || 0));

    if (!availableEqs.length) {
      equipSel.innerHTML = '<option value="">Nenhum equipamento disponível no momento</option>';
    } else {
      equipSel.innerHTML = '<option value="">-- Selecione o equipamento --</option>' +
        availableEqs.map(e => {
          const loc = e.classroomOnly ? 'Uso em Sala' : (e.department || 'Setor');
          const assignedInfo = e.assignedTeacherName ? ` [Exclusivo: ${e.assignedTeacherName}]` : '';
          return `<option value="${escapeHtml(e.id)}">${escapeHtml(formatEquipBadge(e))} | Patr: ${escapeHtml(e.patrimonio || '-')} (${escapeHtml(loc)})${escapeHtml(assignedInfo)}</option>`;
        }).join('');
      if (availableEqs.some(e => e.id === prevEq)) {
        equipSel.value = prevEq;
      }
    }
  }

  if (mode === 'professor') {
    onLoanBorrowerTeacherChange();
  } else {
    onLoanClassChange();
  }
}

function onLoanBorrowerTeacherChange() {
  const s = getSchool();
  const teacherId = document.getElementById('loanBorrowerTeacherSelect')?.value;
  const infoBox = document.getElementById('loanBorrowerTeacherInfo');
  const equipSel = document.getElementById('loanEquipSelect');

  if (!teacherId || !s) {
    if (infoBox) infoBox.textContent = 'Selecione o professor(a) para verificar o vínculo de equipamento.';
    return;
  }

  const teacher = (s.users || []).find(u => u.id === teacherId);
  const linkedEqs = (s.equipments || []).filter(e => e.assignedTeacherId === teacherId);
  const activeLoans = (s.loans || []).filter(l => l.status === 'emprestado' && l.targetType === 'professor' && l.teacherUserId === teacherId);

  if (infoBox) {
    const subj = teacher?.subject ? `Disciplina: ${teacher.subject} | ` : '';
    const linkedLabel = linkedEqs.length
      ? `Equipamento(s) vinculado(s): ${linkedEqs.map(e => formatEquipBadge(e)).join(', ')}`
      : 'Nenhum equipamento exclusivo vinculado no inventário';
    infoBox.textContent = `${subj}${linkedLabel} | Em posse agora: ${activeLoans.length}`;
  }

  if (equipSel) {
    const availForTeacher = (s.equipments || []).filter(e => e.status === 'disponivel' && !isEquipInActiveCustody(s, e.id) && (!e.assignedTeacherId || e.assignedTeacherId === teacherId)).sort((a, b) => (a.num || 0) - (b.num || 0));
    equipSel.innerHTML = availForTeacher.length ? ('<option value="">-- Selecione o equipamento --</option>' + availForTeacher.map(e => `<option value="${escapeHtml(e.id)}">${escapeHtml(formatEquipBadge(e))} | Patr: ${escapeHtml(e.patrimonio || '-')}${e.assignedTeacherName ? ' [Exclusivo: ' + escapeHtml(e.assignedTeacherName) + ']' : ''}</option>`).join('')) : '<option value="">Nenhum equipamento disponível para este professor</option>';
  }
  if (equipSel && linkedEqs.length) {
    const availLinked = linkedEqs.find(e => e.status === 'disponivel');
    if (availLinked) {
      equipSel.value = availLinked.id;
    }
  }
}

function onLoanClassChange() {
  const s = getSchool();
  const primaryClassId = document.getElementById('loanClassSelect')?.value;
  const studentSel = document.getElementById('loanStudentSelect');
  const infoBox = document.getElementById('loanStudentActiveInfo');
  if (!studentSel || !s) return;

  const extraIds = Array.from(document.querySelectorAll('input[name="loanExtraClassCheck"]:checked')).map(el => el.value);
  const selectedClassIds = [...new Set([primaryClassId, ...extraIds].filter(id => id && canAccessClass(id)))];

  if (!selectedClassIds.length) {
    studentSel.innerHTML = '<option value="">-- Selecione uma turma permitida --</option>';
    if (infoBox) infoBox.textContent = '';
    return;
  }

  const activeLoansAll = (s.loans || []).filter(l => l.status === 'emprestado' && (l.targetType || 'aluno') === 'aluno');
  const options = ['<option value="">-- Selecione o estudante da(s) turma(s) --</option>'];
  let totalStudents = 0;

  selectedClassIds.forEach(cid => {
    const cls = (s.classes || []).find(c => c.id === cid);
    if (!cls) return;
    const students = Array.isArray(cls.students) ? [...cls.students] : [];
    students.sort((a, b) => (Number(a.callNum) || 999) - (Number(b.callNum) || 999));
    totalStudents += students.length;

    students.forEach(st => {
      const stKey = `${cls.id}|||${String(st.ra || st.name).trim()}`;
      const hasActive = activeLoansAll.some(l =>
        (l.studentRa && st.ra && String(l.studentRa).trim() === String(st.ra).trim()) ||
        String(l.studentName || '').trim().toLowerCase() === String(st.name || '').trim().toLowerCase()
      );
      const callPrefix = st.callNum ? `Nº ${String(st.callNum).padStart(2, '0')} - ` : '';
      const clsPrefix = selectedClassIds.length > 1 ? `[${cls.name}] ` : '';
      const raSuffix = st.ra ? ` (RA: ${st.ra})` : '';
      const busyFlag = hasActive ? ' [JÁ POSSUI EQUIPAMENTO]' : '';
      options.push(`<option value="${escapeHtml(stKey)}">${escapeHtml(clsPrefix + callPrefix + st.name + raSuffix + busyFlag)}</option>`);
    });
  });

  studentSel.innerHTML = options.join('');
  if (infoBox) {
    infoBox.textContent = `Turma(s) ativa(s): ${selectedClassIds.length} • Total de estudantes listados: ${totalStudents}`;
  }
}

async function registerLoan(event) {
  event.preventDefault();
  const s = getSchool();
  if (!s || !s.id) {
    notify('Nenhuma Unidade Escolar ativa. Solicite o cadastro ao Administrador Geral.', 'error');
    return;
  }
  const mode = getLoanTargetMode();
  const date = document.getElementById('loanDate')?.value || todayIsoDate();
  const checkedPeriods = Array.from(document.querySelectorAll('input[name="loanSlotCheck"]:checked')).map(el => el.value);
  const period = checkedPeriods.length ? checkedPeriods.join(' + ') : (document.getElementById('loanPeriod')?.value || '1ª Aula');
  const equipId = document.getElementById('loanEquipSelect')?.value;
  const actorName = appState.currentUser?.name || appState.currentUser?.email || 'Usuário';

  if (!equipId) {
    notify('Selecione um equipamento disponível.', 'error');
    return;
  }

  const eq = (s.equipments || []).find(e => e.id === equipId);
  if (!eq || eq.status !== 'disponivel' || isEquipInActiveCustody(s, eq.id)) {
    notify('Equipamento indisponível ou já emprestado.', 'error');
    renderLoanFormOptions();
    return;
  }

  if (mode === 'professor') {
    const teacherId = document.getElementById('loanBorrowerTeacherSelect')?.value;
    if (!teacherId) {
      notify('Selecione o Professor(a) / Servidor(a) que receberá o equipamento.', 'error');
      return;
    }
    const teacher = (s.users || []).find(u => u.id === teacherId);
    if (!teacher) {
      notify('Professor(a) não encontrado no cadastro.', 'error');
      return;
    }

    if (eq.assignedTeacherId && eq.assignedTeacherId !== teacher.id) {
      notify(`Este equipamento está vinculado exclusivamente ao(à) Prof. ${eq.assignedTeacherName}.`, 'error');
      return;
    }

    const teacherActiveLoan = (s.loans || []).find(l =>
      l.status === 'emprestado' &&
      l.targetType === 'professor' &&
      l.teacherUserId === teacher.id
    );
    if (teacherActiveLoan) {
      notify(`O(A) Prof. ${teacher.name} já possui o equipamento #${String(teacherActiveLoan.equipNum).padStart(2, '0')} em posse!`, 'error');
      return;
    }

    const loanId = 'loan_prof_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const subjLabel = teacher.subject ? `Prof. (${teacher.subject})` : 'Uso Docente';
    const newLoan = {
      id: loanId,
      targetType: 'professor',
      timestamp: new Date().toISOString(),
      date,
      period,
      periods: checkedPeriods,
      classId: '',
      className: subjLabel,
      teacherUserId: teacher.id,
      teacherName: actorName,
      studentKey: teacher.id,
      studentName: teacher.name,
      studentRa: teacher.email || '',
      callNum: '',
      equipId: eq.id,
      equipNum: eq.num,
      equipBrand: eq.brand,
      status: 'emprestado',
      returnedAt: null,
      incidentNote: ''
    };

    eq.status = 'emprestado';
    s.loans.unshift(newLoan);
    saveStateLocalOnly();

    if (hasSupabase()) {
      await sbUpsert('equipments', [{
        id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
        classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial,
        status: 'emprestado', note: serializeEquipNote(eq)
      }]);
      await sbUpsert('loans', [{
        id: newLoan.id, school_id: s.id, loan_date: newLoan.date, period: newLoan.period,
        class_id: '', class_name: newLoan.className, teacher_name: newLoan.teacherName,
        student_name: newLoan.studentName, student_ra: newLoan.studentRa, equip_id: newLoan.equipId,
        equip_num: newLoan.equipNum, equip_brand: newLoan.equipBrand, status: 'emprestado',
        returned_at: null, incident_note: '', created_at: newLoan.timestamp
      }]);
    }

    appendAuditLog('EMPRESTIMO_PROF', formatEquipBadge(eq), teacher.name, subjLabel, `Entrega docente em ${formatDateBr(date)} (${period}) por ${actorName}`);
    renderLoanFormOptions();
    renderActiveLoans();
    renderDashboard();
    renderInventory();
    notify(`Entrega registrada: ${formatEquipBadge(eq)} → Prof. ${teacher.name}`, 'success');
    return;
  }

  const rawStudentVal = document.getElementById('loanStudentSelect')?.value || '';
  if (!rawStudentVal.includes('|||')) {
    notify('Selecione um estudante.', 'error');
    return;
  }
  const [classId, studentKey] = rawStudentVal.split('|||');

  if (!classId || !canAccessClass(classId)) {
    notify('Você não possui permissão para registrar empréstimos nesta turma.', 'error');
    return;
  }

  const cls = (s.classes || []).find(c => c.id === classId);
  const student = (cls?.students || []).find(st => String(st.ra || st.name).trim() === studentKey);
  if (!cls || !student) {
    notify('Turma ou estudante inválido.', 'error');
    return;
  }
  if (eq.assignedTeacherId) {
    notify(`Este equipamento possui vínculo/custódia exclusiva com ${eq.assignedTeacherName || 'um professor'} e não está disponível para alunos.`, 'error');
    return;
  }

  const studentAlreadyHasLoan = (s.loans || []).some(l =>
    l.status === 'emprestado' &&
    (l.targetType || 'aluno') === 'aluno' &&
    ((l.studentRa && student.ra && String(l.studentRa).trim() === String(student.ra).trim()) ||
     String(l.studentName || '').trim().toLowerCase() === String(student.name || '').trim().toLowerCase())
  );

  if (studentAlreadyHasLoan) {
    notify(`O(A) estudante ${student.name} já possui 1 equipamento em posse. Realize a devolução primeiro!`, 'error');
    return;
  }

  const loanId = 'loan_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const newLoan = {
    id: loanId,
    targetType: 'aluno',
    timestamp: new Date().toISOString(),
    date,
    period,
    periods: checkedPeriods,
    classId: cls.id,
    className: cls.name,
    teacherName: actorName,
    studentKey,
    studentName: student.name,
    studentRa: student.ra || '',
    callNum: student.callNum || '',
    equipId: eq.id,
    equipNum: eq.num,
    equipBrand: eq.brand,
    status: 'emprestado',
    returnedAt: null,
    incidentNote: ''
  };

  eq.status = 'emprestado';
  s.loans.unshift(newLoan);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('equipments', [{
      id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
      classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial,
      status: 'emprestado', note: serializeEquipNote(eq)
    }]);
    await sbUpsert('loans', [{
      id: newLoan.id, school_id: s.id, loan_date: newLoan.date, period: newLoan.period,
      class_id: newLoan.classId, class_name: newLoan.className, teacher_name: newLoan.teacherName,
      student_name: newLoan.studentName, student_ra: newLoan.studentRa, equip_id: newLoan.equipId,
      equip_num: newLoan.equipNum, equip_brand: newLoan.equipBrand, status: 'emprestado',
      returned_at: null, incident_note: '', created_at: newLoan.timestamp
    }]);
  }

  appendAuditLog('EMPRESTIMO', formatEquipBadge(eq), student.name, `${cls.name} (${period})`, `Retirada em ${formatDateBr(date)} por ${actorName}`);
  renderLoanFormOptions();
  renderActiveLoans();
  renderDashboard();
  renderInventory();
  notify(`Empréstimo registrado: ${formatEquipBadge(eq)} → ${student.name}`, 'success');
}

function renderActiveLoans() {
  const s = getSchool();
  const tbody = document.getElementById('activeLoansTbody');
  if (!tbody || !s) return;

  const isAdmin = isCurrentUserAdmin();
  const allowedSet = new Set(getEffectiveAllowedClassIds());
  const activeLoans = (s.loans || []).filter(l => {
    if (l.status !== 'emprestado') return false;
    if (isAdmin) return true;
    if (l.targetType === 'professor') {
      return l.teacherUserId === appState.currentUser?.id;
    }
    return allowedSet.has(l.classId);
  });

  if (!activeLoans.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--muted); padding:18px;">Nenhum empréstimo ativo pendente de devolução nas suas turmas/vinculações.</td></tr>';
    return;
  }

  tbody.innerHTML = activeLoans.map(l => {
    const isProf = l.targetType === 'professor';
    const eqObj = (s.equipments || []).find(e => e.id === l.equipId);
    const eqBadgeLabel = eqObj
      ? formatEquipBadge(eqObj)
      : `#${String(l.equipNum || 0).padStart(2, '0')} — ${l.equipBrand || 'Equipamento'}`;
    const targetBadge = isProf ? '<span class="badge b-gold">👩‍🏫 Professor</span>' : '<span class="badge b-blue">🎓 Aluno</span>';
    const subDetail = isProf
      ? `${escapeHtml(l.className || 'Uso Docente')} • Resp: ${escapeHtml(l.teacherName || '-')}`
      : `${escapeHtml(l.className || '-')} • Prof: ${escapeHtml(l.teacherName || '-')}`;

    return `
      <tr>
        <td><strong>${escapeHtml(eqBadgeLabel)}</strong><br/>${targetBadge}</td>
        <td><strong>${escapeHtml(l.studentName)}</strong>${l.studentRa ? `<br/><small style="color:var(--muted);">${isProf ? 'E-mail' : 'RA'}: ${escapeHtml(l.studentRa)}</small>` : ''}</td>
        <td>${subDetail}</td>
        <td>${formatDateBr(l.date)}<br/><small style="color:var(--muted);">${escapeHtml(l.period || '-')}</small></td>
        <td>
          <button type="button" class="btn btn-success btn-sm" onclick="openReturnModal('${escapeHtml(l.id)}')">✅ Devolver / Vistoriar</button>
        </td>
      </tr>`;
  }).join('');
}

function openReturnModal(loanId) {
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === loanId);
  if (!loan) return;

  if (!isCurrentUserAdmin()) {
    const allowed = loan.targetType === 'professor'
      ? loan.teacherUserId === appState.currentUser?.id
      : canAccessClass(loan.classId);
    if (!allowed) {
      notify('Você não possui permissão para dar baixa neste empréstimo.', 'error');
      return;
    }
  }

  pendingReturnLoanId = loanId;
  const info = document.getElementById('returnModalInfo');
  if (info) {
    const isProf = loan.targetType === 'professor';
    info.innerHTML = `
      <strong>Equipamento:</strong> #${String(loan.equipNum || 0).padStart(2, '0')} — ${escapeHtml(loan.equipBrand || '-')}<br/>
      <strong>${isProf ? 'Professor(a)' : 'Estudante'}:</strong> ${escapeHtml(loan.studentName)} ${loan.studentRa ? `(${isProf ? 'E-mail' : 'RA'}: ${escapeHtml(loan.studentRa)})` : ''}<br/>
      <strong>${isProf ? 'Vínculo' : 'Turma'} / Aula:</strong> ${escapeHtml(loan.className || '-')} — ${escapeHtml(loan.period || '-')} (${formatDateBr(loan.date)})
    `;
  }
  const condSel = document.getElementById('returnConditionSelect');
  const noteInp = document.getElementById('returnIncidentNote');
  if (condSel) condSel.value = 'ok';
  if (noteInp) noteInp.value = '';
  document.getElementById('returnModal')?.classList.remove('hidden');
}

async function confirmReturnEquip() {
  if (!pendingReturnLoanId) return;
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === pendingReturnLoanId);
  if (!loan) return;

  const condition = document.getElementById('returnConditionSelect')?.value || 'ok';
  const note = (document.getElementById('returnIncidentNote')?.value || '').trim();
  const nowIso = new Date().toISOString();

  if (condition !== 'ok' && !note) {
    notify('Descreva o problema/avaria encontrada na vistoria do equipamento.', 'error');
    return;
  }

  loan.status = condition === 'ok' ? 'devolvido' : 'avaria';
  loan.returnedAt = nowIso;
  loan.incidentNote = note;

  const eq = (s.equipments || []).find(e => e.id === loan.equipId);
  if (eq) {
    eq.status = condition === 'ok' ? 'disponivel' : 'manutencao';
    if (note) {
      eq.note = `[${formatDateBr(nowIso)}] ${note}`;
    }
  }

  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('loans', [{
      id: loan.id, school_id: s.id, loan_date: loan.date, period: loan.period,
      class_id: loan.classId, class_name: loan.className, teacher_name: loan.teacherName,
      student_name: loan.studentName, student_ra: loan.studentRa, equip_id: loan.equipId,
      equip_num: loan.equipNum, equip_brand: loan.equipBrand, status: loan.status,
      returned_at: loan.returnedAt, incident_note: loan.incidentNote, created_at: loan.timestamp
    }]);

    if (eq) {
      await sbUpsert('equipments', [{
        id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
        classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial,
        status: eq.status, note: serializeEquipNote(eq)
      }]);
    }
  }

  appendAuditLog(
    condition === 'ok' ? 'DEVOLUCAO_OK' : 'DEVOLUCAO_AVARIA',
    eq ? formatEquipBadge(eq) : `#${loan.equipNum} ${loan.equipBrand}`,
    loan.studentName,
    loan.className,
    condition === 'ok' ? 'Vistoriado sem avarias' : `Avaria registrada: ${note}`
  );

  pendingReturnLoanId = null;
  closeModal('returnModal');
  renderLoanFormOptions();
  renderActiveLoans();
  renderDashboard();
  renderInventory();
  notify(
    condition === 'ok'
      ? 'Devolução confirmada! Equipamento liberado para uso.'
      : 'Devolução com avaria registrada! Equipamento enviado para Manutenção.',
    condition === 'ok' ? 'success' : 'warning'
  );
}
