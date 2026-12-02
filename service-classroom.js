function getVisibleClassesForCurrentUser() {
  const school = getSchool();
  const user = state.currentUser;
  if (!user || user.role !== 'professor') return school.classes;
  const allowed = Array.isArray(user.allowedClassIds) ? user.allowedClassIds : [];
  return school.classes.filter(c => allowed.includes(c.id));
}

function populateClassSelect() {
  const sel = document.getElementById('clsSelect');
  const visibleClasses = getVisibleClassesForCurrentUser();
  if (!visibleClasses.length) {
    sel.innerHTML = `<option value="">Nenhuma turma atribuída</option>`;
    return;
  }
  sel.innerHTML = visibleClasses.map(c => `<option value="${c.id}">${c.name} (${c.students.length} alunos)</option>`).join('');
}

function populateTeacherSelectForClass() {
  const school = getSchool();
  const sel = document.getElementById('clsTeacherSelect');
  if (!sel || !state.currentUser) return;

  if (state.currentUser.role === 'professor') {
    sel.innerHTML = `<option value="${state.currentUser.id}">${state.currentUser.name}</option>`;
    sel.disabled = true;
    return;
  }

  const classId = document.getElementById('clsSelect')?.value || '';
  const activeStaff = school.users.filter(u => u.active && (u.role === 'professor' || u.role === 'gestao' || u.role === 'proati'));
  const linked = activeStaff.filter(u => Array.isArray(u.allowedClassIds) && u.allowedClassIds.includes(classId));
  const others = activeStaff.filter(u => !linked.includes(u));
  const prevVal = sel.value;

  let html = '';
  if (linked.length) {
    html += `<optgroup label="Professores vinculados a esta turma">` + linked.map(u => `<option value="${u.id}">${u.name}</option>`).join('') + `</optgroup>`;
  }
  if (others.length) {
    html += `<optgroup label="Outros Docentes / Gestão">` + others.map(u => `<option value="${u.id}">${u.name}</option>`).join('') + `</optgroup>`;
  }
  sel.innerHTML = html || `<option value="${state.currentUser.id}">${state.currentUser.name}</option>`;
  sel.disabled = false;
  if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) sel.value = prevVal;
}

function getSelectedClassroomTeacher() {
  const school = getSchool();
  const selId = document.getElementById('clsTeacherSelect')?.value;
  return school.users.find(u => u.id === selId) || state.currentUser;
}

function onClassroomClassChange() {
  populateTeacherSelectForClass();
  renderClassroom();
}

function getUniqueBrands(school, onlyClassroom = false) {
  const list = onlyClassroom ? school.equipments.filter(e => e.classroomUse !== false) : school.equipments;
  return [...new Set(list.map(e => e.brand))];
}

