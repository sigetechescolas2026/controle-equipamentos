// app.js — Controlador Principal SIGE-Tech v46
let currentUser = null;

function isManagerOrMaster() {
  return currentUser && (currentUser.role === 'Master' || currentUser.role === 'Gestor / PROATI');
}

function quickLogin(email, pass) {
  document.getElementById('login-email').value = email;
  document.getElementById('login-password').value = pass;
  document.getElementById('login-form').dispatchEvent(new Event('submit'));
}

document.getElementById('login-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const pass = document.getElementById('login-password').value.trim();
  const alertBox = document.getElementById('login-alert');
  const db = getDB();

  const user = db.users.find(u => u.email.toLowerCase() === email && u.password === pass);
  if (!user) {
    alertBox.textContent = 'Usuário ou senha inválidos.';
    alertBox.classList.remove('hidden');
    return;
  }
  if (user.blocked) {
    alertBox.textContent = 'Acesso bloqueado pela Gestão Escolar.';
    alertBox.classList.remove('hidden');
    return;
  }
  if (isUserOnVacation(user)) {
    alertBox.textContent = `Acesso suspenso temporariamente — Período de férias/afastamento até ${user.vacationEnd.split('-').reverse().join('/')}.`;
    alertBox.classList.remove('hidden');
    return;
  }

  alertBox.classList.add('hidden');
  currentUser = user;
  sessionStorage.setItem('SIGE_SESSION_USER', user.id);
  enterApp();
});

function logout() {
  sessionStorage.removeItem('SIGE_SESSION_USER');
  currentUser = null;
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
}

function enterApp() {
  const db = getDB();
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');

  document.getElementById('header-school-name').textContent = db.school.name;
  document.getElementById('header-user-name').textContent = currentUser.name;
  document.getElementById('header-user-role').textContent = `${currentUser.role} • ${currentUser.subject || ''}`;

  document.querySelectorAll('.admin-only').forEach(el => {
    if (isManagerOrMaster()) el.classList.remove('hidden');
    else el.classList.add('hidden');
  });

  renderClassroomPeriodsAndClasses();
  renderClassroomActiveLoans();
  initBookingsTab();
  renderInventoryTable();
  renderLabelsSelectionGrid();
  renderReportsAndInfographic();
  renderAdminPanel();
  renderAuditLogs();
}

// Navegação por Abas
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.remove('active', 'border-blue-500', 'text-white');
      b.classList.add('border-transparent', 'text-slate-300');
    });
    btn.classList.add('active', 'border-blue-500', 'text-white');
    btn.classList.remove('border-transparent', 'text-slate-300');

    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-section').forEach(sec => sec.classList.add('hidden'));
    document.getElementById(target).classList.remove('hidden');

    if (target === 'tab-bookings') renderBookingsView();
    if (target === 'tab-custody') renderCustodyView();
    if (target === 'tab-reports') renderReportsAndInfographic();
    if (target === 'tab-audit') renderAuditLogs();
    if (target === 'tab-admin') renderAdminPanel();
  });
});

// ================= 1. CONTROLE EM SALA =================
function renderClassroomPeriodsAndClasses() {
  const db = getDB();
  const shift = document.getElementById('cls-shift').value;

  const classes = db.school.classes.filter(c => c.shift === shift);
  document.getElementById('cls-classes-container').innerHTML = classes.map(c => `
    <label class="flex items-center gap-2 p-1 hover:bg-white rounded cursor-pointer">
      <input type="checkbox" name="cls-class" value="${c.name}" class="rounded text-blue-600" />
      <span>${c.name} (${c.shift})</span>
    </label>
  `).join('');

  const periods = db.school.periods.filter(p => p.shift === shift);
  document.getElementById('cls-periods-container').innerHTML = periods.map(p => `
    <label class="flex items-center gap-2 p-1 hover:bg-white rounded cursor-pointer">
      <input type="checkbox" name="cls-period" value="${p.id}" class="rounded text-blue-600" />
      <span><strong>${p.name}</strong> (${p.start} às ${p.end})</span>
    </label>
  `).join('');

  const availEqs = db.equipments.filter(e => e.status === 'Disponível');
  document.getElementById('cls-equipment-select').innerHTML = availEqs.length
    ? availEqs.map(e => `<option value="${e.id}">#${String(e.num).padStart(2, '0')} • ${e.brand} (${e.patrimony})</option>`).join('')
    : '<option value="">Nenhum equipamento disponível</option>';
}

