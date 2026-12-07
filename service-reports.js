function getFilteredLoansForReport() {
  const s = getSchool();
  const isAdmin = isCurrentUserAdmin();
  const allowedSet = new Set(getEffectiveAllowedClassIds());

  const dateStart = document.getElementById('repDateStart')?.value || '';
  const dateEnd = document.getElementById('repDateEnd')?.value || '';
  const statusFilter = document.getElementById('repStatusFilter')?.value || 'todos';
  const searchTerm = (document.getElementById('repSearch')?.value || '').trim().toLowerCase();

  return (s.loans || []).filter(l => {
    if (!isAdmin) {
      if (l.targetType === 'professor') {
        if (l.teacherUserId !== appState.currentUser?.id) return false;
      } else if (!allowedSet.has(l.classId)) {
        return false;
      }
    }
    if (dateStart && l.date && l.date < dateStart) return false;
    if (dateEnd && l.date && l.date > dateEnd) return false;
    if (statusFilter !== 'todos' && l.status !== statusFilter) return false;

    if (searchTerm) {
      const hay = [
        l.studentName,
        l.studentRa,
        l.className,
        l.teacherName,
        l.equipBrand,
        String(l.equipNum || ''),
        l.incidentNote
      ].join(' ').toLowerCase();
      if (!hay.includes(searchTerm)) return false;
    }
    return true;
  });
}

function renderReports() {
  const tbody = document.getElementById('reportsTbody');
  if (!tbody) return;

  const list = getFilteredLoansForReport();
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:18px;">Nenhum registro encontrado para os filtros aplicados.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(l => {
    const st = l.status || 'devolvido';
    const badge = st === 'emprestado'
      ? '<span class="badge b-amber">Em Uso</span>'
      : (st === 'avaria'
        ? '<span class="badge b-red">Avaria</span>'
        : '<span class="badge b-green">Devolvido</span>');

    const retStr = l.returnedAt ? formatDateTimeBr(l.returnedAt) : '-';
    const isProf = l.targetType === 'professor';
    const roleTag = isProf ? '<span class="badge b-gold">Prof.</span> ' : '';

    return `
      <tr>
        <td>${formatDateBr(l.date)}<br/><small style="color:var(--muted);">${escapeHtml(l.period || '-')}</small></td>
        <td><strong>#${String(l.equipNum || 0).padStart(2, '0')}</strong> — ${escapeHtml(l.equipBrand || '-')}</td>
        <td>${roleTag}<strong>${escapeHtml(l.studentName)}</strong>${l.studentRa ? `<br/><small style="color:var(--muted);">${isProf ? 'E-mail' : 'RA'}: ${escapeHtml(l.studentRa)}</small>` : ''}</td>
        <td>${escapeHtml(l.className || '-')}<br/><small style="color:var(--muted);">Resp: ${escapeHtml(l.teacherName || '-')}</small></td>
        <td>${badge}${l.incidentNote ? `<br/><small style="color:#991b1b;">${escapeHtml(l.incidentNote)}</small>` : ''}</td>
        <td style="font-size:0.78rem;">${retStr}</td>
      </tr>`;
  }).join('');
}

function renderLogs() {
  const s = getSchool();
  const tbody = document.getElementById('logsTbody');
  if (!tbody) return;

  const logs = (s.logs || []).slice(0, 250);
  if (!logs.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted); padding:18px;">Nenhum log registrado.</td></tr>';
    return;
  }

  tbody.innerHTML = logs.map(lg => `
    <tr>
      <td style="font-size:0.78rem; white-space:nowrap;">${formatDateTimeBr(lg.timestamp)}</td>
      <td><span class="badge b-blue">${escapeHtml(lg.action)}</span></td>
      <td>${escapeHtml(lg.equipId || '-')}</td>
      <td>${escapeHtml(lg.studentName || '-')}</td>
      <td>${escapeHtml(lg.classLabel || '-')}</td>
      <td style="font-size:0.78rem;"><strong>${escapeHtml(lg.actor || '-')}</strong>${lg.details ? ` — ${escapeHtml(lg.details)}` : ''}</td>
    </tr>
  `).join('');
}

