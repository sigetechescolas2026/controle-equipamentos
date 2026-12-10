// ==========================================================================
// service-bookings.js — SIGE-Tech v53 (Agendamentos Antecipados)
// ==========================================================================

window.renderBookingsView = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.bookings)) s.bookings = [];

  const dateEl = document.getElementById('bookingDateInput');
  if (dateEl && !dateEl.value) dateEl.value = todayIsoDate();

  const classSel = document.getElementById('bookingClassSelect');
  if (classSel) {
    const allowed = getAllowedClassesForCurrentUser();
    classSel.innerHTML = '<option value="">Selecione a turma...</option>' +
      allowed.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  }

  const tbody = document.getElementById('bookingsTableBody');
  if (!tbody) return;

  if (!s.bookings.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum agendamento registrado ainda.</td></tr>';
    return;
  }

  tbody.innerHTML = s.bookings.map(b => `
    <tr>
      <td><strong>${formatDateBr(b.date)}</strong></td>
      <td>${escapeHtml(b.slot)}</td>
      <td>${escapeHtml(b.className)}</td>
      <td>${escapeHtml(b.teacher)}</td>
      <td>${b.qty} equip.</td>
      <td>
        <button type="button" class="btn btn-danger btn-sm" onclick="cancelBooking('${b.id}')">Cancelar</button>
      </td>
    </tr>
  `).join('');
};

window.createBooking = function (event) {
  if (event) event.preventDefault();
  const s = getSchool();
  if (!s) { alert('Cadastre uma Unidade Escolar primeiro.'); return; }
  if (!Array.isArray(s.bookings)) s.bookings = [];

  const date = document.getElementById('bookingDateInput')?.value || todayIsoDate();
  const slot = document.getElementById('bookingSlotSelect')?.value || '1ª Aula';
  const classId = document.getElementById('bookingClassSelect')?.value || '';
  const qty = Number(document.getElementById('bookingQtyInput')?.value || 1);
  const teacher = appState.currentSession?.name || 'Docente';

  if (!classId) { alert('Selecione a turma para o agendamento.'); return; }
  const cls = (s.classes || []).find(c => String(c.id) === String(classId));

  s.bookings.unshift({
    id: 'bkg_' + Date.now(),
    date,
    slot,
    classId,
    className: cls?.name || '-',
    teacher,
    qty,
    createdAt: new Date().toISOString()
  });

  appendAuditLog('AGENDAMENTO_CRIADO', '-', teacher, cls?.name || '-', `${formatDateBr(date)} (${slot}) • ${qty} equip.`);
  saveAppState();
  renderBookingsView();
  notify('Agendamento confirmado!', 'success');
};

window.cancelBooking = function (bookingId) {
  const s = getSchool();
  if (!s) return;
  if (!confirm('Cancelar este agendamento?')) return;
  s.bookings = (s.bookings || []).filter(b => String(b.id) !== String(bookingId));
  saveAppState();
  renderBookingsView();
  notify('Agendamento cancelado.', 'warning');
};
