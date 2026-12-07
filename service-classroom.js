let qrStream = null;
let qrScanRafId = null;
let qrScanMode = 'equip';
let qrBarcodeDetector = null;
let qrZxingReader = null;
let classroomModelFilterEan = '';
let incidentContext = null;
let replaceContext = null;
let obsContext = null;
let monthlyReportPage = 1;
const MONTHLY_REPORT_PAGE_SIZE = 15;

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentMonthYm() {
  return getTodayIsoDate().slice(0, 7);
}

function encodeJsArg(val) {
  return encodeURIComponent(String(val ?? '')).replace(/'/g, '%27');
}

function getSelectedLessons() {
  const checked = Array.from(document.querySelectorAll('.cls-period-chk:checked')).map(el => el.value);
  return checked.length ? checked : ['1ª Aula'];
}

function getSelectedLessonsLabel() {
  return getSelectedLessons().join(', ');
}

function parseLessonsArray(periodStr) {
  return String(periodStr || '')
    .split(/[,;]+/)
    .map(p => p.trim())
    .filter(Boolean);
}

function lessonsOverlap(loanPeriodStr, selectedArr) {
  const loanLessons = parseLessonsArray(loanPeriodStr);
  if (!loanLessons.length) return true;
  return loanLessons.some(p => selectedArr.includes(p));
}

function onLessonChipChange() {
  const allChks = Array.from(document.querySelectorAll('.cls-period-chk'));
  const anyChecked = allChks.some(c => c.checked);
  if (!anyChecked && allChks[0]) {
    allChks[0].checked = true;
    notify('Selecione ao menos uma aula.', 'info');
  }
  allChks.forEach(c => {
    const lbl = c.closest('.lesson-chip');
    if (lbl) lbl.classList.toggle('selected', c.checked);
  });
  renderClassroom();
}

function isCurrentUserTeacherProfile() {
  const u = appState.currentUser;
  if (!u) return true;
  if (typeof isAdminLikeRole === 'function') {
    return !isAdminLikeRole(u.role);
  }
  const role = String(u.role || '').trim().toLowerCase();
  return !['proati', 'gestao', 'administrativo'].includes(role);
}

function getCurrentTeacherCustodyIds() {
  const s = getSchool();
  const u = appState.currentUser;
  const ids = new Set();
  if (!u) return ids;
  if (u.id) ids.add(String(u.id).trim());
  const emailLow = String(u.email || '').trim().toLowerCase();
  if (emailLow) {
    (s.users || []).forEach(usr => {
      if (String(usr.email || '').trim().toLowerCase() === emailLow && usr.id) {
        ids.add(String(usr.id).trim());
      }
    });
  }
  return ids;
}

function isEquipmentUnderCurrentTeacherCustody(eq) {
  if (!eq || !eq.assignedTeacherId) return false;
  const validIds = getCurrentTeacherCustodyIds();
  return validIds.has(String(eq.assignedTeacherId).trim());
}

function isProfessorWithoutClasses() {
  if (!isCurrentUserTeacherProfile()) return false;
  return getAuthorizedClassesForCurrentUser().length === 0;
}

function getAuthorizedClassesForCurrentUser() {
  const s = getSchool();
  const all = s.classes || [];
  const u = appState.currentUser;
  if (!u || !isCurrentUserTeacherProfile()) return all;

  const liveUser = (s.users || []).find(x =>
    x.id === u.id || String(x.email || '').toLowerCase() === String(u.email || '').toLowerCase()
  );
  const allowed = Array.isArray(liveUser?.allowedClassIds)
    ? liveUser.allowedClassIds
    : (Array.isArray(u.allowedClassIds) ? u.allowedClassIds : []);

  if (!allowed.length) return [];
  return all.filter(c => allowed.includes(c.id));
}

function syncLoanAndEquipToSb(school, loan, eq) {
  if (!hasSupabase() || !school) return;
  if (loan) {
    sbUpsert('loans', [{
      id: loan.id,
      school_id: school.id,
      loan_date: loan.date,
      period: loan.period,
      class_id: loan.classId,
      class_name: loan.className,
      teacher_name: loan.teacherName,
      student_name: loan.studentName,
      student_ra: loan.studentRa || '',
      equip_id: loan.equipId,
      equip_num: loan.equipNum ?? null,
      equip_brand: loan.equipBrand || '',
      status: loan.status,
      returned_at: loan.returnedAt || null,
      incident_note: loan.incidentNote || '',
      created_at: loan.timestamp || new Date().toISOString()
    }]);
  }
  if (eq) {
    sbUpsert('equipments', [{
      id: eq.id,
      school_id: school.id,
      num: eq.num,
      brand: eq.brand,
      department: eq.department,
      classroom_only: !!eq.classroomOnly,
      patrimonio: eq.patrimonio,
      serial: eq.serial,
      status: eq.status,
      note: typeof serializeEquipNote === 'function' ? serializeEquipNote(eq) : (eq.note || '')
    }]);
  }
}

function initClassroomTab() {
  const s = getSchool();
  const classes = getAuthorizedClassesForCurrentUser();
  const blockedProf = isProfessorWithoutClasses();
  const clsSel = document.getElementById('clsSelect');
  const dateInp = document.getElementById('clsDate');
  const teachSel = document.getElementById('clsTeacherSelect');
  const teachLbl = document.getElementById('clsTeacherLabel');

  if (dateInp && !dateInp.value) {
    dateInp.value = getTodayIsoDate();
  }

  if (clsSel) {
    const prev = clsSel.value;
    if (blockedProf) {
      clsSel.innerHTML = '<option value="">🔒 Nenhuma turma vinculada ao seu perfil</option>';
      clsSel.disabled = true;
    } else if (!classes.length) {
      clsSel.innerHTML = '<option value="">Nenhuma turma cadastrada</option>';
      clsSel.disabled = false;
    } else {
      clsSel.disabled = false;
      clsSel.innerHTML = classes.map(c =>
        `<option value="${escapeHtml(c.id)}" ${c.id === prev ? 'selected' : ''}>${escapeHtml(c.name)}${c.period ? ' (' + escapeHtml(c.period) + ')' : ''}</option>`
      ).join('');
      if (!classes.some(c => c.id === clsSel.value)) {
        clsSel.value = classes[0].id;
      }
    }
  }

  if (teachSel) {
    const currUser = appState.currentUser;
    const isProfRole = isCurrentUserTeacherProfile();
    const currentUserName = currUser?.name || currUser?.email || 'Docente';
    const sessionKey = currUser?.id || currUser?.email || currentUserName;

    if (isProfRole) {
      const subjLabel = currUser?.subject ? ` (${currUser.subject})` : '';
      teachSel.innerHTML = `<option value="${escapeHtml(currentUserName)}" selected>${escapeHtml(currentUserName)}${escapeHtml(subjLabel)}</option>`;
      teachSel.value = currentUserName;
      teachSel.disabled = true;
      teachSel.title = 'Definido automaticamente conforme o(a) professor(a) logado(a).';
      teachSel.dataset.sessionUser = sessionKey;
      if (teachLbl) teachLbl.textContent = '🔒 Professor(a) da Aula (Logado)';
    } else {
      const teachers = (s.users || []).filter(u => !u.blocked);
      const options = new Set();
      if (currentUserName) options.add(currentUserName);
      teachers.forEach(t => {
        const nm = t.name || t.email;
        if (nm) options.add(nm);
      });
      const list = Array.from(options);
      const changedUser = teachSel.dataset.sessionUser !== sessionKey;
      const targetVal = (!changedUser && teachSel.value && list.includes(teachSel.value))
        ? teachSel.value
        : (currentUserName || list[0] || 'Docente');

      teachSel.innerHTML = list.length
        ? list.map(name => `<option value="${escapeHtml(name)}" ${name === targetVal ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')
        : '<option value="Docente">Docente</option>';
      teachSel.value = targetVal;
      teachSel.disabled = false;
      teachSel.title = 'Gestão / Apoio Tech pode registrar aulas em nome de qualquer docente.';
      teachSel.dataset.sessionUser = sessionKey;
      if (teachLbl) teachLbl.textContent = 'Professor(a) da Aula';
    }
  }

  renderClassroom();
}

function onClassroomClassChange() {
  renderClassroom();
}

function getClassroomEquipments() {
  const s = getSchool();
  return (s.equipments || []).filter(e => e.classroomOnly !== false);
}

function clearClassroomEanFilter() {
  classroomModelFilterEan = '';
  renderClassroom();
}

function getScopedClassroomEquipmentsForCurrentUser() {
  const classEqs = getClassroomEquipments();
  if (!isCurrentUserTeacherProfile()) return classEqs;
  return classEqs.filter(e => isEquipmentUnderCurrentTeacherCustody(e));
}

function getAvailableClassroomEquipmentsForCurrentUser() {
  const scopedEqs = getScopedClassroomEquipmentsForCurrentUser();
  let list = scopedEqs.filter(e => e.status === 'disponivel' && !isEquipmentCurrentlyInUse(e.id));

  list.sort((a, b) =>
    String(a.brand || '').localeCompare(String(b.brand || '')) || (Number(a.num) - Number(b.num))
  );

  if (classroomModelFilterEan) {
    const target = classroomModelFilterEan.toLowerCase();
    list = list.filter(e => String(e.ean || '').trim().toLowerCase() === target);
  }
  return list;
}

function isEquipmentCurrentlyInUse(equipId) {
  const s = getSchool();
  return (s.loans || []).some(l => l.equipId === equipId && l.status === 'em_uso');
}

function getStudentActiveLoan(studentObj, classId = null, dateVal = null) {
  const s = getSchool();
  const stKey = String(studentObj.ra || studentObj.name || '').trim().toLowerCase();
  const stName = String(studentObj.name || '').trim().toLowerCase();
  return (s.loans || []).find(l => {
    if (l.status !== 'em_uso') return false;
    if (classId && l.classId !== classId) return false;
    if (dateVal && l.date !== dateVal) return false;
    const lKey = String(l.studentKey || l.studentRa || l.studentName || '').trim().toLowerCase();
    const lName = String(l.studentName || '').trim().toLowerCase();
    return (stKey && lKey === stKey) || (stName && lName === stName);
  });
}

function updateClassroomEquipmentStatusBar(classEqs) {
  const avail = classEqs.filter(e => e.status === 'disponivel' && !isEquipmentCurrentlyInUse(e.id)).length;
  const inUse = classEqs.filter(e => e.status === 'em_uso' || isEquipmentCurrentlyInUse(e.id)).length;
  const maint = classEqs.filter(e => e.status === 'manutencao').length;
  const damaged = classEqs.filter(e => e.status === 'danificado').length;
  const missing = classEqs.filter(e => e.status === 'desaparecido').length;

  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };
  setTxt('pillEqAvail', `🟢 Disponíveis: ${avail}`);
  setTxt('pillEqInUse', `🟡 Em Uso: ${inUse}`);
  setTxt('pillEqMaint', `🟣 Manutenção: ${maint}`);
  setTxt('pillEqDamaged', `🔴 Danificados: ${damaged}`);
  setTxt('pillEqMissing', `⚫ Desaparecidos: ${missing}`);
}

function openUnavailableDetailsModal() {
  const body = document.getElementById('unavailableModalBody');
  const modal = document.getElementById('unavailableModal');
  if (!body || !modal) return;
  const isProf = isCurrentUserTeacherProfile();
  const classEqs = getScopedClassroomEquipmentsForCurrentUser();
  const problemEqs = classEqs.filter(e => ['manutencao', 'danificado', 'desaparecido'].includes(e.status));
  const availCount = classEqs.filter(e => e.status === 'disponivel' && !isEquipmentCurrentlyInUse(e.id)).length;
  const inUseCount = classEqs.filter(e => e.status === 'em_uso' || isEquipmentCurrentlyInUse(e.id)).length;

  const scopeTitle = isProf ? 'Total sob sua Custódia:' : 'Total de Sala:';
  let html = `<p style="font-size:0.86rem; margin-top:0;"><strong>${scopeTitle}</strong> ${classEqs.length} | 🟢 <strong>${availCount} disponíveis</strong> | 🟡 <strong>${inUseCount} em uso</strong> | ⚠️ <strong>${problemEqs.length} indisponíveis</strong></p>`;
  if (!problemEqs.length) {
    html += isProf
      ? '<p style="color:var(--success); font-weight:600;">Nenhum equipamento sob sua custódia está em manutenção, danificado ou desaparecido.</p>'
      : '<p style="color:var(--success); font-weight:600;">Nenhum equipamento de sala está em manutenção, danificado ou desaparecido.</p>';
  } else {
    const badgeMap = {
      manutencao: '<span class="badge b-purple">🟣 Manutenção</span>',
      danificado: '<span class="badge b-red">🔴 Danificado</span>',
      desaparecido: '<span class="badge b-dark">⚫ Desaparecido</span>'
    };
    html += `<div class="table-wrap"><table><thead><tr><th>Código</th><th>Marca / Modelo</th><th>Situação</th><th>Observação</th></tr></thead><tbody>` +
      problemEqs.map(e => `<tr><td><strong>${escapeHtml(e.id)}</strong></td><td>${escapeHtml(e.brand || '-')}</td><td>${badgeMap[e.status] || escapeHtml(e.status)}</td><td>${escapeHtml(e.note || '-')}</td></tr>`).join('') +
      `</tbody></table></div>`;
  }
  body.innerHTML = html;
  modal.classList.remove('hidden');
}

function renderClassroom() {
  const s = getSchool();
  const blockedProf = isProfessorWithoutClasses();
  const clsId = blockedProf ? '' : (document.getElementById('clsSelect')?.value || '');
  const dateVal = document.getElementById('clsDate')?.value || getTodayIsoDate();
  const selectedLessons = getSelectedLessons();
  const periodLabel = selectedLessons.join(', ');
  const isProfRole = isCurrentUserTeacherProfile();
  const teacherVal = isProfRole
    ? (appState.currentUser?.name || appState.currentUser?.email || 'Docente')
    : (document.getElementById('clsTeacherSelect')?.value || appState.currentUser?.name || 'Docente');
  const filterText = (document.getElementById('studentFilter')?.value || '').trim().toLowerCase();

  const printTitle = document.getElementById('printSchoolTitle');
  const printMeta = document.getElementById('printMetaLine');
  const clsObj = blockedProf ? null : (s.classes || []).find(c => c.id === clsId);

  if (printTitle) printTitle.textContent = `${s.name} (CIE ${s.cie || '-'})`;
  if (printMeta) printMeta.textContent = `Turma: ${clsObj ? clsObj.name : '-'} | Data: ${dateVal} | Aulas: ${periodLabel} | Professor(a): ${teacherVal}`;

  const classEqs = getScopedClassroomEquipmentsForCurrentUser();
  updateClassroomEquipmentStatusBar(classEqs);

  const custodyBanner = document.getElementById('teacherCustodyBanner');
  if (custodyBanner) {
    const myKit = isProfRole ? classEqs : [];
    if (isProfRole && myKit.length) {
      const availMine = myKit.filter(e => e.status === 'disponivel' && !isEquipmentCurrentlyInUse(e.id)).length;
      const previewCodes = myKit.slice(0, 6).map(e => `${escapeHtml(e.id)} (Nº ${escapeHtml(e.num)})`).join(', ');
      const extra = myKit.length > 6 ? ` +${myKit.length - 6}` : '';
      custodyBanner.style.background = '#eff6ff';
      custodyBanner.style.borderColor = '#93c5fd';
      custodyBanner.style.borderLeftColor = 'var(--primary)';
      custodyBanner.style.color = '#0f3d68';
      custodyBanner.classList.remove('hidden');
      custodyBanner.innerHTML = `<strong>🔑 Seu Kit sob Custódia (${myKit.length} aparelho(s) • ${availMine} livre(s)):</strong> ${previewCodes}${extra} <span style="font-size:0.78rem; color:#475569;">(somente equipamentos sob sua custódia podem ser vinculados aos alunos)</span>`;
    } else if (isProfRole && !blockedProf) {
      custodyBanner.style.background = '#fffbeb';
      custodyBanner.style.borderColor = '#fcd34d';
      custodyBanner.style.borderLeftColor = 'var(--warning)';
      custodyBanner.style.color = '#92400e';
      custodyBanner.classList.remove('hidden');
      custodyBanner.innerHTML = '<strong>⚠️ Nenhum equipamento sob sua custódia:</strong> Solicite à <strong>Gestão Escolar ou Apoio Tech</strong> a entrega/vinculação dos equipamentos à sua custódia para poder associá-los aos alunos.';
    } else {
      custodyBanner.classList.add('hidden');
      custodyBanner.innerHTML = '';
    }
  }

  const eanFilterBar = document.getElementById('classroomEanFilterBar');
  if (eanFilterBar) {
    if (classroomModelFilterEan) {
      const sampleEq = classEqs.find(e => String(e.ean || '').trim().toLowerCase() === classroomModelFilterEan.toLowerCase());
      eanFilterBar.classList.remove('hidden');
      eanFilterBar.innerHTML = `<span>📊 Filtro EAN ativo: <code>${escapeHtml(classroomModelFilterEan)}</code> (${escapeHtml(sampleEq?.brand || 'Modelo')}) — selecione o Nº exato na linha do aluno.</span><button type="button" class="btn btn-outline btn-sm" onclick="clearClassroomEanFilter()">✖ Limpar Filtro EAN</button>`;
    } else {
      eanFilterBar.classList.add('hidden');
      eanFilterBar.innerHTML = '';
    }
  }

  const alertBox = document.getElementById('otherTeachersAlert');
  if (alertBox) {
    if (blockedProf) {
      alertBox.className = 'live-banner blocked-alert no-print';
      alertBox.innerHTML = '<strong>🔒 Acesso às turmas bloqueado:</strong> Nenhuma turma está vinculada ao seu perfil no momento. Solicite à <strong>Gestão Escolar ou Apoio Tech</strong> a associação das suas turmas.';
    } else {
      alertBox.className = 'live-banner hidden no-print';
      const otherActive = (s.loans || []).filter(l =>
        l.status === 'em_uso' &&
        l.date === dateVal &&
        lessonsOverlap(l.period, selectedLessons) &&
        l.teacherName &&
        l.teacherName !== teacherVal
      );
      if (otherActive.length) {
        const byTeacher = [...new Set(otherActive.map(x => `${escapeHtml(x.teacherName)} (${escapeHtml(x.className)} • ${escapeHtml(x.period)})`))];
        alertBox.classList.remove('hidden');
        alertBox.innerHTML = `<strong>📡 Uso simultâneo nestas aulas:</strong> ${byTeacher.join(' • ')}`;
      } else {
        alertBox.innerHTML = '';
      }
    }
  }

  const students = clsObj ? (clsObj.students || []) : [];
  const filteredStudents = students.filter((st, idx) => {
    if (!filterText) return true;
    const callNum = String(st.callNum || (idx + 1));
    return `${st.name || ''} ${st.ra || ''} ${callNum}`.toLowerCase().includes(filterText);
  });

  const dayClassLoans = clsObj
    ? (s.loans || []).filter(l => l.classId === clsId && l.date === dateVal)
    : [];

  const sessionLoans = dayClassLoans.filter(l => l.status === 'em_uso' || lessonsOverlap(l.period, selectedLessons));

  const availableEqs = getAvailableClassroomEquipmentsForCurrentUser();
  const unavailableCount = classEqs.filter(e => ['manutencao', 'danificado', 'desaparecido'].includes(e.status)).length;

  const inUseSessionCount = sessionLoans.filter(l => l.status === 'em_uso').length;
  const returnedSessionCount = sessionLoans.filter(l => l.status === 'devolvido').length;

  const setKpi = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v);
  };
  setKpi('kpiTotalStudents', students.length);
  setKpi('kpiInUse', inUseSessionCount);
  setKpi('kpiReturned', returnedSessionCount);
  setKpi('kpiUnavailableGlobal', unavailableCount);

  const tbody = document.getElementById('classroomTbody');
  if (!tbody) return;

  if (blockedProf) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:22px; color:#991b1b; font-weight:600;">🔒 Nenhuma turma vinculada ao seu perfil — procure a Gestão / Apoio Tech para liberar suas turmas.</td></tr>';
    return;
  }

  if (!clsObj) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--muted);">Cadastre ou selecione uma turma para iniciar o controle em sala.</td></tr>';
    return;
  }

  if (!filteredStudents.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--muted);">Nenhum aluno encontrado nesta turma.</td></tr>';
    return;
  }

  tbody.innerHTML = filteredStudents.map((st, idx) => {
    const callNum = Number(st.callNum) || (idx + 1);
    const stKey = String(st.ra || st.name).toLowerCase();
    const studentLoansInSession = sessionLoans.filter(l =>
      String(l.studentKey || l.studentRa || l.studentName || '').toLowerCase() === stKey ||
      String(l.studentName || '').toLowerCase() === String(st.name || '').toLowerCase()
    );
    const activeLoan = studentLoansInSession.find(l => l.status === 'em_uso');
    const returnedLoans = studentLoansInSession.filter(l => l.status === 'devolvido');
    const lastLoan = activeLoan || returnedLoans[0] || null;

    let brandModelCell = '-';
    let freeEqSelect = '-';
    let statusBadge = '<span class="badge b-gray">Aguardando</span>';
    let actionsHtml = '';

    if (studentLoansInSession.length) {
      brandModelCell = studentLoansInSession.map(l => {
        const tag = l.status === 'em_uso'
          ? '<span class="badge b-amber" style="font-size:0.68rem;">Atual</span>'
          : '<span class="badge b-gray" style="font-size:0.68rem;">Anterior</span>';
        return `<div style="margin-bottom:2px;">${tag} <strong>${escapeHtml(l.equipId)}</strong> <small style="color:var(--muted);">(${escapeHtml(l.equipBrand || '-')})</small></div>`;
      }).join('');
    }

    if (activeLoan) {
      const obsHtml = activeLoan.incidentNote
        ? `<div style="font-size:0.74rem; color:#475569; margin-top:3px;">📝 ${escapeHtml(activeLoan.incidentNote)}</div>`
        : '';
      statusBadge = `<span class="badge b-amber">🟡 Em Uso (${escapeHtml(activeLoan.period || periodLabel)})</span>${obsHtml}`;
      freeEqSelect = '<span style="font-size:0.75rem; color:var(--muted);">Desvincule ou substitua o atual</span>';
      actionsHtml = `
        <button type="button" class="btn btn-success btn-sm" onclick="returnLoanById('${escapeHtml(activeLoan.id)}')">✔ Devolver</button>
        <button type="button" class="btn btn-accent btn-sm" onclick="openReplaceEquipModal('${escapeHtml(activeLoan.id)}')" title="Substituir equipamento com falha">🔄 Substituir</button>
        <button type="button" class="btn btn-outline btn-sm" onclick="openObservationModal('${escapeHtml(activeLoan.id)}')" title="Registrar observação/intercorrência">📝 Obs.</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="openLoanIncident('${escapeHtml(activeLoan.id)}')" title="Registrar avaria / ocorrência">⚠️</button>
      `;
    } else {
      const opts = availableEqs.map(e => {
        const kitTag = (!isProfRole && e.assignedTeacherName) ? `🔑 [${escapeHtml(e.assignedTeacherName)}] ` : '';
        return `<option value="${escapeHtml(e.id)}">${kitTag}${escapeHtml(e.brand)} — ${escapeHtml(e.id)} (Nº ${escapeHtml(e.num)})</option>`;
      }).join('');
      const emptyEqMsg = isProfRole
        ? (classEqs.length ? 'Todos do seu kit em uso' : 'Sem equipamentos sob sua custódia')
        : 'Sem saldo livre';
      freeEqSelect = opts
        ? `<select id="rowEqSel_${idx}" style="width:auto; min-width:190px; padding:5px 8px; font-size:0.82rem;"><option value="">-- Selecionar --</option>${opts}</select>`
        : `<span style="font-size:0.78rem; color:var(--danger);">${emptyEqMsg}</span>`;
      if (lastLoan && lastLoan.status === 'devolvido') {
        const obsHtml = lastLoan.incidentNote
          ? `<div style="font-size:0.74rem; color:#475569; margin-top:3px;">📝 ${escapeHtml(lastLoan.incidentNote)}</div>`
          : '';
        statusBadge = `<span class="badge b-green">🟢 Devolvido OK (${escapeHtml(lastLoan.period || periodLabel)})</span>${obsHtml}`;
      }
      const obsBtn = lastLoan
        ? ` <button type="button" class="btn btn-outline btn-sm" onclick="openObservationModal('${escapeHtml(lastLoan.id)}')" title="Adicionar observação">📝 Obs.</button>`
        : '';
      actionsHtml = `<button type="button" class="btn btn-primary btn-sm" onclick="assignEquipmentToRow(${idx}, '${encodeJsArg(st.name)}', '${encodeJsArg(st.ra || '')}', ${callNum})">📤 Retirar</button>${obsBtn}`;
    }

    return `
      <tr>
        <td><strong>${escapeHtml(callNum)}</strong></td>
        <td><strong>${escapeHtml(st.name)}</strong></td>
        <td>${escapeHtml(st.ra || '-')}${st.dg ? '-' + escapeHtml(st.dg) : ''}</td>
        <td>${brandModelCell}</td>
        <td class="no-print">${freeEqSelect}</td>
        <td>${statusBadge}</td>
        <td class="no-print" style="white-space:nowrap;">${actionsHtml}</td>
      </tr>`;
  }).join('');
}

function assignEquipmentToRow(rowIdx, encodedName, encodedRa, callNum) {
  if (isProfessorWithoutClasses()) {
    notify('Seu perfil não possui turmas vinculadas. Procure a Gestão / Apoio Tech.', 'error');
    return;
  }
  const sel = document.getElementById(`rowEqSel_${rowIdx}`);
  const equipId = sel ? sel.value : '';
  if (!equipId) {
    notify('Selecione um equipamento livre na linha do aluno.', 'warning');
    return;
  }
  const obsText = (document.getElementById('quickObsInput')?.value || '').trim();
  const studentName = decodeURIComponent(encodedName);
  const studentRa = decodeURIComponent(encodedRa);
  if (createLoanRecord(equipId, { name: studentName, ra: studentRa, callNum }, obsText)) {
    const obsInp = document.getElementById('quickObsInput');
    if (obsInp) obsInp.value = '';
  }
}

function createLoanRecord(equipId, studentObj, initialNote = '', customPeriod = null) {
  if (isProfessorWithoutClasses()) {
    notify('Seu perfil não possui turmas vinculadas. Procure a Gestão / Apoio Tech.', 'error');
    return false;
  }
  const s = getSchool();
  const clsId = document.getElementById('clsSelect')?.value || '';
  const authorizedClasses = getAuthorizedClassesForCurrentUser();
  const clsObj = authorizedClasses.find(c => c.id === clsId);
  const dateVal = document.getElementById('clsDate')?.value || getTodayIsoDate();
  const periodVal = customPeriod || getSelectedLessonsLabel();
  const isProfRole = isCurrentUserTeacherProfile();
  const teacherVal = isProfRole
    ? (appState.currentUser?.name || appState.currentUser?.email || 'Docente')
    : (document.getElementById('clsTeacherSelect')?.value || appState.currentUser?.name || 'Docente');

  if (!clsObj) {
    notify('Selecione uma turma autorizada antes de registrar a retirada.', 'warning');
    return false;
  }

  const eq = (s.equipments || []).find(e =>
    String(e.id).toLowerCase() === String(equipId).trim().toLowerCase() ||
    (e.serial && e.serial !== '-' && String(e.serial).toLowerCase() === String(equipId).trim().toLowerCase())
  );
  if (!eq) {
    notify(`Equipamento "${equipId}" não encontrado no inventário.`, 'error');
    return false;
  }
  if (eq.status !== 'disponivel' || isEquipmentCurrentlyInUse(eq.id)) {
    notify(`Equipamento ${eq.id} não está disponível (status atual: ${eq.status}).`, 'warning');
    return false;
  }
  if (isProfRole && !isEquipmentUnderCurrentTeacherCustody(eq)) {
    const custodyReason = eq.assignedTeacherName
      ? `está sob custódia de ${eq.assignedTeacherName}`
      : 'não está sob sua custódia';
    notify(`Equipamento ${eq.id} ${custodyReason}. Para vinculá-lo, solicite à Gestão / Apoio Tech a transferência para sua custódia.`, 'error');
    return false;
  }

  const existingActive = getStudentActiveLoan(studentObj);
  if (existingActive) {
    notify(`Não é permitido associar 2 equipamentos ao mesmo tempo! ${studentObj.name} já está com ${existingActive.equipId}. Desvincule ou use "🔄 Substituir".`, 'error');
    return false;
  }

  eq.status = 'em_uso';
  const loan = {
    id: 'loan_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
    timestamp: new Date().toISOString(),
    date: dateVal,
    period: periodVal,
    classId: clsObj.id,
    className: `${clsObj.name}${clsObj.period ? ' (' + clsObj.period + ')' : ''}`,
    teacherName: teacherVal,
    studentKey: String(studentObj.ra || studentObj.name),
    studentName: studentObj.name,
    studentRa: studentObj.ra || '',
    callNum: studentObj.callNum || '',
    equipId: eq.id,
    equipNum: eq.num,
    equipBrand: eq.brand,
    status: 'em_uso',
    returnedAt: null,
    incidentNote: String(initialNote || '').trim()
  };

  s.loans.unshift(loan);
  appendAuditLog('RETIRADA', eq.id, studentObj.name, `${loan.className} • ${periodVal}`, `Prof: ${teacherVal}${loan.incidentNote ? ' | Obs: ' + loan.incidentNote : ''}`);
  saveStateLocalOnly();
  syncLoanAndEquipToSb(s, loan, eq);
  renderClassroom();
  notify(`${eq.id} entregue a ${studentObj.name} (${periodVal}).`, 'success');
  return true;
}

function returnLoanById(loanId) {
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === loanId);
  if (!loan) return;
  loan.status = 'devolvido';
  loan.returnedAt = new Date().toISOString();

  const eq = (s.equipments || []).find(e => e.id === loan.equipId);
  if (eq && eq.status === 'em_uso') {
    eq.status = 'disponivel';
  }

  appendAuditLog('DEVOLUÇÃO', loan.equipId, loan.studentName, `${loan.className} • ${loan.period}`, loan.incidentNote || 'Devolvido OK');
  saveStateLocalOnly();
  syncLoanAndEquipToSb(s, loan, eq);
  renderClassroom();
  notify(`Equipamento ${loan.equipId} devolvido por ${loan.studentName}.`, 'success');
}

function returnAllPending() {
  if (isProfessorWithoutClasses()) {
    notify('Seu perfil não possui turmas vinculadas. Procure a Gestão / Apoio Tech.', 'error');
    return;
  }
  const s = getSchool();
  const clsId = document.getElementById('clsSelect')?.value || '';
  const dateVal = document.getElementById('clsDate')?.value || getTodayIsoDate();

  const pending = (s.loans || []).filter(l =>
    l.status === 'em_uso' && l.classId === clsId && l.date === dateVal
  );
  if (!pending.length) {
    notify('Não há equipamentos pendentes de devolução nesta turma/data.', 'info');
    return;
  }

  pending.forEach(loan => {
    loan.status = 'devolvido';
    loan.returnedAt = new Date().toISOString();
    const eq = (s.equipments || []).find(e => e.id === loan.equipId);
    if (eq && eq.status === 'em_uso') eq.status = 'disponivel';
    appendAuditLog('DEVOLUÇÃO_LOTE', loan.equipId, loan.studentName, `${loan.className} • ${loan.period}`, 'Devolução em lote');
    syncLoanAndEquipToSb(s, loan, eq);
  });

  saveStateLocalOnly();
  renderClassroom();
  notify(`${pending.length} devolução(ões) registrada(s)!`, 'success');
}

function openReplaceEquipModal(loanId) {
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === loanId && l.status === 'em_uso');
  if (!loan) return;

  const isProfRole = isCurrentUserTeacherProfile();
  const availableEqs = getScopedClassroomEquipmentsForCurrentUser().filter(e =>
    e.id !== loan.equipId && e.status === 'disponivel' && !isEquipmentCurrentlyInUse(e.id)
  );
  if (!availableEqs.length) {
    notify(
      isProfRole
        ? 'Não há outro equipamento livre sob sua custódia para fazer a substituição.'
        : 'Não há equipamentos disponíveis no momento para fazer a substituição.',
      'warning'
    );
    return;
  }

  replaceContext = { loanId };
  const titleEl = document.getElementById('replaceModalTitle');
  const descEl = document.getElementById('replaceModalDesc');
  const reasonInp = document.getElementById('replaceReasonInput');
  const statusSel = document.getElementById('replaceOldStatusSelect');
  const newEqSel = document.getElementById('replaceNewEquipSelect');

  if (titleEl) titleEl.textContent = `🔄 Substituir ${loan.equipId}`;
  if (descEl) descEl.textContent = `Aluno: ${loan.studentName} | Turma: ${loan.className} | Aulas: ${loan.period}`;
  if (reasonInp) reasonInp.value = '';
  if (statusSel) statusSel.value = 'danificado';
  if (newEqSel) {
    newEqSel.innerHTML = '<option value="">-- Selecione o novo equipamento disponível --</option>' +
      availableEqs.map(e => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.brand)} — ${escapeHtml(e.id)} (Nº ${escapeHtml(e.num)})</option>`).join('');
  }

  const m = document.getElementById('replaceEquipModal');
  if (m) m.classList.remove('hidden');
}

function confirmReplaceEquipment() {
  if (!replaceContext?.loanId) return;
  const oldStatus = document.getElementById('replaceOldStatusSelect')?.value || 'danificado';
  const reason = (document.getElementById('replaceReasonInput')?.value || '').trim();
  const newEquipId = document.getElementById('replaceNewEquipSelect')?.value || '';

  if (!reason) {
    notify('Informe o motivo / observação da substituição.', 'warning');
    return;
  }
  if (!newEquipId) {
    notify('Selecione o novo equipamento disponível.', 'warning');
    return;
  }

  const s = getSchool();
  const oldLoan = (s.loans || []).find(l => l.id === replaceContext.loanId && l.status === 'em_uso');
  const newEq = (s.equipments || []).find(e => e.id === newEquipId);
  const isProfRole = isCurrentUserTeacherProfile();
  if (!oldLoan || !newEq || newEq.status !== 'disponivel' || isEquipmentCurrentlyInUse(newEq.id)) {
    notify('O equipamento substituto selecionado não está mais disponível.', 'error');
    return;
  }
  if (isProfRole && !isEquipmentUnderCurrentTeacherCustody(newEq)) {
    notify(`Equipamento ${newEq.id} não está sob sua custódia para substituição.`, 'error');
    return;
  }

  // 1. Desvincula primeiro o equipamento atual
  oldLoan.status = 'devolvido';
  oldLoan.returnedAt = new Date().toISOString();
  const replaceTag = `Substituído por ${newEq.id} (${reason})`;
  oldLoan.incidentNote = oldLoan.incidentNote ? `${oldLoan.incidentNote} | ${replaceTag}` : replaceTag;

  const oldEq = (s.equipments || []).find(e => e.id === oldLoan.equipId);
  if (oldEq) {
    oldEq.status = oldStatus;
    oldEq.note = oldStatus === 'disponivel' ? '' : `${reason} (${oldLoan.studentName})`;
  }
  appendAuditLog('SUBSTITUIÇÃO_SAÍDA', oldLoan.equipId, oldLoan.studentName, `${oldLoan.className} • ${oldLoan.period}`, `${replaceTag} [Status: ${oldStatus}]`);
  syncLoanAndEquipToSb(s, oldLoan, oldEq);

  // 2. Vincula o novo equipamento ao mesmo aluno na mesma aula
  newEq.status = 'em_uso';
  const newLoan = {
    id: 'loan_' + (Date.now() + 1) + '_' + Math.floor(Math.random() * 10000),
    timestamp: new Date().toISOString(),
    date: oldLoan.date,
    period: oldLoan.period || getSelectedLessonsLabel(),
    classId: oldLoan.classId,
    className: oldLoan.className,
    teacherName: oldLoan.teacherName,
    studentKey: oldLoan.studentKey,
    studentName: oldLoan.studentName,
    studentRa: oldLoan.studentRa || '',
    callNum: oldLoan.callNum || '',
    equipId: newEq.id,
    equipNum: newEq.num,
    equipBrand: newEq.brand,
    status: 'em_uso',
    returnedAt: null,
    incidentNote: `Substituto do ${oldLoan.equipId}`
  };
  s.loans.unshift(newLoan);
  appendAuditLog('SUBSTITUIÇÃO_ENTRADA', newEq.id, newLoan.studentName, `${newLoan.className} • ${newLoan.period}`, `Em substituição ao ${oldLoan.equipId}`);
  syncLoanAndEquipToSb(s, newLoan, newEq);

  replaceContext = null;
  if (typeof closeModal === 'function') closeModal('replaceEquipModal');
  saveStateLocalOnly();
  renderClassroom();
  notify(`Equipamento ${oldLoan.equipId} desvinculado (${oldStatus}) e substituído por ${newEq.id}!`, 'success');
}

function openObservationModal(loanId) {
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === loanId);
  if (!loan) return;
  obsContext = { loanId };
  const titleEl = document.getElementById('obsModalTitle');
  const descEl = document.getElementById('obsModalDesc');
  const inp = document.getElementById('obsNoteInput');
  if (titleEl) titleEl.textContent = `📝 Observação — ${loan.studentName}`;
  if (descEl) descEl.textContent = `Equipamento: ${loan.equipId} | Turma: ${loan.className} | Aulas: ${loan.period}`;
  if (inp) inp.value = loan.incidentNote || '';
  const m = document.getElementById('obsModal');
  if (m) m.classList.remove('hidden');
}

function confirmObservationModal() {
  if (!obsContext?.loanId) return;
  const note = (document.getElementById('obsNoteInput')?.value || '').trim();
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === obsContext.loanId);
  if (loan) {
    loan.incidentNote = note;
    appendAuditLog('OBSERVAÇÃO', loan.equipId, loan.studentName, `${loan.className} • ${loan.period}`, note || '(Observação limpa)');
    saveStateLocalOnly();
    syncLoanAndEquipToSb(s, loan, null);
  }
  obsContext = null;
  if (typeof closeModal === 'function') closeModal('obsModal');
  renderClassroom();
  notify('Observação da aula salva com sucesso!', 'success');
}

