import os
import shutil
from datetime import datetime

# ==============================================================================
# SCRIPT DE ATUALIZAÇÃO AUTOMÁTICA - SIGE-TECH (CONTROLE EM SALA + WHATSAPP/EMAIL)
# ==============================================================================

PASTA_ATUAL = os.path.dirname(os.path.abspath(__file__))
TIMESTAMP = datetime.now().strftime("%Y%m%d_%H%M%S")
PASTA_BACKUP = os.path.join(PASTA_ATUAL, f"backup_sige_{TIMESTAMP}")

ARQUIVOS_ALVO = ["index.html", "service-loans.js"]

NOVO_SERVICE_LOANS = r"""// ==========================================================================
// service-loans.js — SIGE-Tech v59 (Controle em Sala: Flags 7 Aulas, Ocorrência
// de Dano/Defeito com Imobilização e Relatório por Turma via WhatsApp/E-mail)
// ==========================================================================

(function () {
  const LESSON_SLOTS_7 = [
    '1ª Aula',
    '2ª Aula',
    '3ª Aula',
    '4ª Aula',
    '5ª Aula',
    '6ª Aula',
    '7ª Aula'
  ];

  function getActiveLoanForEquip(school, equipId) {
    return (school?.loans || []).find(
      l => String(l.equipId) === String(equipId) && l.status === 'ativo'
    ) || null;
  }

  function isEquipUnavailableStatus(status) {
    const st = String(status || '').toLowerCase();
    return ['manutencao', 'em manutenção', 'com defeito', 'defeito', 'danificado', 'baixado', 'extraviado'].includes(st);
  }

  function formatEquipBrandModelSn(eq) {
    const num = `#${String(eq.num || 0).padStart(2, '0')}`;
    const bm = [eq.brand, eq.model].filter(Boolean).join(' ') || eq.category || 'Equipamento';
    const sn = eq.serial ? `S/N: ${eq.serial}` : (eq.patrimony ? `Pat: ${eq.patrimony}` : 'S/N não inf.');
    return `${num} • ${bm} (${sn})`;
  }

  window.selectRoomLessonFlag = function (slotLabel) {
    const val = LESSON_SLOTS_7.includes(slotLabel) ? slotLabel : '1ª Aula';
    document.querySelectorAll('#roomSlotSelect').forEach(el => {
      el.value = val;
    });
    document.querySelectorAll('.room-slot-flag').forEach(btn => {
      const active = btn.getAttribute('data-slot') === val;
      btn.classList.toggle('btn-primary', active);
      btn.classList.toggle('btn-outline', !active);
    });
  };

  window.onRoomEquipSelectChange = function () {
    const sel = document.getElementById('roomEquipSelect');
    const codeInput = document.getElementById('roomEquipCodeInput');
    if (sel && codeInput && sel.value) {
      codeInput.value = sel.value;
    }
  };

  window.quickSelectEquipForRoom = function (equipId) {
    const s = getSchool();
    if (!s) return;
    const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
    if (!eq) return;

    const activeLoan = getActiveLoanForEquip(s, eq.id);
    if (activeLoan) {
      alert(
        `Equipamento #${String(eq.num).padStart(2, '0')} (${[eq.brand, eq.model].filter(Boolean).join(' ')}) JÁ ESTÁ EM USO!\n\n` +
        `• Turma: ${activeLoan.className}\n` +
        `• Professor(a): ${activeLoan.teacher}\n` +
        `• Aluno: ${activeLoan.studentName}\n` +
        `• Aula: ${activeLoan.slot}\n\n` +
        `Ele só ficará disponível após a devolução.`
      );
      return;
    }

    const codeVal = eq.serial || eq.patrimony || String(eq.num);
    const sel = document.getElementById('roomEquipSelect');
    const codeInput = document.getElementById('roomEquipCodeInput');
    if (sel) sel.value = codeVal;
    if (codeInput) codeInput.value = codeVal;

    const classId = document.getElementById('roomClassSelect')?.value || '';
    const stuVal = (document.getElementById('roomStudentCodeInput')?.value || document.getElementById('roomStudentSelect')?.value || '').trim();
    if (classId && stuVal) {
      window.registerRoomLoanOrReturn();
    } else if (codeInput) {
      codeInput.focus();
      if (typeof notify === 'function') {
        notify(`Equipamento #${String(eq.num).padStart(2, '0')} selecionado. Escolha a Turma/Aluno e clique em Vincular.`, 'info');
      }
    }
  };

  window.renderLoansView = function () {
    const s = getSchool();
    if (!s) return;
    if (!Array.isArray(s.loans)) s.loans = [];
    if (!Array.isArray(s.classes)) s.classes = [];
    if (!Array.isArray(s.equipments)) s.equipments = [];

    const dateEl = document.getElementById('roomDateInput');
    if (dateEl && !dateEl.value) dateEl.value = todayIsoDate();

    const reportDateEl = document.getElementById('roomReportDateInput');
    if (reportDateEl && !reportDateEl.value) reportDateEl.value = todayIsoDate();

    const profEl = document.getElementById('roomTeacherInput');
    if (profEl && !profEl.value) {
      profEl.value = appState.currentSession?.name || '';
    }

    const currentSlot = document.getElementById('roomSlotSelect')?.value || '1ª Aula';
    window.selectRoomLessonFlag(currentSlot);

    const allowed = typeof getAllowedClassesForCurrentUser === 'function'
      ? getAllowedClassesForCurrentUser()
      : s.classes;

    const seenNames = new Set();
    const uniqueClasses = allowed.filter(c => {
      const key = String(c.name || '').trim().toLowerCase();
      if (!key || seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    });

    const classOptionsHtml = '<option value="">Selecione a turma...</option>' +
      uniqueClasses.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${(c.students || []).length} alunos)</option>`).join('');

    const classSel = document.getElementById('roomClassSelect');
    if (classSel) {
      const prev = classSel.value;
      classSel.innerHTML = classOptionsHtml;
      if (prev && uniqueClasses.some(c => String(c.id) === String(prev))) {
        classSel.value = prev;
      }
    }

    const reportClassSel = document.getElementById('roomReportClassSelect');
    if (reportClassSel) {
      const prevRep = reportClassSel.value;
      reportClassSel.innerHTML = classOptionsHtml;
      if (prevRep && uniqueClasses.some(c => String(c.id) === String(prevRep))) {
        reportClassSel.value = prevRep;
      } else if (classSel?.value) {
        reportClassSel.value = classSel.value;
      }
    }

    const equipSel = document.getElementById('roomEquipSelect');
    if (equipSel) {
      const prevEq = equipSel.value;
      const availableEquips = s.equipments.filter(eq => {
        if (getActiveLoanForEquip(s, eq.id)) return false;
        if (isEquipUnavailableStatus(eq.status)) return false;
        if (typeof isEquipInActiveCustody === 'function' && isEquipInActiveCustody(s, eq.id)) return false;
        return true;
      });

      equipSel.innerHTML = '<option value="">Selecione um equipamento disponível (Marca • Modelo • S/N)...</option>' +
        availableEquips.map(eq => {
          const codeVal = eq.serial || eq.patrimony || String(eq.num);
          return `<option value="${escapeHtml(codeVal)}">${escapeHtml(formatEquipBrandModelSn(eq))}</option>`;
        }).join('');

      if (prevEq) equipSel.value = prevEq;
    }

    window.renderRoomEquipmentsCatalog();
    window.renderRoomActiveLoansTable();
    window.renderActivePosseView();
  };

  window.renderRoomEquipmentsCatalog = function () {
    const s = getSchool();
    const tbody = document.getElementById('roomEquipCatalogTableBody');
    if (!tbody || !s) return;

    const search = (document.getElementById('roomEquipListSearch')?.value || '').trim().toLowerCase();
    const stFilter = document.getElementById('roomEquipListStatusFilter')?.value || 'all';

    const items = (s.equipments || []).filter(eq => {
      const activeLoan = getActiveLoanForEquip(s, eq.id);
      const inCustody = typeof isEquipInActiveCustody === 'function' && isEquipInActiveCustody(s, eq.id);
      const unavail = isEquipUnavailableStatus(eq.status) || inCustody;

      if (stFilter === 'disponivel' && (activeLoan || unavail)) return false;
      if (stFilter === 'em_uso' && !activeLoan) return false;
      if (stFilter === 'indisponivel' && !unavail) return false;

      if (!search) return true;
      const hay = [
        eq.num, eq.category, eq.brand, eq.model, eq.serial, eq.notes,
        activeLoan?.className, activeLoan?.teacher, activeLoan?.studentName
      ].join(' ').toLowerCase();
      return hay.includes(search);
    });

    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum equipamento encontrado para o filtro selecionado.</td></tr>';
      return;
    }

    tbody.innerHTML = items.map(eq => {
      const activeLoan = getActiveLoanForEquip(s, eq.id);
      const inCustody = typeof isEquipInActiveCustody === 'function' && isEquipInActiveCustody(s, eq.id);
      const unavail = isEquipUnavailableStatus(eq.status);

      let statusHtml = '<span class="badge badge-success">✅ Disponível</span>';
      let actionHtml = `<button type="button" class="btn btn-primary btn-sm" onclick="quickSelectEquipForRoom('${eq.id}')">⚡ Selecionar</button>`;

      if (activeLoan) {
        statusHtml = `
          <span class="badge badge-warning">🔒 Em Uso</span>
          <div style="font-size:11px;color:#92400e;margin-top:2px;">
            <strong>${escapeHtml(activeLoan.className)}</strong> • Prof. ${escapeHtml(activeLoan.teacher)} (${escapeHtml(activeLoan.slot)})
          </div>
        `;
        actionHtml = `
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-sm" style="color:#b45309;border-color:#f59e0b;" onclick="returnSingleLoan('${activeLoan.id}')">↩️ Devolver</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="reportDamageAndImmobilize('${activeLoan.id}')" title="Registrar dano ou defeito e imobilizar equipamento">⚠️ Dano</button>
          </div>
        `;
      } else if (inCustody) {
        statusHtml = '<span class="badge badge-info">📝 Termo de Posse</span>';
        actionHtml = '<span class="muted-hint" style="font-size:11px;">Indisponível</span>';
      } else if (unavail) {
        statusHtml = `
          <span class="badge badge-danger">🛠️ Imobilizado (${escapeHtml(eq.status)})</span>
          ${eq.notes ? `<div style="font-size:11px;color:#991b1b;margin-top:2px;">${escapeHtml(eq.notes)}</div>` : ''}
        `;
        actionHtml = '<span class="muted-hint" style="font-size:11px;">Bloqueado p/ Gestão</span>';
      }

      return `
        <tr style="${activeLoan ? 'background:#fffbeb;' : (unavail ? 'background:#fef2f2;' : '')}">
          <td><strong>#${String(eq.num || 0).padStart(2, '0')}</strong></td>
          <td>${escapeHtml(eq.category || 'NOTEBOOK')}</td>
          <td><strong>${escapeHtml([eq.brand, eq.model].filter(Boolean).join(' ') || '-')}</strong></td>
          <td><code>${escapeHtml(eq.serial || '-')}</code></td>
          <td>${statusHtml}</td>
          <td>${actionHtml}</td>
        </tr>
      `;
    }).join('');
  };

  window.onRoomClassChange = function () {
    const s = getSchool();
    const classId = document.getElementById('roomClassSelect')?.value || '';
    const stuSel = document.getElementById('roomStudentSelect');
    const reportClassSel = document.getElementById('roomReportClassSelect');
    if (reportClassSel && classId) {
      reportClassSel.value = classId;
    }
    if (!stuSel) return;
    const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
    const students = cls?.students || [];
    stuSel.innerHTML = '<option value="">Selecione o aluno na lista...</option>' +
      students.map(st => `<option value="${escapeHtml(st.ra)}">${escapeHtml(st.name)} (RA: ${escapeHtml(st.ra)})</option>`).join('');
    window.renderRoomActiveLoansTable();
  };

  window.registerRoomLoanOrReturn = function (event) {
    if (event) event.preventDefault();
    const s = getSchool();
    if (!s) { alert('Nenhuma Unidade Escolar selecionada.'); return; }

    const classId = document.getElementById('roomClassSelect')?.value || '';
    const date = document.getElementById('roomDateInput')?.value || todayIsoDate();
    const teacher = (document.getElementById('roomTeacherInput')?.value || appState.currentSession?.name || '').trim();
    const slot = document.getElementById('roomSlotSelect')?.value || '1ª Aula';
    const equipCode = (document.getElementById('roomEquipCodeInput')?.value || document.getElementById('roomEquipSelect')?.value || '').trim();
    const studentCode = (document.getElementById('roomStudentCodeInput')?.value || document.getElementById('roomStudentSelect')?.value || '').trim();
    const incidentType = document.getElementById('roomIncidentTypeSelect')?.value || 'normal';
    const incidentNotes = (document.getElementById('roomIncidentNotesInput')?.value || '').trim();

    if (!equipCode) {
      alert('Selecione um equipamento na lista ou bipe o Número de Série (S/N) / Nº do equipamento.');
      return;
    }

    const cleanNum = equipCode.replace(/^#/, '');
    const codeLower = equipCode.toLowerCase();
    const eq = (s.equipments || []).find(e =>
      String(e.serial || '').toLowerCase() === codeLower ||
      String(e.num) === cleanNum ||
      String(e.patrimony || '').toLowerCase() === codeLower
    );

    if (!eq) {
      alert(`Equipamento "${equipCode}" não encontrado no cadastro desta escola.`);
      return;
    }

    const activeLoan = getActiveLoanForEquip(s, eq.id);
    if (activeLoan) {
      const isSameTeacher = String(activeLoan.teacher || '').trim().toLowerCase() === teacher.toLowerCase();
      const isSameClass = !classId || String(activeLoan.classId) === String(classId);

      if (!isSameTeacher && !isSameClass) {
        alert(
          `BLOQUEADO: Este equipamento já está em uso por outro professor!\n\n` +
          `• Equipamento: #${String(eq.num).padStart(2, '0')} (${[eq.brand, eq.model].filter(Boolean).join(' ')} • S/N: ${eq.serial || '-'})\n` +
          `• Turma: ${activeLoan.className}\n` +
          `• Professor(a): ${activeLoan.teacher}\n` +
          `• Aluno: ${activeLoan.studentName}\n` +
          `• Aula: ${activeLoan.slot}\n\n` +
          `Aguarde a devolução antes de vinculá-lo a outra turma.`
        );
        return;
      }

      if (incidentType !== 'normal' && !incidentNotes) {
        alert('Descreva no campo de Observação o defeito técnico ou o dano provocado antes de registrar.');
        document.getElementById('roomIncidentNotesInput')?.focus();
        return;
      }

      activeLoan.status = 'devolvido';
      activeLoan.returnedAt = new Date().toISOString();
      activeLoan.incidentType = incidentType;
      activeLoan.incidentNotes = incidentNotes;

      if (incidentType === 'defeito' || incidentType === 'dano_aluno') {
        const motivoLabel = incidentType === 'dano_aluno' ? 'DANO PROVOCADO POR ALUNO' : 'DEFEITO TÉCNICO / PAROU DE FUNCIONAR';
        const obsCompleta = `[${formatDateBr(date)} - ${activeLoan.className} - Aluno: ${activeLoan.studentName} - Prof: ${teacher}] ${motivoLabel}: ${incidentNotes}`;
        eq.status = 'manutencao';
        eq.notes = eq.notes ? `${eq.notes} | ${obsCompleta}` : obsCompleta;
        appendAuditLog('IMOBILIZACAO_DANO', eq.serial || eq.patrimony || `#${eq.num}`, teacher, activeLoan.className, obsCompleta);
        notify(`Equipamento #${eq.num} IMOBILIZADO para a Gestão (${motivoLabel})!`, 'warning');
      } else {
        eq.status = 'disponivel';
        if (incidentNotes) {
          activeLoan.incidentNotes = incidentNotes;
        }
        appendAuditLog('DEVOLUCAO_SALA', eq.serial || eq.patrimony || `#${eq.num}`, teacher, activeLoan.className, `Aluno: ${activeLoan.studentName}${incidentNotes ? ' | Obs: ' + incidentNotes : ''}`);
        notify(`Equipamento #${eq.num} (${[eq.brand, eq.model].filter(Boolean).join(' ')}) devolvido com sucesso!`, 'success');
      }

      saveAppState();
      if (document.getElementById('roomEquipCodeInput')) document.getElementById('roomEquipCodeInput').value = '';
      if (document.getElementById('roomEquipSelect')) document.getElementById('roomEquipSelect').value = '';
      if (document.getElementById('roomIncidentTypeSelect')) document.getElementById('roomIncidentTypeSelect').value = 'normal';
      if (document.getElementById('roomIncidentNotesInput')) document.getElementById('roomIncidentNotesInput').value = '';
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      return;
    }

    if (isEquipUnavailableStatus(eq.status)) {
      alert(`Equipamento #${eq.num} está IMOBILIZADO ("${eq.status}") e bloqueado para uso. Solicite liberação da Gestão.`);
      return;
    }
    if (typeof isEquipInActiveCustody === 'function' && isEquipInActiveCustody(s, eq.id)) {
      alert(`Equipamento #${eq.num} está vinculado a um Termo de Posse individual.`);
      return;
    }
    if (!classId) {
      alert('Selecione a Turma antes de vincular o equipamento.');
      return;
    }

    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    let studentName = 'Uso Coletivo / Não informado';
    let studentRa = studentCode || '-';
    if (studentCode && cls?.students) {
      const st = cls.students.find(x =>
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

    const brandModel = [eq.brand, eq.model].filter(Boolean).join(' ') || eq.category || 'Equipamento';
    const equipSummary = `#${String(eq.num || 0).padStart(2, '0')} • ${brandModel}${eq.serial ? ` (S/N: ${eq.serial})` : ''}`;

    s.loans.unshift({
      id: 'loan_' + Date.now(),
      equipId: eq.id,
      equipNum: eq.num,
      equipCategory: eq.category || 'NOTEBOOK',
      equipBrand: eq.brand || '',
      equipModel: eq.model || '',
      equipSerial: eq.serial || '',
      patrimony: eq.patrimony || '',
      equipLabel: equipSummary,
      classId: cls.id,
      className: cls.name,
      studentName,
      studentRa,
      teacher: teacher || 'Docente',
      date,
      slot,
      incidentType: 'normal',
      incidentNotes: incidentNotes || '',
      status: 'ativo',
      createdAt: new Date().toISOString()
    });

    eq.status = 'em_uso';
    appendAuditLog('RETIRADA_SALA', eq.serial || eq.patrimony || `#${eq.num}`, teacher, cls.name, `Aluno: ${studentName} (${slot})`);
    saveAppState();

    if (document.getElementById('roomEquipCodeInput')) document.getElementById('roomEquipCodeInput').value = '';
    if (document.getElementById('roomEquipSelect')) document.getElementById('roomEquipSelect').value = '';
    if (document.getElementById('roomStudentCodeInput')) document.getElementById('roomStudentCodeInput').value = '';
    if (document.getElementById('roomIncidentNotesInput')) document.getElementById('roomIncidentNotesInput').value = '';
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify(`Equipamento #${eq.num} (${brandModel}) vinculado para ${studentName}!`, 'success');
  };

  // Registro rápido de dano ou defeito diretamente da linha da tabela em uso
  window.reportDamageAndImmobilize = function (loanId) {
    const s = getSchool();
    if (!s) return;
    const loan = (s.loans || []).find(l => String(l.id) === String(loanId));
    if (!loan || loan.status !== 'ativo') return;

    const isStudentDamage = confirm(
      `IMOBILIZAR EQUIPAMENTO #${String(loan.equipNum).padStart(2, '0')} (${loan.studentName} - ${loan.className})\n\n` +
      `Clique em [OK] se foi DANO PROVOCADO POR ALUNO.\n` +
      `Clique em [Cancelar] se o equipamento PAROU DE FUNCIONAR (Defeito Técnico).`
    );

    const tipo = isStudentDamage ? 'dano_aluno' : 'defeito';
    const titulo = isStudentDamage ? 'Dano provocado por aluno' : 'Equipamento parou de funcionar (Defeito técnico)';
    const descricao = prompt(`Descreva o ocorrido (${titulo}) para a Gestão imobilizar o equipamento:`, '');
    if (descricao === null) return;
    if (!descricao.trim()) {
      alert('É obrigatório informar uma observação detalhada para imobilizar o equipamento.');
      return;
    }

    const teacher = (document.getElementById('roomTeacherInput')?.value || loan.teacher || appState.currentSession?.name || 'Docente').trim();
    const obsCompleta = `[${formatDateBr(loan.date)} - ${loan.className} - Aluno: ${loan.studentName} (RA: ${loan.studentRa}) - Prof: ${teacher}] ${titulo.toUpperCase()}: ${descricao.trim()}`;

    loan.status = 'devolvido';
    loan.returnedAt = new Date().toISOString();
    loan.incidentType = tipo;
    loan.incidentNotes = descricao.trim();

    const eq = (s.equipments || []).find(e => String(e.id) === String(loan.equipId));
    if (eq) {
      eq.status = 'manutencao';
      eq.notes = eq.notes ? `${eq.notes} | ${obsCompleta}` : obsCompleta;
    }

    appendAuditLog('IMOBILIZACAO_DANO', loan.equipSerial || loan.patrimony || `#${loan.equipNum}`, teacher, loan.className, obsCompleta);
    saveAppState();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify(`Equipamento #${loan.equipNum} imobilizado e encaminhado para a Gestão!`, 'warning');
  };

  window.returnSingleLoan = function (loanId) {
    const s = getSchool();
    if (!s) return;
    const loan = (s.loans || []).find(l => String(l.id) === String(loanId));
    if (!loan || loan.status !== 'ativo') return;
    loan.status = 'devolvido';
    loan.returnedAt = new Date().toISOString();
    const eq = (s.equipments || []).find(e => String(e.id) === String(loan.equipId));
    if (eq && eq.status === 'em_uso') eq.status = 'disponivel';
    appendAuditLog('DEVOLUCAO_SALA', loan.equipSerial || loan.patrimony || `#${loan.equipNum}`, loan.teacher, loan.className, `Aluno: ${loan.studentName}`);
    saveAppState();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify('Devolução registrada! Equipamento disponível novamente.', 'success');
  };

  window.returnAllActiveLoans = function () {
    const s = getSchool();
    if (!s) return;
    const active = (s.loans || []).filter(l => l.status === 'ativo');
    if (!active.length) { notify('Não há equipamentos em uso no momento.', 'info'); return; }
    if (!confirm(`Confirmar devolução em lote de ${active.length} equipamento(s) em uso?`)) return;

    active.forEach(l => {
      l.status = 'devolvido';
      l.returnedAt = new Date().toISOString();
      const eq = (s.equipments || []).find(e => String(e.id) === String(l.equipId));
      if (eq && eq.status === 'em_uso') eq.status = 'disponivel';
    });
    appendAuditLog('DEVOLUCAO_LOTE', '-', appState.currentSession?.name || 'Admin', s.name, `${active.length} equipamentos devolvidos`);
    saveAppState();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify(`${active.length} equipamento(s) devolvido(s)!`, 'success');
  };

  // ==========================================================================
  // RELATÓRIO POR TURMA PARA A GESTÃO (WHATSAPP E E-MAIL)
  // ==========================================================================
  function buildClassReportPayload() {
    const s = getSchool();
    if (!s) {
      alert('Selecione uma Unidade Escolar.');
      return null;
    }

    const classId = document.getElementById('roomReportClassSelect')?.value || document.getElementById('roomClassSelect')?.value || '';
    const dateFilter = document.getElementById('roomReportDateInput')?.value || document.getElementById('roomDateInput')?.value || todayIsoDate();

    if (!classId) {
      alert('Selecione a Turma para gerar o relatório de controle para a Gestão.');
      document.getElementById('roomReportClassSelect')?.focus();
      return null;
    }

    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    const className = cls?.name || 'Turma';
    const teacher = (document.getElementById('roomTeacherInput')?.value || appState.currentSession?.name || 'Professor(a)').trim();

    const classLoans = (s.loans || []).filter(l =>
      String(l.classId) === String(classId) &&
      (!dateFilter || String(l.date) === String(dateFilter))
    );

    if (!classLoans.length) {
      alert(`Nenhum registro de uso encontrado para a turma "${className}" na data ${formatDateBr(dateFilter)}.`);
      return null;
    }

    const incidents = classLoans.filter(l => l.incidentType && l.incidentType !== 'normal');
    const lines = [
      `*RELATÓRIO DE CONTROLE EM SALA — SIGE-TECH*`,
      `*Escola:* ${s.name || 'Unidade Escolar'}`,
      `*Turma:* ${className}`,
      `*Data:* ${formatDateBr(dateFilter)}`,
      `*Professor(a):* ${teacher}`,
      `*Total de Equipamentos Utilizados:* ${classLoans.length}`,
      `*Ocorrências / Imobilizações:* ${incidents.length}`,
      ``,
      `*DETALHAMENTO POR ALUNO:*`
    ];

    classLoans.forEach((l, idx) => {
      const bm = [l.equipBrand, l.equipModel].filter(Boolean).join(' ');
      const sn = l.equipSerial ? `S/N: ${l.equipSerial}` : '';
      let stLabel = l.status === 'ativo' ? 'Em uso na sala' : 'Devolvido OK';
      if (l.incidentType === 'dano_aluno') stLabel = '⚠️ IMOBILIZADO (Dano provocado por aluno)';
      else if (l.incidentType === 'defeito') stLabel = '🛠️ IMOBILIZADO (Defeito técnico)';

      lines.push(`${idx + 1}. *${l.studentName}* (RA: ${l.studentRa}) — ${l.slot}`);
      lines.push(`   Equip.: #${String(l.equipNum).padStart(2, '0')} ${bm} ${sn ? '(' + sn + ')' : ''} | Status: ${stLabel}`);
      if (l.incidentNotes) {
        lines.push(`   _Obs.: ${l.incidentNotes}_`);
      }
    });

    if (incidents.length > 0) {
      lines.push(``);
      lines.push(`*🚨 ATENÇÃO GESTÃO — EQUIPAMENTOS IMOBILIZADOS:*`);
      incidents.forEach(inc => {
        lines.push(`• #${String(inc.equipNum).padStart(2, '0')} (${inc.equipSerial || 'S/N'}) — Aluno: ${inc.studentName} — Motivo: ${inc.incidentNotes}`);
      });
    }

    const plainText = lines.join('\n');
    const whatsappText = plainText;
    const emailText = plainText.replace(/\*/g, '').replace(/_/g, '');
    const subject = `[SIGE-Tech] Controle em Sala - Turma ${className} (${formatDateBr(dateFilter)})`;

    return { className, dateFilter, subject, whatsappText, emailText };
  }

  window.sendClassReportWhatsApp = function () {
    const payload = buildClassReportPayload();
    if (!payload) return;

    const rawPhone = (document.getElementById('roomMgmtPhoneInput')?.value || '').replace(/\D/g, '');
    const phoneParam = rawPhone ? (rawPhone.startsWith('55') ? rawPhone : '55' + rawPhone) : '';
    const encoded = encodeURIComponent(payload.whatsappText);
    const url = phoneParam
      ? `https://wa.me/${phoneParam}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;

    appendAuditLog('RELATORIO_WHATSAPP', '-', appState.currentSession?.name || 'Professor', payload.className, `Relatório enviado via WhatsApp (${formatDateBr(payload.dateFilter)})`);
    saveAppState();
    window.open(url, '_blank');
  };

  window.sendClassReportEmail = function () {
    const payload = buildClassReportPayload();
    if (!payload) return;

    const toEmail = (document.getElementById('roomMgmtEmailInput')?.value || '').trim();
    const mailtoUrl = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(payload.emailText)}`;

    appendAuditLog('RELATORIO_EMAIL', '-', appState.currentSession?.name || 'Professor', payload.className, `Relatório enviado via E-mail (${formatDateBr(payload.dateFilter)})`);
    saveAppState();
    window.location.href = mailtoUrl;
  };

  window.renderRoomActiveLoansTable = function () {
    const s = getSchool();
    const tbody = document.getElementById('roomLoansTableBody');
    if (!tbody) return;
    const active = (s?.loans || []).filter(l => l.status === 'ativo');
    if (!active.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum equipamento em uso nas salas no momento.</td></tr>';
      return;
    }
    tbody.innerHTML = active.map(l => {
      const bm = [l.equipBrand, l.equipModel].filter(Boolean).join(' ');
      const snTxt = l.equipSerial ? `S/N: ${escapeHtml(l.equipSerial)}` : '';
      return `
        <tr>
          <td>
            <strong>#${String(l.equipNum || 0).padStart(2, '0')}</strong> ${bm ? `• ${escapeHtml(bm)}` : ''}
            ${snTxt ? `<br/><small class="muted-hint"><code>${snTxt}</code></small>` : ''}
            ${l.incidentNotes ? `<br/><small style="color:#b45309;">Obs: ${escapeHtml(l.incidentNotes)}</small>` : ''}
          </td>
          <td>${escapeHtml(l.studentName)}<br/><small class="muted-hint">RA: ${escapeHtml(l.studentRa)}</small></td>
          <td><strong>${escapeHtml(l.className)}</strong></td>
          <td><span class="badge badge-info">${escapeHtml(l.slot)}</span></td>
          <td>${escapeHtml(l.teacher)}</td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${l.id}')">↩️ Devolver</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="reportDamageAndImmobilize('${l.id}')" title="Imobilizar equipamento por defeito ou dano">⚠️ Ocorrência / Dano</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  window.renderActivePosseView = function () {
    const s = getSchool();
    const tbody = document.getElementById('activePosseTableBody');
    const homeSummary = document.getElementById('homeActivePosseContainer');
    const active = (s?.loans || []).filter(l => l.status === 'ativo');

    if (tbody) {
      if (!active.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Todo o parque disponível está livre na base.</td></tr>';
      } else {
        tbody.innerHTML = active.map(l => `
          <tr>
            <td><strong>${escapeHtml(l.equipLabel)}</strong></td>
            <td>${escapeHtml(l.studentName)} (${escapeHtml(l.studentRa)})</td>
            <td>${escapeHtml(l.className)}</td>
            <td>${escapeHtml(l.teacher)}</td>
            <td>${escapeHtml(l.slot)} • ${formatDateBr(l.date)}</td>
            <td>
              <button type="button" class="btn btn-success btn-sm" onclick="returnSingleLoan('${l.id}')">Devolver</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="reportDamageAndImmobilize('${l.id}')">⚠️ Dano</button>
            </td>
          </tr>
        `).join('');
      }
    }

    if (homeSummary) {
      if (!active.length) {
        homeSummary.innerHTML = '<p class="muted-hint" style="margin:0;">Nenhum equipamento alocado em sala neste momento.<br/>Todo o parque disponível está livre.</p>';
      } else {
        homeSummary.innerHTML = `<p style="margin:0;"><strong>${active.length} equipamento(s) em uso agora:</strong> ` +
          active.slice(0, 8).map(l => `<span class="badge badge-warning" style="margin-right:4px;">#${String(l.equipNum).padStart(2, '0')} (${escapeHtml(l.className)} • Prof. ${escapeHtml(l.teacher)})</span>`).join('') +
          `</p>`;
      }
    }
  };
})();
"""

