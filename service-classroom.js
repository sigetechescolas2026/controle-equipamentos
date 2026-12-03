let qrStream = null, qrScanTimer = null, qrScanTarget = 'equip';

function getVisibleClassesForCurrentUser(school) {
  const u = state.currentUser;
  if (!u || u.role !== 'professor') return school.classes;
  if (Array.isArray(u.allowedClassIds) && u.allowedClassIds.length > 0) {
    const filtered = school.classes.filter(c => u.allowedClassIds.includes(c.id));
    return filtered.length ? filtered : school.classes;
  }
  return school.classes;
}

function populateClassSelect() {
  const s = getSchool();
  const visibleClasses = getVisibleClassesForCurrentUser(s);
  document.getElementById('clsSelect').innerHTML = visibleClasses.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

function populateTeacherSelectForClass() {
  const s = getSchool();
  const clsId = document.getElementById('clsSelect').value;
  const sel = document.getElementById('clsTeacherSelect');
  const allProfs = s.users.filter(u => u.role === 'professor' && u.active);
  const assignedProfs = allProfs.filter(u => Array.isArray(u.allowedClassIds) && u.allowedClassIds.includes(clsId));
  const profs = assignedProfs.length ? assignedProfs : allProfs;
  const list = profs.length ? profs : s.users.filter(u => u.active);

  sel.innerHTML = list.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
  if (state.currentUser && state.currentUser.role === 'professor') {
    sel.value = state.currentUser.id;
    sel.disabled = true;
  } else {
    sel.disabled = false;
  }
}

function onClassroomClassChange() {
  populateTeacherSelectForClass();
  renderClassroom();
}

function getUniqueBrands(school, onlyClassroom = true) {
  const filtered = onlyClassroom ? school.equipments.filter(e => e.classroomUse !== false) : school.equipments;
  return [...new Set(filtered.map(e => e.brand))];
}

function renderClassroom() {
  const school = getSchool();
  const clsId = document.getElementById('clsSelect').value;
  const date = document.getElementById('clsDate').value;
  const period = document.getElementById('clsPeriod').value;
  const teacherId = document.getElementById('clsTeacherSelect').value;
  const filterTxt = document.getElementById('studentFilter').value.trim().toLowerCase();
  const cls = school.classes.find(c => c.id === clsId) || school.classes[0];
  if (!cls) return;

  const teacher = school.users.find(u => u.id === teacherId) || state.currentUser;
  document.getElementById('printSchoolTitle').textContent = `${school.name} (CIE: ${school.cie})`;
  document.getElementById('printMetaLine').textContent = `Turma: ${cls.name} | Data: ${date.split('-').reverse().join('/')} | ${period} | Prof.: ${teacher ? teacher.name : '-'}`;

  const globalActive = getGlobalActiveLoans(school);
  const activeEqSet = new Set(globalActive.map(l => l.eqCode));
  const otherLoans = globalActive.filter(l => !(l.classId === cls.id && l.date === date && l.period === period));
  const alertEl = document.getElementById('otherTeachersAlert');

  if (otherLoans.length > 0) {
    const byTeacher = {};
    otherLoans.forEach(l => {
      const k = `${l.teacherName} (${l.className} - ${l.period})`;
      byTeacher[k] = (byTeacher[k] || 0) + 1;
    });
    alertEl.classList.remove('hidden');
    alertEl.innerHTML = `<strong>⚠️ Uso Simultâneo em Outras Salas (${otherLoans.length} aparelhos ocupados):</strong> ` + Object.entries(byTeacher).map(([k, v]) => `${k}: <b>${v}</b>`).join(' • ');
  } else {
    alertEl.classList.add('hidden');
  }

  const sessionLoans = school.loans.filter(l => l.classId === cls.id && l.date === date && l.period === period);
  const unavailableSalaCount = school.equipments.filter(e => e.classroomUse !== false && ['manutencao', 'danificado', 'desaparecido'].includes(e.status)).length;
  document.getElementById('kpiTotalStudents').textContent = cls.students.length;
  document.getElementById('kpiInUse').textContent = sessionLoans.filter(l => l.status === 'em_uso').length;
  document.getElementById('kpiReturned').textContent = sessionLoans.filter(l => l.status === 'devolvido').length;
  document.getElementById('kpiUnavailableGlobal').textContent = unavailableSalaCount;

  const brands = getUniqueBrands(school, true);
  const availEquips = school.equipments.filter(e => e.classroomUse !== false && getEffectiveEquipStatus(e, activeEqSet) === 'disponivel');
  const tbody = document.getElementById('classroomTbody');
  tbody.innerHTML = '';

  cls.students.filter(st => !filterTxt || st.name.toLowerCase().includes(filterTxt) || st.ra.includes(filterTxt)).forEach((st, idx) => {
    const loan = sessionLoans.find(l => l.studentRa === st.ra);
    const selectedBrand = loan ? loan.brand : (brands[0] || '');
    const brandEquips = availEquips.filter(e => e.brand === selectedBrand);
    const tr = document.createElement('tr');
    const numDisplay = st.callNum || (idx + 1);

    if (loan) {
      let badgeHtml = `<span class="badge b-amber">Em Uso</span>`;
      if (loan.status === 'devolvido') badgeHtml = `<span class="badge b-green">Devolvido OK</span>`;
      if (loan.status === 'manutencao') badgeHtml = `<span class="badge b-purple">Manutenção</span>`;
      if (loan.status === 'danificado') badgeHtml = `<span class="badge b-red">Danificado</span>`;
      if (loan.status === 'desaparecido') badgeHtml = `<span class="badge b-dark">Desaparecido</span>`;

      const actionBtns = loan.status === 'em_uso'
        ? `<button type="button" class="btn btn-success btn-sm" onclick="returnLoan('${loan.id}')">✔ Devolver</button>
           <button type="button" class="btn btn-purple btn-sm" title="Manutenção" onclick="openIncidentModal('${loan.id}', 'manutencao')">🔧</button>
           <button type="button" class="btn btn-danger btn-sm" title="Danificado" onclick="openIncidentModal('${loan.id}', 'danificado')">⚠️</button>
           <button type="button" class="btn btn-dark btn-sm" title="Desaparecido" onclick="openIncidentModal('${loan.id}', 'desaparecido')">❓</button>`
        : `<button type="button" class="btn btn-outline btn-sm" onclick="removeLoan('${loan.id}')">Desfazer</button>`;

      tr.innerHTML = `<td><strong>${numDisplay}</strong></td><td><strong>${st.name}</strong></td><td>${st.ra}-${st.dg}</td><td>${loan.brand}</td><td><strong>Nº ${String(loan.eqNum).padStart(2, '0')}</strong> (${loan.eqCode})</td><td>${badgeHtml}</td><td class="no-print" style="white-space:nowrap;">${actionBtns}</td>`;
    } else {
      tr.innerHTML = `
        <td><strong>${numDisplay}</strong></td><td>${st.name}</td><td>${st.ra}-${st.dg}</td>
        <td><select id="bSel_${st.ra}" onchange="updateRowEquipOptions('${st.ra}')" style="padding:5px; font-size:0.82rem;">${brands.map(b => `<option value="${b}">${b}</option>`).join('')}</select></td>
        <td><select id="eSel_${st.ra}" style="padding:5px; font-size:0.82rem;"><option value="">-- Selecione livre --</option>${brandEquips.map(e => `<option value="${e.id}">Nº ${String(e.num).padStart(2, '0')} (${e.id})</option>`).join('')}</select></td>
        <td><span class="badge b-gray">Sem equipamento</span></td>
        <td class="no-print"><button type="button" class="btn btn-primary btn-sm" onclick="assignEquipment('${st.ra}')">Entregar</button></td>`;
    }
    tbody.appendChild(tr);
  });
}

function updateRowEquipOptions(ra) {
  const school = getSchool();
  const brand = document.getElementById(`bSel_${ra}`).value;
  const activeSet = new Set(getGlobalActiveLoans(school).map(l => l.eqCode));
  const free = school.equipments.filter(e => e.classroomUse !== false && e.brand === brand && getEffectiveEquipStatus(e, activeSet) === 'disponivel');
  document.getElementById(`eSel_${ra}`).innerHTML = `<option value="">-- Selecione livre --</option>` + free.map(e => `<option value="${e.id}">Nº ${String(e.num).padStart(2, '0')} (${e.id})</option>`).join('');
}

async function assignEquipment(ra, forcedEqCode = null) {
  const school = getSchool();
  const cls = school.classes.find(c => c.id === document.getElementById('clsSelect').value);
  const st = cls?.students.find(x => x.ra === ra);
  const eqCode = forcedEqCode || document.getElementById(`eSel_${ra}`)?.value;
  if (!st || !eqCode) { notify('Selecione um equipamento livre.', 'warning'); return; }

  const activeLoan = getGlobalActiveLoans(school).find(l => l.eqCode === eqCode);
  if (activeLoan) { notify(`Aparelho em uso por ${activeLoan.teacherName} (${activeLoan.className}).`, 'error'); return; }

  const eq = school.equipments.find(e => e.id === eqCode);
  if (!eq || eq.status !== 'disponivel') { notify(`Equipamento indisponível (${STATUS_META[eq?.status]?.label || 'Indisponível'}).`, 'error'); return; }

  const date = document.getElementById('clsDate').value;
  const period = document.getElementById('clsPeriod').value;
  const teacher = school.users.find(u => u.id === document.getElementById('clsTeacherSelect').value) || state.currentUser;

  const newLoan = {
    id: 'ln-' + Date.now() + Math.random().toString(36).slice(2, 5),
    date, period, classId: cls.id, className: cls.name,
    teacherId: teacher.id, teacherName: teacher.name,
    studentRa: st.ra, studentName: st.name,
    eqCode: eq.id, eqNum: eq.num, brand: eq.brand, category: eq.category, patrimonio: eq.patrimonio,
    status: 'em_uso', obs: ''
  };
  school.loans.push(newLoan);
  addAuditLog('RETIRADA', eq.id, `${st.name} (RA ${st.ra})`, `${cls.name} • ${period}`, `Prof. ${teacher.name}`);
  saveStateLocalOnly();
  renderClassroom();

  await sbUpsert('loans', [{
    id: newLoan.id, school_id: school.id, loan_date: newLoan.date, period: newLoan.period,
    class_id: newLoan.classId, class_name: newLoan.className, teacher_id: newLoan.teacherId,
    teacher_name: newLoan.teacherName, student_ra: newLoan.studentRa, student_name: newLoan.studentName,
    eq_code: newLoan.eqCode, eq_num: newLoan.eqNum, brand: newLoan.brand, category: newLoan.category,
    patrimonio: newLoan.patrimonio, status: newLoan.status, obs: ''
  }]);
}

function resolveEquipmentByScan(rawInput) {
  const s = getSchool();
  const clean = rawInput.trim().toUpperCase();
  if (clean.startsWith('SIGE|')) {
    const parts = clean.split('|');
    const code = parts[1];
    const serial = parts[2];
    return s.equipments.find(e => e.id.toUpperCase() === code || (serial && e.serial.toUpperCase() === serial));
  }
  return s.equipments.find(e => e.id.toUpperCase() === clean || e.serial.toUpperCase() === clean || e.patrimonio.toUpperCase() === clean);
}

function resolveStudentByScan(rawInput, cls) {
  const clean = rawInput.trim().toUpperCase();
  if (clean.startsWith('ALUNO|')) {
    const ra = clean.split('|')[2];
    return cls.students.find(x => x.ra.toUpperCase() === ra);
  }
  return cls.students.find((x, idx) => String(x.callNum || (idx + 1)) === clean || x.ra.toUpperCase() === clean);
}

async function handleQuickScan() {
  const school = getSchool();
  const rawEq = document.getElementById('quickEqCode').value.trim();
  const rawSt = document.getElementById('quickStudentInput').value.trim();
  if (!rawEq) { notify('Leia o QR Code ou digite o Código / Nº de Série do equipamento.', 'warning'); return; }

  const eq = resolveEquipmentByScan(rawEq);
  if (!eq) { notify('Equipamento não encontrado no cadastro da escola.', 'error'); return; }

  const date = document.getElementById('clsDate').value;
  const period = document.getElementById('clsPeriod').value;
  const cls = school.classes.find(c => c.id === document.getElementById('clsSelect').value);

  const openLoan = school.loans.find(l => l.eqCode === eq.id && l.status === 'em_uso');
  if (openLoan) {
    await returnLoan(openLoan.id);
    document.getElementById('quickEqCode').value = '';
    document.getElementById('quickStudentInput').value = '';
    notify(`Equipamento ${eq.id} devolvido por ${openLoan.studentName}!`, 'success');
    return;
  }

  if (!rawSt) { notify('Leia a carteirinha QR do aluno OU digite o Nº da chamada / RA.', 'warning'); return; }
  const st = resolveStudentByScan(rawSt, cls);
  if (!st) { notify('Aluno não encontrado nesta turma.', 'error'); return; }

  await assignEquipment(st.ra, eq.id);
  document.getElementById('quickEqCode').value = '';
  document.getElementById('quickStudentInput').value = '';
}

async function returnLoan(loanId) {
  const school = getSchool();
  const l = school.loans.find(x => x.id === loanId);
  if (!l) return;
  l.status = 'devolvido';
  addAuditLog('DEVOLUCAO_OK', l.eqCode, `${l.studentName} (RA ${l.studentRa})`, `${l.className} • ${l.period}`, 'Devolvido sem avarias');
  saveStateLocalOnly();
  renderClassroom();
  await sbUpsert('loans', [{
    id: l.id, school_id: school.id, loan_date: l.date, period: l.period, class_id: l.classId,
    class_name: l.className, teacher_id: l.teacherId, teacher_name: l.teacherName,
    student_ra: l.studentRa, student_name: l.studentName, eq_code: l.eqCode, eq_num: l.eqNum,
    brand: l.brand, category: l.category, patrimonio: l.patrimonio, status: 'devolvido', obs: l.obs || ''
  }]);
}

async function returnAllPending() {
  const school = getSchool();
  const clsId = document.getElementById('clsSelect').value;
  const date = document.getElementById('clsDate').value;
  const period = document.getElementById('clsPeriod').value;
  const pending = school.loans.filter(l => l.classId === clsId && l.date === date && l.period === period && l.status === 'em_uso');
  if (!pending.length) return;

  pending.forEach(l => {
    l.status = 'devolvido';
    addAuditLog('DEVOLUCAO_LOTE', l.eqCode, l.studentName, `${l.className} • ${l.period}`, 'Devolução em lote');
  });
  saveStateLocalOnly();
  renderClassroom();
  await sbUpsert('loans', pending.map(l => ({
    id: l.id, school_id: school.id, loan_date: l.date, period: l.period, class_id: l.classId,
    class_name: l.className, teacher_id: l.teacherId, teacher_name: l.teacherName,
    student_ra: l.studentRa, student_name: l.studentName, eq_code: l.eqCode, eq_num: l.eqNum,
    brand: l.brand, category: l.category, patrimonio: l.patrimonio, status: 'devolvido', obs: l.obs || ''
  })));
  notify(`${pending.length} equipamento(s) devolvido(s)!`, 'success');
}

function openIncidentModal(loanId, newStatus) {
  const l = getSchool().loans.find(x => x.id === loanId);
  if (!l) return;
  pendingIncident = { loanId, newStatus };
  document.getElementById('incidentModalTitle').textContent = `Registrar ${STATUS_META[newStatus].label}`;
  document.getElementById('incidentModalDesc').textContent = `Equipamento: ${l.eqCode} (Nº ${l.eqNum}) • Aluno: ${l.studentName}`;
  document.getElementById('incidentNoteInput').value = '';
  document.getElementById('incidentModal').classList.remove('hidden');
}

async function confirmIncidentModal() {
  if (!pendingIncident) return;
  const note = document.getElementById('incidentNoteInput').value.trim();
  if (!note) { notify('Informe a descrição da ocorrência.', 'warning'); return; }
  const school = getSchool();
  const l = school.loans.find(x => x.id === pendingIncident.loanId);
  const eq = school.equipments.find(e => e.id === l.eqCode);
  l.status = pendingIncident.newStatus;
  l.obs = note;
  if (eq) {
    eq.status = pendingIncident.newStatus;
    eq.statusNote = `${note} (Aluno: ${l.studentName} - ${l.className})`;
    eq.statusUpdatedAt = new Date().toLocaleString('pt-BR');
  }
  addAuditLog(`STATUS_${pendingIncident.newStatus.toUpperCase()}`, l.eqCode, l.studentName, `${l.className} • ${l.period}`, note);
  closeModal('incidentModal');
  pendingIncident = null;
  saveStateLocalOnly();
  renderClassroom();

  await sbUpsert('loans', [{
    id: l.id, school_id: school.id, loan_date: l.date, period: l.period, class_id: l.classId,
    class_name: l.className, teacher_id: l.teacherId, teacher_name: l.teacherName,
    student_ra: l.studentRa, student_name: l.studentName, eq_code: l.eqCode, eq_num: l.eqNum,
    brand: l.brand, category: l.category, patrimonio: l.patrimonio, status: l.status, obs: l.obs
  }]);
  if (eq) {
    await sbUpsert('equipments', [{
      id: `${school.id}_${eq.id}`, school_id: school.id, code: eq.id, num: eq.num, category: eq.category,
      brand: eq.brand, patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department,
      classroom_use: eq.classroomUse !== false, status: eq.status, status_note: eq.statusNote, status_updated_at: eq.statusUpdatedAt
    }]);
  }
}

async function removeLoan(loanId) {
  const s = getSchool();
  const idx = s.loans.findIndex(x => x.id === loanId);
  if (idx >= 0) {
    const l = s.loans[idx];
    const eq = s.equipments.find(e => e.id === l.eqCode);
    if (eq && ['manutencao', 'danificado', 'desaparecido'].includes(l.status)) {
      eq.status = 'disponivel';
      eq.statusNote = '';
      await sbUpsert('equipments', [{
        id: `${s.id}_${eq.id}`, school_id: s.id, code: eq.id, num: eq.num, category: eq.category,
        brand: eq.brand, patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department,
        classroom_use: eq.classroomUse !== false, status: 'disponivel', status_note: '', status_updated_at: ''
      }]);
    }
    s.loans.splice(idx, 1);
    saveStateLocalOnly();
    renderClassroom();
    await sbDelete('loans', `id=eq.${encodeURIComponent(loanId)}`);
  }
}

async function startQrCamera(target) {
  qrScanTarget = target;
  document.getElementById('qrCameraTitle').textContent = target === 'equip' ? '📷 Aponte para o QR do Equipamento' : '🪪📷 Aponte para o QR da Carteirinha';
  document.getElementById('qrCameraModal').classList.remove('hidden');
  try {
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = document.getElementById('qrVideo');
    v.srcObject = qrStream;
    await v.play();
    qrScanTimer = setInterval(scanVideoFrame, 250);
  } catch (e) {
    document.getElementById('qrScanStatus').textContent = 'Câmera indisponível neste dispositivo.';
  }
}

function scanVideoFrame() {
  const v = document.getElementById('qrVideo');
  const c = document.getElementById('qrCanvas');
  if (!v.videoWidth) return;
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(v, 0, 0, c.width, c.height);
  if (typeof jsQR === 'function') {
    const code = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (code && code.data) {
      const val = code.data.trim();
      if (qrScanTarget === 'equip') document.getElementById('quickEqCode').value = val;
      else document.getElementById('quickStudentInput').value = val;
      stopQrCamera();
      handleQuickScan();
    }
  }
}

function stopQrCamera() {
  if (qrScanTimer) clearInterval(qrScanTimer);
  if (qrStream) qrStream.getTracks().forEach(t => t.stop());
  qrStream = null;
  document.getElementById('qrCameraModal').classList.add('hidden');
}

function renderLivePosse() {
  const school = getSchool();
  const active = getGlobalActiveLoans(school);
  const activeSet = new Set(active.map(l => l.eqCode));
  const brands = getUniqueBrands(school, true);

  const sel = document.getElementById('liveBrandFilter');
  const cur = sel.value || 'ALL';
  sel.innerHTML = `<option value="ALL">Todas as Marcas / Equipamentos</option>` + brands.map(b => `<option value="${b}">${b}</option>`).join('');
  sel.value = cur;

  const byT = {};
  active.forEach(l => {
    const k = `${l.teacherName} • ${l.className} (${l.period})`;
    byT[k] = (byT[k] || 0) + 1;
  });
  document.getElementById('liveByTeacherSummary').innerHTML = Object.keys(byT).length
    ? Object.entries(byT).map(([k, v]) => `<div style="display:flex; justify-content:space-between; padding:5px 0; border-bottom:1px solid #e2e8f0; font-size:0.86rem;"><span>${k}</span><span class="badge b-amber">${v} em uso</span></div>`).join('')
    : '<p style="color:var(--success); font-weight:600; margin:0;">✔ Todos os aparelhos livres!</p>';

  document.getElementById('liveAvailabilitySummary').innerHTML = brands.map(b => {
    const total = school.equipments.filter(e => e.classroomUse !== false && e.brand === b).length;
    const free = school.equipments.filter(e => e.classroomUse !== false && e.brand === b && getEffectiveEquipStatus(e, activeSet) === 'disponivel').length;
    return `<div style="display:flex; justify-content:space-between; padding:5px 0; border-bottom:1px solid #e2e8f0; font-size:0.84rem;"><span>${b}</span><span class="badge b-green">${free} de ${total} livres</span></div>`;
  }).join('');

  const filtered = cur === 'ALL' ? active : active.filter(l => l.brand === cur);
  document.getElementById('livePosseTbody').innerHTML = filtered.length
    ? filtered.map(l => `<tr><td>${l.brand}</td><td><strong>Nº ${String(l.eqNum).padStart(2, '0')}</strong></td><td>${l.eqCode}</td><td><strong>${l.teacherName}</strong></td><td>${l.className}</td><td>${l.period}</td><td>${l.date.split('-').reverse().join('/')}</td><td>${l.studentName}</td><td><span class="badge b-amber">Em Uso</span></td></tr>`).join('')
    : `<tr><td colspan="9" style="text-align:center; color:var(--muted);">Nenhum equipamento em uso no momento.</td></tr>`;
}
