// ==========================================================================
// service-reports.js — SIGE-Tech v70 (Painel Geral, Relatórios PDF Limpos & Auditoria)
// Compatível com Janelas Flutuantes (atualiza todas as instâncias de KPI/tabelas)
// ==========================================================================

(function () {
  function setAllTxt(id, val) {
    document.querySelectorAll('#' + id).forEach(el => {
      el.textContent = val;
    });
  }

  window.renderDashboardAndLogs = function () {
    const s = getSchool();
    const equips = Array.isArray(s?.equipments) ? s.equipments : (Array.isArray(s?.inventory) ? s.inventory : []);
    const total = equips.length;
    const inUse = equips.filter(e => e.status === 'em_uso').length;
    const inCustody = equips.filter(e => e.status === 'posse').length;
    const maint = equips.filter(e => ['manutencao', 'Em Manutenção', 'defeito', 'Com Defeito', 'baixado', 'Baixado', 'extraviado'].includes(e.status)).length;
    const avail = Math.max(0, total - inUse - inCustody - maint);

    setAllTxt('kpiTotalEquip', total);
    setAllTxt('kpiInUseEquip', inUse);
    setAllTxt('kpiAvailEquip', avail);
    setAllTxt('kpiMaintEquip', maint);

    setAllTxt('dashTotalEquip', total);
    setAllTxt('dashInUseEquip', inUse);
    setAllTxt('dashCustodyEquip', inCustody);
    setAllTxt('dashMaintEquip', maint);

    const logTables = document.querySelectorAll('#auditLogsTableBody');
    if (logTables.length) {
      const logs = s?.logs || [];
      const rowsHtml = !logs.length
        ? '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Nenhum evento auditado ainda.</td></tr>'
        : logs.slice(0, 150).map(lg => `
          <tr>
            <td><small>${formatDateTimeBr(lg.timestamp)}</small></td>
            <td><span class="badge badge-info">${escapeHtml(lg.action)}</span></td>
            <td><code>${escapeHtml(lg.patrimonio || '-')}</code></td>
            <td>${escapeHtml(lg.responsible || lg.user || 'Sistema')}</td>
            <td>${escapeHtml(lg.target || '')} — <small class="muted-hint">${escapeHtml(lg.details || '')}</small></td>
          </tr>
        `).join('');
      logTables.forEach(tb => { tb.innerHTML = rowsHtml; });
    }
  };

  window.exportFullReportExcel = function () {
    const s = getSchool();
    if (!s) { alert('Selecione uma escola primeiro.'); return; }
    if (typeof XLSX === 'undefined') { alert('Biblioteca XLSX indisponível.'); return; }

    const equips = Array.isArray(s.equipments) ? s.equipments : (s.inventory || []);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(equips), 'Equipamentos');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.loans || []), 'Movimentacoes_Sala');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.custodies || []), 'Termos_Posse');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s.logs || []), 'Auditoria');

    XLSX.writeFile(wb, `Relatorio_SIGE_Tech_${s.cie || 'Escola'}_${todayIsoDate()}.xlsx`);
    if (typeof notify === 'function') notify('Relatório Excel gerado com sucesso!', 'success');
  };

  window.printCleanManagementReport = function () {
    const s = getSchool();
    if (!s) { alert('Selecione uma Unidade Escolar primeiro.'); return; }

    const equips = Array.isArray(s.equipments) ? s.equipments : (s.inventory || []);
    const loans = Array.isArray(s.loans) ? s.loans : [];
    const custodies = Array.isArray(s.custodies) ? s.custodies : [];
    const nowStr = new Date().toLocaleString('pt-BR');

    const equipRows = equips.map(eq => `
      <tr>
        <td>#${String(eq.num || eq.number || 0).padStart(2, '0')}</td>
        <td>${escapeHtml(eq.patrimony || '-')}</td>
        <td>${escapeHtml(eq.category || '-')}</td>
        <td>${escapeHtml([eq.brand, eq.model].filter(Boolean).join(' ') || '-')}</td>
        <td>${escapeHtml(eq.serial || eq.serialNumber || '-')}</td>
        <td>${escapeHtml(eq.invoiceNumber || eq.notaFiscal || '-')}</td>
        <td>${escapeHtml(eq.status || 'Funcionando')}</td>
      </tr>
    `).join('') || '<tr><td colspan="7" style="text-align:center;">Nenhum equipamento cadastrado.</td></tr>';

    const win = window.open('', '_blank', 'width=1024,height=780');
    if (!win) {
      alert('Permita pop-ups no navegador para gerar o PDF do relatório.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Relatório Gerencial — ${escapeHtml(s.name)}</title>
        <style>
          @page { size: A4 portrait; margin: 14mm; }
          body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 0; font-size: 11px; }
          .toolbar { background: #06223b; color: #facc15; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
          .header { border-bottom: 2px solid #06223b; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
          .header h1 { font-size: 16px; margin: 0 0 4px 0; color: #06223b; }
          .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
          .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
          .kpi strong { display: block; font-size: 16px; color: #06223b; margin-top: 2px; }
          h2 { font-size: 13px; color: #06223b; margin: 14px 0 6px 0; border-left: 4px solid #facc15; padding-left: 8px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
          th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
          th { background: #f1f5f9; font-weight: 700; text-transform: uppercase; font-size: 10px; }
          @media print { .toolbar { display: none !important; } }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <strong>📑 Relatório Gerencial &amp; Prestação de Contas — SIGE-Tech</strong>
          <button onclick="window.print()" style="padding:8px 16px;background:#facc15;color:#06223b;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Salvar PDF / Imprimir</button>
        </div>
        <div class="header">
          <div>
            <h1>${escapeHtml(s.name)}</h1>
            <div>CIE: <strong>${escapeHtml(s.cie || '-')}</strong> • Diretoria de Ensino: <strong>${escapeHtml(s.de || '-')}</strong></div>
          </div>
          <div style="text-align:right;font-size:10px;color:#475569;">Emitido em: ${nowStr}</div>
        </div>
        <div class="kpis">
          <div class="kpi">Total de Equipamentos<strong>${equips.length}</strong></div>
          <div class="kpi">Empréstimos Registrados<strong>${loans.length}</strong></div>
          <div class="kpi">Termos de Posse<strong>${custodies.length}</strong></div>
          <div class="kpi">Turmas Cadastradas<strong>${(s.classes || []).length}</strong></div>
        </div>
        <h2>Inventário Patrimonial de Equipamentos</h2>
        <table>
          <thead>
            <tr>
              <th>Nº</th>
              <th>Patrimônio</th>
              <th>Categoria</th>
              <th>Marca / Modelo</th>
              <th>Nº de Série</th>
              <th>Nota Fiscal</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${equipRows}</tbody>
        </table>
      </body>
      </html>
    `);
    win.document.close();
  };
})();