BLOCO_ANTIGO_HTML = """              <div class="form-row" style="align-items:flex-end;">
                <div class="form-group">
                  <label for="roomEquipSelect">Equipamento Disponível (Marca • Modelo • S/N)</label>
                  <select id="roomEquipSelect" onchange="onRoomEquipSelectChange()">
                    <option value="">Selecione na lista abaixo ou bipe o S/N ao lado...</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="roomEquipCodeInput">Bipar S/N ou Nº do Equipamento (Retirar / Devolver)</label>
                  <input type="text" id="roomEquipCodeInput" placeholder="Ex: S/N, #01 ou 01" autofocus />
                </div>
                <div class="form-group" style="flex:0 0 auto;">
                  <button type="submit" class="btn btn-primary">⚡ Vincular / Devolver</button>
                </div>
              </div>
            </form>
          </div>"""

BLOCO_NOVO_HTML = """              <div class="form-row" style="align-items:flex-end;">
                <div class="form-group">
                  <label for="roomEquipSelect">Equipamento Disponível (Marca • Modelo • S/N)</label>
                  <select id="roomEquipSelect" onchange="onRoomEquipSelectChange()">
                    <option value="">Selecione na lista abaixo ou bipe o S/N ao lado...</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="roomEquipCodeInput">Bipar S/N ou Nº do Equipamento (Retirar / Devolver)</label>
                  <input type="text" id="roomEquipCodeInput" placeholder="Ex: S/N, #01 ou 01" autofocus />
                </div>
              </div>

              <div class="form-row" style="align-items:flex-end;margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
                <div class="form-group" style="max-width:260px;">
                  <label for="roomIncidentTypeSelect">Estado na Devolução / Ocorrência</label>
                  <select id="roomIncidentTypeSelect">
                    <option value="normal">✅ Normal (Sem ocorrências)</option>
                    <option value="defeito">🛠️ Parou de funcionar (Imobilizar p/ Conserto)</option>
                    <option value="dano_aluno">🚨 Dano provocado por aluno (Imobilizar)</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="roomIncidentNotesInput">Observação / Relato de Dano ou Defeito (Imobilização pela Gestão)</label>
                  <input type="text" id="roomIncidentNotesInput" placeholder="Ex: Tela trincada pelo aluno, tecla solta, não liga..." />
                </div>
                <div class="form-group" style="flex:0 0 auto;">
                  <button type="submit" class="btn btn-primary">⚡ Vincular / Devolver</button>
                </div>
              </div>
            </form>
          </div>

          <!-- Painel de Envio do Relatório da Turma para a Gestão (WhatsApp / E-mail) -->
          <div class="card-box" style="margin-bottom:16px;background:#f0fdf4;border:1px solid #bbf7d0;">
            <h3 style="font-size:15px;margin:0 0 8px 0;color:#14532d;">📤 Enviar Relatório da Turma para Controle da Gestão (WhatsApp ou E-mail)</h3>
            <div class="form-row" style="align-items:flex-end;">
              <div class="form-group">
                <label for="roomReportClassSelect">Turma do Relatório</label>
                <select id="roomReportClassSelect">
                  <option value="">Selecione a turma...</option>
                </select>
              </div>
              <div class="form-group" style="max-width:165px;">
                <label for="roomReportDateInput">Data</label>
                <input type="date" id="roomReportDateInput" />
              </div>
              <div class="form-group" style="max-width:190px;">
                <label for="roomMgmtPhoneInput">WhatsApp Gestão (Opcional)</label>
                <input type="tel" id="roomMgmtPhoneInput" placeholder="Ex: 11999999999" />
              </div>
              <div class="form-group" style="max-width:220px;">
                <label for="roomMgmtEmailInput">E-mail Gestão (Opcional)</label>
                <input type="email" id="roomMgmtEmailInput" placeholder="gestao@escola.sp.gov.br" />
              </div>
              <div class="form-group" style="flex:0 0 auto;display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-success" onclick="sendClassReportWhatsApp()">📱 Enviar WhatsApp</button>
                <button type="button" class="btn btn-secondary" onclick="sendClassReportEmail()">✉️ Enviar E-mail</button>
              </div>
            </div>
          </div>"""