function renderClassroom() {
  const school = getSchool();
  const classId = document.getElementById('clsSelect').value;
  const date = document.getElementById('clsDate').value;
  const period = document.getElementById('clsPeriod').value;
  const filter = document.getElementById('studentFilter').value.trim().toLowerCase();
  const visibleClasses = getVisibleClassesForCurrentUser();

  if (!visibleClasses.length) {
    document.getElementById('classroomTbody').innerHTML = `<tr><td colspan="7" style="text-align:center; padding:18px; color:var(--warning); font-weight:600;">⚠️ Nenhuma turma atribuída. Importe o CSV da SED em Administração → Turmas & Alunos e vincule ao professor.</td></tr>`;
    document.getElementById('kpiTotalStudents').textContent = '0';
    document.getElementById('kpiInUse').textContent = '0';
    document.getElementById('kpiReturned').textContent = '0';
    return;
  }

  const cls = visibleClasses.find(c => c.id === classId) || visibleClasses[0];
  if (!cls) return;

  const aulaTeacher = getSelectedClassroomTeacher();
  document.getElementById('printSchoolTitle').textContent = `${school.name} (CIE: ${school.cie})`;
  document.getElementById('printMetaLine').textContent = `Turma: ${cls.name} | Data: ${date.split('-').reverse().join('/')} | ${period} | Prof.: ${aulaTeacher.name}`;

  const globalActive = getGlobalActiveLoans(school);
  const busyCodes = new Set(globalActive.map(l => l.eqCode));
  const otherLoans = globalActive.filter(l => !(l.classId === cls.id && l.date === date && l.period === period));
  const alertBox = document.getElementById('otherTeachersAlert');
  if (otherLoans.length > 0) {
    const grouped = {};
    otherLoans.forEach(l => { const k = `${l.teacherName} (${l.className} • ${l.period})`; grouped[k] = (grouped[k] || 0) + 1; });
    alertBox.innerHTML = `⚠️ <strong>Em uso em outras aulas agora (indisponíveis):</strong> ` + Object.entries(grouped).map(([k, cnt]) => `<strong>${k}</strong>: ${cnt}`).join(' | ') + ` — <a href="#" onclick="switchTab('live'); return false;">Ver detalhes</a>`;
    alertBox.classList.remove('hidden');
  } else alertBox.classList.add('hidden');

  const sessionLoans = school.loans.filter(l => l.classId === cls.id && l.date === date && l.period === period);
  const classroomEquips = school.equipments.filter(e => e.classroomUse !== false);
  const brands = getUniqueBrands(school, true);

  document.getElementById('kpiTotalStudents').textContent = cls.students.length;
  document.getElementById('kpiInUse').textContent = sessionLoans.filter(l => l.status === 'em_uso').length;
  document.getElementById('kpiReturned').textContent = sessionLoans.filter(l => l.status === 'devolvido').length;
  document.getElementById('kpiUnavailableGlobal').textContent = busyCodes.size + classroomEquips.filter(e => e.status !== 'disponivel').length;

  const tbody = document.getElementById('classroomTbody');
  tbody.innerHTML = '';
  cls.students.forEach((st, idx) => {
    const displayNum = st.callNum || (idx + 1);
    if (filter && !st.name.toLowerCase().includes(filter) && !st.ra.includes(filter) && String(displayNum) !== filter) return;
    const loan = sessionLoans.find(l => l.studentRa === st.ra);
    const selBrand = loan ? loan.brand : (brands[0] || '');
    const avail = classroomEquips.filter(e => e.brand === selBrand && e.status === 'disponivel' && (!busyCodes.has(e.id) || (loan && loan.eqCode === e.id && loan.status === 'em_uso')));
    let badge = '<span class="badge b-gray">Sem aparelho</span>';
    if (loan) badge = `<span class="badge ${STATUS_META[loan.status]?.badge || 'b-green'}">${loan.status === 'devolvido' ? 'Devolvido OK' : (STATUS_META[loan.status]?.label || loan.status)}</span>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${displayNum}</strong></td><td><strong>${st.name}</strong></td><td>${st.ra}-${st.dg}</td>
      <td><select style="padding:5px; font-size:0.83rem;" ${loan && loan.status === 'em_uso' ? 'disabled' : ''} onchange="onRowBrandChange('${st.ra}', this.value)">${brands.map(b => `<option value="${b}" ${b === selBrand ? 'selected' : ''}>${b}</option>`).join('')}</select></td>
      <td><select id="eqSel_${st.ra}" style="padding:5px; font-size:0.83rem;" ${loan && loan.status === 'em_uso' ? 'disabled' : ''} onchange="assignEquipmentToStudent('${st.ra}', this.value)"><option value="">-- Selecione (${avail.length} livres) --</option>${avail.map(e => `<option value="${e.id}" ${loan && loan.eqCode === e.id ? 'selected' : ''}>${e.id} (Nº ${e.num})</option>`).join('')}</select></td>
      <td>${badge}</td>
      <td class="no-print" style="white-space:nowrap;">
        ${loan && loan.status === 'em_uso' ? `<button type="button" class="btn btn-success btn-sm" onclick="returnEquipment('${loan.id}', 'devolvido')">✔ Devolver</button> <button type="button" class="btn btn-danger btn-sm" onclick="openIncidentModal('loan', '${loan.id}', 'danificado')">⚠ Danif.</button> <button type="button" class="btn btn-dark btn-sm" onclick="openIncidentModal('loan', '${loan.id}', 'desaparecido')">🚨 Desap.</button>` : loan ? `<button type="button" class="btn btn-outline btn-sm" onclick="clearLoanRow('${loan.id}')">Limpar</button>` : '-'}
      </td>`;
    tbody.appendChild(tr);
  });
}

