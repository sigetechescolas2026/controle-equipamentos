// app.js — SIGE-Tech v53 (Orquestrador Principal Unificado)

window.pendingDeleteSchoolId = null;

function formatDateTimeBr(isoStr) {
  if (!isoStr) return '-';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return String(isoStr);
    return d.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return String(isoStr);
  }
}
window.formatDateTimeBr = formatDateTimeBr;

function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.remove('hidden');
}
window.openModal = openModal;

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.add('hidden');
}
window.closeModal = closeModal;

// ==================== NAVEGAÇÃO UNIFICADA ====================
window.switchView = function (viewName) {
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });

  const activeSection = document.querySelector('.view-section.active');
  const resolvedView = activeSection ? activeSection.id.replace(/^view-/, '') : viewName;

  document.querySelectorAll('.nav-btn, .launcher-tile').forEach(el => {
    el.classList.toggle('active', el.dataset.view === resolvedView);
  });

  if (resolvedView === 'home' || resolvedView === 'loans' || resolvedView === 'activeposse') {
    renderCrossTeacherAllocationBoards();
  }
  if (resolvedView === 'dashboard' && typeof renderDashboard === 'function') renderDashboard();
  if (resolvedView === 'inventory' && typeof renderInventory === 'function') renderInventory();
  if (resolvedView === 'classes' && typeof renderClasses === 'function') renderClasses();
  if (resolvedView === 'cards' && typeof renderStudentCardsView === 'function') renderStudentCardsView();
  if (resolvedView === 'labels' && typeof renderLabelsView === 'function') renderLabelsView();
  if (resolvedView === 'reports' && typeof renderReports === 'function') renderReports();
  if (resolvedView === 'logs' && typeof renderLogs === 'function') renderLogs();
  if (resolvedView === 'admin' && typeof renderAdminView === 'function') renderAdminView();
};

window.filterSidebarModules = function (query) {
  const q = String(query || '').trim().toLowerCase();
  document.querySelectorAll('.main-nav .nav-btn').forEach(btn => {
    const txt = (btn.textContent || '').toLowerCase();
    btn.style.display = (!q || txt.includes(q)) ? '' : 'none';
  });
};

// ==================== VISÃO CRUZADA DO PARQUE (HOME / SALA / POSSE) ====================
window.renderCrossTeacherAllocationBoards = function () {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const equips = s ? (s.equipments || []) : [];
  const activeLoans = (s?.loans || []).filter(l => l.status === 'ativo' || l.status === 'emprestado');

  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v);
  };
  setTxt('homeKpiTotal', equips.length);
  setTxt('homeKpiInUse', equips.filter(e => e.status === 'emprestado' || e.status === 'posse').length);
  setTxt('homeKpiAvail', equips.filter(e => e.status === 'disponivel').length);
  setTxt('homeKpiMaint', equips.filter(e => ['manutencao', 'danificado', 'baixado', 'desaparecido'].includes(e.status)).length);

  const groups = {};
  activeLoans.forEach(l => {
    const teacher = l.teacherName || 'Professor não informado';
    const cls = l.className || 'Turma não informada';
    const lessons = Array.isArray(l.lessons) && l.lessons.length
      ? l.lessons.join(', ')
      : (Array.isArray(l.periods) && l.periods.length ? l.periods.join(', ') : (l.lesson || l.period || 'Aula em curso'));
    const key = `${teacher}__${cls}__${lessons}`;
    if (!groups[key]) {
      groups[key] = { teacher, cls, lessons, items: [] };
    }
    const label = l.patrimony || (l.equipNum ? `#${String(l.equipNum).padStart(2, '0')} ${l.equipBrand || ''}`.trim() : l.equipmentName || l.equipmentId);
    groups[key].items.push(label);
  });

  const groupList = Object.values(groups);
  const html = !groupList.length
    ? '<p class="muted-hint" style="padding:8px 0;">Nenhum equipamento alocado em sala neste momento. Todo o parque disponível está livre.</p>'
    : groupList.map(g => `
        <div class="alloc-card">
          <div class="alloc-card-header">
            <strong>👩‍🏫 ${escapeHtml(g.teacher)}</strong>
            <span class="badge badge-info">${g.items.length} equip.</span>
          </div>
          <div class="alloc-card-meta">
            🎓 <strong>Turma:</strong> ${escapeHtml(g.cls)}<br/>
            ⏰ <strong>Aulas:</strong> ${escapeHtml(g.lessons)}
          </div>
          <div class="alloc-equip-tags">
            ${g.items.map(p => `<span class="alloc-equip-pill">${escapeHtml(p)}</span>`).join('')}
          </div>
        </div>
      `).join('');

  ['homeActiveSummaryBoxes', 'crossTeacherLiveBoard', 'activePosseGroupedCards'].forEach(boxId => {
    const box = document.getElementById(boxId);
    if (box) box.innerHTML = html;
  });

  const teacherSel = document.getElementById('activeLoansTeacherFilter');
  if (teacherSel) {
    const cur = teacherSel.value;
    const uniqueTeachers = [...new Set(activeLoans.map(l => l.teacherName).filter(Boolean))].sort();
    teacherSel.innerHTML = '<option value="">Todos os Professores</option>' +
      uniqueTeachers.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    teacherSel.value = cur;
  }
};

