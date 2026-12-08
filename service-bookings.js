// service-bookings.js — SIGE-Tech v51 (Agendamento e Reserva Antecipada de Equipamentos)

function renderBookingsView() {
  const s = getSchool();
  if (!s) return;

  const dateInp = document.getElementById('bookingDateInput');
  if (dateInp && !dateInp.value) {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dateInp.value = `${yyyy}-${mm}-${dd}`;
  }

  // Popular horários
  const slotSel = document.getElementById('bookingScheduleSelect');
  if (slotSel) {
    const prevSlot = slotSel.value;
    const slots = s.scheduleSlots || [];
    slotSel.innerHTML = '<option value="">-- Selecione o Horário --</option>' +
      slots.map(sl => `<option value="${escapeHtml(sl.label)}">${escapeHtml(sl.label)} (${escapeHtml(sl.period || '')})</option>`).join('');
    if (prevSlot) slotSel.value = prevSlot;
  }

  // Popular turmas autorizadas
  const classSel = document.getElementById('bookingClassSelect');
  if (classSel) {
    const prevCls = classSel.value;
    const allowedClasses = getAllowedClassesForCurrentUser();
    classSel.innerHTML = '<option value="">-- Selecione a Turma --</option>' +
      allowedClasses.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || '-')})</option>`).join('');
    if (prevCls && allowedClasses.some(c => c.id === prevCls)) {
      classSel.value = prevCls;
    }
  }

  // Popular professores
  const teacherSel = document.getElementById('bookingTeacherSelect');
  if (teacherSel) {
    const prevTeacher = teacherSel.value;
    const users = (s.users || []).filter(u => !u.blocked);
    teacherSel.innerHTML = '<option value="">-- Selecione o Professor --</option>' +
      users.map(u => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}${u.subject ? ' • ' + escapeHtml(u.subject) : ''}</option>`).join('');
    if (prevTeacher) {
      teacherSel.value = prevTeacher;
    } else if (appState.currentUser) {
      teacherSel.value = appState.currentUser.id;
    }
  }

  // Popular disciplinas
  const subjSel = document.getElementById('bookingSubjectSelect');
  if (subjSel) {
    const prevSubj = subjSel.value;
    const subjects = s.subjects || [];
    subjSel.innerHTML = '<option value="">-- Selecione a Disciplina --</option>' +
      subjects.map(sub => `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`).join('');
    if (prevSubj) subjSel.value = prevSubj;
    else onBookingTeacherChange();
  }

  updateBookingAvailabilityHint();
  renderBookingsTable();
}

function onBookingSlotOrDateChange() {
  updateBookingAvailabilityHint();
}

function onBookingClassChange() {
  const s = getSchool();
  const classId = document.getElementById('bookingClassSelect')?.value;
  const cls = (s.classes || []).find(c => c.id === classId);
  if (!cls) return;

  const slotSel = document.getElementById('bookingScheduleSelect');
  if (slotSel && !slotSel.value && cls.period) {
    const matchingSlot = (s.scheduleSlots || []).find(sl => sl.period === cls.period);
    if (matchingSlot) slotSel.value = matchingSlot.label;
  }
  updateBookingAvailabilityHint();
}

function onBookingTeacherChange() {
  const s = getSchool();
  const teacherId = document.getElementById('bookingTeacherSelect')?.value;
  const teacher = (s.users || []).find(u => u.id === teacherId);
  const subjSel = document.getElementById('bookingSubjectSelect');
  if (teacher && teacher.subject && subjSel && !subjSel.value) {
    const match = (s.subjects || []).find(sub => sub.toLowerCase().includes(teacher.subject.toLowerCase()));
    if (match) subjSel.value = match;
  }
}

function getAvailableCountForBooking(dateStr, slotLabel, category) {
  const s = getSchool();
  if (!s) return { totalUsable: 0, alreadyReserved: 0, remaining: 0 };

  const usableEquips = (s.equipments || []).filter(eq => {
    if (eq.status === 'manutencao' || eq.status === 'baixado') return false;
    if (category && category !== 'Todos' && eq.category !== category) return false;
    return true;
  });

  const activeBookings = (s.bookings || []).filter(b => {
    if (b.status === 'cancelada' || b.status === 'concluida') return false;
    if (dateStr && b.date !== dateStr) return false;
    if (slotLabel && b.scheduleSlot !== slotLabel) return false;
    if (category && category !== 'Todos' && b.category !== 'Todos' && b.category !== category) return false;
    return true;
  });

  const alreadyReserved = activeBookings.reduce((sum, b) => sum + (Number(b.quantity) || 1), 0);
  const remaining = Math.max(0, usableEquips.length - alreadyReserved);
  return { totalUsable: usableEquips.length, alreadyReserved, remaining };
}