function openLoanIncident(loanId) {
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === loanId);
  if (!loan) return;
  incidentContext = { loanId };
  const titleEl = document.getElementById('incidentModalTitle');
  const descEl = document.getElementById('incidentModalDesc');
  const noteInp = document.getElementById('incidentNoteInput');
  const stSel = document.getElementById('incidentStatusSelect');
  if (titleEl) titleEl.textContent = `Ocorrência / Avaria — ${loan.equipId}`;
  if (descEl) descEl.textContent = `Aluno: ${loan.studentName} | Turma: ${loan.className} | Aulas: ${loan.period}`;
  if (noteInp) noteInp.value = loan.incidentNote || '';
  if (stSel) stSel.value = 'danificado';
  const m = document.getElementById('incidentModal');
  if (m) m.classList.remove('hidden');
}

function confirmIncidentModal() {
  if (!incidentContext?.loanId) return;
  const note = (document.getElementById('incidentNoteInput')?.value || '').trim();
  const newStatus = document.getElementById('incidentStatusSelect')?.value || 'danificado';
  if (!note) {
    notify('Descreva a ocorrência antes de confirmar.', 'warning');
    return;
  }
  const s = getSchool();
  const loan = (s.loans || []).find(l => l.id === incidentContext.loanId);
  let eq = null;
  if (loan) {
    loan.status = 'devolvido';
    loan.returnedAt = new Date().toISOString();
    loan.incidentNote = note;
    eq = (s.equipments || []).find(e => e.id === loan.equipId);
    if (eq) {
      eq.status = newStatus;
      eq.note = `${note} (${loan.studentName})`;
    }
    appendAuditLog('OCORRÊNCIA', loan.equipId, loan.studentName, `${loan.className} • ${loan.period}`, `[${newStatus}] ${note}`);
    syncLoanAndEquipToSb(s, loan, eq);
  }
  incidentContext = null;
  if (typeof closeModal === 'function') closeModal('incidentModal');
  saveStateLocalOnly();
  renderClassroom();
  notify(`Ocorrência registrada e equipamento marcado como "${newStatus}".`, 'warning');
}