function onRowBrandChange(ra, brand) {
  const school = getSchool();
  const sel = document.getElementById(`eqSel_${ra}`);
  const busy = new Set(getGlobalActiveLoans(school).map(l => l.eqCode));
  const avail = school.equipments.filter(e => e.classroomUse !== false && e.brand === brand && e.status === 'disponivel' && !busy.has(e.id));
  sel.innerHTML = `<option value="">-- Selecione (${avail.length} livres) --</option>` + avail.map(e => `<option value="${e.id}">${e.id} (Nº ${e.num})</option>`).join('');
}

async function assignEquipmentToStudent(ra, eqCode) {
  if (!eqCode) return;
  const school = getSchool();
  const classId = document.getElementById('clsSelect').value;
  const cls = school.classes.find(c => c.id === classId);
  if (!cls) return;
  const student = cls.students.find(s => s.ra === ra);
  const eq = school.equipments.find(e => e.id === eqCode);
  const date = document.getElementById('clsDate').value;
  const period = document.getElementById('clsPeriod').value;
  const aulaTeacher = getSelectedClassroomTeacher();

  if (!student || !eq || eq.classroomUse === false || eq.status !== 'disponivel' || getGlobalActiveLoans(school).some(l => l.eqCode === eq.id)) {
    notify('Equipamento indisponível.', 'error');
    renderClassroom();
    return;
  }

  const oldSameSlot = school.loans.filter(l => l.classId === classId && l.date === date && l.period === period && l.studentRa === ra);
  for (const old of oldSameSlot) await sbDelete('loans', `id=eq.${encodeURIComponent(old.id)}`);
  school.loans = school.loans.filter(l => !(l.classId === classId && l.date === date && l.period === period && l.studentRa === ra));

  const loanObj = {
    id: 'ln-' + Date.now() + Math.random().toString(36).slice(2, 5),
    date, period, classId: cls.id, className: cls.name,
    teacherId: aulaTeacher.id, teacherName: aulaTeacher.name,
    studentRa: student.ra, studentName: student.name,
    eqCode: eq.id, eqNum: eq.num, brand: eq.brand, category: eq.category, patrimonio: eq.patrimonio,
    status: 'em_uso', obs: ''
  };
  school.loans.push(loanObj);

  const launchedByNote = aulaTeacher.id !== state.currentUser.id ? ` | Entregue por: ${state.currentUser.name}` : '';
  addAuditLog('EMPRÉSTIMO', eq.id, `${student.name} (RA ${student.ra})`, `${cls.name} • ${period}`, `Prof.: ${aulaTeacher.name} | ${eq.brand}${launchedByNote}`);
  saveStateLocalOnly();
  renderClassroom();
  notify(`${eq.id} entregue para ${aulaTeacher.name} (${student.name}).`, 'success');

  await sbUpsert('loans', [{
    id: loanObj.id, school_id: school.id, loan_date: loanObj.date, period: loanObj.period,
    class_id: loanObj.classId, class_name: loanObj.className, teacher_id: loanObj.teacherId, teacher_name: loanObj.teacherName,
    student_ra: loanObj.studentRa, student_name: loanObj.studentName, eq_code: loanObj.eqCode, eq_num: loanObj.eqNum,
    brand: loanObj.brand, category: loanObj.category, patrimonio: loanObj.patrimonio, status: 'em_uso', obs: ''
  }]);
}