function loadTodayBookingIntoClassroom() {
  const db = getDB();
  const today = new Date().toISOString().slice(0, 10);
  const myBooking = db.bookings.find(b => b.status === 'Ativo' && b.date === today && b.teacherId === currentUser.id);
  if (!myBooking) {
    alert('Você não possui reservas agendadas para hoje.');
    return;
  }

  document.getElementById('cls-shift').value = myBooking.shift;
  renderClassroomPeriodsAndClasses();

  document.querySelectorAll('input[name="cls-class"]').forEach(cb => {
    cb.checked = cb.value === myBooking.className;
  });
  document.querySelectorAll('input[name="cls-period"]').forEach(cb => {
    cb.checked = myBooking.periodIds.includes(cb.value);
  });

  alert(`Reserva carregada: Turma ${myBooking.className} • ${myBooking.qty}× ${myBooking.eqType} (${myBooking.periodLabels.join(', ')}).`);
}

function registerClassroomLoan() {
  const db = getDB();
  const shift = document.getElementById('cls-shift').value;
  const studentName = document.getElementById('cls-student-name').value.trim();
  const eqId = document.getElementById('cls-equipment-select').value;
  const selectedClasses = [...document.querySelectorAll('input[name="cls-class"]:checked')].map(el => el.value);
  const selectedPeriodIds = [...document.querySelectorAll('input[name="cls-period"]:checked')].map(el => el.value);

  if (!selectedClasses.length) return alert('Selecione ao menos uma turma.');
  if (!selectedPeriodIds.length) return alert('Selecione ao menos uma aula da grade.');
  if (!studentName) return alert('Informe o nome do estudante.');
  if (!eqId) return alert('Selecione um equipamento disponível.');

  const eq = db.equipments.find(e => e.id === eqId);
  if (!eq || eq.status !== 'Disponível') return alert('Equipamento indisponível.');

  let totalMinutes = 0;
  const periodLabels = selectedPeriodIds.map(pid => {
    const p = db.school.periods.find(x => x.id === pid);
    if (p) {
      totalMinutes += calcPeriodMinutes(p.start, p.end);
      return `${p.name} (${p.start} - ${p.end})`;
    }
    totalMinutes += 45;
    return pid;
  });

  eq.status = 'Em Uso';
  const loan = {
    id: 'ln-' + Date.now(),
    equipmentId: eq.id,
    equipmentLabel: `#${String(eq.num).padStart(2, '0')} ${eq.brand} (${eq.patrimony})`,
    studentName,
    classNames: selectedClasses,
    shift,
    periodLabels,
    durationMinutes: totalMinutes,
    teacherId: currentUser.id,
    teacherName: currentUser.name,
    createdAt: new Date().toISOString(),
    returnedAt: null,
    status: 'Em Uso'
  };

  db.loans.unshift(loan);
  saveDB(db);
  addAuditLog(currentUser.name, 'Controle em Sala', `Entregou ${loan.equipmentLabel} para ${studentName} (${selectedClasses.join(', ')}) em ${periodLabels.join(', ')}.`);

  document.getElementById('cls-student-name').value = '';
  renderClassroomPeriodsAndClasses();
  renderClassroomActiveLoans();
}

function returnEquipmentLoan(loanId) {
  const db = getDB();
  const loan = db.loans.find(l => l.id === loanId);
  if (!loan || loan.status === 'Devolvido') return;

  loan.status = 'Devolvido';
  loan.returnedAt = new Date().toISOString();

  const eq = db.equipments.find(e => e.id === loan.equipmentId);
  if (eq) eq.status = 'Disponível';

  saveDB(db);
  addAuditLog(currentUser.name, 'Devolução', `Registrou devolução de ${loan.equipmentLabel} usado por ${loan.studentName}.`);
  renderClassroomPeriodsAndClasses();
  renderClassroomActiveLoans();
  renderCustodyView();
  renderInventoryTable();
}