function parseScannedCode(rawText) {
  const txt = String(rawText || '').trim();
  if (!txt) return '';
  const codMatch = txt.match(/COD:([^|]+)/i);
  if (codMatch) return codMatch[1].trim();
  const raMatch = txt.match(/RA:([^|]+)/i);
  if (raMatch) return raMatch[1].trim();
  return txt;
}

function handleQuickScan() {
  if (isProfessorWithoutClasses()) {
    notify('Seu perfil não possui turmas vinculadas. Procure a Gestão / Apoio Tech.', 'error');
    return;
  }
  const eqInp = document.getElementById('quickEqCode');
  const stInp = document.getElementById('quickStudentInput');
  const obsInp = document.getElementById('quickObsInput');
  const eqRaw = parseScannedCode(eqInp?.value || '');
  const stRaw = parseScannedCode(stInp?.value || '');
  const obsText = (obsInp?.value || '').trim();

  if (!eqRaw) {
    notify('Informe ou bipe o código/série do equipamento.', 'warning');
    return;
  }

  const s = getSchool();
  const matchedEq = (s.equipments || []).find(e =>
    String(e.id).toLowerCase() === eqRaw.toLowerCase() ||
    (e.serial && e.serial !== '-' && String(e.serial).toLowerCase() === eqRaw.toLowerCase())
  );

  // Se leu um código EAN (comum ao modelo), filtra a lista da sala para confirmar o Nº exato
  if (!matchedEq) {
    const scopedEqs = getScopedClassroomEquipmentsForCurrentUser();
    const eanMatches = scopedEqs.filter(e =>
      e.ean && String(e.ean).trim().toLowerCase() === eqRaw.toLowerCase()
    );
    if (eanMatches.length) {
      classroomModelFilterEan = eqRaw;
      if (eqInp) eqInp.value = '';
      renderClassroom();
      notify(`EAN ${eqRaw} reconhecido (${eanMatches[0].brand})! Lista filtrada — selecione o Nº exato na linha do aluno.`, 'info');
      return;
    }
    const anyEanExists = (s.equipments || []).some(e =>
      e.ean && String(e.ean).trim().toLowerCase() === eqRaw.toLowerCase()
    );
    if (anyEanExists && isCurrentUserTeacherProfile()) {
      notify(`Nenhum equipamento deste modelo (EAN ${eqRaw}) está sob sua custódia.`, 'error');
      return;
    }
  }

  const resolvedEqId = matchedEq ? matchedEq.id : eqRaw;
  const activeLoan = (s.loans || []).find(l =>
    String(l.equipId).toLowerCase() === String(resolvedEqId).toLowerCase() && l.status === 'em_uso'
  );

  if (activeLoan && !stRaw) {
    returnLoanById(activeLoan.id);
    if (eqInp) eqInp.value = '';
    if (obsInp) obsInp.value = '';
    return;
  }

  if (!stRaw) {
    notify('Informe ou bipe a carteirinha, RA ou nº de chamada do aluno para registrar a retirada.', 'warning');
    return;
  }

  const clsId = document.getElementById('clsSelect')?.value || '';
  const clsObj = getAuthorizedClassesForCurrentUser().find(c => c.id === clsId);
  if (!clsObj) {
    notify('Selecione uma turma autorizada antes de bipar.', 'warning');
    return;
  }

  const students = clsObj.students || [];
  const qSt = stRaw.toLowerCase();
  const matchedStudent = students.find((st, idx) => {
    const callNum = String(st.callNum || (idx + 1));
    const raClean = String(st.ra || '').replace(/\D/g, '');
    const qDigits = qSt.replace(/\D/g, '');
    return callNum === stRaw ||
      (st.ra && String(st.ra).toLowerCase() === qSt) ||
      (qDigits && raClean && raClean === qDigits) ||
      String(st.name || '').toLowerCase().includes(qSt);
  });

  if (!matchedStudent) {
    notify(`Aluno "${stRaw}" não encontrado na turma selecionada.`, 'error');
    return;
  }

  if (createLoanRecord(resolvedEqId, matchedStudent, obsText)) {
    if (eqInp) eqInp.value = '';
    if (stInp) stInp.value = '';
    if (obsInp) obsInp.value = '';
  }
}