function updateBookingAvailabilityHint() {
  const badge = document.getElementById('bookingAvailabilityBadge');
  if (!badge) return;

  const dateStr = document.getElementById('bookingDateInput')?.value || '';
  const slotLabel = document.getElementById('bookingScheduleSelect')?.value || '';
  const category = document.getElementById('bookingEquipCategorySelect')?.value || 'Todos';
  const reqQty = parseInt(document.getElementById('bookingQuantityInput')?.value || '1', 10) || 1;

  if (!dateStr || !slotLabel) {
    badge.textContent = 'Selecione data e horário para calcular disponibilidade...';
    badge.style.background = '#eff6ff';
    badge.style.color = '#1e40af';
    return;
  }

  const info = getAvailableCountForBooking(dateStr, slotLabel, category);
  if (reqQty <= info.remaining) {
    badge.innerHTML = `✅ <strong>${info.remaining} disponível(is)</strong> de ${info.totalUsable} no acervo (${info.alreadyReserved} já reservado(s) neste horário).`;
    badge.style.background = '#ecfdf5';
    badge.style.color = '#065f46';
  } else {
    badge.innerHTML = `⚠️ <strong>Atenção:</strong> Apenas <strong>${info.remaining} disponível(is)</strong> neste horário (solicitado: ${reqQty}).`;
    badge.style.background = '#fef2f2';
    badge.style.color = '#991b1b';
  }
}

async function handleCreateBooking(event) {
  event.preventDefault();
  const s = getSchool();
  if (!s || !s.id) return;

  const date = document.getElementById('bookingDateInput')?.value;
  const scheduleSlot = document.getElementById('bookingScheduleSelect')?.value;
  const classId = document.getElementById('bookingClassSelect')?.value;
  const teacherId = document.getElementById('bookingTeacherSelect')?.value;
  const subject = document.getElementById('bookingSubjectSelect')?.value;
  const category = document.getElementById('bookingEquipCategorySelect')?.value || 'Todos';
  const quantity = parseInt(document.getElementById('bookingQuantityInput')?.value || '1', 10) || 1;
  const notes = (document.getElementById('bookingNotesInput')?.value || '').trim();

  if (!date || !scheduleSlot || !classId || !teacherId || !subject) {
    notify('Preencha todos os campos obrigatórios do agendamento.', 'error');
    return;
  }

  const info = getAvailableCountForBooking(date, scheduleSlot, category);
  if (quantity > info.remaining) {
    notify(`Quantidade indisponível para este horário. Restam apenas ${info.remaining} equipamento(s).`, 'error');
    return;
  }

  const cls = (s.classes || []).find(c => c.id === classId);
  const teacher = (s.users || []).find(u => u.id === teacherId);

  const newBooking = {
    id: 'bkg_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    date,
    scheduleSlot,
    classId,
    className: cls ? cls.name : '-',
    teacherId,
    teacherName: teacher ? teacher.name : (appState.currentUser?.name || '-'),
    subject,
    category,
    quantity,
    notes,
    status: 'confirmada',
    createdAt: new Date().toISOString(),
    createdBy: appState.currentUser?.name || 'Sistema'
  };

  if (!Array.isArray(s.bookings)) s.bookings = [];
  s.bookings.unshift(newBooking);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('bookings', [{
      id: newBooking.id,
      school_id: s.id,
      booking_date: newBooking.date,
      schedule_slot: newBooking.scheduleSlot,
      class_id: newBooking.classId,
      class_name: newBooking.className,
      teacher_id: newBooking.teacherId,
      teacher_name: newBooking.teacherName,
      subject: newBooking.subject,
      category: newBooking.category,
      quantity: newBooking.quantity,
      notes: newBooking.notes,
      status: newBooking.status,
      created_at: newBooking.createdAt
    }]);
  }

  appendAuditLog('AGENDAMENTO', `${quantity}x ${category}`, newBooking.teacherName, s.name, `Reserva para ${formatDateBr(date)} (${scheduleSlot}) - Turma ${newBooking.className}`);
  document.getElementById('bookingNotesInput').value = '';
  renderBookingsView();
  notify('Agendamento registrado com sucesso!', 'success');
}

