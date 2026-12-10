// ==========================================================================
// service-reports.js — SIGE-Tech v53 (Painel Geral, Relatórios & Auditoria)
// ==========================================================================

window.renderDashboardAndLogs = function () {
  const s = getSchool();
  const total = s?.equipments?.length || 0;
  const inUse = (s?.equipments || []).filter(e => e.status === 'em_uso').length;
  const inCustody = (s?.equipments || []).filter(e => e.status === 'posse').length;
  const maint = (s?.equipments || []).filter(e => e.status === 'manutencao' || e.status === 'baixado').length;
  const avail = Math.max(0, total - inUse - inCustody - maint);

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('kpiTotalEquip', total);
  setTxt('kpiInUseEquip', inUse);
  setTxt('kpiAvailEquip', avail);
  setTxt('kpiMaintEquip', maint);

  setTxt('dashTotalEquip', total);
  setTxt('dashInUseEquip', inUse);
  setTxt('dashCustodyEquip', inCustody);
  setTxt('dashMaintEquip', maint);

  const logsTbody = document.getElementById('auditLogsTableBody');
  if (logsTbody) {
    const logs = s?.logs || [];
    if (!logs.length) {
      logsTbody.innerHTML = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Nenhum evento auditado ainda.</td></tr>';
    } else {
      logsTbody.innerHTML = logs.slice(0, 150).map(lg => `
        <tr>
          <td><small>${formatDateTimeBr(lg.timestamp)}</small></td>
          <td><span class="badge badge-info">${escapeHtml(lg.action)}</span></td>
          <td><code>${escapeHtml(lg.patrimonio)}</code></td>
          <td>${escapeHtml(lg.responsible)}</td>
          <td>${escapeHtml(lg.target)} — <small class="muted-hint">${escapeHtml(lg.details)}</small></td>
        </tr>
      `).join('');
    }
  }
};

window.exportFullReportExcel = function () {
  const s = getSchool();
  if (!s) { alert('Selecione uma escola primeiro.'); return; }
  if (typeof XLSX === 'undefined') { alert('Biblioteca XLSX indisponível.'); return; }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.equipments || []), 'Inventario');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.loans || []), 'Movimentacoes_Sala');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.custodies || []), 'Termos_Posse');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.logs || []), 'Auditoria');

  XLSX.writeFile(wb, `Relatorio_SIGE_Tech_${s.cie || 'Escola'}_${todayIsoDate()}.xlsx`);
  notify('Relatório Excel gerado com sucesso!', 'success');
};