function renderClassroomActiveLoans() {
  const db = getDB();
  const active = db.loans.filter(l => l.status === 'Em Uso');
  document.getElementById('cls-active-count').textContent = `${active.length} em uso`;

  const tbody = document.getElementById('cls-active-tbody');
  tbody.innerHTML = active.length
    ? active.map(l => `
        <tr>
          <td class="p-2.5 font-bold text-slate-800">${l.equipmentLabel}</td>
          <td class="p-2.5">${l.studentName}</td>
          <td class="p-2.5">${l.classNames.join(', ')}</td>
          <td class="p-2.5">${l.periodLabels.join(', ')}</td>
          <td class="p-2.5">${l.teacherName}</td>
          <td class="p-2.5 text-right">
            <button onclick="returnEquipmentLoan('${l.id}')" class="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold">✓ Devolver</button>
          </td>
        </tr>
      `).join('')
    : '<tr><td colspan="6" class="p-4 text-center text-slate-400">Nenhum equipamento em uso no momento.</td></tr>';
}

// ================= 3. POSSE ATUAL =================
function renderCustodyView() {
  const db = getDB();
  const active = db.loans.filter(l => l.status === 'Em Uso');
  const tbody = document.getElementById('custody-tbody');
  tbody.innerHTML = active.length
    ? active.map(l => {
        const eq = db.equipments.find(e => e.id === l.equipmentId);
        return `
          <tr>
            <td class="p-2.5 font-bold">#${eq ? String(eq.num).padStart(2, '0') : '--'} • ${eq ? eq.patrimony : ''}</td>
            <td class="p-2.5">${eq ? eq.brand : l.equipmentLabel} <span class="text-[11px] text-slate-400 font-mono">(${eq ? eq.sn : ''})</span></td>
            <td class="p-2.5 font-semibold">${l.studentName}</td>
            <td class="p-2.5">${l.classNames.join(', ')}</td>
            <td class="p-2.5">${l.teacherName}</td>
            <td class="p-2.5">${l.periodLabels.join(', ')}</td>
            <td class="p-2.5">${new Date(l.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</td>
            <td class="p-2.5 text-right">
              <button onclick="returnEquipmentLoan('${l.id}')" class="px-3 py-1 bg-emerald-600 text-white rounded font-bold">Baixar Devolução</button>
            </td>
          </tr>
        `;
      }).join('')
    : '<tr><td colspan="8" class="p-4 text-center text-slate-400">Todos os equipamentos estão guardados e disponíveis.</td></tr>';
}

// ================= 4. INVENTÁRIO GERAL & TROCA EM GARANTIA =================
function toggleImeiField() {
  const type = document.getElementById('inv-type').value;
  const box = document.getElementById('inv-imei-box');
  if (type === 'Tablet' || type === 'Smartphone') box.classList.remove('opacity-40');
  else box.classList.add('opacity-40');
}

document.getElementById('inv-add-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = getDB();
  const nextNum = db.equipments.length ? Math.max(...db.equipments.map(x => x.num)) + 1 : 1;

  const newEq = {
    id: 'eq-' + Date.now(),
    num: nextNum,
    type: document.getElementById('inv-type').value,
    brand: document.getElementById('inv-brand').value.trim(),
    patrimony: document.getElementById('inv-patrimony').value.trim(),
    sn: document.getElementById('inv-sn').value.trim(),
    imei: document.getElementById('inv-imei').value.trim(),
    ean: document.getElementById('inv-ean').value.trim(),
    status: 'Disponível'
  };

  db.equipments.push(newEq);
  saveDB(db);
  addAuditLog(currentUser.name, 'Inventário', `Cadastrou #${String(nextNum).padStart(2, '0')} ${newEq.brand} (Patrimônio: ${newEq.patrimony}, S/N: ${newEq.sn}).`);
  this.reset();
  renderInventoryTable();
  renderClassroomPeriodsAndClasses();
  renderLabelsSelectionGrid();
});

function toggleBatchInventoryModal(show) {
  document.getElementById('modal-batch-inv').classList.toggle('hidden', !show);
}

