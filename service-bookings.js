// service-bookings.js — Agenda Dinâmica de Equipamentos (SIGE-Tech v46)

function initBookingsTab() {
  const today = new Date().toISOString().slice(0, 10);
  const filterDate = document.getElementById('bk-filter-date');
  const formDate = document.getElementById('bk-date');
  if (filterDate && !filterDate.value) filterDate.value = today;
  if (formDate && !formDate.value) formDate.value = today;

  populateBookingFormOptions();
  renderBookingsView();
}

function populateBookingFormOptions() {
  const db = getDB();
  const shift = document.getElementById('bk-shift').value;

  // Turmas do turno
  const classSel = document.getElementById('bk-class');
  const classes = db.school.classes.filter(c => c.shift === shift);
  classSel.innerHTML = classes.map(c => `<option value="${c.name}">${c.name} (${c.shift})</option>`).join('');

  // Tipos de equipamentos distintos
  const eqTypeSel = document.getElementById('bk-eq-type');
  const types = [...new Set(db.equipments.map(e => e.type))];
  eqTypeSel.innerHTML = types.map(t => `<option value="${t}">${t}</option>`).join('');

  // Aulas do turno
  const periods = db.school.periods.filter(p => p.shift === shift);
  const perBox = document.getElementById('bk-periods-checkboxes');
  perBox.innerHTML = periods.map(p => `
    <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-blue-50 cursor-pointer">
      <input type="checkbox" name="bk-period" value="${p.id}" onchange="updateBookingLiveStock()" class="rounded text-blue-600" />
      <span><strong>${p.name}</strong> (${p.start}-${p.end})</span>
    </label>
  `).join('');

  // Se for Gestão / Master, permite escolher professor
  const adminBox = document.getElementById('bk-admin-teacher-box');
  const teacherSel = document.getElementById('bk-teacher-select');
  if (isManagerOrMaster()) {
    adminBox.classList.remove('hidden');
    const activeUsers = db.users.filter(u => !u.blocked && !isUserOnVacation(u));
    teacherSel.innerHTML = activeUsers.map(u => `<option value="${u.id}" ${u.id === currentUser.id ? 'selected' : ''}>${u.name} (${u.role})</option>`).join('');
  } else {
    adminBox.classList.add('hidden');
  }

  updateBookingLiveStock();
}

function getAvailableStockForSlot(dateStr, shift, periodId, eqType, ignoreBookingId = null) {
  const db = getDB();
  const operationalTotal = db.equipments.filter(e => e.type === eqType && e.status !== 'Manutenção').length;

  // Subtrai reservas ativas naquele dia/turno/aula
  const reservedQty = db.bookings
    .filter(b => b.status === 'Ativo' && b.date === dateStr && b.shift === shift && b.periodIds.includes(periodId) && b.eqType === eqType && b.id !== ignoreBookingId)
    .reduce((sum, b) => sum + Number(b.qty), 0);

  return Math.max(0, operationalTotal - reservedQty);
}

function updateBookingLiveStock() {
  const dateStr = document.getElementById('bk-date').value;
  const shift = document.getElementById('bk-shift').value;
  const eqType = document.getElementById('bk-eq-type').value;
  const editId = document.getElementById('bk-edit-id').value || null;
  const selectedPeriods = [...document.querySelectorAll('input[name="bk-period"]:checked')].map(el => el.value);
  const feedback = document.getElementById('bk-stock-feedback');

  if (!selectedPeriods.length) {
    feedback.className = 'text-xs font-semibold text-slate-500';
    feedback.textContent = 'Selecione ao menos uma aula para verificar o saldo disponível.';
    return;
  }

  let minAvailable = Infinity;
  selectedPeriods.forEach(pid => {
    const avail = getAvailableStockForSlot(dateStr, shift, pid, eqType, editId);
    if (avail < minAvailable) minAvailable = avail;
  });

  if (minAvailable <= 0) {
    feedback.className = 'text-xs font-bold text-red-600';
    feedback.textContent = `⚠️ Esgotado! Não há ${eqType}(s) livres em uma ou mais aulas selecionadas.`;
  } else {
    feedback.className = 'text-xs font-bold text-emerald-700';
    feedback.textContent = `✅ Saldo livre garantido nas aulas selecionadas: ${minAvailable} ${eqType}(s) disponível(is).`;
  }
}

