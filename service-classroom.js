let qrStream = null;
let qrScanTimer = null;
let qrScanMode = 'equip';
let monthlyPage = 1;
const MONTHLY_PAGE_SIZE = 30;

function getAccessibleClassesForUser(school, user) {
  const classes = school.classes || [];
  if (!user || user.role !== 'professor') return classes;
  const allowed = Array.isArray(user.allowedClassIds) ? user.allowedClassIds : [];
  if (!allowed.length) return classes;
  return classes.filter(c => allowed.includes(c.id));
}

function formatClassOptionLabel(cls) {
  const period = cls.period ? ` (${cls.period})` : '';
  return `${cls.name}${period} (${(cls.students || []).length} alunos)`;
}

function populateClassSelect() {
  const school = getSchool();
  const sel = document.getElementById('clsSelect');
  if (!sel) return;
  const visibleClasses = getAccessibleClassesForUser(school, state.currentUser);
  sel.innerHTML = visibleClasses.length
    ? visibleClasses.map(c => `<option value="${c.id}">${formatClassOptionLabel(c)}</option>`).join('')
    : '<option value="">Nenhuma turma vinculada</option>';
  populateTeacherSelectForClass();
}

function onClassroomClassChange() {
  populateTeacherSelectForClass();
  renderClassroom();
}

function populateTeacherSelectForClass() {
  const school = getSchool();
  const tSel = document.getElementById('clsTeacherSelect');
  if (!tSel) return;
  const clsId = document.getElementById('clsSelect')?.value || '';
  const activeTeachers = school.users.filter(u => {
    if (!u.active || u.role !== 'professor') return false;
    if (!clsId) return true;
    const allowed = Array.isArray(u.allowedClassIds) ? u.allowedClassIds : [];
    return allowed.length === 0 || allowed.includes(clsId);
  });
  const list = activeTeachers.length ? activeTeachers : school.users.filter(u => u.active);
  tSel.innerHTML = list.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
  if (state.currentUser && list.some(u => u.id === state.currentUser.id)) {
    tSel.value = state.currentUser.id;
  }
}

function getSelectedClassroomContext() {
  const school = getSchool();
  const visibleClasses = getAccessibleClassesForUser(school, state.currentUser);
  const clsId = document.getElementById('clsSelect').value;
  const cls = visibleClasses.find(c => c.id === clsId) || visibleClasses[0] || null;
  if (cls && document.getElementById('clsSelect').value !== cls.id) {
    document.getElementById('clsSelect').value = cls.id;
  }
  const date = document.getElementById('clsDate').value || new Date().toISOString().slice(0, 10);
  const period = document.getElementById('clsPeriod').value;
  const teacherId = document.getElementById('clsTeacherSelect').value;
  const teacher = school.users.find(u => u.id === teacherId) || state.currentUser;
  return { school, cls, date, period, teacher };
}

function getClassroomEquipments(school) {
  return school.equipments.filter(e => e.classroomUse !== false);
}

function getAvailableClassroomEquipments(school, brandFilter = '') {
  const activeSet = new Set(getGlobalActiveLoans(school).map(l => l.eqCode));
  return getClassroomEquipments(school).filter(e => {
    if (activeSet.has(e.id)) return false;
    if ((e.status || 'disponivel') !== 'disponivel') return false;
    if (brandFilter && e.brand !== brandFilter) return false;
    return true;
  });
}