function onCameraCodeDetected(rawData) {
  const raw = String(rawData || '').trim();
  if (!raw) return;
  const parsed = parseScannedCode(raw);
  const statusEl = document.getElementById('qrScanStatus');
  if (statusEl) statusEl.textContent = `Lido: ${parsed}`;

  if (qrScanMode === 'student') {
    const inp = document.getElementById('quickStudentInput');
    if (inp) inp.value = parsed;
  } else if (qrScanMode === 'singleEan') {
    const inp = document.getElementById('singleEqEan');
    if (inp) inp.value = raw;
    if (typeof onEanInputAutoFill === 'function') onEanInputAutoFill('single');
  } else if (qrScanMode === 'batchEan') {
    const inp = document.getElementById('eqEan');
    if (inp) inp.value = raw;
    if (typeof onEanInputAutoFill === 'function') onEanInputAutoFill('batch');
  } else if (qrScanMode === 'custodyTeacher') {
    const inp = document.getElementById('custodyEqScanInput');
    if (inp) inp.value = parsed;
    stopQrCamera();
    if (typeof handleCustodyQuickScan === 'function') handleCustodyQuickScan();
    return;
  } else if (qrScanMode === 'custodyStudentEquip') {
    const inp = document.getElementById('directEqScanInput');
    if (inp) inp.value = parsed;
    stopQrCamera();
    if (typeof handleDirectEquipScan === 'function') handleDirectEquipScan();
    return;
  } else {
    const inp = document.getElementById('quickEqCode');
    if (inp) inp.value = parsed;
  }

  stopQrCamera();
  notify(`Código lido: ${parsed}`, 'success');
}