function renderBookingsTable() {
  const s = getSchool();
  const tbody = document.getElementById('bookingsTableBody');
  const countBadge = document.getElementById('bookingsCountBadge');
  if (!tbody || !s) return;

  const filterDate = document.getElementById('bookingsFilterDate')?.value || '';
  const filterStatus = document.getElementById('bookingsFilterStatus')?.value || 'ativas';

  let list = Array.isArray(s.bookings) ? [...s.bookings] : [];
  if (!isCurrentUserAdmin()) {
    const allowedSet = new Set(getEffectiveAllowedClassIds());
    list = list.filter(b => b.teacherId === appState.currentUser?.id || allowedSet.has(b.classId));
  }

  if (filterDate) {
    list = list.filter(b => b.date === filterDate);
  }
  if (filterStatus === 'ativas') {
    list = list.filter(b => b.status === 'confirmada' || b.status === 'pendente');
  } else if (filterStatus !== 'todas') {
    list = list.filter(b => b.status === filterStatus);
  }

  list.sort((a, b) => `${a.date} ${a.scheduleSlot}`.localeCompare(`${b.date} ${b.scheduleSlot}`));
  if (countBadge) countBadge.textContent = String(list.length);

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px;">Nenhum agendamento encontrado para os filtros selecionados.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(b => {
    const statusBadge = b.status === 'concluida'
      ? '<span class="badge badge-success">Atendida</span>'
      : (b.status === 'cancelada'
        ? '<span class="badge badge-danger">Cancelada</span>'
        : '<span class="badge badge-warning">Reservada</span>');

    const canManage = isCurrentUserAdmin() || b.teacherId === appState.currentUser?.id;
    const actionsHtml = (b.status === 'confirmada' || b.status === 'pendente')
      ? `<div style="display:flex;gap:4px;flex-wrap:wrap;">
          <button type="button" class="btn btn-success btn-xs" onclick="applyBookingToLoanForm('${escapeHtml(b.id)}')" title="Carregar na tela de Empréstimos">▶ Usar Agora</button>
          ${canManage ? `<button type="button" class="btn btn-danger btn-xs" onclick="cancelBooking('${escapeHtml(b.id)}')" title="Cancelar reserva">✕</button>` : ''}
        </div>`
      : '-';

    return `
      <tr>
        <td><strong>${formatDateBr(b.date)}</strong><br/><small class="muted-hint">${escapeHtml(b.scheduleSlot)}</small></td>
        <td><strong>${escapeHtml(b.className)}</strong><br/><small>${escapeHtml(b.teacherName)} • ${escapeHtml(b.subject)}</small></td>
        <td><strong>${b.quantity}x</strong> ${escapeHtml(b.category)}${b.notes ? `<br/><small class="muted-hint">${escapeHtml(b.notes)}</small>` : ''}</td>
        <td>${statusBadge}</td>
        <td>${actionsHtml}</td>
      </tr>
    `;
  }).join('');
}

async function applyBookingToLoanForm(bookingId) {
  const s = getSchool();
  const booking = (s.bookings || []).find(b => b.id === bookingId);
  if (!booking) return;

  booking.status = 'concluida';
  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('bookings', [{
      id: booking.id,
      school_id: s.id,
      booking_date: booking.date,
      schedule_slot: booking.scheduleSlot,
      class_id: booking.classId,
      class_name: booking.className,
      teacher_id: booking.teacherId,
      teacher_name: booking.teacherName,
      subject: booking.subject,
      category: booking.category,
      quantity: booking.quantity,
      notes: booking.notes,
      status: 'concluida',
      created_at: booking.createdAt
    }]);
  }

  switchView('loans');
  const classSel = document.getElementById('loanClassSelect');
  if (classSel) {
    classSel.value = booking.classId;
    if (typeof onLoanClassChange === 'function') onLoanClassChange();
  }
  const teacherSel = document.getElementById('loanTeacherSelect');
  if (teacherSel) teacherSel.value = booking.teacherId;

  const subjSel = document.getElementById('loanSubjectSelect');
  if (subjSel) subjSel.value = booking.subject;

  const slotSel = document.getElementById('loanScheduleSelect');
  if (slotSel) slotSel.value = booking.scheduleSlot;

  const equipSearch = document.getElementById('loanEquipSearch');
  if (equipSearch && booking.category !== 'Todos') {
    equipSearch.value = booking.category;
    if (typeof filterLoanEquipments === 'function') filterLoanEquipments();
  }

  notify(`Reserva carregada na tela de Empréstimos (${booking.className})!`, 'success');
}

async function cancelBooking(bookingId) {
  const s = getSchool();
  const booking = (s.bookings || []).find(b => b.id === bookingId);
  if (!booking) return;
  if (!confirm(`Cancelar a reserva da turma ${booking.className} em ${formatDateBr(booking.date)}?`)) return;

  booking.status = 'cancelada';
  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('bookings', [{
      id: booking.id,
      school_id: s.id,
      booking_date: booking.date,
      schedule_slot: booking.scheduleSlot,
      class_id: booking.classId,
      class_name: booking.className,
      teacher_id: booking.teacherId,
      teacher_name: booking.teacherName,
      subject: booking.subject,
      category: booking.category,
      quantity: booking.quantity,
      notes: booking.notes,
      status: 'cancelada',
      created_at: booking.createdAt
    }]);
  }
  appendAuditLog('CANCELAR_RESERVA', `${booking.quantity}x ${booking.category}`, appState.currentUser?.name || '-', s.name, `Reserva cancelada (${booking.className})`);
  renderBookingsView();
  notify('Agendamento cancelado.', 'info');
}