function buildOfficialSvgBrand(titleTop, titleMain, primaryColor, accentColor) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="58" viewBox="0 0 220 58">
    <rect x="1" y="1" width="218" height="56" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
    <rect x="10" y="11" width="36" height="36" rx="7" fill="${primaryColor}"/>
    <path d="M18 33 L28 19 L38 33 Z" fill="${accentColor}"/>
    <text x="55" y="24" font-family="Arial, sans-serif" font-size="9.5" font-weight="700" fill="#475569">${titleTop}</text>
    <text x="55" y="40" font-family="Arial, sans-serif" font-size="13.5" font-weight="800" fill="${primaryColor}">${titleMain}</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function openInstitutionalPrintWindow(docTitle, subtitleText, bodyHtml) {
  const s = getSchool();
  const seducLogo = s.seducLogoDataUrl || buildOfficialSvgBrand('GOVERNO DO ESTADO', 'SEDUC-SP', '#0b3b6e', '#e11d48');
  const salaFuturoLogo = s.salaFuturoLogoDataUrl || buildOfficialSvgBrand('PLATAFORMA DIGITAL', 'SALA DO FUTURO', '#0284c7', '#f59e0b');
  const schoolLogoHtml = s.logoDataUrl
    ? `<img src="${s.logoDataUrl}" alt="Brasão Escola" style="height:54px; width:54px; object-fit:contain; border-radius:6px; border:1px solid #cbd5e1;" />`
    : `<div style="height:54px; width:54px; border-radius:6px; border:1px solid #cbd5e1; display:flex; align-items:center; justify-content:center; font-size:24px; background:#f8fafc;">🏫</div>`;

  const issuer = appState.currentUser?.name || appState.currentUser?.email || 'Sistema';
  const generatedAt = new Date().toLocaleString('pt-BR');

  const win = window.open('', '_blank', 'width=1024,height=760');
  if (!win) {
    notify('Permita pop-ups no navegador para gerar a impressão oficial.', 'warning');
    return;
  }

  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<title>${escapeHtml(docTitle)} - ${escapeHtml(s.name)}</title>
<style>
  @page { size: A4 portrait; margin: 14mm 12mm 16mm 12mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 11px; }
  .inst-header {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    border-bottom: 2.5px solid #0b3b6e; padding-bottom: 10px; margin-bottom: 12px;
  }
  .inst-logos-left { display: flex; align-items: center; gap: 8px; }
  .inst-school-center { text-align: center; flex: 1; }
  .inst-school-center h1 { font-size: 14px; margin: 0 0 3px 0; color: #0b3b6e; text-transform: uppercase; }
  .inst-school-center p { font-size: 10px; margin: 0; color: #475569; }
  .doc-banner {
    background: #f1f5f9; border-left: 4px solid #0b3b6e; padding: 8px 10px; margin-bottom: 12px;
  }
  .doc-banner h2 { margin: 0 0 2px 0; font-size: 13px; color: #0f172a; }
  .doc-banner span { font-size: 10px; color: #475569; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th { background: #0b3b6e; color: #ffffff; text-align: left; padding: 6px 7px; font-size: 9.5px; text-transform: uppercase; border: 1px solid #0b3b6e; }
  td { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 10px; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  .signatures { margin-top: 34px; display: flex; justify-content: space-around; gap: 30px; }
  .sig-line { width: 42%; border-top: 1px solid #334155; text-align: center; padding-top: 5px; font-size: 10px; color: #334155; }
  .footer-note { margin-top: 18px; border-top: 1px solid #cbd5e1; padding-top: 6px; font-size: 9px; color: #64748b; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="inst-header">
    <div class="inst-logos-left">
      <img src="${seducLogo}" alt="Secretaria da Educação" style="height:46px; object-fit:contain;" />
      <img src="${salaFuturoLogo}" alt="Sala do Futuro" style="height:46px; object-fit:contain;" />
    </div>
    <div class="inst-school-center">
      <h1>${escapeHtml(s.name)}</h1>
      <p>Código CIE: <strong>${escapeHtml(s.cie || '-')}</strong> • ${escapeHtml(s.de || 'Diretoria de Ensino')}</p>
    </div>
    <div>${schoolLogoHtml}</div>
  </div>

  <div class="doc-banner">
    <h2>${escapeHtml(docTitle)}</h2>
    <span>${escapeHtml(subtitleText)}</span>
  </div>

  ${bodyHtml}

  <div class="signatures">
    <div class="sig-line">Responsável pela Emissão (${escapeHtml(issuer)})</div>
    <div class="sig-line">Direção Escolar / Coordenação</div>
  </div>

  <div class="footer-note">
    <span>SIGE-Tech — Sistema de Gestão de Equipamentos Escolares</span>
    <span>Emitido em: ${escapeHtml(generatedAt)}</span>
  </div>
  <script>window.onload = function(){ window.print(); };<\/script>
</body>
</html>`);
  win.document.close();
}

function exportLoansPrintReport() {
  const list = getFilteredLoansForReport();
  const rowsHtml = list.length
    ? list.map(l => `
      <tr>
        <td>${formatDateBr(l.date)}<br/><small>${escapeHtml(l.period || '-')}</small></td>
        <td>#${String(l.equipNum || 0).padStart(2, '0')} — ${escapeHtml(l.equipBrand || '-')}</td>
        <td>${escapeHtml(l.studentName)}${l.studentRa ? ` (${l.targetType === 'professor' ? 'E-mail' : 'RA'}: ${escapeHtml(l.studentRa)})` : ''}</td>
        <td>${escapeHtml(l.className || '-')}</td>
        <td>${escapeHtml(l.teacherName || '-')}</td>
        <td>${escapeHtml(String(l.status || '').toUpperCase())}${l.incidentNote ? ` — ${escapeHtml(l.incidentNote)}` : ''}</td>
      </tr>`).join('')
    : '<tr><td colspan="6" style="text-align:center;">Nenhum registro no período selecionado.</td></tr>';

  const tableHtml = `
    <table>
      <thead>
        <tr>
          <th>Data / Aula</th>
          <th>Equipamento</th>
          <th>Estudante / Prof.</th>
          <th>Turma / Vínculo</th>
          <th>Responsável</th>
          <th>Situação / Vistoria</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>`;

  openInstitutionalPrintWindow(
    'RELATÓRIO OFICIAL DE EMPRÉSTIMOS E DEVOLUÇÕES DE EQUIPAMENTOS',
    `Total de registros listados: ${list.length}`,
    tableHtml
  );
}

function exportInventoryPrintReport() {
  const s = getSchool();
  const sorted = [...(s.equipments || [])].sort((a, b) => (a.num || 0) - (b.num || 0));
  const rowsHtml = sorted.length
    ? sorted.map(eq => `
      <tr>
        <td>#${String(eq.num || 0).padStart(2, '0')}</td>
        <td>${escapeHtml(eq.category || 'EQUIPAMENTO')} — ${escapeHtml(eq.brand || '-')}</td>
        <td>${escapeHtml(eq.classroomOnly ? 'Uso em Sala de Aula' : (eq.department || 'Setor'))}${eq.assignedTeacherName ? `<br/><small>Prof.: ${escapeHtml(eq.assignedTeacherName)}</small>` : ''}</td>
        <td>Patr: ${escapeHtml(eq.patrimonio || '-')}<br/>Série: ${escapeHtml(eq.serial || '-')}${eq.imei ? `<br/>IMEI: ${escapeHtml(eq.imei)}` : ''}${eq.ean ? `<br/>EAN: ${escapeHtml(eq.ean)}` : ''}</td>
        <td>${escapeHtml(String(eq.status || 'disponivel').toUpperCase())}</td>
        <td>${escapeHtml(eq.note || '-')}</td>
      </tr>`).join('')
    : '<tr><td colspan="6" style="text-align:center;">Nenhum equipamento cadastrado.</td></tr>';

  const tableHtml = `
    <table>
      <thead>
        <tr>
          <th>Nº</th>
          <th>Tipo / Marca e Modelo</th>
          <th>Destinação / Vínculo</th>
          <th>Patrimônio / Série / IMEI / EAN</th>
          <th>Status</th>
          <th>Observações</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>`;

  openInstitutionalPrintWindow(
    'INVENTÁRIO PATRIMONIAL DE EQUIPAMENTOS TECNOLÓGICOS',
    `Total de equipamentos catalogados: ${sorted.length}`,
    tableHtml
  );
}

function exportLogsPrintReport() {
  const s = getSchool();
  const logs = (s.logs || []).slice(0, 300);
  const rowsHtml = logs.length
    ? logs.map(lg => `
      <tr>
        <td>${formatDateTimeBr(lg.timestamp)}</td>
        <td>${escapeHtml(lg.action)}</td>
        <td>${escapeHtml(lg.equipId || '-')}</td>
        <td>${escapeHtml(lg.studentName || '-')}</td>
        <td>${escapeHtml(lg.classLabel || '-')}</td>
        <td>${escapeHtml(lg.actor || '-')} — ${escapeHtml(lg.details || '')}</td>
      </tr>`).join('')
    : '<tr><td colspan="6" style="text-align:center;">Nenhum registro de auditoria.</td></tr>';

  const tableHtml = `
    <table>
      <thead>
        <tr>
          <th>Data / Hora</th>
          <th>Ação</th>
          <th>Equipamento</th>
          <th>Estudante / Alvo</th>
          <th>Turma / Local</th>
          <th>Usuário / Detalhes</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>`;

  openInstitutionalPrintWindow(
    'RELATÓRIO DE AUDITORIA E LOGS DO SISTEMA',
    `Registros auditados (últimos 12 meses): ${logs.length}`,
    tableHtml
  );
}

function exportLoansCsv() {
  const list = getFilteredLoansForReport();
  const header = ['Data', 'Aula', 'Tipo', 'Equipamento_Num', 'Marca', 'Estudante_ou_Prof', 'RA_ou_Email', 'Turma_ou_Vinculo', 'Responsavel', 'Status', 'Devolvido_Em', 'Observacao'];
  const rows = list.map(l => [
    l.date || '',
    l.period || '',
    l.targetType || 'aluno',
    l.equipNum ?? '',
    l.equipBrand || '',
    l.studentName || '',
    l.studentRa || '',
    l.className || '',
    l.teacherName || '',
    l.status || '',
    l.returnedAt || '',
    l.incidentNote || ''
  ]);
  const csvContent = '\uFEFF' + [header, ...rows]
    .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `SIGE-Tech_Relatorio_${todayIsoDate()}.csv`;
  a.click();
}

function exportFullBackupJson() {
  if (!isCurrentUserAdmin()) {
    notify('Apenas Usuários Master ou Direção podem exportar o backup completo.', 'error');
    return;
  }
  const payload = {
    exportedAt: new Date().toISOString(),
    version: APP_VERSION,
    activeSchoolId: appState.activeSchoolId,
    superAdmin: appState.superAdmin,
    schools: appState.schools
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `SIGE-Tech_Backup_${todayIsoDate()}.json`;
  a.click();
  notify('Backup JSON exportado com sucesso!', 'success');
}

function importFullBackupJson(event) {
  if (!isCurrentUserAdmin()) {
    notify('Apenas Usuários Master ou Direção podem importar backup.', 'error');
    return;
  }
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(String(e.target?.result || '{}'));
      if (!Array.isArray(parsed.schools)) {
        throw new Error('Estrutura de escolas inválida.');
      }
      appState.schools = parsed.schools.filter(s => s && !isFictitiousSchool(s));
      appState.schools.forEach(pruneOldRecords);
      if (parsed.superAdmin) {
        appState.superAdmin = { ...createDefaultSuperAdmin(), ...parsed.superAdmin };
      }
      if (parsed.activeSchoolId && appState.schools.some(s => s.id === parsed.activeSchoolId)) {
        appState.activeSchoolId = parsed.activeSchoolId;
      } else {
        appState.activeSchoolId = appState.schools[0]?.id || '';
      }
      saveStateLocalOnly();
      renderSchoolSelector();
      refreshAllTablesAndViews();
      notify('Backup JSON restaurado com sucesso!', 'success');
    } catch (err) {
      notify(`Erro ao importar backup JSON: ${err.message}`, 'error');
    }
  };
  reader.readAsText(file);
}
