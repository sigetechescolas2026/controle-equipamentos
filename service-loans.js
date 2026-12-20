// ==========================================================================
// service-loans.js — SIGE-Tech v71 (Controle em Sala, Ocorrências & Relatório)
// Consome helpers unificados do service-db.js
// ==========================================================================

(function () {
  function getEquipSerial(eq) {
    return eq ? (eq.serial || eq.sn || eq.serialNumber || '-') : '-';
  }

  function isEquipBlockedStatus(status) {
    return ['manutencao', 'defeito', 'baixado', 'extraviado'].includes(window.normalizeEquipStatus(status));
  }

  function appendEquipmentIncidentNote(eq, text) {
    if (!eq || !text) return;
    const entry = `[${new Date().toLocaleString('pt-BR')}] ${text}`;
    eq.notes = eq.notes ? `${eq.notes}\n${entry}` : entry;
  }

  function finalizeLoanReturn(s, loan, eq, incidentType, observation, actorName) {
    const type = incidentType || 'normal';
    const obs = (observation || '').trim();
    const responsible = actorName || loan.teacher || window.appState.currentSession?.name || 'Docente';

    loan.status = 'devolvido';
    loan.returnedAt = new Date().toISOString();
    loan.incidentType = type;
    loan.incidentNotes = obs;

    if (type === 'dano_aluno' || type === 'defeito') {
      loan.immobilized = true;
      if (eq) {
        eq.status = 'manutencao';
        appendEquipmentIncidentNote(
          eq,
          `${type === 'dano_aluno' ? 'DANO PROVOCADO POR ALUNO' : 'DEFEITO TÉCNICO'} — Aluno: ${loan.studentName} (RA: ${loan.studentRa}) | Turma: ${loan.className} | Aula: ${loan.slot} | Prof.: ${responsible} | Detalhes: ${obs || 'Não detalhado'}`
        );
      }
      window.appendAuditLog(
        type === 'dano_aluno' ? 'DANO_ALUNO' : 'DEFEITO_TECNICO',
        loan.patrimony,
        responsible,
        loan.className,
        `IMOBILIZADO — Aluno: ${loan.studentName} | Aula: ${loan.slot} | Obs: ${obs || 'Sem detalhes'}`
      );
      window.saveAppState();
      if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
      window.notify(`⚠️ Ocorrência registrada! Equipamento #${String(loan.equipNum || 0).padStart(2, '0')} imobilizado em manutenção.`, 'warning');
      return;
    }

    loan.immobilized = false;
    if (eq && window.normalizeEquipStatus(eq.status) === 'em_uso') eq.status = 'disponivel';
    window.appendAuditLog('DEVOLUCAO_SALA', loan.patrimony, responsible, loan.className, `Aluno: ${loan.studentName}${obs ? ' | Obs: ' + obs : ''}`);
    window.saveAppState();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify(`Equipamento #${String(loan.equipNum || 0).padStart(2, '0')} devolvido com sucesso!`, 'success');
  }

  window.renderLoansView = function () {
    const s = window.getSchool();
    if (!s) return;
    if (!Array.isArray(s.loans)) s.loans = [];
    if (!Array.isArray(s.classes)) s.classes = [];
    window.getUnifiedEquipments(s);

    window.getAllEls('roomDateInput').forEach(el => { if (!el.value) el.value = window.todayIsoDate(); });
    window.getAllEls('roomTeacherInput').forEach(el => { if (!el.value) el.value = window.appState.currentSession?.name || ''; });

    const allowed = typeof window.getAllowedClassesForCurrentUser === 'function' ? window.getAllowedClassesForCurrentUser() : s.classes;
    const activeClassVal = window.getActiveEl('roomClassSelect')?.value || '';
    const classOptionsHtml = '<option value="">Selecione a turma...</option>' + allowed.map(c => `<option value="${window.escapeHtml(c.id)}">${window.escapeHtml(c.name)}</option>`).join('');
    window.getAllEls('roomClassSelect').forEach(sel => {
      const prev = sel.value || activeClassVal;
      sel.innerHTML = classOptionsHtml;
      if (prev && allowed.some(c => String(c.id) === String(prev))) sel.value = prev;
    });

    const activeRepClassVal = window.getActiveEl('reportClassSelect')?.value || '';
    const repClassOptionsHtml = '<option value="">Todas as turmas do dia...</option>' + allowed.map(c => `<option value="${window.escapeHtml(c.id)}">${window.escapeHtml(c.name)}</option>`).join('');
    window.getAllEls('reportClassSelect').forEach(sel => {
      const prevRep = sel.value || activeRepClassVal;
      sel.innerHTML = repClassOptionsHtml;
      if (prevRep && allowed.some(c => String(c.id) === String(prevRep))) sel.value = prevRep;
      else if (activeClassVal && allowed.some(c => String(c.id) === String(activeClassVal))) sel.value = activeClassVal;
    });

    const currentRoomDate = window.getActiveEl('roomDateInput')?.value || window.todayIsoDate();
    window.getAllEls('reportDateInput').forEach(el => { if (!el.value) el.value = currentRoomDate; });
    window.getAllEls('reportWhatsappInput').forEach(el => { if (!el.value) el.value = localStorage.getItem('sige_report_whatsapp_' + s.id) || s.phone || ''; });
    window.getAllEls('reportEmailInput').forEach(el => { if (!el.value) el.value = localStorage.getItem('sige_report_email_' + s.id) || s.email || ''; });

    const slots = s.scheduleSlots || ['1ª Aula','2ª Aula','3ª Aula','4ª Aula','5ª Aula','6ª Aula'].map((label, i) => ({ id: 'slot_' + (i + 1), label }));
    const slotsHtml = slots.map(sl => `<option value="${window.escapeHtml(sl.label)}">${window.escapeHtml(sl.label)}</option>`).join('');
    window.getAllEls('roomSlotSelect').forEach(sel => { if (sel.options.length <= 1) sel.innerHTML = slotsHtml; });

    if (activeClassVal) window.onRoomClassChange();
    else { window.renderRoomActiveLoansTable(); window.renderActivePosseView(); window.updateClassReportPreviewHint(); }
  };

  window.onRoomClassChange = function () {
    const s = window.getSchool();
    const classId = window.getActiveEl('roomClassSelect')?.value || '';
    window.getAllEls('roomClassSelect').forEach(sel => { if (sel.value !== classId) sel.value = classId; });
    const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
    const stuHtml = '<option value="">Ou selecione o aluno na lista...</option>' + (cls?.students || []).map(st => `<option value="${window.escapeHtml(st.ra)}">${window.escapeHtml(st.name)} (RA: ${window.escapeHtml(st.ra)})</option>`).join('');
    window.getAllEls('roomStudentSelect').forEach(sel => { sel.innerHTML = stuHtml; });
    if (classId) window.getAllEls('reportClassSelect').forEach(sel => { sel.value = classId; });
    window.renderRoomActiveLoansTable();
    window.updateClassReportPreviewHint();
  };

  window.registerRoomLoanOrReturn = function (event) {
    if (event) event.preventDefault();
    const s = window.getSchool();
    if (!s) { alert('Nenhuma Unidade Escolar selecionada.'); return; }
    const form = event?.target?.closest('form');
    const getField = id => form?.querySelector('#' + id) || window.getActiveEl(id);

    const classId = getField('roomClassSelect')?.value || '';
    const date = getField('roomDateInput')?.value || window.todayIsoDate();
    const teacher = (getField('roomTeacherInput')?.value || window.appState.currentSession?.name || '').trim();
    const slot = getField('roomSlotSelect')?.value || '1ª Aula';
    const equipCode = (getField('roomEquipCodeInput')?.value || '').trim();
    const studentCode = (getField('roomStudentCodeInput')?.value || getField('roomStudentSelect')?.value || '').trim();
    const incidentType = getField('roomIncidentTypeSelect')?.value || 'normal';
    const observation = (getField('roomObservationInput')?.value || '').trim();

    if (!equipCode) { alert('Bipe ou digite o Patrimônio / Número do Equipamento.'); return; }
    const equips = window.getUnifiedEquipments(s);
    const cleanNum = equipCode.replace(/^#/, '');
    const eq = equips.find(e =>
      String(e.patrimony || e.patrimonio || '').toLowerCase() === equipCode.toLowerCase() ||
      String(getEquipSerial(e)).toLowerCase() === equipCode.toLowerCase() ||
      String(e.num ?? e.number ?? '') === cleanNum ||
      String(Number(e.num ?? e.number ?? -1)) === String(Number(cleanNum))
    );
    if (!eq) { alert(`Equipamento "${equipCode}" não encontrado no inventário.`); return; }

    const activeLoan = (s.loans || []).find(l => String(l.equipId) === String(eq.id) && l.status === 'ativo');
    if (activeLoan) {
      if ((incidentType === 'dano_aluno' || incidentType === 'defeito') && !observation) {
        alert('Informe no campo de observação o que aconteceu com o equipamento.');
        getField('roomObservationInput')?.focus();
        return;
      }
      finalizeLoanReturn(s, activeLoan, eq, incidentType, observation, teacher);
      window.getAllEls('roomEquipCodeInput').forEach(el => { el.value = ''; });
      window.getAllEls('roomObservationInput').forEach(el => { el.value = ''; });
      window.getAllEls('roomIncidentTypeSelect').forEach(el => { el.value = 'normal'; });
      window.updateClassReportPreviewHint();
      return;
    }

    if (isEquipBlockedStatus(eq.status)) { alert(`Equipamento #${eq.num || 0} está imobilizado com status "${window.getEquipStatusLabel(eq.status)}".`); return; }
    if (window.isEquipInActiveCustody(s, eq.id)) { alert(`Equipamento #${eq.num || 0} está vinculado a um Termo de Posse individual.`); return; }
    if (!classId) { alert('Selecione a Turma antes de registrar a retirada.'); return; }
    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    if (!cls) { alert('Turma selecionada não encontrada.'); return; }

    let studentName = 'Uso Coletivo / Não informado', studentRa = studentCode || '-';
    if (studentCode && cls.students) {
      const st = cls.students.find(x => String(x.ra).toLowerCase() === studentCode.toLowerCase() || String(x.name).toLowerCase().includes(studentCode.toLowerCase()));
      if (st) { studentName = st.name; studentRa = st.ra; } else studentName = studentCode;
    }

    if (!Array.isArray(s.loans)) s.loans = [];
    const eqNum = eq.num ?? eq.number ?? 0;
    s.loans.unshift({
      id: 'loan_' + Date.now(), equipId: eq.id, equipNum: eqNum, patrimony: eq.patrimony || eq.patrimonio || '',
      equipSerial: getEquipSerial(eq), equipLabel: window.formatEquipBadge(eq),
      classId: cls.id, className: cls.name, studentName, studentRa, teacher: teacher || 'Docente',
      date, slot, status: 'ativo', incidentType: 'normal', incidentNotes: observation, immobilized: false, createdAt: new Date().toISOString()
    });
    eq.status = 'em_uso';
    window.appendAuditLog('RETIRADA_SALA', eq.patrimony || eq.serial || `#${eqNum}`, teacher, cls.name, `Aluno: ${studentName} (${slot})${observation ? ' | Obs: ' + observation : ''}`);
    window.saveAppState();
    window.getAllEls('roomEquipCodeInput').forEach(el => { el.value = ''; });
    window.getAllEls('roomStudentCodeInput').forEach(el => { el.value = ''; });
    window.getAllEls('roomObservationInput').forEach(el => { el.value = ''; });
    window.getAllEls('roomIncidentTypeSelect').forEach(el => { el.value = 'normal'; });
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.updateClassReportPreviewHint();
    window.notify(`Equipamento #${eqNum} entregue para ${studentName}!`, 'success');
  };

  window.openLoanIncidentModal = function (loanId) {
    const s = window.getSchool();
    const loan = (s?.loans || []).find(l => String(l.id) === String(loanId) && l.status === 'ativo');
    if (!loan) { window.notify('Empréstimo ativo não encontrado.', 'warning'); return; }
    const eq = window.getUnifiedEquipments(s).find(e => String(e.id) === String(loan.equipId));
    document.getElementById('incidentLoanIdInput').value = loan.id;
    document.getElementById('incidentLoanInfoBox').innerHTML =
      `<strong>Equipamento:</strong> #${String(loan.equipNum || 0).padStart(2, '0')} — Patr: ${window.escapeHtml(loan.patrimony || '-')} (S/N: ${window.escapeHtml(loan.equipSerial || getEquipSerial(eq))})<br/>` +
      `<strong>Aluno:</strong> ${window.escapeHtml(loan.studentName)} (RA: ${window.escapeHtml(loan.studentRa)})<br/>` +
      `<strong>Turma / Aula:</strong> ${window.escapeHtml(loan.className)} • ${window.escapeHtml(loan.slot)}`;
    document.getElementById('incidentModalTypeSelect').value = 'dano_aluno';
    document.getElementById('incidentModalNotesInput').value = '';
    window.openModal('loanIncidentModal');
  };

  window.confirmLoanIncidentReturn = function () {
    const s = window.getSchool();
    const loanId = document.getElementById('incidentLoanIdInput')?.value || '';
    const incidentType = document.getElementById('incidentModalTypeSelect')?.value || 'dano_aluno';
    const notes = (document.getElementById('incidentModalNotesInput')?.value || '').trim();
    if ((incidentType === 'dano_aluno' || incidentType === 'defeito') && !notes) { alert('Descreva a ocorrência ou o dano antes de confirmar.'); return; }
    const loan = (s?.loans || []).find(l => String(l.id) === String(loanId) && l.status === 'ativo');
    if (loan) {
      const eq = window.getUnifiedEquipments(s).find(e => String(e.id) === String(loan.equipId));
      finalizeLoanReturn(s, loan, eq, incidentType, notes, window.appState.currentSession?.name || loan.teacher || 'Docente');
    }
    window.closeModal('loanIncidentModal');
    window.updateClassReportPreviewHint();
  };

  window.returnSingleLoan = function (loanId) {
    const s = window.getSchool();
    const loan = (s?.loans || []).find(l => String(l.id) === String(loanId) && l.status === 'ativo');
    if (!loan) return;
    const eq = window.getUnifiedEquipments(s).find(e => String(e.id) === String(loan.equipId));
    finalizeLoanReturn(s, loan, eq, 'normal', '', loan.teacher);
    window.updateClassReportPreviewHint();
  };

  window.returnAllActiveLoans = function () {
    const s = window.getSchool();
    const active = (s?.loans || []).filter(l => l.status === 'ativo');
    if (!active.length) { window.notify('Não há equipamentos em uso no momento.', 'info'); return; }
    if (!confirm(`Confirmar devolução normal em lote de ${active.length} equipamento(s) em uso?`)) return;
    const equips = window.getUnifiedEquipments(s);
    active.forEach(l => {
      l.status = 'devolvido'; l.returnedAt = new Date().toISOString(); if (!l.incidentType) l.incidentType = 'normal';
      const eq = equips.find(e => String(e.id) === String(l.equipId));
      if (eq && window.normalizeEquipStatus(eq.status) === 'em_uso') eq.status = 'disponivel';
    });
    window.appendAuditLog('DEVOLUCAO_LOTE', '-', window.appState.currentSession?.name || 'Admin', s.name, `${active.length} equipamentos devolvidos`);
    window.saveAppState();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.updateClassReportPreviewHint();
    window.notify(`${active.length} equipamento(s) devolvido(s)!`, 'success');
  };

  window.renderRoomActiveLoansTable = function () {
    const s = window.getSchool();
    const tbodies = window.getAllEls('roomLoansTableBody');
    if (!tbodies.length) return;
    const active = (s?.loans || []).filter(l => l.status === 'ativo');
    const html = !active.length
      ? '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum equipamento em uso nas salas no momento.</td></tr>'
      : active.map(l => `<tr><td><strong>#${String(l.equipNum || 0).padStart(2, '0')}</strong> <small>(${window.escapeHtml(l.patrimony || '-')})</small></td><td>${window.escapeHtml(l.studentName)}<br/><small class="muted-hint">RA: ${window.escapeHtml(l.studentRa)}</small></td><td>${window.escapeHtml(l.className)}</td><td>${window.escapeHtml(l.slot)}</td><td>${window.escapeHtml(l.teacher)}</td><td style="white-space:nowrap;"><button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${window.escapeHtml(l.id)}')">↩️ Devolver</button> <button type="button" class="btn btn-danger btn-sm" onclick="openLoanIncidentModal('${window.escapeHtml(l.id)}')">⚠️ Ocorrência / Dano</button></td></tr>`).join('');
    tbodies.forEach(tb => { tb.innerHTML = html; });
  };

  window.renderActivePosseView = function () {
    const s = window.getSchool();
    const tbodies = window.getAllEls('activePosseTableBody');
    const homeContainers = window.getAllEls('homeActivePosseContainer');
    const active = (s?.loans || []).filter(l => l.status === 'ativo');
    if (tbodies.length) {
      const html = !active.length
        ? '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Todo o parque disponível está livre na base.</td></tr>'
        : active.map(l => `<tr><td><strong>${window.escapeHtml(l.equipLabel)}</strong></td><td>${window.escapeHtml(l.studentName)} (${window.escapeHtml(l.studentRa)})</td><td>${window.escapeHtml(l.className)}</td><td>${window.escapeHtml(l.teacher)}</td><td>${window.escapeHtml(l.slot)} • ${window.formatDateBr(l.date)}</td><td style="white-space:nowrap;"><button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${window.escapeHtml(l.id)}')">↩️ Devolver</button> <button type="button" class="btn btn-danger btn-sm" onclick="openLoanIncidentModal('${window.escapeHtml(l.id)}')">⚠️ Ocorrência / Dano</button></td></tr>`).join('');
      tbodies.forEach(tb => { tb.innerHTML = html; });
    }
    if (homeContainers.length) {
      const summaryHtml = !active.length
        ? '<p class="muted-hint" style="margin:0;">Nenhum equipamento alocado em sala neste momento.<br/>Todo o parque disponível está livre.</p>'
        : `<p style="margin:0;"><strong>${active.length} equipamento(s) em uso agora:</strong> ` + active.slice(0, 8).map(l => `<span class="badge badge-warning" style="margin-right:4px;">#${String(l.equipNum).padStart(2, '0')} (${window.escapeHtml(l.className)})</span>`).join('') + '</p>';
      homeContainers.forEach(el => { el.innerHTML = summaryHtml; });
    }
  };

  function buildClassReportPayload() {
    const s = window.getSchool();
    if (!s) return null;
    const classId = window.getActiveEl('reportClassSelect')?.value || '';
    const dateStr = window.getActiveEl('reportDateInput')?.value || window.todayIsoDate();
    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    const loans = (s.loans || []).filter(l => (!dateStr || String(l.date) === String(dateStr)) && (!classId || String(l.classId) === String(classId)));
    const classLabel = cls ? cls.name : 'Todas as Turmas';
    const dateBr = window.formatDateBr(dateStr);
    const incidents = loans.filter(l => l.incidentType === 'dano_aluno' || l.incidentType === 'defeito');
    const lines = [
      `*SIGE-Tech — RELATÓRIO DE CONTROLE EM SALA*`,
      `Escola: ${s.name || 'Unidade Escolar'} | Data: ${dateBr} | Turma: ${classLabel}`,
      `Resumo: ${loans.length} movimentação(ões) | ${incidents.length} ocorrência(s)`,
      `----------------------------------------`
    ];
    loans.forEach((l, idx) => {
      const statusTag = l.status === 'ativo' ? 'EM USO' : (l.incidentType === 'dano_aluno' ? 'DANO POR ALUNO' : (l.incidentType === 'defeito' ? 'DEFEITO TÉCNICO' : 'DEVOLVIDO OK'));
      lines.push(`${idx + 1}. ${l.studentName} (RA: ${l.studentRa}) — #${String(l.equipNum || 0).padStart(2, '0')} [${statusTag}]${l.incidentNotes ? ' | Obs: ' + l.incidentNotes : ''}`);
    });
    return { school: s, classLabel, dateBr, loansCount: loans.length, incidentsCount: incidents.length, subject: `Relatório SIGE-Tech — ${classLabel} (${dateBr})`, text: lines.join('\n') };
  }

  window.updateClassReportPreviewHint = function () {
    const hints = window.getAllEls('classReportSummaryHint');
    if (!hints.length) return;
    const p = buildClassReportPayload();
    const txt = !p ? '' : `${p.loansCount} registro(s) encontrado(s) para ${p.classLabel} em ${p.dateBr}${p.incidentsCount ? ` • ⚠️ ${p.incidentsCount} ocorrência(s)` : ''}.`;
    hints.forEach(el => { el.textContent = txt; });
  };

  window.sendClassReportWhatsApp = function () {
    const p = buildClassReportPayload();
    if (!p) return;
    const rawPhone = (window.getActiveEl('reportWhatsappInput')?.value || '').trim();
    if (rawPhone) localStorage.setItem('sige_report_whatsapp_' + p.school.id, rawPhone);
    let digits = rawPhone.replace(/\D/g, '');
    if (digits && (digits.length === 10 || digits.length === 11)) digits = '55' + digits;
    window.open(digits ? `https://wa.me/${digits}?text=${encodeURIComponent(p.text)}` : `https://api.whatsapp.com/send?text=${encodeURIComponent(p.text)}`, '_blank');
  };

  window.sendClassReportEmail = function () {
    const p = buildClassReportPayload();
    if (!p) return;
    const email = (window.getActiveEl('reportEmailInput')?.value || '').trim();
    if (email) localStorage.setItem('sige_report_email_' + p.school.id, email);
    window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(p.subject)}&body=${encodeURIComponent(p.text)}`;
  };

  window.copyClassReportText = function () {
    const p = buildClassReportPayload();
    if (!p) return;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(p.text).then(() => window.notify('Texto copiado!', 'success')).catch(() => prompt('Copie o texto:', p.text));
    else prompt('Copie o texto:', p.text);
  };
})();