function processBatchInventory() {
  const db = getDB();
  const type = document.getElementById('batch-type').value;
  const brand = document.getElementById('batch-brand').value.trim();
  const lines = document.getElementById('batch-lines').value.split('
').map(l => l.trim()).filter(Boolean);

  if (!brand || !lines.length) {
    alert('Informe a marca/modelo e ao menos uma linha com S/N.');
    return;
  }

  let nextNum = db.equipments.length ? Math.max(...db.equipments.map(x => x.num)) + 1 : 1;
  lines.forEach(line => {
    const parts = line.split(',').map(p => p.trim());
    const sn = parts[0];
    const patrimony = parts[1] || `PAT-${1000 + nextNum}`;
    const imei = parts[2] || '';
    const ean = parts[3] || '';

    db.equipments.push({
      id: 'eq-' + Date.now() + '-' + nextNum,
      num: nextNum,
      type,
      brand,
      patrimony,
      sn,
      imei,
      ean,
      status: 'Disponível'
    });
    nextNum++;
  });

  saveDB(db);
  addAuditLog(currentUser.name, 'Inventário em Lote', `Importou ${lines.length} unidade(s) de ${brand}.`);
  document.getElementById('batch-lines').value = '';
  toggleBatchInventoryModal(false);
  renderInventoryTable();
  renderClassroomPeriodsAndClasses();
  renderLabelsSelectionGrid();
  alert(`${lines.length} equipamentos cadastrados com sucesso!`);
}

function openWarrantyModal(eqId) {
  const db = getDB();
  const eq = db.equipments.find(e => e.id === eqId);
  if (!eq) return;

  document.getElementById('war-eq-id').value = eq.id;
  document.getElementById('war-eq-title').textContent = `Equipamento #${String(eq.num).padStart(2, '0')} • ${eq.brand} • Patrimônio: ${eq.patrimony} (S/N atual: ${eq.sn})`;
  document.getElementById('war-new-sn').value = '';
  document.getElementById('war-new-imei').value = eq.imei || '';
  document.getElementById('war-new-ean').value = eq.ean || '';
  document.getElementById('war-protocol').value = '';
  document.getElementById('modal-warranty').classList.remove('hidden');
}

function closeWarrantyModal() {
  document.getElementById('modal-warranty').classList.add('hidden');
}

function confirmWarrantySwap() {
  const db = getDB();
  const eqId = document.getElementById('war-eq-id').value;
  const newSn = document.getElementById('war-new-sn').value.trim();
  const newImei = document.getElementById('war-new-imei').value.trim();
  const newEan = document.getElementById('war-new-ean').value.trim();
  const protocol = document.getElementById('war-protocol').value.trim();

  if (!newSn || !protocol) {
    alert('Informe o novo S/N e o protocolo/motivo da troca em garantia.');
    return;
  }

  const eq = db.equipments.find(e => e.id === eqId);
  if (!eq) return;

  const oldSn = eq.sn;
  eq.sn = newSn;
  eq.imei = newImei;
  eq.ean = newEan;

  saveDB(db);
  addAuditLog(currentUser.name, 'Troca em Garantia', `Equipamento #${String(eq.num).padStart(2, '0')} (${eq.patrimony}) teve S/N alterado de [${oldSn}] para [${newSn}]. Motivo: ${protocol}.`);
  closeWarrantyModal();
  renderInventoryTable();
  renderLabelsSelectionGrid();
  alert('Substituição em garantia registrada mantendo o Nº e Patrimônio!');
}

function renderInventoryTable() {
  const db = getDB();
  const tbody = document.getElementById('inv-tbody');
  tbody.innerHTML = db.equipments.map(eq => `
    <tr class="hover:bg-slate-50">
      <td class="p-2.5 font-extrabold text-blue-700">#${String(eq.num).padStart(2, '0')}</td>
      <td class="p-2.5"><span class="font-bold">${eq.brand}</span> <span class="text-[11px] text-slate-400">(${eq.type})</span></td>
      <td class="p-2.5 font-semibold">${eq.patrimony}</td>
      <td class="p-2.5 font-mono">${eq.sn}</td>
      <td class="p-2.5 font-mono text-[11px] text-slate-500">${eq.imei ? 'IMEI: ' + eq.imei + '<br>' : ''}${eq.ean ? 'EAN: ' + eq.ean : ''}</td>
      <td class="p-2.5">
        <span class="px-2 py-0.5 rounded text-[11px] font-semibold ${eq.status === 'Disponível' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${eq.status}</span>
      </td>
      <td class="p-2.5 text-right">
        <button onclick="openWarrantyModal('${eq.id}')" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded font-semibold">🔄 Troca Garantia / S/N</button>
      </td>
    </tr>
  `).join('');
}

// ================= 7. AUDITORIA & LOGS =================
function renderAuditLogs() {
  const db = getDB();
  document.getElementById('audit-tbody').innerHTML = db.logs.map(lg => `
    <tr>
      <td class="p-2.5 whitespace-nowrap text-slate-500">${new Date(lg.timestamp).toLocaleString('pt-BR')}</td>
      <td class="p-2.5 font-semibold">${lg.user}</td>
      <td class="p-2.5"><span class="px-2 py-0.5 bg-slate-100 rounded font-semibold">${lg.category}</span></td>
      <td class="p-2.5">${lg.description}</td>
    </tr>
  `).join('');
}

// ================= 8. ADMINISTRAÇÃO (GRADE HORÁRIA, DISCIPLINAS, USUÁRIOS & FÉRIAS) =================
document.getElementById('adm-period-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = getDB();
  const shift = document.getElementById('adm-per-shift').value;
  const name = document.getElementById('adm-per-name').value.trim();
  const start = document.getElementById('adm-per-start').value;
  const end = document.getElementById('adm-per-end').value;

  db.school.periods.push({ id: 'p-' + Date.now(), shift, name, start, end });
  saveDB(db);
  addAuditLog(currentUser.name, 'Grade Horária', `Adicionou ${name} (${start}-${end}) no turno ${shift}.`);
  this.reset();
  renderAdminPanel();
  renderClassroomPeriodsAndClasses();
});