async function startQrCamera(mode = 'equip') {
  qrScanMode = mode;
  const modal = document.getElementById('qrCameraModal');
  const titleEl = document.getElementById('qrCameraTitle');
  const statusEl = document.getElementById('qrScanStatus');
  const video = document.getElementById('qrVideo');
  if (!modal || !video) return;

  const titles = {
    student: '🪪 Leitor de QR — Carteirinha do Aluno',
    singleEan: '📊 Leitor de Código de Barras (EAN)',
    batchEan: '📊 Leitor de Código de Barras (EAN do Lote)',
    custodyTeacher: '🔑 Leitor QR / EAN — Kit do Professor(a)',
    custodyStudentEquip: '🎓 Leitor QR / EAN — Retirada Direta',
    equip: '📷 Leitor de QR Code / Código de Barras (EAN)'
  };
  if (titleEl) titleEl.textContent = titles[mode] || titles.equip;
  if (statusEl) statusEl.textContent = 'Iniciando câmera...';
  modal.classList.remove('hidden');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (statusEl) statusEl.textContent = 'Câmera indisponível neste navegador.';
    return;
  }

  qrBarcodeDetector = null;
  if ('BarcodeDetector' in window) {
    try {
      qrBarcodeDetector = new window.BarcodeDetector({
        formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e']
      });
    } catch (e) {
      qrBarcodeDetector = null;
    }
  }

  // Fallback ZXing para navegadores sem BarcodeDetector nativo (ex: Safari/Firefox) quando precisar ler códigos 1D/EAN
  if (!qrBarcodeDetector && typeof ZXing !== 'undefined' && ZXing.BrowserMultiFormatReader) {
    try {
      qrZxingReader = new ZXing.BrowserMultiFormatReader();
      if (statusEl) statusEl.textContent = 'Aponte a câmera para o QR Code ou Código de Barras (EAN)...';
      await qrZxingReader.decodeFromConstraints(
        { video: { facingMode: 'environment' }, audio: false },
        video,
        (result) => {
          if (result && result.getText) {
            onCameraCodeDetected(result.getText());
          }
        }
      );
      return;
    } catch (e) {
      qrZxingReader = null;
    }
  }

  try {
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    video.srcObject = qrStream;
    await video.play();
    if (statusEl) statusEl.textContent = 'Aponte a câmera para o QR Code ou Código de Barras (EAN)...';
    scanQrFrameLoop();
  } catch (e) {
    if (statusEl) statusEl.textContent = 'Permissão de câmera negada ou indisponível.';
  }
}