function renderClassroom() {
  const { school, cls, date, period, teacher } = getSelectedClassroomContext();
  const alertBox = document.getElementById('otherTeachersAlert');
  const globalActive = getGlobalActiveLoans(school);
  const activeSet = new Set(globalActive.map(l => l.eqCode));
  const classroomEquips = getClassroomEquipments(school);
  const unavailableCount = classroomEquips.filter(e => !activeSet.has(e.id) && (e.status || 'disponivel') !== 'disponivel').length;

  document.getElementById('kpiUnavailableGlobal').textContent = unavailableCount;
  const periodText = cls?.period ? ` • ${cls.period}` : '';
  document.getElementById('printSchoolTitle').textContent = `${school.name} (CIE: ${school.cie}) • ${APP_VERSION}`;
  document.getElementById('printMetaLine').textContent = `Turma: ${cls ? cls.name + periodText : '-'} | Data: ${date} | Aula: ${period} | Professor: ${teacher ? teacher.name : '-'}`;

  const otherActive = globalActive.filter(l => !(cls && l.classId === cls.id && l.date === date && l.period === period));
  if (otherActive.length > 0) {
    const byT = {};
    otherActive.forEach(l => {
      const key = `${l.teacherName} (${l.className} - ${l.period})`;
      byT[key] = (byT[key] || 0) + 1;
    });
    alertBox.classList.remove('hidden');
    alertBox.innerHTML = `<strong>📡 Equipamentos em uso em outras aulas agora (${otherActive.length}):</strong> ` +
      Object.entries(byT).map(([k, v]) => `<span class="badge b-amber" style="margin:2px;">${k}: ${v}</span>`).join(' ');
  } else {
    alertBox.classList.add('hidden');
  }

  const tbody = document.getElementById('classroomTbody');
  if (!cls) {
    document.getElementById('kpiTotalStudents').textContent = 0;
    document.getElementById('kpiInUse').textContent = 0;
    document.getElementById('kpiReturned').textContent = 0;
    tbody.innerHTML = '<tr><td colspan="7">Nenhuma turma cadastrada ou vinculada. Cadastre em Administração → Turmas & Alunos.</td></tr>';
    return;
  }

  const filterTxt = (document.getElementById('studentFilter').value || '').trim().toLowerCase();
  const brands = [...new Set(classroomEquips.map(e => e.brand))];
  const sessionLoans = school.loans.filter(l => l.classId === cls.id && l.date === date && l.period === period);

  let inUseCnt = 0, retCnt = 0;
  const studentsFiltered = cls.students.filter(st => !filterTxt || st.name.toLowerCase().includes(filterTxt) || String(st.ra).toLowerCase().includes(filterTxt));

  tbody.innerHTML = studentsFiltered.map((st, idx) => {
    const activeLoan = sessionLoans.find(l => l.studentRa === st.ra && l.status === 'em_uso');
    const returnedLoan = !activeLoan ? sessionLoans.find(l => l.studentRa === st.ra && l.status === 'devolvido') : null;
    if (activeLoan) inUseCnt++;
    if (returnedLoan) retCnt++;

    const selBrand = activeLoan ? activeLoan.brand : (brands[0] || '');
    const freeEquips = getAvailableClassroomEquipments(school, selBrand);
    const brandOptions = brands.map(b => {
      const freeInBrand = getAvailableClassroomEquipments(school, b).length;
      return `<option value="${b}" ${b === selBrand ? 'selected' : ''}>${b} (${freeInBrand} livres)</option>`;
    }).join('');
    const eqOptions = freeEquips.map(e => `<option value="${e.id}">${e.id} (Nº ${e.num})</option>`).join('');

    let statusBadge = '<span class="badge b-gray">Aguardando</span>';
    let actionsHtml = '';
    if (activeLoan) {
      statusBadge = `<span class="badge b-amber">Em Uso: ${activeLoan.eqCode}</span>`;
      actionsHtml = `
        <button type="button" class="btn btn-success btn-sm" onclick="returnLoan('${activeLoan.id}')">Devolver</button>
        <button type="button" class="btn btn-warning btn-sm" onclick="openIncidentModal('manutencao','${activeLoan.eqCode}','${activeLoan.id}')">Manut.</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="openIncidentModal('danificado','${activeLoan.eqCode}','${activeLoan.id}')">Danif.</button>
        <button type="button" class="btn btn-dark btn-sm" onclick="openIncidentModal('desaparecido','${activeLoan.eqCode}','${activeLoan.id}')">Extrav.</button>`;
    } else if (returnedLoan) {
      statusBadge = `<span class="badge b-green">Devolvido (${returnedLoan.eqCode})</span>`;
      actionsHtml = `<button type="button" class="btn btn-outline btn-sm" onclick="assignEquipment('${st.ra}')">Nova Retirada</button>`;
    } else {
      actionsHtml = `<button type="button" class="btn btn-primary btn-sm" onclick="assignEquipment('${st.ra}')">Registrar</button>`;
    }

    return `<tr>
      <td>${st.callNum || (idx + 1)}</td>
      <td><strong>${st.name}</strong></td>
      <td>${st.ra}-${st.dg || ''}</td>
      <td><select id="brand_${st.ra}" ${activeLoan ? 'disabled' : ''} onchange="onRowBrandChange('${st.ra}')">${brandOptions}</select></td>
      <td>${activeLoan ? `<strong>${activeLoan.eqCode}</strong>` : `<select id="eq_${st.ra}">${eqOptions || '<option value="">Sem saldo</option>'}</select>`}</td>
      <td>${statusBadge}</td>
      <td class="no-print" style="display:flex; gap:4px; flex-wrap:wrap;">${actionsHtml}</td>
    </tr>`;
  }).join('');

  document.getElementById('kpiTotalStudents').textContent = cls.students.length;
  document.getElementById('kpiInUse').textContent = inUseCnt;
  document.getElementById('kpiReturned').textContent = retCnt;
}