function deletePeriod(id) {
  const db = getDB();
  db.school.periods = db.school.periods.filter(p => p.id !== id);
  saveDB(db);
  renderAdminPanel();
  renderClassroomPeriodsAndClasses();
}

document.getElementById('adm-subject-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = getDB();
  const val = document.getElementById('adm-subject-name').value.trim();
  if (val && !db.school.subjects.includes(val)) {
    db.school.subjects.push(val);
    saveDB(db);
  }
  this.reset();
  renderAdminPanel();
});

document.getElementById('adm-class-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = getDB();
  const name = document.getElementById('adm-class-name').value.trim();
  const shift = document.getElementById('adm-class-shift').value;
  if (name) {
    db.school.classes.push({ id: 'c-' + Date.now(), name, shift });
    saveDB(db);
  }
  this.reset();
  renderAdminPanel();
  renderClassroomPeriodsAndClasses();
});

document.getElementById('adm-user-form').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = getDB();
  const newUser = {
    id: 'u-' + Date.now(),
    name: document.getElementById('adm-usr-name').value.trim(),
    email: document.getElementById('adm-usr-email').value.trim(),
    password: '123456',
    role: document.getElementById('adm-usr-role').value,
    subject: document.getElementById('adm-usr-subject').value,
    blocked: false,
    vacationStart: '',
    vacationEnd: '',
    vacationReason: ''
  };
  db.users.push(newUser);
  saveDB(db);
  addAuditLog(currentUser.name, 'Gestão de Usuários', `Cadastrou ${newUser.name} (${newUser.role} - ${newUser.subject}).`);
  this.reset();
  renderAdminPanel();
});

function toggleUserBlock(userId) {
  const db = getDB();
  const u = db.users.find(x => x.id === userId);
  if (!u || u.id === currentUser.id) return;
  u.blocked = !u.blocked;
  saveDB(db);
  addAuditLog(currentUser.name, 'Gestão de Usuários', `${u.blocked ? 'Bloqueou' : 'Desbloqueou'} o acesso de ${u.name}.`);
  renderAdminPanel();
}

function openVacationModal(userId) {
  const db = getDB();
  const u = db.users.find(x => x.id === userId);
  if (!u) return;
  document.getElementById('vac-user-id').value = u.id;
  document.getElementById('vac-user-title').textContent = `${u.name} (${u.role})`;
  document.getElementById('vac-start').value = u.vacationStart || '';
  document.getElementById('vac-end').value = u.vacationEnd || '';
  document.getElementById('vac-reason').value = u.vacationReason || 'Férias Regulamentares';
  document.getElementById('modal-vacation').classList.remove('hidden');
}

function closeVacationModal() {
  document.getElementById('modal-vacation').classList.add('hidden');
}

function saveUserVacation() {
  const db = getDB();
  const userId = document.getElementById('vac-user-id').value;
  const start = document.getElementById('vac-start').value;
  const end = document.getElementById('vac-end').value;
  const reason = document.getElementById('vac-reason').value.trim();

  if (!start || !end || end < start) {
    alert('Informe datas válidas de início e término.');
    return;
  }

  const u = db.users.find(x => x.id === userId);
  if (!u) return;
  u.vacationStart = start;
  u.vacationEnd = end;
  u.vacationReason = reason;

  // Verificar reservas futuras dentro do período de férias
  const conflictingBookings = db.bookings.filter(b => b.status === 'Ativo' && b.teacherId === u.id && b.date >= start && b.date <= end);
  saveDB(db);
  addAuditLog(currentUser.name, 'Férias Programadas', `Programou afastamento/férias para ${u.name} de ${start} até ${end} (${reason}).`);
  closeVacationModal();
  renderAdminPanel();

  if (conflictingBookings.length > 0) {
    alert(`Atenção: ${u.name} possui ${conflictingBookings.length} reserva(s) agendada(s) neste período de férias. Acesse a aba Agendamentos para cancelar ou realocar para um Professor Eventual.`);
  }
}

