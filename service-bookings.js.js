// service-bookings.js — SIGE-Tech v51 (Agenda Dinâmica Compartilhada)
function getSchoolScheduleSlots(periodFilter = '') {
  const s = getSchool();
  const defaults = [
    { id: 'slot-m1', period: 'Manhã', label: '1ª Aula', start: '07:00', end: '07:50' },
    { id: 'slot-m2', period: 'Manhã', label: '2ª Aula', start: '07:50', end: '08:40' },
    { id: 'slot-m3', period: 'Manhã', label: '3ª Aula', start: '08:40', end: '09:30' },
    { id: 'slot-m4', period: 'Manhã', label: '4ª Aula', start: '09:50', end: '10:40' },
    { id: 'slot-m5', period: 'Manhã', label: '5ª Aula', start: '10:40', end: '11:30' },
    { id: 'slot-m6', period: 'Manhã', label: '6ª Aula', start: '11:30', end: '12:20' },
    { id: 'slot-t1', period: 'Tarde', label: '1ª Aula Tarde', start: '13:00', end: '13:50' },
    { id: 'slot-t2', period: 'Tarde', label: '2ª Aula Tarde', start: '13:50', end: '14:40' },
    { id: 'slot-t3', period: 'Tarde', label: '3ª Aula Tarde', start: '14:40', end: '15:30' },
    { id: 'slot-t4', period: 'Tarde', label: '4ª Aula Tarde', start: '15:50', end: '16:40' },
    { id: 'slot-t5', period: 'Tarde', label: '5ª Aula Tarde', start: '16:40', end: '17:30' },
    { id: 'slot-t6', period: 'Tarde', label: '6ª Aula Tarde', start: '17:30', end: '18:20' },
    { id: 'slot-n1', period: 'Noturno', label: '1ª Aula Noite', start: '19:00', end: '19:45' },
    { id: 'slot-n2', period: 'Noturno', label: '2ª Aula Noite', start: '19:45', end: '20:30' },
    { id: 'slot-n3', period: 'Noturno', label: '3ª Aula Noite', start: '20:45', end: '21:30' },
    { id: 'slot-n4', period: 'Noturno', label: '4ª Aula Noite', start: '21:30', end: '22:15' }
  ];
  const slots = (s && Array.isArray(s.scheduleSlots) && s.scheduleSlots.length) ? s.scheduleSlots : defaults;
  return periodFilter ? slots.filter(sl => sl.period === periodFilter) : slots;
}

function getAvailableClassroomEquipCount() {
  const s = getSchool();
  if (!s) return 0;
  return (s.equipments || []).filter(eq =>
    (eq.usageMode || 'sala') === 'sala' &&
    eq.status !== 'manutencao' &&
    eq.status !== 'custodia'
  ).length;
}

function getFreeBookingBalance(dateStr, slotId, excludeBookingId = '') {
  const s = getSchool();
  if (!s) return 0;
  const totalSala = getAvailableClassroomEquipCount();
  const reserved = (s.bookings || [])
    .filter(b => b.id !== excludeBookingId && b.status === 'ativa' && b.date === dateStr && (b.slotIds || []).includes(slotId))
    .reduce((acc, b) => acc + (Number(b.qty) || 0), 0);
  return Math.max(0, totalSala - reserved);
}