function onRowBrandChange(ra) {
  const school = getSchool();
  const brand = document.getElementById('brand_' + ra).value;
  const freeEquips = getAvailableClassroomEquipments(school, brand);
  document.getElementById('eq_' + ra).innerHTML = freeEquips.map(e => `<option value="${e.id}">${e.id} (Nº ${e.num})</option>`).join('') || '<option value="">Sem saldo</option>';
}

async function assignEquipment(ra, forcedEqId = null) {
  const { school, cls, date, period, teacher } = getSelectedClassroomContext();
  if (!cls) return;
  const student = cls.students.find(s => s.ra === ra);
  const eqId = forcedEqId || document.getElementById('eq_' + ra)?.value;
  if (!eqId) { notify('Nenhum equipamento disponível selecionado.', 'warning'); return; }

  const eq = school.equipments.find(e => e.id === eqId);
  if (!eq || eq.classroomUse === false) { notify('Equipamento não habilitado para sala de aula.', 'error'); return; }
  if (getGlobalActiveLoans(school).some(l => l.eqCode === eq.id)) { notify(`Equipamento ${eq.id} já está em uso em outra aula!`, 'error'); return; }
  if ((eq.status || 'disponivel') !== 'disponivel') { notify(`Equipamento ${eq.id} está ${STATUS_META[eq.status]?.label}.`, 'error'); return; }

  const loan = {
    id: 'ln-' + Date.now() + Math.random().toString(36).slice(2, 5),
    date, period, classId: cls.id, className: `${cls.name}${cls.period ? ' (' + cls.period + ')' : ''}`,
    teacherId: teacher ? teacher.id : '', teacherName: teacher ? teacher.name : 'Professor',
    studentRa: student.ra, studentName: student.name,
    eqCode: eq.id, eqNum: eq.num, brand: eq.brand, category: eq.category, patrimonio: eq.patrimonio,
    status: 'em_uso', obs: ''
  };
  school.loans.unshift(loan);
  eq.status = 'em_uso';
  eq.statusUpdatedAt = new Date().toLocaleString('pt-BR');
  addAuditLog('RETIRADA', eq.id, `${student.name} (RA ${student.ra})`, `${cls.name} - ${period}`, `Prof: ${loan.teacherName}`);
  saveStateLocalOnly();
  renderClassroom();
  await sbUpsert('loans', [{
    id: loan.id, school_id: school.id, loan_date: loan.date, period: loan.period, class_id: loan.classId, class_name: loan.className,
    teacher_id: loan.teacherId, teacher_name: loan.teacherName, student_ra: loan.studentRa, student_name: loan.studentName,
    eq_code: loan.eqCode, eq_num: loan.eqNum, brand: loan.brand, category: loan.category, patrimonio: loan.patrimonio, status: loan.status, obs: ''
  }]);
  await sbUpsert('equipments', [{
    id: `${school.id}_${eq.id}`, school_id: school.id, code: eq.id, num: eq.num, category: eq.category, brand: eq.brand,
    patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department, classroom_use: eq.classroomUse,
    status: 'em_uso', status_note: '', status_updated_at: eq.statusUpdatedAt
  }]);
  notify(`${eq.id} registrado para ${student.name}!`, 'success');
}