function clearUserVacation() {
  const db = getDB();
  const userId = document.getElementById('vac-user-id').value;
  const u = db.users.find(x => x.id === userId);
  if (!u) return;
  u.vacationStart = '';
  u.vacationEnd = '';
  u.vacationReason = '';
  saveDB(db);
  closeVacationModal();
  renderAdminPanel();
}

function renderAdminPanel() {
  const db = getDB();

  // Grade Horária por Turno
  const shifts = ['Manhã', 'Tarde', 'Noturno'];
  document.getElementById('adm-periods-list').innerHTML = shifts.map(sh => {
    const list = db.school.periods.filter(p => p.shift === sh);
    return `
      <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
        <h4 class="font-bold text-xs text-slate-800 uppercase mb-2">${sh}</h4>
        <div class="space-y-1.5 text-xs">
          ${list.map(p => `
            <div class="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-slate-200">
              <span><strong>${p.name}</strong>: ${p.start} - ${p.end}</span>
              <button onclick="deletePeriod('${p.id}')" class="text-red-500 hover:text-red-700 font-bold">×</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');

  // Disciplinas e select no cadastro de usuário
  document.getElementById('adm-subjects-list').innerHTML = db.school.subjects.map(s =>
    `<span class="px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-200 rounded-full text-xs font-semibold">${s}</span>`
  ).join('');
  document.getElementById('adm-usr-subject').innerHTML = db.school.subjects.map(s =>
    `<option value="${s}">${s}</option>`
  ).join('');

  // Turmas
  document.getElementById('adm-classes-list').innerHTML = db.school.classes.map(c =>
    `<span class="px-2.5 py-1 bg-slate-100 text-slate-800 border border-slate-300 rounded-full text-xs font-semibold">${c.name} (${c.shift})</span>`
  ).join('');

  // Tabela de Usuários
  document.getElementById('adm-users-tbody').innerHTML = db.users.map(u => {
    const onVac = isUserOnVacation(u);
    let statusBadge = '<span class="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[11px] font-semibold">Ativo</span>';
    if (u.blocked) {
      statusBadge = '<span class="px-2 py-0.5 bg-red-100 text-red-700 rounded text-[11px] font-semibold">Bloqueado Manual</span>';
    } else if (onVac) {
      statusBadge = `<span class="px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-[11px] font-semibold">🏖️ Em Férias até ${u.vacationEnd}</span>`;
    } else if (u.vacationStart && u.vacationEnd) {
      statusBadge = `<span class="px-2 py-0.5 bg-blue-100 text-blue-800 rounded text-[11px] font-semibold">Férias Prog.: ${u.vacationStart} a ${u.vacationEnd}</span>`;
    }

    return `
      <tr>
        <td class="p-2.5 font-bold">${u.name}</td>
        <td class="p-2.5 text-slate-500">${u.email}</td>
        <td class="p-2.5">${u.role}</td>
        <td class="p-2.5">${u.subject || '-'}</td>
        <td class="p-2.5">${statusBadge}</td>
        <td class="p-2.5 text-right space-x-1">
          <button onclick="openVacationModal('${u.id}')" class="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded font-semibold">🏖️ Férias</button>
          <button onclick="toggleUserBlock('${u.id}')" class="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-semibold">${u.blocked ? '🔓 Desbloquear' : '🔒 Bloquear'}</button>
        </td>
      </tr>
    `;
  }).join('');
}

// Restaurar sessão se ativa
window.addEventListener('DOMContentLoaded', () => {
  const savedId = sessionStorage.getItem('SIGE_SESSION_USER');
  if (savedId) {
    const db = getDB();
    const u = db.users.find(x => x.id === savedId);
    if (u && !u.blocked && !isUserOnVacation(u)) {
      currentUser = u;
      enterApp();
    }
  }
});
