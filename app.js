// app.js — SIGE-Tech v51 (Orquestrador Principal + Blindagem Automática de switchView e Atalhos Flutuantes)

window.pendingDeleteSchoolId = null;

function notify(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) {
    console.log(`[${type.toUpperCase()}] ${message}`);
    return;
  }
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 260);
  }, 3400);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.remove('hidden');
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.add('hidden');
}

// ==================== GARANTIA AUTOMÁTICA DO switchView (SIDEBAR + CARTÕES FLUTUANTES) ====================
(function enforceSyncedSwitchView() {
  const originalSwitchView = typeof window.switchView === 'function' ? window.switchView : null;

  window.switchView = function syncedSwitchView(viewName) {
    if (typeof originalSwitchView === 'function') {
      originalSwitchView(viewName);
    } else {
      document.querySelectorAll('.view-section').forEach(sec => {
        sec.classList.toggle('active', sec.id === `view-${viewName}`);
      });
    }

    // Garante automaticamente o destaque âmbar (.active) tanto no menu lateral quanto nos cartões flutuantes
    const activeSection = document.querySelector('.view-section.active');
    const resolvedView = activeSection ? activeSection.id.replace(/^view-/, '') : viewName;

    document.querySelectorAll('.nav-btn, .launcher-tile').forEach(el => {
      el.classList.toggle('active', el.dataset.view === resolvedView);
    });
  };
})();

// ==================== ATUALIZAÇÃO GERAL DE TELAS ====================
function refreshAllTablesAndViews() {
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
}

// ==================== AUDITORIA ====================
function appendAuditLog(action, patrimony, userName, schoolName, details) {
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
}

function renderLogs() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const tbody = document.getElementById('logsTableBody');
  if (!tbody) return;

  const logs = s ? (s.logs || []) : (appState?.globalLogs || []);
  const q = (document.getElementById('logsSearchInput')?.value || '').trim().toLowerCase();

  const filtered = q
    ? logs.filter(l => `${l.action} ${l.patrimony} ${l.userName} ${l.details}`.toLowerCase().includes(q))
    : logs;

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px;">Nenhum registro de auditoria encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.slice(0, 300).map(l => `
    <tr>
      <td>${escapeHtml(formatDateTimeBr(l.timestamp))}</td>
      <td><span class="badge badge-info">${escapeHtml(l.action)}</span></td>
      <td><strong>${escapeHtml(l.patrimony || '-')}</strong></td>
      <td>${escapeHtml(l.userName || '-')}</td>
      <td>${escapeHtml(l.details || '-')}</td>
    </tr>
  `).join('');
}

function exportLogsCsv() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const logs = s ? (s.logs || []) : (appState?.globalLogs || []);
  if (!logs.length) {
    notify('Não há logs para exportar.', 'warning');
    return;
  }
  const rows = [['Data/Hora', 'Ação', 'Patrimônio', 'Usuário', 'Detalhes']];
  logs.forEach(l => rows.push([formatDateTimeBr(l.timestamp), l.action, l.patrimony, l.userName, l.details]));
  const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `auditoria_sigetech_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

// ==================== BOOT DA APLICAÇÃO ====================
document.addEventListener('DOMContentLoaded', async () => {
  if (typeof safeLoadLocalState === 'function') {
    safeLoadLocalState();
  }

  if (typeof clearAllAuthInputs === 'function') {
    clearAllAuthInputs();
  }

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

  if (typeof populateLoginSchoolSelect === 'function') {
    populateLoginSchoolSelect();
  }

  const restored = typeof restoreSession === 'function' ? restoreSession() : false;
  // ==================== EXTENSÕES V52: SIDEBAR BUSCA, HOME ATALHOS E VISÃO CRUZADA DE PARQUE ====================
function filterSidebarModules(query) {
  const q = String(query || '').trim().toLowerCase();
  document.querySelectorAll('.main-nav .nav-btn').forEach(btn => {
    const txt = (btn.textContent || '').toLowerCase();
    btn.style.display = (!q || txt.includes(q)) ? '' : 'none';
  });
}

function renderCrossTeacherAllocationBoards() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const equips = s ? (s.equipments || []) : [];
  const activeLoans = (s?.loans || []).filter(l => l.status === 'ativo');

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  setTxt('homeKpiTotal', equips.length);
  setTxt('homeKpiInUse', equips.filter(e => e.status === 'emprestado' || e.status === 'posse').length);
  setTxt('homeKpiAvail', equips.filter(e => e.status === 'disponivel').length);
  setTxt('homeKpiMaint', equips.filter(e => ['manutencao', 'danificado', 'baixado'].includes(e.status)).length);

  const groups = {};
  activeLoans.forEach(l => {
    const teacher = l.teacherName || 'Professor não informado';
    const cls = l.className || 'Turma não informada';
    const lessons = Array.isArray(l.lessons) && l.lessons.length ? l.lessons.join(', ') : (l.lesson || 'Aula em curso');
    const key = `${teacher}__${cls}__${lessons}`;
    if (!groups[key]) {
      groups[key] = { teacher, cls, lessons, items: [] };
    }
    groups[key].items.push(l.patrimony || l.equipmentName || l.equipmentId);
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
}

(function hookV52Views() {
  const origRefresh = typeof window.refreshAllTablesAndViews === 'function' ? window.refreshAllTablesAndViews : null;
  window.refreshAllTablesAndViews = function () {
    if (origRefresh) origRefresh();
    renderCrossTeacherAllocationBoards();
  };

  const origSwitch = typeof window.switchView === 'function' ? window.switchView : null;
  window.switchView = function (viewName) {
    if (origSwitch) origSwitch(viewName);
    if (viewName === 'home' || viewName === 'loans' || viewName === 'activeposse') {
      renderCrossTeacherAllocationBoards();
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(renderCrossTeacherAllocationBoards, 150);
  });
})();
  if (!restored && typeof clearAllAuthInputs === 'function') {
    clearAllAuthInputs();
  }
});
// ==================== BLINDAGEM DE INICIALIZAÇÃO DA TELA DE LOGIN (V52) ====================
(function ensureLoginScreenPopulated() {
  function initLoginFallback() {
    const sel = document.getElementById('loginSchoolSelect');
    if (!sel) return;

    // Se a função oficial existir, tenta executá-la primeiro
    if (typeof populateLoginSchoolSelector === 'function') {
      try {
        populateLoginSchoolSelector();
      } catch (err) {
        console.warn('Erro ao executar populateLoginSchoolSelector:', err);
      }
    }

    // Se o select continuar vazio, popula diretamente a partir do estado ou fallback
    if (sel.options.length === 0) {
      const schools = (typeof appState !== 'undefined' && Array.isArray(appState.schools))
        ? appState.schools
        : [];

      let opts = '<option value="__super_admin__">🛡️ Administração Geral do Sistema (Super Admin)</option>';
      schools.forEach(sc => {
        const label = sc.cie ? `${sc.name} (CIE: ${sc.cie})` : sc.name;
        opts += `<option value="${sc.id}">🏫 ${label}</option>`;
      });
      sel.innerHTML = opts;

      const noSchoolBanner = document.getElementById('loginNoSchoolBanner');
      const superHint = document.getElementById('loginSuperAdminHint');
      if (schools.length === 0) {
        if (noSchoolBanner) noSchoolBanner.classList.remove('hidden');
        if (superHint) superHint.classList.remove('hidden');
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(initLoginFallback, 80));
  } else {
    setTimeout(initLoginFallback, 80);
  }
})();