async function scanQrFrameLoop() {
  if (!qrStream) return;
  const video = document.getElementById('qrVideo');
  const canvas = document.getElementById('qrCanvas');
  if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
    qrScanRafId = requestAnimationFrame(scanQrFrameLoop);
    return;
  }

  if (qrBarcodeDetector) {
    try {
      const codes = await qrBarcodeDetector.detect(video);
      if (codes && codes.length && codes[0].rawValue) {
        onCameraCodeDetected(codes[0].rawValue);
        return;
      }
    } catch (e) {}
  }

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  if (typeof jsQR === 'function') {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'dontInvert' });
    if (code && code.data) {
      onCameraCodeDetected(code.data);
      return;
    }
  }

  qrScanRafId = requestAnimationFrame(scanQrFrameLoop);
}

function stopQrCamera() {
  if (qrScanRafId) {
    cancelAnimationFrame(qrScanRafId);
    qrScanRafId = null;
  }
  if (qrZxingReader) {
    try { qrZxingReader.reset(); } catch (e) {}
    qrZxingReader = null;
  }
  if (qrStream) {
    qrStream.getTracks().forEach(t => t.stop());
    qrStream = null;
  }
  const modal = document.getElementById('qrCameraModal');
  if (modal) modal.classList.add('hidden');
}