async function returnLoan(loanId) {
  const school = getSchool();
  const loan = school.loans.find(l => l.id === loanId);
  if (!loan) return;
  loan.status = 'devolvido';
  const eq = school.equipments.find(e => e.id === loan.eqCode);
  if (eq) { eq.status = 'disponivel'; eq.statusNote = ''; eq.statusUpdatedAt = new Date().toLocaleString('pt-BR'); }
  addAuditLog('DEVOLUCAO_OK', loan.eqCode, `${loan.studentName} (RA ${loan.studentRa})`, `${loan.className} - ${loan.period}`, 'Devolvido sem ocorrências');
  saveStateLocalOnly();
  renderClassroom();
  await sbUpsert('loans', [{
    id: loan.id, school_id: school.id, loan_date: loan.date, period: loan.period, class_id: loan.classId, class_name: loan.className,
    teacher_id: loan.teacherId, teacher_name: loan.teacherName, student_ra: loan.studentRa, student_name: loan.studentName,
    eq_code: loan.eqCode, eq_num: loan.eqNum, brand: loan.brand, category: loan.category, patrimonio: loan.patrimonio, status: 'devolvido', obs: loan.obs || ''
  }]);
  if (eq) {
    await sbUpsert('equipments', [{
      id: `${school.id}_${eq.id}`, school_id: school.id, code: eq.id, num: eq.num, category: eq.category, brand: eq.brand,
      patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department, classroom_use: eq.classroomUse,
      status: 'disponivel', status_note: '', status_updated_at: eq.statusUpdatedAt
    }]);
  }
  notify(`Devolução de ${loan.eqCode} confirmada!`, 'success');
}

async function returnAllPending() {
  const { school, cls, date, period } = getSelectedClassroomContext();
  if (!cls) return;
  const pendings = school.loans.filter(l => l.classId === cls.id && l.date === date && l.period === period && l.status === 'em_uso');
  for (const p of pendings) await returnLoan(p.id);
}

function openIncidentModal(newStatus, eqCode, loanId = null) {
  pendingIncident = { newStatus, eqCode, loanId };
  document.getElementById('incidentModalTitle').textContent = `Registrar: ${STATUS_META[newStatus].label} (${eqCode})`;
  document.getElementById('incidentModalDesc').textContent = 'Informe o defeito, avaria ou circunstância do desaparecimento:';
  document.getElementById('incidentNoteInput').value = '';
  document.getElementById('incidentModal').classList.remove('hidden');
}

async function confirmIncidentModal() {
  if (!pendingIncident) return;
  const note = document.getElementById('incidentNoteInput').value.trim();
  if (!note) { notify('Descreva a ocorrência.', 'warning'); return; }
  const { newStatus, eqCode, loanId } = pendingIncident;
  const school = getSchool();
  const eq = school.equipments.find(e => e.id === eqCode);
  let studentInfo = '-';
  if (loanId) {
    const loan = school.loans.find(l => l.id === loanId);
    if (loan) {
      loan.status = newStatus; loan.obs = note;
      studentInfo = `${loan.studentName} (RA ${loan.studentRa})`;
      await sbUpsert('loans', [{
        id: loan.id, school_id: school.id, loan_date: loan.date, period: loan.period, class_id: loan.classId, class_name: loan.className,
        teacher_id: loan.teacherId, teacher_name: loan.teacherName, student_ra: loan.studentRa, student_name: loan.studentName,
        eq_code: loan.eqCode, eq_num: loan.eqNum, brand: loan.brand, category: loan.category, patrimonio: loan.patrimonio, status: newStatus, obs: note
      }]);
    }
  }
  if (eq) {
    eq.status = newStatus; eq.statusNote = note; eq.statusUpdatedAt = new Date().toLocaleString('pt-BR');
    await sbUpsert('equipments', [{
      id: `${school.id}_${eq.id}`, school_id: school.id, code: eq.id, num: eq.num, category: eq.category, brand: eq.brand,
      patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department, classroom_use: eq.classroomUse,
      status: newStatus, status_note: note, status_updated_at: eq.statusUpdatedAt
    }]);
  }
  addAuditLog(newStatus.toUpperCase(), eqCode, studentInfo, document.getElementById('clsPeriod')?.value || '-', note);
  pendingIncident = null;
  closeModal('incidentModal');
  saveStateLocalOnly();
  refreshCurrentView();
  notify(`Situação de ${eqCode} atualizada para ${STATUS_META[newStatus].label}.`, 'warning');
}

