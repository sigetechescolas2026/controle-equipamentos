// service-reports.js — SIGE-Tech v53 — Relatórios, Infográfico Gerencial e Exportação

function populateReportFilterDropdowns() {
  const s = getSchool();
  if (!s) return;

  const clsSel = document.getElementById('repClassFilter');
  if (clsSel) {
    const cur = clsSel.value;
    clsSel.innerHTML = '<option value="">Todas as Turmas</option>' +
      (s.classes || []).map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    clsSel.value = cur;
  }

  const profSel = document.getElementById('repTeacherFilter');
  if (profSel) {
    const cur = profSel.value;
    const teachers = [...new Set((s.loans || []).map(l => l.teacherName).filter(Boolean))].sort();
    profSel.innerHTML = '<option value="">Todos os Professores</option>' +
      teachers.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    profSel.value = cur;
  }
}

function getFilteredLoansForReports() {
  const s = getSchool();
  if (!s) return [];
  const start = document.getElementById('repDateStart')?.value || '';
  const end = document.getElementById('repDateEnd')?.value || '';
  const clsId = document.getElementById('repClassFilter')?.value || '';
  const teacher = document.getElementById('repTeacherFilter')?.value || '';
  const status = document.getElementById('repStatusFilter')?.value || '';

  return (s.loans || []).filter(ln => {
    const d = String(ln.date || ln.createdAt || '').slice(0, 10);
    if (start && d < start) return false;
    if (end && d > end) return false;
    if (clsId && String(ln.classId || '') !== String(clsId)) return false;
    if (teacher && String(ln.teacherName || '') !== String(teacher)) return false;
    if (status && status !== 'todos' && ln.status !== status) return false;
    return true;
  });
}

window.renderReports = function () {
  populateReportFilterDropdowns();
  const tbody = document.getElementById('reportsTableBody');
  if (!tbody) return;

  const rows = getFilteredLoansForReports();
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b; padding:18px;">Nenhum registro encontrado para os filtros selecionados.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(ln => {
    const isActive = ln.status === 'ativo' || ln.status === 'emprestado';
    const badge = isActive
      ? '<span class="badge badge-warning">Em Uso</span>'
      : (ln.status === 'avaria' ? '<span class="badge badge-danger">Com Avaria</span>' : '<span class="badge badge-success">Devolvido</span>');
    const equipLabel = ln.patrimony || `#${String(ln.equipNum || 0).padStart(2, '0')} ${ln.equipBrand || ''}`.trim();
    const lessons = Array.isArray(ln.lessons) && ln.lessons.length ? ln.lessons.join(', ') : (ln.period || ln.lesson || '-');

    return `<tr>
      <td>${escapeHtml(formatDateBr(ln.date))} • ${escapeHtml(lessons)}</td>
      <td><strong>${escapeHtml(equipLabel)}</strong></td>
      <td>${escapeHtml(ln.studentName || ln.borrowerName || '-')} <small style="color:#64748b;">(${escapeHtml(ln.studentRa || '-')})</small></td>
      <td>${escapeHtml(ln.className || 'Uso Docente')}</td>
      <td>${escapeHtml(ln.teacherName || '-')}</td>
      <td>${badge}</td>
      <td>${ln.returnedAt ? escapeHtml(formatDateTimeBr(ln.returnedAt)) : '-'}</td>
    </tr>`;
  }).join('');
};

window.exportLoansReportXlsx = function () {
  const rows = getFilteredLoansForReports();
  if (!rows.length) {
    notify('Não há registros filtrados para exportar.', 'warning');
    return;
  }
  const header = ['Data', 'Aulas', 'Equipamento', 'Aluno / Portador', 'RA', 'Turma', 'Professor', 'Status', 'Devolucao'];
  const lines = [header.join(';')];
  rows.forEach(ln => {
    const equipLabel = ln.patrimony || `#${String(ln.equipNum || 0).padStart(2, '0')} ${ln.equipBrand || ''}`.trim();
    const lessons = Array.isArray(ln.lessons) && ln.lessons.length ? ln.lessons.join(', ') : (ln.period || ln.lesson || '-');
    lines.push([
      formatDateBr(ln.date),
      lessons,
      equipLabel,
      ln.studentName || ln.borrowerName || '',
      ln.studentRa || '',
      ln.className || 'Docente',
      ln.teacherName || '',
      ln.status || '',
      ln.returnedAt ? formatDateTimeBr(ln.returnedAt) : ''
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'));
  });
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Relatorio-SIGETech-${todayIsoDate()}.csv`;
  a.click();
  notify('Planilha de relatório exportada!', 'success');
};

window.printOfficialLoansReport = function () {
  const s = getSchool();
  const rows = getFilteredLoansForReports();
  const win = window.open('', '_blank', 'width=1000,height=750');
  if (!win) return;

  win.document.write(`<!DOCTYPE html>
  <html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>Relatório Oficial — ${escapeHtml(s?.name || 'SIGE-Tech')}</title>
    <style>
      body { font-family: Arial, sans-serif; color: #0f172a; margin: 20px; }
      h1 { font-size: 16pt; margin: 0 0 4px; color: #092544; }
      p { font-size: 10pt; color: #475569; margin: 0 0 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
      th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
      th { background: #092544; color: #fff; }
      tr:nth-child(even) { background: #f8fafc; }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(s?.name || 'Unidade Escolar')} — Relatório de Uso de Equipamentos</h1>
    <p>CIE: ${escapeHtml(s?.cie || '-')} • DE: ${escapeHtml(s?.de || '-')} • Emitido em ${formatDateTimeBr(new Date().toISOString())}</p>
    <table>
      <thead>
        <tr>
          <th>Data / Aula</th>
          <th>Equipamento</th>
          <th>Aluno / Portador</th>
          <th>Turma</th>
          <th>Professor</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(ln => `<tr>
          <td>${escapeHtml(formatDateBr(ln.date))}</td>
          <td>${escapeHtml(ln.patrimony || `#${String(ln.equipNum || 0).padStart(2, '0')} ${ln.equipBrand || ''}`)}</td>
          <td>${escapeHtml(ln.studentName || ln.borrowerName || '-')}</td>
          <td>${escapeHtml(ln.className || 'Docente')}</td>
          <td>${escapeHtml(ln.teacherName || '-')}</td>
          <td>${escapeHtml(ln.status || '-')}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <script>window.onload = () => window.print();<\/script>
  </body>
  </html>`);
  win.document.close();
};
