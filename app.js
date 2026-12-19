// ==========================================================================
// ORQUESTRAÇÃO DE VISTAS E INICIALIZAÇÃO (COM PERSISTÊNCIA NO F5)
// ==========================================================================
const LAST_VIEW_STORAGE_KEY = 'sigetech_last_active_view_v71';

window.switchView = function (viewName) {
  if (viewName) {
    try { localStorage.setItem(LAST_VIEW_STORAGE_KEY, viewName); } catch (e) {}
  }

  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.add('hidden');
    sec.classList.remove('active');
  });

  const target = document.getElementById('view-' + viewName);
  if (target) {
    target.classList.remove('hidden');
    target.classList.add('active');
  }

  document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  window.refreshAllTablesAndViews();
};

window.refreshAllTablesAndViews = function () {
  const renderers = [
    'renderDashboardAndLogs',
    'renderInventoryView',
    'renderClassesView',
    'renderLoansView',
    'renderBookingsView',
    'renderCustodyView',
    'renderLabelsView',
    'renderCardsView',
    'renderSchoolCrestManagerUI',
    'renderCardLogoManagerUI'
  ];
  renderers.forEach(fnName => {
    if (typeof window[fnName] === 'function') {
      try { window[fnName](); } catch (e) {}
    }
  });
};

window.saveSchoolIdentity = function () {
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  if (!sc) {
    alert('Nenhuma Unidade Escolar ativa.');
    return;
  }
  const getVal = (id) => (document.getElementById(id)?.value || '').trim();
  sc.name = getVal('schoolIdentityName') || sc.name;
  sc.cie = getVal('schoolIdentityCie') || sc.cie;
  sc.de = getVal('schoolIdentityDe') || sc.de;
  sc.city = getVal('schoolIdentityCity');
  sc.phone = getVal('schoolIdentityPhone');
  sc.email = getVal('schoolIdentityEmail');
  sc.address = getVal('schoolIdentityAddress');

  if (typeof window.saveAppState === 'function') window.saveAppState();
  if (typeof window.populateSchoolSwitcher === 'function') window.populateSchoolSwitcher();
  if (typeof window.renderAdminSchoolsTable === 'function') window.renderAdminSchoolsTable();
  if (typeof window.renderSchoolCrestManagerUI === "function") window.renderSchoolCrestManagerUI();
  if (typeof window.renderCardsView === 'function') window.renderCardsView();
  if (typeof window.notify === 'function') window.notify('Dados institucionais e brasão atualizados!', 'success');
};

window.initAuthenticatedSession = function () {
  window.refreshAllTablesAndViews();
  const savedView = localStorage.getItem(LAST_VIEW_STORAGE_KEY);
  if (savedView && savedView !== 'home' && document.getElementById('view-' + savedView)) {
    setTimeout(() => {
      if (typeof window.switchView === 'function') window.switchView(savedView);
    }, 80);
  }
};

document.addEventListener('DOMContentLoaded', async () => {
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      regs.forEach(r => r.unregister());
    } catch (e) {}
  }

  // Restaura imediatamente a sessão antes mesmo de esperar rede/Supabase
  const sess = window.appState?.currentSession || window.appState?.currentUser;
  if (sess && (sess.isSuperAdmin || sess.userId || sess.id)) {
    window.appState.currentSession = sess;
    if (typeof window.enterAuthenticatedApp === 'function') {
      window.enterAuthenticatedApp(sess);
    }
  }

  if (typeof window.syncFromSupabase === 'function') {
    try {
      await window.syncFromSupabase();
      // Preserva a sessão local ativa caso o remoto venha sem currentSession
      if (sess && !window.appState.currentSession) {
        window.appState.currentSession = sess;
      }
      window.refreshAllTablesAndViews();
    } catch (e) {}
  }

  if (typeof window.populateLoginSchoolSelector === 'function') {
    window.populateLoginSchoolSelector();
  }

  if (typeof window.renderSchoolCrestManagerUI === "function") window.renderSchoolCrestManagerUI();
  if (typeof window.renderCardLogoManagerUI === "function") window.renderCardLogoManagerUI();
});