async function returnEquipment(loanId, statusType, obsText = '') {
  const school = getSchool();
  const loan = school.loans.find(l => l.id === loanId);
  if (!loan) return;
  loan.status = statusType;
  loan.obs = obsText;
  const eq = school.equipments.find(e => e.id === loan.eqCode);

  if (statusType === 'danificado' || statusType === 'desaparecido') {
    if (eq) {
      eq.status = statusType;
      eq.statusNote = `${obsText} (${loan.teacherName} • ${loan.className} • Aluno: ${loan.studentName})`;
      eq.statusUpdatedAt = new Date().toLocaleString('pt-BR');
      await sbUpsert('equipments', [{
        id: `${school.id}_${eq.id}`, school_id: school.id, code: eq.id, num: eq.num, category: eq.category, brand: eq.brand,
        patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department || 'ACESSA', classroom_use: eq.classroomUse !== false,
        status: eq.status, status_note: eq.statusNote, status_updated_at: eq.statusUpdatedAt
      }]);
    }
    addAuditLog(statusType.toUpperCase(), loan.eqCode, loan.studentName, `${loan.className} • ${loan.period}`, obsText);
  } else {
    addAuditLog('DEVOLUÇÃO OK', loan.eqCode, loan.studentName, `${loan.className} • ${loan.period}`, 'Liberado');
  }

  saveStateLocalOnly();
  renderClassroom();
  notify(`${loan.eqCode} atualizado!`, 'success');
  await sbUpsert('loans', [{
    id: loan.id, school_id: school.id, loan_date: loan.date, period: loan.period, class_id: loan.classId, class_name: loan.className,
    teacher_id: loan.teacherId, teacher_name: loan.teacherName, student_ra: loan.studentRa, student_name: loan.studentName,
    eq_code: loan.eqCode, eq_num: loan.eqNum, brand: loan.brand, category: loan.category, patrimonio: loan.patrimonio,
    status: loan.status, obs: loan.obs
  }]);
}

function openIncidentModal(scope, targetId, newStatus) {
  pendingIncident = { scope, targetId, newStatus };
  document.getElementById('incidentModalTitle').textContent = `Registrar: ${STATUS_META[newStatus]?.label || newStatus}`;
  document.getElementById('incidentModalDesc').textContent = 'Informe a justificativa ou ocorrência observada.';
  document.getElementById('incidentNoteInput').value = '';
  document.getElementById('incidentModal').classList.remove('hidden');
}

function confirmIncidentModal() {
  if (!pendingIncident) return;
  const note = document.getElementById('incidentNoteInput').value.trim() || STATUS_META[pendingIncident.newStatus].label;
  const { scope, targetId, newStatus } = pendingIncident;
  pendingIncident = null;
  closeModal('incidentModal');
  if (scope === 'loan') returnEquipment(targetId, newStatus, note);
  else applyEquipStatusChange(targetId, newStatus, note);
}

async function clearLoanRow(loanId) {
  const s = getSchool();
  s.loans = s.loans.filter(l => l.id !== loanId);
  saveStateLocalOnly();
  renderClassroom();
  await sbDelete('loans', `id=eq.${encodeURIComponent(loanId)}`);
}

async function returnAllPending() {
  const s = getSchool();
  const cid = document.getElementById('clsSelect').value;
  const d = document.getElementById('clsDate').value;
  const p = document.getElementById('clsPeriod').value;
  const pending = s.loans.filter(l => l.classId === cid && l.date === d && l.period === p && l.status === 'em_uso');
  if (!pending.length) { notify('Nenhum pendente.', 'warning'); return; }
  pending.forEach(l => {
    l.status = 'devolvido';
    addAuditLog('DEVOLUÇÃO LOTE', l.eqCode, l.studentName, `${l.className} • ${l.period}`, 'Devolução coletiva');
  });
  saveStateLocalOnly();
  renderClassroom();
  notify(`${pending.length} devolvido(s)!`, 'success');
  await sbUpsert('loans', pending.map(l => ({
    id: l.id, school_id: s.id, loan_date: l.date, period: l.period, class_id: l.classId, class_name: l.className,
    teacher_id: l.teacherId, teacher_name: l.teacherName, student_ra: l.studentRa, student_name: l.studentName,
    eq_code: l.eqCode, eq_num: l.eqNum, brand: l.brand, category: l.category, patrimonio: l.patrimonio, status: 'devolvido', obs: l.obs || ''
  })));
}