// ==================== ATUALIZAÇÃO GERAL DE TELAS ====================
window.refreshAllTablesAndViews = function () {
  if (typeof updateTopbarContext === 'function') updateTopbarContext();
  if (typeof applyRolePermissions === 'function') applyRolePermissions();
  if (typeof renderLoansSelectors === 'function') renderLoansSelectors();
  if (typeof renderRoomSessionView === 'function') renderRoomSessionView();
  if (typeof renderActiveLoans === 'function') renderActiveLoans();
  if (typeof renderBookingsView === 'function') renderBookingsView();
  if (typeof renderCustodyView === 'function') renderCustodyView();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof renderInventory === 'function') renderInventory();
  if (typeof renderClasses === 'function') renderClasses();
  if (typeof renderStudentCardsView === 'function') renderStudentCardsView();
  if (typeof renderLabelsView === 'function') renderLabelsView();
  if (typeof renderReports === 'function') renderReports();
  if (typeof renderLogs === 'function') renderLogs();
  if (typeof renderAdminView === 'function') renderAdminView();
  renderCrossTeacherAllocationBoards();
};

// ==================== AUDITORIA ====================
window.appendAuditLog = function (action, patrimony, userName, schoolName, details) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const entry = {
    id: 'log_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    timestamp: new Date().toISOString(),
    action: action || 'EVENTO',
    patrimony: patrimony || '-',
    userName: userName || appState?.currentUser?.name || 'Sistema',
    schoolName: schoolName || s?.name || 'Central',
    details: details || ''
  };

  if (s) {
    if (!Array.isArray(s.logs)) s.logs = [];
    s.logs.unshift(entry);
    if (s.logs.length > 2000) s.logs.length = 2000;
  } else if (appState) {
    if (!Array.isArray(appState.globalLogs)) appState.globalLogs = [];
    appState.globalLogs.unshift(entry);
  }

  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
};

window.renderLogs = function () {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const tbody = document.getElementById('logsTableBody');
  if (!tbody) return;

  const logs = s ? (s.logs || []) : (appState?.globalLogs || []);
  const q = (document.getElementById('logsSearchInput')?.value || '').trim().toLowerCase();

  const filtered = q
    ? logs.filter(l => `${l.action} ${l.patrimony || l.equip || ''} ${l.userName || l.user || ''} ${l.details || ''}`.toLowerCase().includes(q))
    : logs;

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px;">Nenhum registro de auditoria encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.slice(0, 300).map(l => `
    <tr>
      <td>${escapeHtml(formatDateTimeBr(l.timestamp))}</td>
      <td><span class="badge badge-info">${escapeHtml(l.action)}</span></td>
      <td><strong>${escapeHtml(l.patrimony || l.equip || '-')}</strong></td>
      <td>${escapeHtml(l.userName || l.user || '-')}</td>
      <td>${escapeHtml(l.details || '-')}</td>
    </tr>
  `).join('');
};

window.exportLogsCsv = function () {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const logs = s ? (s.logs || []) : (appState?.globalLogs || []);
  if (!logs.length) {
    notify('Não há logs para exportar.', 'warning');
    return;
  }
  const rows = [['Data/Hora', 'Ação', 'Patrimônio', 'Usuário', 'Detalhes']];
  logs.forEach(l => rows.push([
    formatDateTimeBr(l.timestamp),
    l.action,
    l.patrimony || l.equip || '-',
    l.userName || l.user || '-',
    l.details || ''
  ]));
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `auditoria_sigetech_${todayIsoDate()}.csv`;
  a.click();
};

// ==================== BOOT DA APLICAÇÃO ====================
document.addEventListener('DOMContentLoaded', async () => {
  if (typeof safeLoadLocalState === 'function') safeLoadLocalState();
  if (typeof clearAllAuthInputs === 'function') clearAllAuthInputs();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof syncFromSupabase === 'function') {
    try {
      await syncFromSupabase(false);
    } catch (e) {
      console.warn('Sincronização inicial em modo offline:', e);
    }
  }

  if (typeof populateLoginSchoolSelector === 'function') {
    populateLoginSchoolSelector();
  }

  const restored = typeof restoreSession === 'function' ? restoreSession() : false;
  if (!restored && typeof clearAllAuthInputs === 'function') {
    clearAllAuthInputs();
  }
  renderCrossTeacherAllocationBoards();
});