function renderLivePosse() {
  const s = getSchool();
  const brandSel = document.getElementById('liveBrandFilter');
  const classEqs = getClassroomEquipments();

  if (brandSel) {
    const cur = brandSel.value || 'ALL';
    const brands = [...new Set(classEqs.map(e => e.brand).filter(Boolean))];
    brandSel.innerHTML = '<option value="ALL">Todas as Marcas</option>' + brands.map(b => `<option value="${escapeHtml(b)}" ${b === cur ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('');
  }

  const brandF = brandSel ? brandSel.value : 'ALL';
  const activeLoans = (s.loans || []).filter(l => {
    if (l.status !== 'em_uso') return false;
    if (brandF !== 'ALL' && l.equipBrand !== brandF) return false;
    return true;
  });

  const teacherBox = document.getElementById('liveByTeacherSummary');
  if (teacherBox) {
    const counts = {};
    activeLoans.forEach(l => {
      const key = `${l.teacherName || 'Docente'} (${l.className || '-'} • ${l.period || '-'})`;
      counts[key] = (counts[key] || 0) + 1;
    });
    const entries = Object.entries(counts);
    teacherBox.innerHTML = entries.length
      ? entries.map(([k, v]) => `<div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #e2e8f0; font-size:0.84rem;"><span>${escapeHtml(k)}</span><strong>${v} em uso</strong></div>`).join('')
      : '<p style="color:var(--muted); font-size:0.84rem; margin:0;">Nenhum equipamento em uso no momento.</p>';
  }

  const availBox = document.getElementById('liveAvailabilitySummary');
  if (availBox) {
    const filteredEqs = classEqs.filter(e => brandF === 'ALL' || e.brand === brandF);
    const byBrand = {};
    filteredEqs.forEach(e => {
      const b = e.brand || 'Equipamento';
      if (!byBrand[b]) byBrand[b] = { total: 0, free: 0, maint: 0, damaged: 0 };
      byBrand[b].total++;
      if (e.status === 'disponivel' && !isEquipmentCurrentlyInUse(e.id)) byBrand[b].free++;
      else if (e.status === 'manutencao') byBrand[b].maint++;
      else if (e.status === 'danificado') byBrand[b].damaged++;
    });
    const rows = Object.entries(byBrand);
    availBox.innerHTML = rows.length
      ? rows.map(([b, st]) => `<div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #e2e8f0; font-size:0.84rem;"><span>${escapeHtml(b)}</span><strong>${st.free}/${st.total} livres${st.maint ? ` • ${st.maint} manut.` : ''}${st.damaged ? ` • ${st.damaged} danif.` : ''}</strong></div>`).join('')
      : '<p style="color:var(--muted); font-size:0.84rem; margin:0;">Sem equipamentos de sala cadastrados.</p>';
  }

  const tbody = document.getElementById('livePosseTbody');
  if (!tbody) return;
  tbody.innerHTML = activeLoans.map(l => `
    <tr>
      <td>${escapeHtml(l.equipBrand || '-')}</td>
      <td>${escapeHtml(l.equipNum || '-')}</td>
      <td><strong>${escapeHtml(l.equipId)}</strong></td>
      <td>${escapeHtml(l.teacherName || '-')}</td>
      <td>${escapeHtml(l.className || '-')}</td>
      <td>${escapeHtml(l.period || '-')}</td>
      <td>${escapeHtml(l.date || '-')}</td>
      <td><strong>${escapeHtml(l.studentName || '-')}</strong></td>
      <td><span class="badge b-amber">🟡 Em Uso</span></td>
    </tr>`).join('') || '<tr><td colspan="9" style="text-align:center; color:var(--muted);">Nenhum equipamento em posse no momento.</td></tr>';
}

function initReportsTab() {
  const s = getSchool();
  const picker = document.getElementById('repMonthPicker');
  if (picker && !picker.value) {
    picker.value = getCurrentMonthYm();
  }

  const clsSel = document.getElementById('repClassFilter');
  if (clsSel) {
    const cur = clsSel.value || 'ALL';
    clsSel.innerHTML = '<option value="ALL">Todas</option>' + (s.classes || []).map(c => `<option value="${escapeHtml(c.id)}" ${c.id === cur ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('');
  }

  const tchSel = document.getElementById('repTeacherFilter');
  if (tchSel) {
    const cur = tchSel.value || 'ALL';
    const teachers = [...new Set((s.loans || []).map(l => l.teacherName).filter(Boolean))];
    tchSel.innerHTML = '<option value="ALL">Todos</option>' + teachers.map(t => `<option value="${escapeHtml(t)}" ${t === cur ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('');
  }

  const brdSel = document.getElementById('repBrandFilter');
  if (brdSel) {
    const cur = brdSel.value || 'ALL';
    const brands = [...new Set((s.loans || []).map(l => l.equipBrand).filter(Boolean))];
    brdSel.innerHTML = '<option value="ALL">Todas</option>' + brands.map(b => `<option value="${escapeHtml(b)}" ${b === cur ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('');
  }

  monthlyReportPage = 1;
  renderReports();
}

function onMonthPickerChange() {
  monthlyReportPage = 1;
  renderReports();
}

function getFilteredMonthlyLoans() {
  const s = getSchool();
  const ym = document.getElementById('repMonthPicker')?.value || getCurrentMonthYm();
  const clsF = document.getElementById('repClassFilter')?.value || 'ALL';
  const tchF = document.getElementById('repTeacherFilter')?.value || 'ALL';
  const brdF = document.getElementById('repBrandFilter')?.value || 'ALL';

  return (s.loans || []).filter(l => {
    const loanYm = String(l.date || l.timestamp || '').slice(0, 7);
    if (ym && loanYm !== ym) return false;
    if (clsF !== 'ALL' && l.classId !== clsF) return false;
    if (tchF !== 'ALL' && l.teacherName !== tchF) return false;
    if (brdF !== 'ALL' && l.equipBrand !== brdF) return false;
    return true;
  });
}

function renderBars(containerId, countMap) {
  const box = document.getElementById(containerId);
  if (!box) return;
  const entries = Object.entries(countMap).sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    box.innerHTML = '<p style="color:var(--muted); font-size:0.84rem;">Sem registros no período selecionado.</p>';
    return;
  }
  const maxVal = Math.max(...entries.map(e => e[1]), 1);
  box.innerHTML = entries.slice(0, 8).map(([label, val]) => {
    const pct = Math.round((val / maxVal) * 100);
    return `
      <div class="bar-row">
        <div class="bar-head"><span>${escapeHtml(label)}</span><span>${val}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
      </div>`;
  }).join('');
}

function renderReports() {
  const s = getSchool();
  const ym = document.getElementById('repMonthPicker')?.value || getCurrentMonthYm();
  const loans = getFilteredMonthlyLoans();

  const retBadge = document.getElementById('retentionStatsBadge');
  if (retBadge) retBadge.textContent = `${(s.loans || []).length} empréstimos • ${(s.logs || []).length} logs ativos`;

  const brandCounts = {};
  const teacherCounts = {};
  const sessionsSet = new Set();
  let okCount = 0;

  loans.forEach(l => {
    if (l.equipBrand) brandCounts[l.equipBrand] = (brandCounts[l.equipBrand] || 0) + 1;
    if (l.teacherName) teacherCounts[l.teacherName] = (teacherCounts[l.teacherName] || 0) + 1;
    sessionsSet.add(`${l.date || ''}|${l.period || ''}|${l.classId || ''}`);
    if (l.status === 'devolvido' && !l.incidentNote) okCount++;
  });

  const topBrand = Object.entries(brandCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
  const okRate = loans.length ? `${Math.round((okCount / loans.length) * 100)}%` : '100%';

  const setKpi = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setKpi('repTotalLoans', loans.length);
  setKpi('repTopBrand', topBrand);
  setKpi('repOkRate', okRate);
  setKpi('repTotalSessions', sessionsSet.size);

  renderBars('chartBrands', brandCounts);
  renderBars('chartTeachers', teacherCounts);

  const titleEl = document.getElementById('monthlyPdfSchoolTitle');
  const subEl = document.getElementById('monthlyPdfSubtitle');
  if (titleEl) titleEl.textContent = `${s.name} • CIE ${s.cie || '-'}`;
  if (subEl) subEl.textContent = `Relatório Mensal (${ym}) — ${loans.length} registro(s) de utilização`;

  const grouped = {};
  loans.forEach(l => {
    const key = `${l.date || '-'} • ${l.period || '-'} • ${l.className || '-'} • Prof. ${l.teacherName || '-'}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(l);
  });

  const groupEntries = Object.entries(grouped);
  const totalPages = Math.max(1, Math.ceil(groupEntries.length / MONTHLY_REPORT_PAGE_SIZE));
  if (monthlyReportPage > totalPages) monthlyReportPage = totalPages;

  const start = (monthlyReportPage - 1) * MONTHLY_REPORT_PAGE_SIZE;
  const pageItems = groupEntries.slice(start, start + MONTHLY_REPORT_PAGE_SIZE);

  const container = document.getElementById('monthlyGroupedContainer');
  if (container) {
    container.innerHTML = pageItems.length
      ? pageItems.map(([head, items]) => {
          const byStudent = {};
          items.forEach(it => {
            const sk = `${it.studentRa || ''}|${it.studentName || '-'}`;
            if (!byStudent[sk]) {
              byStudent[sk] = {
                studentName: it.studentName || '-',
                studentRa: it.studentRa || '-',
                records: []
              };
            }
            byStudent[sk].records.push(it);
          });

          const studentRows = Object.values(byStudent).map(st => {
            const ordered = [...st.records].reverse();
            const equipsHtml = ordered.map((it, idx) => {
              const prefix = ordered.length > 1 ? `${idx + 1}º: ` : '';
              return `<div><strong>${prefix}${escapeHtml(it.equipId)}</strong> <small>(${escapeHtml(it.equipBrand || '-')})</small></div>`;
            }).join('');
            const statusHtml = ordered.map(it =>
              `<div>${it.status === 'devolvido' ? 'Devolvido' : 'Em Uso'}</div>`
            ).join('');
            const obsList = ordered.map(it => it.incidentNote).filter(Boolean);
            const obsHtml = obsList.length
              ? obsList.map(o => `<div>${escapeHtml(o)}</div>`).join('')
              : '-';

            return `
              <tr>
                <td><strong>${escapeHtml(st.studentName)}</strong></td>
                <td>${escapeHtml(st.studentRa)}</td>
                <td>${equipsHtml}</td>
                <td>${statusHtml}</td>
                <td>${obsHtml}</td>
              </tr>`;
          }).join('');

          return `
            <div class="monthly-group-block">
              <div class="monthly-group-head"><span>${escapeHtml(head)}</span><span>${Object.keys(byStudent).length} aluno(s) • ${items.length} equipamento(s)</span></div>
              <div class="table-wrap">
                <table class="monthly-group-table">
                  <thead><tr><th>Aluno</th><th>RA</th><th>Equipamento(s) Utilizado(s) na Aula</th><th>Status</th><th>Observação / Intercorrência</th></tr></thead>
                  <tbody>${studentRows}</tbody>
                </table>
              </div>
            </div>`;
        }).join('')
      : '<p style="color:var(--muted); font-size:0.86rem;">Nenhuma utilização registrada para o mês/filtros selecionados.</p>';
  }

  const pagBar = document.getElementById('monthlyPaginationBar');
  if (pagBar) {
    pagBar.innerHTML = `
      <span style="font-size:0.82rem; color:var(--muted);">Página ${monthlyReportPage} de ${totalPages}</span>
      <div style="display:flex; gap:6px;">
        <button type="button" class="btn btn-outline btn-sm" ${monthlyReportPage <= 1 ? 'disabled' : ''} onclick="monthlyReportPage--; renderReports();">Anterior</button>
        <button type="button" class="btn btn-outline btn-sm" ${monthlyReportPage >= totalPages ? 'disabled' : ''} onclick="monthlyReportPage++; renderReports();">Próxima</button>
      </div>`;
  }
}

function generateMonthlyPdfBackup() {
  document.body.classList.add('print-monthly-pdf');
  window.print();
  setTimeout(() => {
    document.body.classList.remove('print-monthly-pdf');
  }, 400);
}

function exportMonthlyCSV() {
  const s = getSchool();
  const ym = document.getElementById('repMonthPicker')?.value || getCurrentMonthYm();
  const loans = getFilteredMonthlyLoans();
  const header = 'Data;Aulas;Turma;Professor;Aluno;RA;Equipamento;Marca;Status;Observacao_Intercorrencia\n';
  const rows = loans.map(l =>
    [l.date, l.period, l.className, l.teacherName, l.studentName, l.studentRa, l.equipId, l.equipBrand, l.status, (l.incidentNote || '').replace(/;/g, ',')]
      .map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')
  ).join('\n');
  if (typeof triggerDownload === 'function') {
    triggerDownload(header + rows, `relatorio_${s.cie || 'escola'}_${ym}.csv`, 'text/csv;charset=utf-8;');
  }
}

function renderLogs() {
  const tbody = document.getElementById('logsTbody');
  if (!tbody) return;
  const s = getSchool();
  const q = (document.getElementById('logSearchInput')?.value || '').trim().toLowerCase();

  const logs = (s.logs || []).filter(l => {
    if (!q) return true;
    return `${l.action} ${l.equipId} ${l.studentName} ${l.classLabel} ${l.actor} ${l.details}`.toLowerCase().includes(q);
  });

  tbody.innerHTML = logs.map(l => {
    const dt = l.timestamp ? new Date(l.timestamp).toLocaleString('pt-BR') : '-';
    return `
      <tr>
        <td>${escapeHtml(dt)}</td>
        <td><span class="badge b-gray">${escapeHtml(l.action || '-')}</span></td>
        <td><strong>${escapeHtml(l.equipId || '-')}</strong></td>
        <td>${escapeHtml(l.studentName || '-')}</td>
        <td>${escapeHtml(l.classLabel || '-')}</td>
        <td>${escapeHtml(l.actor || '-')}</td>
        <td>${escapeHtml(l.details || '-')}</td>
      </tr>`;
  }).join('') || '<tr><td colspan="7" style="text-align:center; color:var(--muted);">Nenhum registro de auditoria encontrado.</td></tr>';
}

function exportLogsCSV() {
  const s = getSchool();
  const header = 'Data_Hora;Acao;Equipamento;Aluno;Turma_Aula;Responsavel;Detalhes\n';
  const rows = (s.logs || []).map(l =>
    [l.timestamp ? new Date(l.timestamp).toLocaleString('pt-BR') : '', l.action, l.equipId, l.studentName, l.classLabel, l.actor, (l.details || '').replace(/;/g, ',')]
      .map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')
  ).join('\n');
  if (typeof triggerDownload === 'function') {
    triggerDownload(header + rows, `auditoria_${s.cie || 'escola'}.csv`, 'text/csv;charset=utf-8;');
  }
}

function printSimpleView() {
  window.print();
}