function extractEqCodeFromScan(raw) {
  const txt = (raw || '').trim();
  if (!txt) return '';
  const m = txt.match(/COD:([^|]+)/i);
  if (m) return m[1].trim();
  return txt.split('|')[0].trim();
}

function extractStudentRaFromScan(raw) {
  const txt = (raw || '').trim();
  if (!txt) return '';
  const m = txt.match(/RA:([^|]+)/i);
  if (m) return m[1].trim();
  return txt.split('|')[0].trim();
}

function handleQuickScan() {
  const { school, cls, date, period } = getSelectedClassroomContext();
  if (!cls) return;
  const rawEq = document.getElementById('quickEqCode').value.trim();
  const rawStu = document.getElementById('quickStudentInput').value.trim();
  const eqCode = extractEqCodeFromScan(rawEq);
  const stuQuery = extractStudentRaFromScan(rawStu);

  if (eqCode && !stuQuery) {
    const activeLoan = school.loans.find(l => l.eqCode.toLowerCase() === eqCode.toLowerCase() && l.status === 'em_uso');
    if (activeLoan) {
      returnLoan(activeLoan.id);
      document.getElementById('quickEqCode').value = '';
      return;
    }
  }
  if (!eqCode || !stuQuery) { notify('Informe ou bipe o Equipamento e o Aluno (RA ou Nº Chamada).', 'warning'); return; }

  const eq = school.equipments.find(e =>
    e.id.toLowerCase() === eqCode.toLowerCase() ||
    String(e.serial || '').toLowerCase() === eqCode.toLowerCase() ||
    String(e.patrimonio || '').toLowerCase() === eqCode.toLowerCase()
  );
  if (!eq) { notify(`Equipamento "${eqCode}" não encontrado.`, 'error'); return; }

  const student = cls.students.find((s, i) =>
    String(s.ra).toLowerCase() === stuQuery.toLowerCase() ||
    String(s.callNum || (i + 1)) === stuQuery
  );
  if (!student) { notify(`Aluno "${stuQuery}" não encontrado na turma ${cls.name}.`, 'error'); return; }

  const existing = school.loans.find(l => l.classId === cls.id && l.date === date && l.period === period && l.studentRa === student.ra && l.eqCode === eq.id && l.status === 'em_uso');
  if (existing) returnLoan(existing.id);
  else assignEquipment(student.ra, eq.id);

  document.getElementById('quickEqCode').value = '';
  document.getElementById('quickStudentInput').value = '';
  document.getElementById('quickEqCode').focus();
}

async function startQrCamera(mode) {
  qrScanMode = mode;
  document.getElementById('qrCameraTitle').textContent = mode === 'equip' ? '📷 Escanear QR Code do Equipamento' : '🪪📷 Escanear QR Code da Carteirinha';
  document.getElementById('qrScanStatus').textContent = 'Aponte a câmera para o QR Code...';
  document.getElementById('qrCameraModal').classList.remove('hidden');
  try {
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = document.getElementById('qrVideo');
    video.srcObject = qrStream;
    qrScanTimer = setInterval(() => {
      if (video.readyState !== video.HAVE_ENOUGH_DATA) return;
      const canvas = document.getElementById('qrCanvas');
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(img.data, img.width, img.height);
      if (code && code.data) {
        if (qrScanMode === 'equip') document.getElementById('quickEqCode').value = extractEqCodeFromScan(code.data);
        else document.getElementById('quickStudentInput').value = extractStudentRaFromScan(code.data);
        notify(`QR Code lido: ${code.data}`, 'success');
        stopQrCamera();
        handleQuickScan();
      }
    }, 250);
  } catch (e) {
    document.getElementById('qrScanStatus').textContent = 'Câmera indisponível ou permissão negada.';
  }
}

