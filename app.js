// ==========================================================================
// app.js — SIGE-Tech v53 (Orquestrador de Interface, Navegação e Eventos)
// ==========================================================================

window.switchView = function (viewName) {
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.add('hidden');
    sec.classList.remove('active');
  });

  const target = document.getElementById('view-' + viewName);
  if (target) {
    target.classList.remove('hidden');
    target.classList.add('active');
  }

  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  window.refreshAllTablesAndViews();
};

function safeCall(fnName) {
  try {
    if (typeof window[fnName] === 'function') {
      window[fnName]();
    }
  } catch (err) {
    console.warn(`Aviso em ${fnName}:`, err);
  }
}

window.refreshAllTablesAndViews = function () {
  safeCall('renderDashboardAndLogs');
  safeCall('renderLoansView');
  safeCall('renderBookingsView');
  safeCall('renderCustodyView');
  safeCall('renderInventoryView');
  safeCall('renderClassesView');
  safeCall('renderCardsView');
  safeCall('renderLabelsView');
};

window.filterSidebarModules = function (query) {
  const q = String(query || '').trim().toLowerCase();
  document.querySelectorAll('.main-nav .nav-btn').forEach(btn => {
    const txt = (btn.textContent || '').toLowerCase();
    btn.style.display = !q || txt.includes(q) ? '' : 'none';
  });
};

window.saveSupabaseCloudConfig = function () {
  const url = (document.getElementById('cfgSupabaseUrl')?.value || '').trim();
  const anonKey = (document.getElementById('cfgSupabaseKey')?.value || '').trim();
  window.appState.supabase = { url, anonKey };
  saveAppState();
  notify('Configurações da Nuvem Supabase salvas!', 'success');
};

window.exportFullBackupJson = function () {
  const blob = new Blob([JSON.stringify(window.appState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Backup_SIGE_Tech_v53_${todayIsoDate()}.json`;
  a.click();
};

window.importFullBackupJson = function (event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || !Array.isArray(parsed.schools)) {
        alert('Arquivo de backup inválido.');
        return;
      }
      window.appState = parsed;
      saveStateLocalOnly();
      if (typeof populateSchoolSwitcher === 'function') populateSchoolSwitcher();
      if (typeof renderAdminSchoolsTable === 'function') renderAdminSchoolsTable();
      if (typeof renderAdminUsersTable === 'function') renderAdminUsersTable();
      window.refreshAllTablesAndViews();
      notify('Backup restaurado com sucesso!', 'success');
    } catch (err) {
      alert('Erro ao restaurar backup: ' + err.message);
    }
    event.target.value = '';
  };
  reader.readAsText(file);
};

window.initAuthenticatedSession = function () {
  const isAdmin = isCurrentUserAdmin();
  document.querySelectorAll('.admin-only').forEach(el => {
    el.style.display = isAdmin ? '' : 'none';
  });

  const sbUrlEl = document.getElementById('cfgSupabaseUrl');
  const sbKeyEl = document.getElementById('cfgSupabaseKey');
  if (sbUrlEl) sbUrlEl.value = window.appState?.supabase?.url || '';
  if (sbKeyEl) sbKeyEl.value = window.appState?.supabase?.anonKey || '';

  window.refreshAllTablesAndViews();
};

document.addEventListener('DOMContentLoaded', () => {
  // Registra Service Worker com atualização imediata
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Restaura sessão ativa se o usuário recarregar a página
  if (window.appState?.currentSession && typeof enterAuthenticatedApp === 'function') {
    enterAuthenticatedApp(window.appState.currentSession);
  }
});
