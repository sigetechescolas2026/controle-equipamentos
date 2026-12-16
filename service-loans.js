// ==========================================================================
// service-loans.js — SIGE-Tech v68 (Controle em Sala, Janelas Flutuantes,
//                    Ocorrências/Danos & Relatório Gestão)
// ==========================================================================

(function () {
  function getActiveEl(id) {
    const all = document.querySelectorAll('#' + id);
    if (!all.length) return null;
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i].offsetParent !== null) return all[i];
    }
    return all[all.length - 1];
  }

  function getAllEls(id) {
    return Array.from(document.querySelectorAll('#' + id));
  }

  function getSchoolEquipments(s) {
    if (!s) return [];
    if (Array.isArray(s.equipments) && s.equipments.length) return s.equipments;
    if (Array.isArray(s.inventory) && s.inventory.length) return s.inventory;
    if (!Array.isArray(s.equipments)) s.equipments = [];
    return s.equipments;
  }

  function getEquipSerial(eq) {
    if (!eq) return '-';
    return eq.serial || eq.sn || eq.serialNumber || '-';
  }

  function isEquipBlockedStatus(status) {
    const st = String(status || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    return (
      st === 'manutencao' ||
      st === 'em manutencao' ||
      st === 'com defeito' ||
      st === 'defeito' ||
      st === 'baixado' ||
      st === 'extraviado'
    );
  }

  function appendEquipmentIncidentNote(eq, text) {
    if (!eq || !text) return;
    const nowBr = new Date().toLocaleString('pt-BR');
    const entry = `[${nowBr}] ${text}`;
    eq.notes = eq.notes ? `${eq.notes}\n${entry}` : entry;
  }

  function finalizeLoanReturn(s, loan, eq, incidentType, observation, actorName) {
    const type = incidentType || 'normal';
    const obs = (observation || '').trim();
    const responsible = actorName || loan.teacher || appState.currentSession?.name || 'Docente';

    loan.status = 'devolvido';
    loan.returnedAt = new Date().toISOString();
    loan.incidentType = type;
    loan.incidentNotes = obs;

    if (type === 'dano_aluno') {
      loan.immobilized = true;
      if (eq) {
        eq.status = 'manutencao';
        appendEquipmentIncidentNote(
          eq,
          `DANO PROVOCADO POR ALUNO — Aluno: ${loan.studentName} (RA: ${loan.studentRa}) | Turma: ${loan.className} | Aula: ${loan.slot} | Prof.: ${responsible} | Detalhes: ${obs || 'Não detalhado'}`
        );
      }
      appendAuditLog(
        'DANO_ALUNO',
        loan.patrimony,
        responsible,
        loan.className,
        `IMOBILIZADO (Dano por aluno) — Aluno: ${loan.studentName} (RA: ${loan.studentRa}) | Aula: ${loan.slot} | Obs: ${obs || 'Sem detalhes'}`
      );
      saveAppState();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      notify(
        `⚠️ Dano registrado! Equipamento #${String(loan.equipNum || 0).padStart(2, '0')} imobilizado em manutenção.`,
        'warning'
      );
      return;
    }

    if (type === 'defeito') {
      loan.immobilized = true;
      if (eq) {
        eq.status = 'manutencao';
        appendEquipmentIncidentNote(
          eq,
          `DEFEITO TÉCNICO — Turma: ${loan.className} | Aula: ${loan.slot} | Aluno: ${loan.studentName} | Prof.: ${responsible} | Detalhes: ${obs || 'Parou de funcionar em sala'}`
        );
      }
      appendAuditLog(
        'DEFEITO_TECNICO',
        loan.patrimony,
        responsible,
        loan.className,
        `IMOBILIZADO (Defeito técnico) — Aluno: ${loan.studentName} | Aula: ${loan.slot} | Obs: ${obs || 'Parou de funcionar'}`
      );
      saveAppState();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      notify(
        `🔧 Defeito técnico registrado! Equipamento #${String(loan.equipNum || 0).padStart(2, '0')} imobilizado para conserto.`,
        'warning'
      );
      return;
    }

    // Devolução normal (sem dano)
    loan.immobilized = false;
    if (eq && eq.status === 'em_uso') {
      eq.status = 'disponivel';
    }
    const extraDetail = obs ? ` | Obs: ${obs}` : '';
    appendAuditLog(
      'DEVOLUCAO_SALA',
      loan.patrimony,
      responsible,
      loan.className,
      `Aluno: ${loan.studentName}${extraDetail}`
    );
    saveAppState();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify(`Equipamento #${String(loan.equipNum || 0).padStart(2, '0')} devolvido com sucesso!`, 'success');
  }

  window.renderLoansView = function () {
    const s = getSchool();
    if (!s) return;
    if (!Array.isArray(s.loans)) s.loans = [];
    if (!Array.isArray(s.classes)) s.classes = [];
    if (!Array.isArray(s.equipments)) s.equipments = [];

    getAllEls('roomDateInput').forEach(dateEl => {
      if (!dateEl.value) dateEl.value = todayIsoDate();
    });

    getAllEls('roomTeacherInput').forEach(profEl => {
      if (!profEl.value) profEl.value = appState.currentSession?.name || '';
    });

    const allowed = typeof getAllowedClassesForCurrentUser === 'function'
      ? getAllowedClassesForCurrentUser()
      : (s.classes || []);

    const activeClassVal = getActiveEl('roomClassSelect')?.value || '';
    const classOptionsHtml =
      '<option value="">Selecione a turma...</option>' +
      allowed.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');

    getAllEls('roomClassSelect').forEach(classSel => {
      const prev = classSel.value || activeClassVal;
      classSel.innerHTML = classOptionsHtml;
      if (prev && allowed.some(c => String(c.id) === String(prev))) classSel.value = prev;
    });

    const activeRepClassVal = getActiveEl('reportClassSelect')?.value || '';
    const repClassOptionsHtml =
      '<option value="">Todas as turmas do dia...</option>' +
      allowed.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');

    getAllEls('reportClassSelect').forEach(repClassSel => {
      const prevRep = repClassSel.value || activeRepClassVal;
      repClassSel.innerHTML = repClassOptionsHtml;
      if (prevRep && allowed.some(c => String(c.id) === String(prevRep))) {
        repClassSel.value = prevRep;
      } else if (activeClassVal && allowed.some(c => String(c.id) === String(activeClassVal))) {
        repClassSel.value = activeClassVal;
      }
    });

    const currentRoomDate = getActiveEl('roomDateInput')?.value || todayIsoDate();
    getAllEls('reportDateInput').forEach(repDateEl => {
      if (!repDateEl.value) repDateEl.value = currentRoomDate;
    });

    const savedWhats = localStorage.getItem('sige_report_whatsapp_' + s.id) || s.phone || '';
    getAllEls('reportWhatsappInput').forEach(repWhatsEl => {
      if (!repWhatsEl.value) repWhatsEl.value = savedWhats;
    });

    const savedEmail = localStorage.getItem('sige_report_email_' + s.id) || s.email || '';
    getAllEls('reportEmailInput').forEach(repEmailEl => {
      if (!repEmailEl.value) repEmailEl.value = savedEmail;
    });

    const slots = s.scheduleSlots || [
      { id: 'slot_1', label: '1ª Aula' },
      { id: 'slot_2', label: '2ª Aula' },
      { id: 'slot_3', label: '3ª Aula' },
      { id: 'slot_4', label: '4ª Aula' },
      { id: 'slot_5', label: '5ª Aula' },
      { id: 'slot_6', label: '6ª Aula' }
    ];
    const slotsHtml = slots
      .map(sl => `<option value="${escapeHtml(sl.label)}">${escapeHtml(sl.label)}</option>`)
      .join('');

    getAllEls('roomSlotSelect').forEach(slotSel => {
      if (slotSel.options.length <= 1) {
        slotSel.innerHTML = slotsHtml;
      }
    });

    if (activeClassVal) {
      window.onRoomClassChange();
    } else {
      renderRoomActiveLoansTable();
      renderActivePosseView();
      updateClassReportPreviewHint();
    }
  };

  window.onRoomClassChange = function () {
    const s = getSchool();
    const classId = getActiveEl('roomClassSelect')?.value || '';

    getAllEls('roomClassSelect').forEach(sel => {
      if (sel.value !== classId) sel.value = classId;
    });

    const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
    const students = cls?.students || [];
    const stuHtml =
      '<option value="">Ou selecione o aluno na lista...</option>' +
      students
        .map(st => `<option value="${escapeHtml(st.ra)}">${escapeHtml(st.name)} (RA: ${escapeHtml(st.ra)})</option>`)
        .join('');

    getAllEls('roomStudentSelect').forEach(stuSel => {
      stuSel.innerHTML = stuHtml;
    });

    if (classId) {
      getAllEls('reportClassSelect').forEach(repClassSel => {
        repClassSel.value = classId;
      });
    }

    renderRoomActiveLoansTable();
    updateClassReportPreviewHint();
  };

  window.registerRoomLoanOrReturn = function (event) {
    if (event) event.preventDefault();
    const s = getSchool();
    if (!s) {
      alert('Nenhuma Unidade Escolar selecionada.');
      return;
    }

    const form = event?.target?.closest('form');
    const getField = (id) => form?.querySelector('#' + id) || getActiveEl(id);

    const classId = getField('roomClassSelect')?.value || '';
    const date = getField('roomDateInput')?.value || todayIsoDate();
    const teacher = (getField('roomTeacherInput')?.value || appState.currentSession?.name || '').trim();
    const slot = getField('roomSlotSelect')?.value || '1ª Aula';
    const equipCode = (getField('roomEquipCodeInput')?.value || '').trim();
    const studentCode = (
      getField('roomStudentCodeInput')?.value ||
      getField('roomStudentSelect')?.value ||
      ''
    ).trim();
    const incidentType = getField('roomIncidentTypeSelect')?.value || 'normal';
    const observation = (getField('roomObservationInput')?.value || '').trim();

    if (!equipCode) {
      alert('Bipe ou digite o Patrimônio / Número do Equipamento.');
      return;
    }

    const equips = getSchoolEquipments(s);
    const cleanNum = equipCode.replace(/^#/, '');
    const eq = equips.find(
      e =>
        String(e.patrimony || e.patrimonio || '').toLowerCase() === equipCode.toLowerCase() ||
        String(getEquipSerial(e)).toLowerCase() === equipCode.toLowerCase() ||
        String(e.num ?? e.number ?? '') === cleanNum ||
        String(Number(e.num ?? e.number ?? -1)) === String(Number(cleanNum))
    );

    if (!eq) {
      alert(`Equipamento "${equipCode}" não encontrado no inventário desta escola.`);
      return;
    }

    const activeLoan = (s.loans || []).find(l => String(l.equipId) === String(eq.id) && l.status === 'ativo');
    if (activeLoan) {
      if ((incidentType === 'dano_aluno' || incidentType === 'defeito') && !observation) {
        alert('Informe no campo "Observação / Descrição da Ocorrência ou Dano" o que aconteceu com o equipamento.');
        const obsEl = getField('roomObservationInput');
        if (obsEl) obsEl.focus();
        return;
      }

      finalizeLoanReturn(s, activeLoan, eq, incidentType, observation, teacher);

      getAllEls('roomEquipCodeInput').forEach(el => { el.value = ''; });
      getAllEls('roomObservationInput').forEach(el => { el.value = ''; });
      getAllEls('roomIncidentTypeSelect').forEach(el => { el.value = 'normal'; });
      updateClassReportPreviewHint();
      return;
    }

    if (isEquipBlockedStatus(eq.status)) {
      alert(
        `Equipamento #${eq.num || eq.number || 0} (${eq.patrimony || '-'}) está imobilizado com status "${eq.status}" e não pode ser emprestado até liberação da gestão.`
      );
      return;
    }
    if (typeof isEquipInActiveCustody === 'function' && isEquipInActiveCustody(s, eq.id)) {
      alert(`Equipamento #${eq.num || eq.number || 0} está vinculado a um Termo de Posse individual.`);
      return;
    }
    if (!classId) {
      alert('Selecione a Turma antes de registrar a retirada.');
      return;
    }

    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    if (!cls) {
      alert('Turma selecionada não encontrada.');
      return;
    }

    let studentName = 'Uso Coletivo / Não informado';
    let studentRa = studentCode || '-';
    if (studentCode && cls.students) {
      const st = cls.students.find(
        x =>
          String(x.ra).toLowerCase() === studentCode.toLowerCase() ||
          String(x.name).toLowerCase().includes(studentCode.toLowerCase())
      );
      if (st) {
        studentName = st.name;
        studentRa = st.ra;
      } else {
        studentName = studentCode;
      }
    }

    if (!Array.isArray(s.loans)) s.loans = [];
    const eqNum = eq.num ?? eq.number ?? 0;
    s.loans.unshift({
      id: 'loan_' + Date.now(),
      equipId: eq.id,
      equipNum: eqNum,
      patrimony: eq.patrimony || eq.patrimonio || '',
      equipSerial: getEquipSerial(eq),
      equipLabel: typeof formatEquipBadge === 'function' ? formatEquipBadge(eq) : `#${String(eqNum).padStart(2, '0')} (${eq.patrimony || '-'})`,
      classId: cls.id,
      className: cls.name,
      studentName,
      studentRa,
      teacher: teacher || 'Docente',
      date,
      slot,
      status: 'ativo',
      incidentType: 'normal',
      incidentNotes: observation,
      immobilized: false,
      createdAt: new Date().toISOString()
    });

    eq.status = 'em_uso';
    const noteSuffix = observation ? ` | Obs: ${observation}` : '';
    appendAuditLog('RETIRADA_SALA', eq.patrimony || eq.serial || `#${eqNum}`, teacher, cls.name, `Aluno: ${studentName} (${slot})${noteSuffix}`);
    saveAppState();

    getAllEls('roomEquipCodeInput').forEach(el => { el.value = ''; });
    getAllEls('roomStudentCodeInput').forEach(el => { el.value = ''; });
    getAllEls('roomObservationInput').forEach(el => { el.value = ''; });
    getAllEls('roomIncidentTypeSelect').forEach(el => { el.value = 'normal'; });

    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    updateClassReportPreviewHint();
    notify(`Equipamento #${eqNum} entregue para ${studentName}!`, 'success');
  };

  window.openLoanIncidentModal = function (loanId) {
    const s = getSchool();
    if (!s) return;
    const loan = (s.loans || []).find(l => String(l.id) === String(loanId) && l.status === 'ativo');
    if (!loan) {
      notify('Empréstimo ativo não encontrado.', 'warning');
      return;
    }

    const equips = getSchoolEquipments(s);
    const eq = equips.find(e => String(e.id) === String(loan.equipId));
    const sn = loan.equipSerial || getEquipSerial(eq);

    const idEl = document.getElementById('incidentLoanIdInput');
    const infoEl = document.getElementById('incidentLoanInfoBox');
    const typeEl = document.getElementById('incidentModalTypeSelect');
    const notesEl = document.getElementById('incidentModalNotesInput');

    if (idEl) idEl.value = loan.id;
    if (infoEl) {
      infoEl.innerHTML =
        `<strong>Equipamento:</strong> #${String(loan.equipNum || 0).padStart(2, '0')} — Patr: ${escapeHtml(loan.patrimony || '-')} (S/N: ${escapeHtml(sn)})<br/>` +
        `<strong>Aluno:</strong> ${escapeHtml(loan.studentName)} (RA: ${escapeHtml(loan.studentRa)})<br/>` +
        `<strong>Turma / Aula:</strong> ${escapeHtml(loan.className)} • ${escapeHtml(loan.slot)} • Prof.: ${escapeHtml(loan.teacher)}`;
    }
    if (typeEl) typeEl.value = 'dano_aluno';
    if (notesEl) notesEl.value = '';

    if (typeof window.openModal === 'function') {
      window.openModal('loanIncidentModal');
    } else {
      const modal = document.getElementById('loanIncidentModal');
      if (modal) modal.classList.remove('hidden');
    }
    if (notesEl) setTimeout(() => notesEl.focus(), 60);
  };

  window.confirmLoanIncidentReturn = function () {
    const s = getSchool();
    if (!s) return;
    const loanId = document.getElementById('incidentLoanIdInput')?.value || '';
    const incidentType = document.getElementById('incidentModalTypeSelect')?.value || 'dano_aluno';
    const notes = (document.getElementById('incidentModalNotesInput')?.value || '').trim();

    if ((incidentType === 'dano_aluno' || incidentType === 'defeito') && !notes) {
      alert('Por favor, descreva a ocorrência ou o dano antes de confirmar.');
      const notesEl = document.getElementById('incidentModalNotesInput');
      if (notesEl) notesEl.focus();
      return;
    }

    const loan = (s.loans || []).find(l => String(l.id) === String(loanId) && l.status === 'ativo');
    if (!loan) {
      if (typeof closeModal === 'function') closeModal('loanIncidentModal');
      return;
    }

    const equips = getSchoolEquipments(s);
    const eq = equips.find(e => String(e.id) === String(loan.equipId));
    const actor = appState.currentSession?.name || loan.teacher || 'Docente';

    finalizeLoanReturn(s, loan, eq, incidentType, notes, actor);

    if (typeof closeModal === 'function') {
      closeModal('loanIncidentModal');
    } else {
      const modal = document.getElementById('loanIncidentModal');
      if (modal) modal.classList.add('hidden');
    }
    updateClassReportPreviewHint();
  };

  window.returnSingleLoan = function (loanId) {
    const s = getSchool();
    if (!s) return;
    const loan = (s.loans || []).find(l => String(l.id) === String(loanId));
    if (!loan || loan.status !== 'ativo') return;
    const equips = getSchoolEquipments(s);
    const eq = equips.find(e => String(e.id) === String(loan.equipId));
    finalizeLoanReturn(s, loan, eq, 'normal', '', loan.teacher);
    updateClassReportPreviewHint();
  };

  window.returnAllActiveLoans = function () {
    const s = getSchool();
    if (!s) return;
    const active = (s.loans || []).filter(l => l.status === 'ativo');
    if (!active.length) {
      notify('Não há equipamentos em uso no momento.', 'info');
      return;
    }
    if (!confirm(`Confirmar devolução normal em lote de ${active.length} equipamento(s) em uso?`)) return;

    const equips = getSchoolEquipments(s);
    active.forEach(l => {
      l.status = 'devolvido';
      l.returnedAt = new Date().toISOString();
      if (!l.incidentType) l.incidentType = 'normal';
      const eq = equips.find(e => String(e.id) === String(l.equipId));
      if (eq && eq.status === 'em_uso') eq.status = 'disponivel';
    });
    appendAuditLog(
      'DEVOLUCAO_LOTE',
      '-',
      appState.currentSession?.name || 'Admin',
      s.name,
      `${active.length} equipamentos devolvidos`
    );
    saveAppState();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    updateClassReportPreviewHint();
    notify(`${active.length} equipamento(s) devolvido(s)!`, 'success');
  };

  window.renderRoomActiveLoansTable = function () {
    const s = getSchool();
    const tbodies = getAllEls('roomLoansTableBody');
    if (!tbodies.length) return;
    const active = (s?.loans || []).filter(l => l.status === 'ativo');
    const html = !active.length
      ? '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum equipamento em uso nas salas no momento.</td></tr>'
      : active
          .map(
            l => `
      <tr>
        <td><strong>#${String(l.equipNum || 0).padStart(2, '0')}</strong> <small>(${escapeHtml(l.patrimony || '-')})</small></td>
        <td>${escapeHtml(l.studentName)}<br/><small class="muted-hint">RA: ${escapeHtml(l.studentRa)}</small></td>
        <td>${escapeHtml(l.className)}</td>
        <td>${escapeHtml(l.slot)}</td>
        <td>${escapeHtml(l.teacher)}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${escapeHtml(l.id)}')">↩️ Devolver</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="openLoanIncidentModal('${escapeHtml(l.id)}')">⚠️ Ocorrência / Dano</button>
        </td>
      </tr>
    `
          )
          .join('');
    tbodies.forEach(tbody => { tbody.innerHTML = html; });
  };

  window.renderActivePosseView = function () {
    const s = getSchool();
    const tbodies = getAllEls('activePosseTableBody');
    const homeContainers = getAllEls('homeActivePosseContainer');
    const active = (s?.loans || []).filter(l => l.status === 'ativo');

    if (tbodies.length) {
      const html = !active.length
        ? '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Todo o parque disponível está livre na base.</td></tr>'
        : active
            .map(
              l => `
          <tr>
            <td><strong>${escapeHtml(l.equipLabel)}</strong></td>
            <td>${escapeHtml(l.studentName)} (${escapeHtml(l.studentRa)})</td>
            <td>${escapeHtml(l.className)}</td>
            <td>${escapeHtml(l.teacher)}</td>
            <td>${escapeHtml(l.slot)} • ${formatDateBr(l.date)}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${escapeHtml(l.id)}')">↩️ Devolver</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="openLoanIncidentModal('${escapeHtml(l.id)}')">⚠️ Ocorrência / Dano</button>
            </td>
          </tr>
        `
            )
            .join('');
      tbodies.forEach(tbody => { tbody.innerHTML = html; });
    }

    if (homeContainers.length) {
      const summaryHtml = !active.length
        ? '<p class="muted-hint" style="margin:0;">Nenhum equipamento alocado em sala neste momento.<br/>Todo o parque disponível está livre.</p>'
        : `<p style="margin:0;"><strong>${active.length} equipamento(s) em uso agora:</strong> ` +
          active
            .slice(0, 8)
            .map(
              l =>
                `<span class="badge badge-warning" style="margin-right:4px;">#${String(l.equipNum).padStart(2, '0')} (${escapeHtml(l.className)})</span>`
            )
            .join('') +
          `</p>`;
      homeContainers.forEach(el => { el.innerHTML = summaryHtml; });
    }
  };

  // ========================================================================
  // RELATÓRIO DA TURMA PARA A GESTÃO (WHATSAPP / E-MAIL / CÓPIA)
  // ========================================================================

  function buildClassReportPayload() {
    const s = getSchool();
    if (!s) return null;

    const classId = getActiveEl('reportClassSelect')?.value || '';
    const dateStr = getActiveEl('reportDateInput')?.value || todayIsoDate();
    const cls = (s.classes || []).find(c => String(c.id) === String(classId));

    const loans = (s.loans || []).filter(l => {
      const matchDate = !dateStr || String(l.date) === String(dateStr);
      const matchClass = !classId || String(l.classId) === String(classId);
      return matchDate && matchClass;
    });

    const equips = getSchoolEquipments(s);
    const classLabel = cls ? cls.name : 'Todas as Turmas';
    const teachers = [...new Set(loans.map(l => l.teacher).filter(Boolean))];
    const slots = [...new Set(loans.map(l => l.slot).filter(Boolean))];
    const dateBr = typeof formatDateBr === 'function' ? formatDateBr(dateStr) : dateStr;

    const activeCount = loans.filter(l => l.status === 'ativo').length;
    const returnedOkCount = loans.filter(
      l => l.status === 'devolvido' && (!l.incidentType || l.incidentType === 'normal')
    ).length;
    const incidents = loans.filter(l => l.incidentType === 'dano_aluno' || l.incidentType === 'defeito');

    const lines = [];
    lines.push(`*SIGE-Tech — RELATÓRIO DE CONTROLE EM SALA*`);
    lines.push(`Escola: ${s.name || 'Unidade Escolar'}`);
    lines.push(`Data: ${dateBr}`);
    lines.push(`Turma: ${classLabel}`);
    lines.push(`Professor(es): ${teachers.length ? teachers.join(', ') : (appState.currentSession?.name || 'Não informado')}`);
    if (slots.length) lines.push(`Aulas: ${slots.join(', ')}`);
    lines.push(`----------------------------------------`);
    lines.push(
      `Resumo: ${loans.length} movimentação(ões) | ${returnedOkCount} devolvido(s) OK | ${activeCount} em uso | ${incidents.length} ocorrência(s)/dano(s)`
    );
    lines.push(`----------------------------------------`);

    if (!loans.length) {
      lines.push(`Nenhuma movimentação registrada para este filtro.`);
    } else {
      lines.push(`*LISTA DE ALUNOS E EQUIPAMENTOS:*`);
      loans.forEach((l, idx) => {
        const eq = equips.find(e => String(e.id) === String(l.equipId));
        const sn = l.equipSerial || getEquipSerial(eq);
        let statusTag = l.status === 'ativo' ? 'EM USO' : 'DEVOLVIDO OK';
        if (l.incidentType === 'dano_aluno') statusTag = '⚠️ DANO POR ALUNO (IMOBILIZADO)';
        else if (l.incidentType === 'defeito') statusTag = '🔧 DEFEITO TÉCNICO (IMOBILIZADO)';

        const numFmt = String(l.equipNum || 0).padStart(2, '0');
        let line = `${idx + 1}. ${l.studentName} (RA: ${l.studentRa}) — Equip. #${numFmt} | Patr: ${l.patrimony || '-'} | S/N: ${sn} | ${l.slot} | [${statusTag}]`;
        if (l.incidentNotes) {
          line += `\n   Obs.: ${l.incidentNotes}`;
        }
        lines.push(line);
      });
    }

    if (incidents.length) {
      lines.push(`----------------------------------------`);
      lines.push(`*⚠️ OCORRÊNCIAS / EQUIPAMENTOS IMOBILIZADOS (${incidents.length}):*`);
      incidents.forEach((l, idx) => {
        const eq = equips.find(e => String(e.id) === String(l.equipId));
        const sn = l.equipSerial || getEquipSerial(eq);
        const tipo = l.incidentType === 'dano_aluno' ? 'Dano provocado por aluno' : 'Defeito técnico';
        const numFmt = String(l.equipNum || 0).padStart(2, '0');
        lines.push(
          `${idx + 1}) #${numFmt} (Patr: ${l.patrimony || '-'} | S/N: ${sn}) — ${tipo}` +
            `\n   Aluno: ${l.studentName} (RA: ${l.studentRa}) | Turma: ${l.className} | Aula: ${l.slot}` +
            `\n   Detalhes: ${l.incidentNotes || 'Sem detalhes adicionais'}`
        );
      });
    }

    const subject = `Relatório SIGE-Tech — ${classLabel} (${dateBr})${incidents.length ? ` [${incidents.length} Ocorrência(s)]` : ''}`;
    return {
      school: s,
      classLabel,
      dateBr,
      loansCount: loans.length,
      incidentsCount: incidents.length,
      subject,
      text: lines.join('\n')
    };
  }

  window.updateClassReportPreviewHint = function () {
    const hints = getAllEls('classReportSummaryHint');
    if (!hints.length) return;
    const payload = buildClassReportPayload();
    const txt = !payload
      ? ''
      : `${payload.loansCount} registro(s) encontrado(s) para ${payload.classLabel} em ${payload.dateBr}${
          payload.incidentsCount ? ` • ⚠️ ${payload.incidentsCount} ocorrência(s) imobilizada(s)` : ''
        }.`;
    hints.forEach(el => { el.textContent = txt; });
  };

  window.sendClassReportWhatsApp = function () {
    const payload = buildClassReportPayload();
    if (!payload) {
      alert('Nenhuma Unidade Escolar selecionada.');
      return;
    }
    if (!payload.loansCount) {
      if (!confirm('Nenhuma movimentação encontrada para essa turma/data. Deseja enviar o relatório vazio mesmo assim?')) {
        return;
      }
    }

    const rawPhone = (getActiveEl('reportWhatsappInput')?.value || '').trim();
    if (rawPhone) {
      localStorage.setItem('sige_report_whatsapp_' + payload.school.id, rawPhone);
    }

    let digits = rawPhone.replace(/\D/g, '');
    if (digits && (digits.length === 10 || digits.length === 11)) {
      digits = '55' + digits;
    }

    const encoded = encodeURIComponent(payload.text);
    const url = digits
      ? `https://wa.me/${digits}?text=${encoded}`
      : `https://api.whatsapp.com/send?text=${encoded}`;

    window.open(url, '_blank');
    notify('Relatório formatado aberto no WhatsApp!', 'success');
  };

  window.sendClassReportEmail = function () {
    const payload = buildClassReportPayload();
    if (!payload) {
      alert('Nenhuma Unidade Escolar selecionada.');
      return;
    }
    if (!payload.loansCount) {
      if (!confirm('Nenhuma movimentação encontrada para essa turma/data. Deseja abrir o e-mail mesmo assim?')) {
        return;
      }
    }

    const email = (getActiveEl('reportEmailInput')?.value || '').trim();
    if (email) {
      localStorage.setItem('sige_report_email_' + payload.school.id, email);
    }

    const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(payload.text)}`;
    window.location.href = mailtoUrl;
    notify('Cliente de e-mail aberto com o relatório da turma!', 'success');
  };

  window.copyClassReportText = function () {
    const payload = buildClassReportPayload();
    if (!payload) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(payload.text)
        .then(() => notify('Texto do relatório copiado para a área de transferência!', 'success'))
        .catch(() => prompt('Copie o texto do relatório abaixo:', payload.text));
    } else {
      prompt('Copie o texto do relatório abaixo:', payload.text);
    }
  };
})();