function saveBooking() {
  const db = getDB();
  const dateStr = document.getElementById('bk-date').value;
  const shift = document.getElementById('bk-shift').value;
  const className = document.getElementById('bk-class').value;
  const eqType = document.getElementById('bk-eq-type').value;
  const qty = parseInt(document.getElementById('bk-qty').value, 10);
  const editId = document.getElementById('bk-edit-id').value || null;
  const selectedPeriodIds = [...document.querySelectorAll('input[name="bk-period"]:checked')].map(el => el.value);

  const today = new Date().toISOString().slice(0, 10);
  if (!dateStr || dateStr < today) {
    alert('Não é permitido agendar para datas passadas.');
    return;
  }
  if (!selectedPeriodIds.length) {
    alert('Selecione pelo menos uma aula da grade horária.');
    return;
  }
  if (!qty || qty < 1) {
    alert('Informe uma quantidade válida de equipamentos.');
    return;
  }

  // Verificar professor alvo
  let targetTeacher = currentUser;
  if (isManagerOrMaster()) {
    const chosenId = document.getElementById('bk-teacher-select').value;
    targetTeacher = db.users.find(u => u.id === chosenId) || currentUser;
  }

  if (isUserOnVacation(targetTeacher, dateStr)) {
    alert(`O(A) docente ${targetTeacher.name} estará em período de férias nesta data.`);
    return;
  }

  // Validação rigorosa de saldo por aula
  for (const pid of selectedPeriodIds) {
    const avail = getAvailableStockForSlot(dateStr, shift, pid, eqType, editId);
    if (qty > avail) {
      const perObj = db.school.periods.find(p => p.id === pid);
      alert(`Saldo insuficiente na ${perObj ? perObj.name : pid}: solicitado ${qty}, mas há apenas ${avail} ${eqType}(s) livre(s).`);
      return;
    }
  }

  const periodLabels = selectedPeriodIds.map(pid => {
    const p = db.school.periods.find(x => x.id === pid);
    return p ? `${p.name} (${p.start}-${p.end})` : pid;
  });

  if (editId) {
    const idx = db.bookings.findIndex(b => b.id === editId);
    if (idx >= 0) {
      db.bookings[idx] = {
        ...db.bookings[idx],
        date: dateStr,
        shift,
        className,
        eqType,
        qty,
        periodIds: selectedPeriodIds,
        periodLabels,
        teacherId: targetTeacher.id,
        teacherName: targetTeacher.name
      };
      addAuditLog(currentUser.name, 'Agendamento', `Reagendou reserva #${editId} para ${dateStr} (${shift}) - ${className} (${qty} ${eqType}).`);
    }
  } else {
    const newBooking = {
      id: 'bk-' + Date.now(),
      date: dateStr,
      shift,
      className,
      eqType,
      qty,
      periodIds: selectedPeriodIds,
      periodLabels,
      teacherId: targetTeacher.id,
      teacherName: targetTeacher.name,
      status: 'Ativo',
      createdAt: new Date().toISOString()
    };
    db.bookings.push(newBooking);
    addAuditLog(currentUser.name, 'Agendamento', `Criou agendamento para ${targetTeacher.name} em ${dateStr} (${shift}) - ${className}: ${qty} ${eqType} (${periodLabels.join(', ')}).`);
  }

  saveDB(db);
  document.getElementById('bk-filter-date').value = dateStr;
  document.getElementById('bk-filter-shift').value = shift;
  resetBookingForm();
  renderBookingsView();
  alert('Agendamento salvo com sucesso!');
}

function resetBookingForm() {
  document.getElementById('bk-edit-id').value = '';
  document.getElementById('bk-form-title').textContent = '+ Nova Reserva de Equipamentos';
  document.getElementById('bk-cancel-edit-btn').classList.add('hidden');
  document.querySelectorAll('input[name="bk-period"]').forEach(cb => cb.checked = false);
  updateBookingLiveStock();
}

function editBooking(bookingId) {
  const db = getDB();
  const b = db.bookings.find(x => x.id === bookingId);
  if (!b) return;

  document.getElementById('bk-edit-id').value = b.id;
  document.getElementById('bk-form-title').textContent = '✏️ Reagendar / Editar Reserva';
  document.getElementById('bk-cancel-edit-btn').classList.remove('hidden');
  document.getElementById('bk-date').value = b.date;
  document.getElementById('bk-shift').value = b.shift;
  populateBookingFormOptions();

  document.getElementById('bk-class').value = b.className;
  document.getElementById('bk-eq-type').value = b.eqType;
  document.getElementById('bk-qty').value = b.qty;
  if (isManagerOrMaster()) {
    document.getElementById('bk-teacher-select').value = b.teacherId;
  }

  document.querySelectorAll('input[name="bk-period"]').forEach(cb => {
    cb.checked = b.periodIds.includes(cb.value);
  });
  updateBookingLiveStock();
  document.getElementById('bk-form-title').scrollIntoView({ behavior: 'smooth' });
}