function renderLivePosse() {
  const school = getSchool();
  const active = getGlobalActiveLoans(school);
  const clsEquips = school.equipments.filter(e => e.classroomUse !== false);
  const brands = getUniqueBrands(school, true);
  const sel = document.getElementById('liveBrandFilter');
  const cur = sel.value;
  sel.innerHTML = `<option value="ALL">Todas as Marcas</option>` + brands.map(b => `<option value="${b}" ${b === cur ? 'selected' : ''}>${b}</option>`).join('');

  const byT = {};
  active.forEach(l => { const k = `${l.teacherName} — ${l.className} (${l.period})`; (byT[k] = byT[k] || []).push(`${l.brand} #${l.eqNum || l.eqCode}`); });
  document.getElementById('liveByTeacherSummary').innerHTML = Object.keys(byT).length
    ? Object.entries(byT).map(([k, v]) => `<div style="padding:6px 0; border-bottom:1px solid #e2e8f0; font-size:0.85rem;"><strong>${k}</strong> <span class="badge b-amber">${v.length}</span><br/><span style="color:var(--muted); font-size:0.78rem;">${v.join(', ')}</span></div>`).join('')
    : '<p style="color:var(--success); font-weight:600;">✔ Todos os aparelhos livres!</p>';

  const busy = new Set(active.map(l => l.eqCode));
  document.getElementById('liveAvailabilitySummary').innerHTML = brands.map(b => {
    const list = clsEquips.filter(e => e.brand === b);
    return `<div style="display:flex; justify-content:space-between; padding:5px 0; border-bottom:1px solid #e2e8f0; font-size:0.83rem;"><strong>${b}</strong><span><span class="badge b-green">${list.filter(e => e.status === 'disponivel' && !busy.has(e.id)).length} Livres</span> <span class="badge b-amber">${list.filter(e => busy.has(e.id)).length} Uso</span></span></div>`;
  }).join('');

  const filtered = active.filter(l => sel.value === 'ALL' || l.brand === sel.value);
  document.getElementById('livePosseTbody').innerHTML = filtered.length
    ? filtered.map(l => `<tr><td><strong>${l.brand}</strong></td><td>Nº ${l.eqNum || '-'}</td><td>${l.eqCode}</td><td><strong>${l.teacherName}</strong></td><td>${l.className}</td><td>${l.period}</td><td>${l.date.split('-').reverse().join('/')}</td><td>${l.studentName}</td><td><span class="badge b-amber">Em Uso</span></td></tr>`).join('')
    : '<tr><td colspan="9">Nenhum equipamento em uso no momento.</td></tr>';
}

