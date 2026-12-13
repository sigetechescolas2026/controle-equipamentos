// ==========================================================================
// app.js — SIGE-Tech v56 (Orquestrador de Vistas, Sessão e Inicialização)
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

  document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  window.refreshAllTablesAndViews();
};

window.refreshAllTablesAndViews = function () {
  if (typeof window.renderDashboardAndLogs === 'function') {
    try { window.renderDashboardAndLogs(); } catch (e) {}
  }
  if (typeof window.renderInventoryView === 'function') {
    try { window.renderInventoryView(); } catch (e) {}
  }
  if (typeof window.renderClassesView === 'function') {
    try { window.renderClassesView(); } catch (e) {}
  }
  if (typeof window.renderLoansView === 'function') {
    try { window.renderLoansView(); } catch (e) {}
  }
  if (typeof window.renderBookingsView === 'function') {
    try { window.renderBookingsView(); } catch (e) {}
  }
  if (typeof window.renderCustodyView === 'function') {
    try { window.renderCustodyView(); } catch (e) {}
  }
  if (typeof window.renderLabelsView === 'function') {
    try { window.renderLabelsView(); } catch (e) {}
  }
  if (typeof window.renderCardsView === 'function') {
    try { window.renderCardsView(); } catch (e) {}
  }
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
  if (typeof window.notify === 'function') window.notify('Dados institucionais atualizados!', 'success');
};

window.initAuthenticatedSession = function () {
  window.refreshAllTablesAndViews();
};

document.addEventListener('DOMContentLoaded', async () => {
  if ('serviceWorker' in navigator) {
    try { await navigator.serviceWorker.register('./sw.js'); } catch (e) {}
  }

  if (typeof window.syncFromSupabase === 'function') {
    try { await window.syncFromSupabase(); } catch (e) {}
  }

  if (typeof window.populateLoginSchoolSelector === 'function') {
    window.populateLoginSchoolSelector();
  }

  const sess = window.appState?.currentSession;
  if (sess && (sess.isSuperAdmin || sess.userId)) {
    if (typeof window.enterAuthenticatedApp === 'function') {
      window.enterAuthenticatedApp(sess);
    }
  }
});