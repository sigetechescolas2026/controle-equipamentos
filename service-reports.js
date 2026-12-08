// service-reports.js — Relatórios, Infográfico Gerencial e Auditoria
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

function renderExecutiveInfographic() {
  const s = getSchool();
  const box = document.getElementById('reportsInfographicBox');
  if (!s || !box) return;
  const loans = s.loans || [];
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const monthAgo = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);

  // 1. Tempo estimado de uso por aluno (50 min por aula registrada)
  const studentUsage = {};
  loans.filter(l => l.studentName).forEach(l => {
    const key = `${l.studentName} (${l.className || '-'})`;
    const aulas = Array.isArray(l.periods) && l.periods.length ? l.periods.length : 1;
    studentUsage[key] = (studentUsage[key] || 0) + (aulas * 50);
  });
  const topStudents = Object.entries(studentUsage).sort((a, b) => b[1] - a[1]).slice(0, 5);

  // 2. Ranking de professores
  const profCount = {};
  loans.forEach(l => {
    const p = l.teacherName || l.borrowerName || 'Não informado';
    profCount[p] = (profCount[p] || 0) + 1;
  });
  const topProfs = Object.entries(profCount).sort((a, b) => b[1] - a[1]).slice(0, 5);

  // 3. Equipamentos mais utilizados na semana / mês
  const eqWeek = {};
  const eqMonth = {};
  loans.forEach(l => {
    const d = String(l.date || '').slice(0, 10);
    const label = `#${String(l.equipNum || 0).padStart(2, '0')} ${l.equipBrand || ''}`;
    if (d >= weekAgo) eqWeek[label] = (eqWeek[label] || 0) + 1;
    if (d >= monthAgo) eqMonth[label] = (eqMonth[label] || 0) + 1;
  });
  const topWeek = Object.entries(eqWeek).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topMonth = Object.entries(eqMonth).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const renderBars = (entries, unit, color) => {
    if (!entries.length) return '<div style="color:#64748b; font-size:0.8rem;">Sem registros no período.</div>';
    const max = entries[0][1] || 1;
    return entries.map(([name, val]) => {
      const pct = Math.max(8, Math.round((val / max) * 100));
      return `<div style="margin-bottom:8px;">
        <div style="display:flex; justify-content:space-between; font-size:0.78rem; font-weight:600; margin-bottom:2px;">
          <span>${escapeHtml(name)}</span><span>${val} ${unit}</span>
        </div>
        <div style="height:8px; background:#e2e8f0; border-radius:999px; overflow:hidden;">
          <div style="width:${pct}%; height:100%; background:${color};"></div>
        </div>
      </div>`;
    }).join('');
  };

  box.innerHTML = `<div class="grid-2" style="gap:14px;">
    <div style="padding:12px; border:1px solid #e2e8f0; border-radius:10px; background:#f8fafc;">
      <div style="font-weight:800; color:#0a2540; margin-bottom:8px;">⏱️ Top 5 Estudantes (Tempo Estimado de Uso)</div>
      ${renderBars(topStudents, 'min', '#0b3b6e')}
    </div>
    <div style="padding:12px; border:1px solid #e2e8f0; border-radius:10px; background:#f8fafc;">
      <div style="font-weight:800; color:#0a2540; margin-bottom:8px;">🏆 Ranking de Professores (Retiradas)</div>
      ${renderBars(topProfs, 'uso(s)', '#059669')}
    </div>
    <div style="padding:12px; border:1px solid #e2e8f0; border-radius:10px; background:#f8fafc;">
      <div style="font-weight:800; color:#0a2540; margin-bottom:8px;">📅 Equipamentos Mais Usados (Últimos 7 Dias)</div>
      ${renderBars(topWeek, 'uso(s)', '#d97706')}
    </div>
    <div style="padding:12px; border:1px solid #e2e8f0; border-radius:10px; background:#f8fafc;">
      <div style="font-weight:800; color:#0a2540; margin-bottom:8px;">📆 Equipamentos Mais Usados (Últimos 30 Dias)</div>
      ${renderBars(topMonth, 'uso(s)', '#7c3aed')}
    </div>
  </div>`;
}

function printExecutiveInfographicA4() {
  const box = document.getElementById('reportsInfographicBox');
  if (!box) return;
  openInstitutionalPrintWindow('Infográfico Gerencial de Utilização de Equipamentos', box.innerHTML);
}

function renderReports() {
  renderExecutiveInfographic();
  const tbody = document.getElementById('reportsTbody');
  if (!tbody) return;
  const rows = getFilteredLoansForReports();
  if (!rows.length) {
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
  if (!logs.length) {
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
  if (!rows.length) {
    notify('Não há registros filtrados para exportar.', 'warning');
    return;
  }
  const header = ['Data', 'Aula', 'Equipamento', 'Portador', 'RA', 'Turma', 'Professor', 'Status', 'Devolucao'];
  const lines = [header.join(';')];
  rows.forEach(ln => {
    lines.push([
      ln.date || '', ln.period || '', `#${String(ln.equipNum || 0).padStart(2, '0')} ${ln.equipBrand || ''}`,
      ln.studentName || ln.borrowerName || '', ln.studentRa || '', ln.className || 'Docente',
      ln.teacherName || '', ln.status || '', ln.returnedAt || ''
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