function cancelBooking(bookingId) {
  if (!confirm('Deseja realmente cancelar este agendamento?')) return;
  const db = getDB();
  const b = db.bookings.find(x => x.id === bookingId);
  if (!b) return;
  b.status = 'Cancelado';
  saveDB(db);
  addAuditLog(currentUser.name, 'Agendamento', `Cancelou reserva de ${b.teacherName} (${b.date} - ${b.className}).`);
  renderBookingsView();
}

function openReallocateModal(bookingId) {
  const db = getDB();
  const b = db.bookings.find(x => x.id === bookingId);
  if (!b) return;
  document.getElementById('real-booking-id').value = b.id;
  document.getElementById('real-booking-info').textContent = `${b.date} (${b.shift}) • Turma ${b.className} • Atual: ${b.teacherName}`;
  const activeUsers = db.users.filter(u => !u.blocked && !isUserOnVacation(u, b.date));
  document.getElementById('real-new-teacher').innerHTML = activeUsers.map(u => `<option value="${u.id}">${u.name} (${u.role})</option>`).join('');
  document.getElementById('modal-reallocate').classList.remove('hidden');
}

function closeReallocateModal() {
  document.getElementById('modal-reallocate').classList.add('hidden');
}

function confirmReallocateBooking() {
  const db = getDB();
  const id = document.getElementById('real-booking-id').value;
  const newTeacherId = document.getElementById('real-new-teacher').value;
  const b = db.bookings.find(x => x.id === id);
  const newUser = db.users.find(u => u.id === newTeacherId);
  if (!b || !newUser) return;

  const oldName = b.teacherName;
  b.teacherId = newUser.id;
  b.teacherName = newUser.name;
  saveDB(db);
  addAuditLog(currentUser.name, 'Realocação Gestão', `Transferiu reserva da turma ${b.className} (${b.date}) de ${oldName} para ${newUser.name}.`);
  closeReallocateModal();
  renderBookingsView();
}

function renderBookingsView() {
  const db = getDB();
  const dateStr = document.getElementById('bk-filter-date').value || new Date().toISOString().slice(0, 10);
  const shift = document.getElementById('bk-filter-shift').value || 'Manhã';

  // Cards de disponibilidade por aula
  const periods = db.school.periods.filter(p => p.shift === shift);
  const types = [...new Set(db.equipments.map(e => e.type))];
  const cardsContainer = document.getElementById('bk-availability-cards');

  cardsContainer.innerHTML = periods.map(p => {
    const stockBadges = types.map(t => {
      const avail = getAvailableStockForSlot(dateStr, shift, p.id, t);
      const color = avail === 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800';
      return `<span class="px-2 py-0.5 rounded text-[11px] font-semibold ${color}">${t}: ${avail} livres</span>`;
    }).join(' ');

    return `
      <div class="p-3 rounded-xl border border-slate-200 bg-slate-50">
        <div class="flex justify-between items-center mb-2">
          <span class="font-bold text-xs text-slate-800">${p.name}</span>
          <span class="text-[11px] text-slate-500">${p.start} às ${p.end}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">${stockBadges}</div>
      </div>
    `;
  }).join('');

  // Lista de reservas da data
  const list = db.bookings.filter(b => b.status === 'Ativo' && b.date === dateStr && b.shift === shift);
  const tbody = document.getElementById('bk-list-tbody');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-slate-400">Nenhuma reserva agendada para este dia e turno.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(b => {
    const canEdit = isManagerOrMaster() || b.teacherId === currentUser.id;
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-2.5 font-medium">${b.date} <span class="text-slate-500">(${b.shift})</span></td>
        <td class="p-2.5">${b.periodLabels.join(', ')}</td>
        <td class="p-2.5 font-bold text-slate-800">${b.className}</td>
        <td class="p-2.5">${b.teacherName}</td>
        <td class="p-2.5"><span class="px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold">${b.qty}× ${b.eqType}</span></td>
        <td class="p-2.5 text-right space-x-1">
          ${canEdit ? `<button onclick="editBooking('${b.id}')" class="px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-800 rounded font-semibold">Reagendar</button>` : ''}
          ${isManagerOrMaster() ? `<button onclick="openReallocateModal('${b.id}')" class="px-2 py-1 bg-indigo-100 hover:bg-indigo-200 text-indigo-800 rounded font-semibold">Realocar Prof.</button>` : ''}
          ${canEdit ? `<button onclick="cancelBooking('${b.id}')" class="px-2 py-1 bg-red-100 hover:bg-red-200 text-red-700 rounded font-semibold">Cancelar</button>` : ''}
        </td>
      </tr>
    `;
  }).join('');
}
