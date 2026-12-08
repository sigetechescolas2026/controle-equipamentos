// service-reports.js — Relatórios, Exportação CSV e Auditoria (SIGE-Tech v48)
function getFilteredLoansForReports() {
  const s = getSchool();
  if (!s) return [];
  const start = document.getElementById('repDateStart')?.value || '';
  const end = document.getElementById('repDateEnd')?.value || '';
  const status = document.getElementById('repStatusFilter')?.value || 'todos';
  const q = (document.getElementById('repSearch')?.value || '').trim().toLowerCase();

  return (s.loans || []).filter(ln => {
    const d = String(ln.date || ln.createdAt || '').slice(0, 10);
    if (start && d < start) return false;
    if (end && d > end) return false;
    if (status !== 'todos' && ln.status !== status) return false;
    if (q) {
      const hay = `${ln.studentName || ''} ${ln.studentRa || ''} ${ln.className || ''} ${ln.teacherName || ''} ${ln.equipNum || ''} ${ln.equipBrand || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderReports() {
  const tbody = document.getElementById('reportsTbody');
  if (!tbody) return;
  const rows = getFilteredLoansForReports();
  if (rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Nenhum registro encontrado para os filtros informados.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map(ln => {
    const badge = ln.status === 'emprestado'
      ? '<span class="badge b-amber">Em Uso</span>'
      : (ln.status === 'avaria' ? '<span class="badge b-red">Com Avaria</span>' : '<span class="badge b-green">Devolvido OK</span>');
    return `<tr>
      <td>${escapeHtml(formatDateBr(ln.date))} • ${escapeHtml(ln.period || '-')}</td>
      <td><strong>#${String(ln.equipNum || 0).padStart(2, '0')}</strong> ${escapeHtml(ln.equipBrand || '')}</td>
      <td>${escapeHtml(ln.studentName || ln.borrowerName || '-')}</td>
      <td>${escapeHtml(ln.className || 'Uso Docente')} <small style="color:#64748b;">(${escapeHtml(ln.teacherName || '-')})</small></td>
      <td>${badge}</td>
      <td>${ln.returnedAt ? escapeHtml(formatDateTimeBr(ln.returnedAt)) : '-'}</td>
    </tr>`;
  }).join('');
}

function renderLogs() {
  const s = getSchool();
  const tbody = document.getElementById('logsTbody');
  if (!s || !tbody) return;
  const logs = (s.logs || []).slice(0, 250);
  if (logs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:#64748b;">Nenhum log registrado.</td></tr>';
    return;
  }
  tbody.innerHTML = logs.map(lg => `<tr>
    <td style="white-space:nowrap;">${escapeHtml(formatDateTimeBr(lg.timestamp))}</td>
    <td><span class="badge b-blue">${escapeHtml(lg.action || '-')}</span></td>
    <td>${escapeHtml(lg.equip || '-')}</td>
    <td>${escapeHtml(lg.target || '-')}</td>
    <td>${escapeHtml(lg.location || '-')}</td>
    <td><strong>${escapeHtml(lg.user || '-')}</strong><br><small style="color:#64748b;">${escapeHtml(lg.details || '')}</small></td>
  </tr>`).join('');
}

function exportLoansCsv() {
  const rows = getFilteredLoansForReports();
  if (rows.length === 0) {
    notify('Não há registros filtrados para exportar.', 'warning');
    return;
  }
  const header = ['Data', 'Aula', 'Equipamento', 'Portador', 'RA', 'Turma', 'Professor', 'Status', 'Devolucao'];
  const lines = [header.join(';')];
  rows.forEach(ln => {
    lines.push([
      ln.date || '',
      ln.period || '',
      `#${String(ln.equipNum || 0).padStart(2, '0')} ${ln.equipBrand || ''}`,
      ln.studentName || ln.borrowerName || '',
      ln.studentRa || '',
      ln.className || 'Docente',
      ln.teacherName || '',
      ln.status || '',
      ln.returnedAt || ''
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Relatorio-Emprestimos-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  notify('Planilha CSV exportada!', 'success');
}

function exportLoansPrintReport() {
  const rows = getFilteredLoansForReports();
  const tableHtml = `<table>
    <thead><tr><th>Data / Aula</th><th>Equipamento</th><th>Portador</th><th>Turma / Resp.</th><th>Status</th></tr></thead>
    <tbody>
      ${rows.map(ln => `<tr>
        <td>${escapeHtml(formatDateBr(ln.date))} (${escapeHtml(ln.period || '-')})</td>
        <td>#${String(ln.equipNum || 0).padStart(2, '0')} ${escapeHtml(ln.equipBrand || '')}</td>
        <td>${escapeHtml(ln.studentName || ln.borrowerName || '-')}</td>
        <td>${escapeHtml(ln.className || 'Docente')} / ${escapeHtml(ln.teacherName || '-')}</td>
        <td>${escapeHtml(ln.status || '-')}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
  openInstitutionalPrintWindow('Relatório de Empréstimos e Devoluções', tableHtml);
}

function exportLogsPrintReport() {
  const s = getSchool();
  const logs = (s?.logs || []).slice(0, 200);
  const tableHtml = `<table>
    <thead><tr><th>Data/Hora</th><th>Ação</th><th>Equipamento</th><th>Alvo</th><th>Usuário / Detalhes</th></tr></thead>
    <tbody>
      ${logs.map(lg => `<tr>
        <td>${escapeHtml(formatDateTimeBr(lg.timestamp))}</td>
        <td>${escapeHtml(lg.action || '-')}</td>
        <td>${escapeHtml(lg.equip || '-')}</td>
        <td>${escapeHtml(lg.target || '-')}</td>
        <td>${escapeHtml(lg.user || '-')} — ${escapeHtml(lg.details || '')}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
  openInstitutionalPrintWindow('Trilha de Auditoria e Logs', tableHtml);
}

function openCleanupOldRecordsModal() {
  const s = getSchool();
  if (!s) return;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  const isoCutoff = cutoff.toISOString();
  const oldLoans = (s.loans || []).filter(l => (l.date || l.createdAt || '') < isoCutoff.slice(0, 10) && l.status !== 'emprestado').length;
  const oldLogs = (s.logs || []).filter(l => (l.timestamp || '') < isoCutoff).length;
  setTxt('cleanupModalDesc', `Serão removidos ${oldLoans} empréstimos devolvidos e ${oldLogs} logs com mais de 12 meses.`);
  document.getElementById('cleanupPwdWrap')?.classList.toggle('hidden', !appState.editLockPassword);
  document.getElementById('cleanupOldRecordsModal')?.classList.remove('hidden');
}

function confirmCleanupOldRecordsSupabase() {
  const s = getSchool();
  if (!s) return;
  if (appState.editLockPassword) {
    const typed = document.getElementById('cleanupPwdInput')?.value || '';
    if (typed !== appState.editLockPassword) {
      notify('Senha de permissão incorreta.', 'error');
      return;
    }
  }
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 1);
  const isoCutoff = cutoff.toISOString();
  s.loans = (s.loans || []).filter(l => l.status === 'emprestado' || (l.date || l.createdAt || '') >= isoCutoff.slice(0, 10));
  s.logs = (s.logs || []).filter(l => (l.timestamp || '') >= isoCutoff);
  appendAuditLog('Limpeza 12 Meses', '-', '-', '-', 'Registros antigos removidos conforme política de retenção.');
  saveStateLocalOnly();
  closeModal('cleanupOldRecordsModal');
  renderReports();
  renderLogs();
  notify('Limpeza de registros antigos concluída!', 'success');
}