function renderBookingsView() {
  const s = getSchool();
  if (!s) return;
  s.bookings = Array.isArray(s.bookings) ? s.bookings : [];

  const dateInp = document.getElementById('bkDate');
  if (dateInp && !dateInp.value) dateInp.value = new Date().toISOString().slice(0, 10);
  const selectedDate = dateInp?.value || new Date().toISOString().slice(0, 10);

  // Popular turmas permitidas
  const classSel = document.getElementById('bkClassSelect');
  if (classSel) {
    const u = appState.currentUser;
    const isRestricted = u && (u.role === 'professor' || u.role === 'professor_eventual') && Array.isArray(u.allowedClassIds) && u.allowedClassIds.length > 0;
    const classes = isRestricted ? s.classes.filter(c => u.allowedClassIds.includes(c.id)) : s.classes;
    classSel.innerHTML = classes.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || '')})</option>`).join('');
  }

  // Popular disciplinas
  const subjSel = document.getElementById('bkSubjectSelect');
  if (subjSel) {
    const subjects = (s.subjects && s.subjects.length) ? s.subjects : ['Língua Portuguesa', 'Matemática', 'Ciências / Biologia', 'História', 'Geografia', 'Inglês', 'Arte', 'Educação Física', 'Tecnologia / Robótica', 'Projeto de Vida'];
    subjSel.innerHTML = subjects.map(sub => `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`).join('');
    if (appState.currentUser?.subject && subjects.includes(appState.currentUser.subject)) {
      subjSel.value = appState.currentUser.subject;
    }
  }

  // Renderizar checkboxes de aulas com saldo livre em tempo real
  const slotsBox = document.getElementById('bkSlotsChecklist');
  const periodFilter = document.getElementById('bkPeriodFilter')?.value || '';
  if (slotsBox) {
    const slots = getSchoolScheduleSlots(periodFilter);
    slotsBox.innerHTML = slots.map(sl => {
      const free = getFreeBookingBalance(selectedDate, sl.id);
      const badgeColor = free > 0 ? '#dcfce7; color:#166534' : '#fee2e2; color:#991b1b';
      return `<label style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:7px 10px; border:1px solid #cbd5e1; border-radius:8px; background:#fff; font-size:0.8rem; cursor:pointer;">
        <span><input type="checkbox" name="bkSlotCheck" value="${escapeHtml(sl.id)}" ${free === 0 ? 'disabled' : ''} /> <strong>${escapeHtml(sl.label)}</strong> (${escapeHtml(sl.start)}–${escapeHtml(sl.end)})</span>
        <span style="padding:2px 7px; border-radius:999px; font-weight:700; font-size:0.72rem; background:${badgeColor};">${free} livres</span>
      </label>`;
    }).join('');
  }

  // Tabela da agenda compartilhada
  const tbody = document.getElementById('bookingsTbody');
  if (!tbody) return;
  const list = s.bookings
    .filter(b => b.date >= selectedDate && b.status === 'ativa')
    .sort((a, b) => a.date.localeCompare(b.date));

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Nenhum agendamento ativo a partir desta data.</td></tr>';
    return;
  }

  const allSlots = getSchoolScheduleSlots();
  const isGestao = appState.currentUser && !['professor', 'professor_eventual'].includes(appState.currentUser.role);

  tbody.innerHTML = list.map(b => {
    const slotNames = (b.slotIds || []).map(id => {
      const found = allSlots.find(x => x.id === id);
      return found ? `${found.label} (${found.start})` : id;
    }).join(', ');
    const isOwner = appState.currentUser && b.teacherId === appState.currentUser.id;
    let actions = '';
    if (isOwner || isGestao) {
      actions += `<button type="button" class="btn btn-outline btn-sm" onclick="rescheduleBookingDate('${escapeHtml(b.id)}')">📅 Reagendar</button> `;
      actions += `<button type="button" class="btn btn-danger btn-sm" onclick="cancelBooking('${escapeHtml(b.id)}')">✖ Cancelar</button> `;
    }
    if (isGestao) {
      actions += `<button type="button" class="btn btn-primary btn-sm" onclick="reallocateBookingClass('${escapeHtml(b.id)}')">🔁 Realocar Turma</button>`;
    }
    return `<tr>
      <td><strong>${escapeHtml(b.date.split('-').reverse().join('/'))}</strong><br><small style="color:#475569;">${escapeHtml(slotNames)}</small></td>
      <td><strong>${escapeHtml(b.teacherName)}</strong><br><small style="color:#64748b;">${escapeHtml(b.subject || '')}</small></td>
      <td>${escapeHtml(b.className || '-')}</td>
      <td><span class="badge b-blue">${b.qty} aparelho(s)</span></td>
      <td>${escapeHtml(b.notes || '-')}</td>
      <td style="white-space:nowrap;">${actions || '-'}</td>
    </tr>`;
  }).join('');
}

function createBooking(event) {
  event.preventDefault();
  const s = getSchool();
  if (!s || !appState.currentUser) return;
  s.bookings = Array.isArray(s.bookings) ? s.bookings : [];

  const dateStr = document.getElementById('bkDate')?.value;
  const classId = document.getElementById('bkClassSelect')?.value;
  const subject = document.getElementById('bkSubjectSelect')?.value || '';
  const qty = parseInt(document.getElementById('bkQty')?.value || '1', 10);
  const notes = (document.getElementById('bkNotes')?.value || '').trim();
  const slotIds = Array.from(document.querySelectorAll('input[name="bkSlotCheck"]:checked')).map(el => el.value);

  if (!dateStr || !slotIds.length || qty < 1) {
    notify('Selecione a data, ao menos 1 aula e a quantidade de equipamentos.', 'error');
    return;
  }

  for (const slId of slotIds) {
    const free = getFreeBookingBalance(dateStr, slId);
    if (qty > free) {
      notify(`Saldo insuficiente em uma das aulas selecionadas (disponível: ${free}).`, 'error');
      return;
    }
  }

  const cls = s.classes.find(c => c.id === classId);
  const booking = {
    id: 'bk-' + Date.now(),
    date: dateStr,
    slotIds,
    classId: cls?.id || '',
    className: cls?.name || 'Turma não informada',
    subject,
    qty,
    notes,
    teacherId: appState.currentUser.id,
    teacherName: appState.currentUser.name,
    status: 'ativa',
    createdAt: new Date().toISOString()
  };

  s.bookings.push(booking);
  appendAuditLog('AGENDAMENTO', `${qty} aparelho(s)`, appState.currentUser.name, booking.className, `${dateStr} • ${slotIds.length} aula(s)`);
  saveStateLocalOnly();
  renderBookingsView();
  notify('Reserva registrada na agenda compartilhada!', 'success');
}

function cancelBooking(bookingId) {
  const s = getSchool();
  const bk = (s?.bookings || []).find(b => b.id === bookingId);
  if (!bk) return;
  bk.status = 'cancelada';
  appendAuditLog('CANCELAMENTO_AGENDA', `${bk.qty} aparelho(s)`, bk.teacherName, bk.className, `Data ${bk.date}`);
  saveStateLocalOnly();
  renderBookingsView();
  notify('Agendamento cancelado e saldo liberado!', 'info');
}

function rescheduleBookingDate(bookingId) {
  const s = getSchool();
  const bk = (s?.bookings || []).find(b => b.id === bookingId);
  if (!bk) return;
  const newDate = prompt('Informe a nova data da reserva (AAAA-MM-DD):', bk.date);
  if (!newDate || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) return;
  for (const slId of bk.slotIds) {
    if (bk.qty > getFreeBookingBalance(newDate, slId, bk.id)) {
      notify('Não há saldo livre suficiente nessa nova data.', 'error');
      return;
    }
  }
  bk.date = newDate;
  appendAuditLog('REAGENDAMENTO', `${bk.qty} aparelho(s)`, bk.teacherName, bk.className, `Reagendado para ${newDate}`);
  saveStateLocalOnly();
  renderBookingsView();
  notify('Reserva reagendada com sucesso!', 'success');
}

function reallocateBookingClass(bookingId) {
  const s = getSchool();
  const bk = (s?.bookings || []).find(b => b.id === bookingId);
  if (!bk || !s.classes.length) return;
  const optionsTxt = s.classes.map((c, idx) => `${idx + 1} - ${c.name} (${c.period})`).join('\n');
  const choice = prompt(`Realocar reserva de ${bk.teacherName} para qual turma?\n\n${optionsTxt}`);
  const idx = parseInt(choice || '0', 10) - 1;
  if (idx < 0 || idx >= s.classes.length) return;
  bk.classId = s.classes[idx].id;
  bk.className = s.classes[idx].name;
  appendAuditLog('REALOCACAO_TURMA', `${bk.qty} aparelho(s)`, bk.teacherName, bk.className, `Reserva ${bk.date}`);
  saveStateLocalOnly();
  renderBookingsView();
  notify(`Reserva realocada para ${bk.className}!`, 'success');
}