function handleQuickScan() {
  const school = getSchool();
  const rawEq = document.getElementById('quickEqCode').value.trim().toUpperCase();
  const rawSt = document.getElementById('quickStudentInput').value.trim();
  const classId = document.getElementById('clsSelect').value;
  const date = document.getElementById('clsDate').value;
  const period = document.getElementById('clsPeriod').value;
  const cls = school.classes.find(c => c.id === classId);
  if (!cls) { notify('Selecione uma turma válida.', 'warning'); return; }

  const parts = rawEq.split('|');
  const key1 = parts.length >= 2 ? parts[1] : rawEq;
  const key2 = parts.length >= 3 ? parts[2] : rawEq;
  if (!key1) return;

  const eq = school.equipments.find(e => e.id.toUpperCase() === key1 || e.serial.toUpperCase() === key1 || e.serial.toUpperCase() === key2 || e.patrimonio.toUpperCase() === key1);
  if (!eq || eq.classroomUse === false || eq.status !== 'disponivel') { notify('Equipamento inválido ou indisponível.', 'error'); return; }

  const same = school.loans.find(l => l.classId === classId && l.date === date && l.period === period && l.eqCode === eq.id && l.status === 'em_uso');
  if (same) {
    returnEquipment(same.id, 'devolvido');
    document.getElementById('quickEqCode').value = '';
    document.getElementById('quickStudentInput').value = '';
    return;
  }
  if (!rawSt) { document.getElementById('quickStudentInput').focus(); return; }

  let student = null;
  if (rawSt.toUpperCase().startsWith('ALUNO|')) {
    const raQr = rawSt.split('|')[2].replace(/^0+/, '');
    student = cls.students.find(s => s.ra.replace(/^0+/, '') === raQr);
  } else {
    const call = parseInt(rawSt, 10);
    if (!isNaN(call) && String(call) === rawSt) student = cls.students.find((s, i) => (s.callNum || (i + 1)) === call);
    if (!student) student = cls.students.find(s => s.ra.replace(/^0+/, '') === rawSt.replace(/^0+/, '') || s.name.toLowerCase().includes(rawSt.toLowerCase()));
  }
  if (!student) { notify('Aluno não encontrado na turma.', 'error'); return; }

  assignEquipmentToStudent(student.ra, eq.id);
  document.getElementById('quickEqCode').value = '';
  document.getElementById('quickStudentInput').value = '';
  document.getElementById('quickEqCode').focus();
}

let qrStream = null, qrAnimFrame = null, qrTargetMode = 'equip';
async function startQrCamera(mode = 'equip') {
  qrTargetMode = mode;
  const modal = document.getElementById('qrCameraModal');
  const video = document.getElementById('qrVideo');
  const canvas = document.getElementById('qrCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const status = document.getElementById('qrScanStatus');
  document.getElementById('qrCameraTitle').textContent = mode === 'student' ? '🪪 Leitor QR Code da Carteirinha' : '📷 Leitor QR Code do Equipamento';
  status.textContent = 'Iniciando câmera...';
  modal.classList.remove('hidden');

  try {
    qrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    video.srcObject = qrStream;
    await video.play();
    const nativeDetector = ('BarcodeDetector' in window) ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
    status.textContent = 'Aponte a câmera para o QR Code...';

    const onDetected = (rawVal) => {
      const val = (rawVal || '').trim(); if (!val) return; stopQrCamera();
      if (qrTargetMode === 'student' || val.toUpperCase().startsWith('ALUNO|')) document.getElementById('quickStudentInput').value = val;
      else document.getElementById('quickEqCode').value = val;
      handleQuickScan();
    };

    const scanLoop = async () => {
      if (!qrStream) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        if (typeof window.jsQR === 'function') {
          canvas.width = video.videoWidth; canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'dontInvert' });
          if (code && code.data) { onDetected(code.data); return; }
        } else if (nativeDetector) {
          try { const codes = await nativeDetector.detect(video); if (codes.length > 0) { onDetected(codes[0].rawValue); return; } } catch (e) {}
        }
      }
      qrAnimFrame = requestAnimationFrame(scanLoop);
    };
    qrAnimFrame = requestAnimationFrame(scanLoop);
  } catch (err) { status.textContent = 'Câmera indisponível (verifique permissões HTTPS).'; }
}

function stopQrCamera() {
  if (qrAnimFrame) { cancelAnimationFrame(qrAnimFrame); qrAnimFrame = null; }
  if (qrStream) { qrStream.getTracks().forEach(t => t.stop()); qrStream = null; }
  document.getElementById('qrCameraModal').classList.add('hidden');
}