function stopQrCamera() {
  if (qrScanTimer) { clearInterval(qrScanTimer); qrScanTimer = null; }
  if (qrStream) { qrStream.getTracks().forEach(t => t.stop()); qrStream = null; }
  closeModal('qrCameraModal');
}

function renderLivePosse() {
  const school = getSchool();
  const classroomEquips = getClassroomEquipments(school);
  const brands = [...new Set(classroomEquips.map(e => e.brand))];
  const bSel = document.getElementById('liveBrandFilter');
  const prevBrand = bSel.value;
  bSel.innerHTML = '<option value="ALL">Todas as Marcas / Modelos</option>' + brands.map(b => `<option value="${b}">${b}</option>`).join('');
  if (prevBrand && Array.from(bSel.options).some(o => o.value === prevBrand)) bSel.value = prevBrand;
  const brandFilter = bSel.value;

  const activeLoans = getGlobalActiveLoans(school).filter(l => brandFilter === 'ALL' || l.brand === brandFilter);
  const byTeacher = {};
  activeLoans.forEach(l => {
    const k = `${l.teacherName} (${l.className} • ${l.period})`;
    byTeacher[k] = (byTeacher[k] || 0) + 1;
  });
  document.getElementById('liveByTeacherSummary').innerHTML = Object.keys(byTeacher).length
    ? Object.entries(byTeacher).map(([k, v]) => `<div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #e2e8f0;"><span>${k}</span><span class="badge b-amber">${v} em uso</span></div>`).join('')
    : '<p style="color:var(--muted); font-size:0.85rem;">Nenhum equipamento em uso no momento.</p>';

  const targetBrands = brandFilter === 'ALL' ? brands : [brandFilter];
  document.getElementById('liveAvailabilitySummary').innerHTML = targetBrands.map(b => {
    const totalB = classroomEquips.filter(e => e.brand === b).length;
    const freeB = getAvailableClassroomEquipments(school, b).length;
    const inUseB = activeLoans.filter(l => l.brand === b).length;
    return `<div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #e2e8f0;"><strong>${b}</strong><span><span class="badge b-green">${freeB} livres</span> <span class="badge b-amber">${inUseB} em uso</span> <span class="badge b-gray">/${totalB}</span></span></div>`;
  }).join('') || '<p style="color:var(--muted); font-size:0.85rem;">Sem equipamentos de sala cadastrados.</p>';

  document.getElementById('livePosseTbody').innerHTML = activeLoans.length ? activeLoans.map(l => `<tr>
    <td>${l.brand}</td><td>${l.eqNum}</td><td><strong>${l.eqCode}</strong></td><td>${l.teacherName}</td>
    <td>${l.className}</td><td>${l.period}</td><td>${l.date}</td><td>${l.studentName} (RA ${l.studentRa})</td>
    <td><span class="badge b-amber">Em Uso</span></td>
  </tr>`).join('') : '<tr><td colspan="9">Nenhum equipamento em posse no momento.</td></tr>';
}

function getFilteredMonthlyLoans() {
  const school = getSchool();
  const month = document.getElementById('repMonthPicker').value || new Date().toISOString().slice(0, 7);
  const clsF = document.getElementById('repClassFilter').value;
  const tchF = document.getElementById('repTeacherFilter').value;
  const brdF = document.getElementById('repBrandFilter').value;
  return school.loans.filter(l => {
    if (month && !(l.date || '').startsWith(month)) return false;
    if (clsF !== 'ALL' && l.classId !== clsF) return false;
    if (tchF !== 'ALL' && l.teacherName !== tchF) return false;
    if (brdF !== 'ALL' && l.brand !== brdF) return false;
    return true;
  });
}

function onMonthPickerChange() { monthlyPage = 1; renderReports(); }