def executar_atualizacao():
    print("=== INICIANDO ATUALIZAÇÃO AUTOMÁTICA SIGE-TECH ===")
    for arq in ARQUIVOS_ALVO:
        if not os.path.exists(os.path.join(PASTA_ATUAL, arq)):
            print(f"[ERRO] Arquivo '{arq}' não encontrado na pasta: {PASTA_ATUAL}")
            return

    os.makedirs(PASTA_BACKUP, exist_ok=True)
    for arq in ARQUIVOS_ALVO:
        shutil.copy2(os.path.join(PASTA_ATUAL, arq), os.path.join(PASTA_BACKUP, arq))
    print(f"[OK] Backup criado com segurança em: {PASTA_BACKUP}")

    # 1. Atualizar service-loans.js
    caminho_loans = os.path.join(PASTA_ATUAL, "service-loans.js")
    with open(caminho_loans, "w", encoding="utf-8") as f:
        f.write(NOVO_SERVICE_LOANS)
    print("[OK] Microsserviço 'service-loans.js' atualizado com sucesso.")

    # 2. Atualizar index.html
    caminho_html = os.path.join(PASTA_ATUAL, "index.html")
    with open(caminho_html, "r", encoding="utf-8") as f:
        html_atual = f.read()

    if "roomReportClassSelect" in html_atual:
        print("[AVISO] O 'index.html' já contém as alterações. Nenhuma duplicação feita.")
    elif BLOCO_ANTIGO_HTML in html_atual:
        html_novo = html_atual.replace(BLOCO_ANTIGO_HTML, BLOCO_NOVO_HTML, 1)
        with open(caminho_html, "w", encoding="utf-8") as f:
            f.write(html_novo)
        print("[OK] Arquivo 'index.html' atualizado com os campos de Observação/Dano e Relatório WhatsApp/E-mail.")
    else:
        print("[ALERTA] Trecho padrão não encontrado no 'index.html'. Verifique se o arquivo já foi modificado manualmente.")

    print("\n=== CONCLUÍDO! Recarregue a página do sistema no navegador (Ctrl + F5). ===")

if __name__ == "__main__":
    executar_atualizacao()