function renderReports() {
  const school = getSchool();
  const month = document.getElementById('repMonthPicker').value || new Date().toISOString().slice(0, 7);
  document.getElementById('retentionStatsBadge').textContent = `${school.loans.length} empréstimos • ${school.logs.length} logs (até 12 meses)`;

  const cSel = document.getElementById('repClassFilter');
  const prevC = cSel.value;
  cSel.innerHTML = '<option value="ALL">Todas as Turmas</option>' + school.classes.map(c => `<option value="${c.id}">${c.name}${c.period ? ' (' + c.period + ')' : ''}</option>`).join('');
  if (prevC && Array.from(cSel.options).some(o => o.value === prevC)) cSel.value = prevC;

  const tSel = document.getElementById('repTeacherFilter');
  const prevT = tSel.value;
  const teachers = [...new Set(school.loans.map(l => l.teacherName).filter(Boolean))];
  tSel.innerHTML = '<option value="ALL">Todos os Professores</option>' + teachers.map(t => `<option value="${t}">${t}</option>`).join('');
  if (prevT && Array.from(tSel.options).some(o => o.value === prevT)) tSel.value = prevT;

  const bSel = document.getElementById('repBrandFilter');
  const prevB = bSel.value;
  const brands = [...new Set(school.equipments.map(e => e.brand).filter(Boolean))];
  bSel.innerHTML = '<option value="ALL">Todas as Marcas</option>' + brands.map(b => `<option value="${b}">${b}</option>`).join('');
  if (prevB && Array.from(bSel.options).some(o => o.value === prevB)) bSel.value = prevB;

  const filtered = getFilteredMonthlyLoans();
  const brandCounts = {}, teacherCounts = {}, sessionsSet = new Set();
  let okCount = 0;

  filtered.forEach(l => {
    brandCounts[l.brand || 'Outros'] = (brandCounts[l.brand || 'Outros'] || 0) + 1;
    teacherCounts[l.teacherName || 'Não informado'] = (teacherCounts[l.teacherName || 'Não informado'] || 0) + 1;
    sessionsSet.add(`${l.date}|${l.period}|${l.className}|${l.teacherName}`);
    if (l.status === 'devolvido') okCount++;
  });

  const sortedBrands = Object.entries(brandCounts).sort((a, b) => b[1] - a[1]);
  const sortedTeachers = Object.entries(teacherCounts).sort((a, b) => b[1] - a[1]);
  document.getElementById('repTotalLoans').textContent = filtered.length;
  document.getElementById('repTopBrand').textContent = sortedBrands[0] ? `${sortedBrands[0][0]} (${sortedBrands[0][1]})` : '-';
  document.getElementById('repOkRate').textContent = filtered.length ? `${Math.round((okCount / filtered.length) * 100)}%` : '100%';
  document.getElementById('repTotalSessions').textContent = sessionsSet.size;

  const maxB = sortedBrands[0]?.[1] || 1;
  document.getElementById('chartBrands').innerHTML = sortedBrands.length ? sortedBrands.map(([k, v]) => `
    <div class="bar-row"><div class="bar-head"><span>${k}</span><span>${v}</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((v / maxB) * 100)}%"></div></div></div>
  `).join('') : '<p style="color:var(--muted);">Sem dados no período.</p>';

  const maxT = sortedTeachers[0]?.[1] || 1;
  document.getElementById('chartTeachers').innerHTML = sortedTeachers.length ? sortedTeachers.map(([k, v]) => `
    <div class="bar-row"><div class="bar-head"><span>${k}</span><span>${v}</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((v / maxT) * 100)}%; background:var(--accent);"></div></div></div>
  `).join('') : '<p style="color:var(--muted);">Sem dados no período.</p>';

  document.getElementById('monthlyPdfSchoolTitle').textContent = `${school.name} (CIE: ${school.cie}) • ${APP_VERSION}`;
  document.getElementById('monthlyPdfSubtitle').textContent = `Backup Mensal de Utilização — Competência: ${month} • Emitido em: ${new Date().toLocaleString('pt-BR')}`;

  const groupedMap = new Map();
  filtered.forEach(l => {
    const key = `${l.date || '-'}||${l.period || '-'}||${l.className || '-'}||${l.teacherName || '-'}`;
    if (!groupedMap.has(key)) groupedMap.set(key, []);
    groupedMap.get(key).push(l);
  });

  const groupsArr = Array.from(groupedMap.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  const totalPages = Math.max(1, Math.ceil(groupsArr.length / MONTHLY_PAGE_SIZE));
  if (monthlyPage > totalPages) monthlyPage = totalPages;
  const pageGroups = groupsArr.slice((monthlyPage - 1) * MONTHLY_PAGE_SIZE, monthlyPage * MONTHLY_PAGE_SIZE);

  document.getElementById('monthlyGroupedContainer').innerHTML = pageGroups.length ? pageGroups.map(([key, items]) => {
    const [gDate, gPeriod, gClass, gTeacher] = key.split('||');
    return `
      <div class="monthly-group-block">
        <div class="monthly-group-head">
          <span>📅 Data: ${gDate}  |  🕒 Aula: ${gPeriod}  |  🎓 Turma: ${gClass}</span>
          <span>👨‍🏫 Professor(a): ${gTeacher} (${items.length} registro(s))</span>
        </div>
        <div class="table-wrap">
          <table class="monthly-group-table">
            <thead><tr><th>Nº</th><th>Aluno (RA)</th><th>Equipamento</th><th>Marca / Modelo</th><th>Situação</th><th>Observação</th></tr></thead>
            <tbody>
              ${items.map((it, idx) => `<tr>
                <td>${idx + 1}</td>
                <td><strong>${it.studentName}</strong> (RA ${it.studentRa})</td>
                <td><strong>${it.eqCode}</strong></td>
                <td>${it.brand || '-'}</td>
                <td>${STATUS_META[it.status]?.label || it.status}</td>
                <td>${it.obs || '-'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }).join('') : '<p style="color:var(--muted);">Nenhum registro de utilização encontrado para os filtros selecionados.</p>';

  document.getElementById('monthlyPaginationBar').innerHTML = `
    <span style="font-size:0.82rem; color:var(--muted);">Página ${monthlyPage} de ${totalPages} (${groupsArr.length} aula(s)/turma(s))</span>
    <div style="display:flex; gap:6px;">
      <button type="button" class="btn btn-outline btn-sm" ${monthlyPage <= 1 ? 'disabled' : ''} onclick="monthlyPage--; renderReports();">◀ Anterior</button>
      <button type="button" class="btn btn-outline btn-sm" ${monthlyPage >= totalPages ? 'disabled' : ''} onclick="monthlyPage++; renderReports();">Próxima ▶</button>
    </div>`;
}

function generateMonthlyPdfBackup() {
  renderReports();
  document.body.classList.add('print-monthly-pdf');
  window.print();
  setTimeout(() => document.body.classList.remove('print-monthly-pdf'), 800);
}

function exportMonthlyCSV() {
  const month = document.getElementById('repMonthPicker').value || 'mes';
  const rows = getFilteredMonthlyLoans().map(l => [l.date, l.period, l.className, l.teacherName, l.studentName, l.studentRa, l.eqCode, l.brand, l.status, l.obs || '']);
  downloadCSV(`relatorio_utilizacao_${month}_${APP_VERSION}.csv`, ['Data', 'Aula', 'Turma', 'Professor', 'Aluno', 'RA', 'Equipamento', 'Marca', 'Situacao', 'Observacao'], rows);
}

function renderLogs() {
  const q = (document.getElementById('logSearchInput').value || '').trim().toLowerCase();
  const logs = getSchool().logs.filter(l => !q || JSON.stringify(l).toLowerCase().includes(q)).slice(0, 400);
  document.getElementById('logsTbody').innerHTML = logs.map(l => `<tr>
    <td>${l.timestamp}</td><td><span class="badge b-gray">${l.action}</span></td><td><strong>${l.eqCode}</strong></td>
    <td>${l.studentInfo}</td><td>${l.classPeriod}</td><td>${l.actorName}</td><td>${l.details}</td>
  </tr>`).join('') || '<tr><td colspan="7">Nenhum registro de auditoria.</td></tr>';
}

function exportLogsCSV() {
  const rows = getSchool().logs.map(l => [l.timestamp, l.action, l.eqCode, l.studentInfo, l.classPeriod, l.actorName, l.actorEmail, l.details]);
  downloadCSV(`auditoria_12_meses_${APP_VERSION}.csv`, ['DataHora', 'Acao', 'Equipamento', 'Aluno', 'TurmaAula', 'Responsavel', 'Email', 'Detalhes'], rows);
}
