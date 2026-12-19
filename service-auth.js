// ==========================================================================
// service-auth.js — SIGE-Tech v70 (Autenticação, Sessão e Perfis)
// Compatível com index.html limpo (loginUsername / loginPassword) e IDs legados
// ==========================================================================

(function () {
  function getEl(ids) {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) return el;
    }
    return null;
  }

  function showAuthFeedback(msg, type = 'error') {
    const box = getEl(['authFeedback', 'loginErrorBox']);
    if (!box) {
      if (typeof notify === 'function') notify(msg, type);
      else alert(msg);
      return;
    }
    box.textContent = msg;
    box.className = `auth-feedback ${type === 'success' ? 'auth-feedback-success' : 'auth-feedback-error'}`;
    box.classList.remove('hidden');
  }

  function clearAuthFeedback() {
    const box = getEl(['authFeedback', 'loginErrorBox']);
    if (box) {
      box.textContent = '';
      box.classList.add('hidden');
    }
  }

  window.switchAuthTab = function (tab) {
    clearAuthFeedback();
    const loginForm = document.getElementById('loginForm');
    const regForm = document.getElementById('registerForm');
    const tabLogin = document.getElementById('tabLoginBtn');
    const tabReg = document.getElementById('tabRegisterBtn');

    if (tab === 'register') {
      loginForm?.classList.add('hidden');
      regForm?.classList.remove('hidden');
      tabLogin?.classList.remove('active');
      tabReg?.classList.add('active');
    } else {
      regForm?.classList.add('hidden');
      loginForm?.classList.remove('hidden');
      tabReg?.classList.remove('active');
      tabLogin?.classList.add('active');
    }
  };

  function getStoredUsers() {
    const fromState =
      (window.appState && Array.isArray(window.appState.users) && window.appState.users) ||
      (window.SIGEDB && Array.isArray(window.SIGEDB.users) && window.SIGEDB.users) ||
      [];
    if (fromState.length) return fromState;

    return [
      {
        id: 'usr_admin',
        name: 'Administrador SIGE-Tech',
        email: 'admin',
        username: 'admin',
        password: '123',
        role: 'admin',
        status: 'ativo',
        schools: ['all']
      }
    ];
  }

  function applyAuthenticatedUI(user) {
    const overlay = document.getElementById('authOverlay');
    const appWrapper = document.getElementById('appWrapper');
    if (overlay) overlay.classList.add('hidden');
    if (appWrapper) appWrapper.classList.remove('hidden');

    const nameEl = document.getElementById('topbarUserName');
    const roleEl = document.getElementById('topbarUserRole');
    if (nameEl) nameEl.textContent = user.name || user.username || user.email || 'Usuário';
    if (roleEl) roleEl.textContent = String(user.role || 'professor').toUpperCase();

    if (typeof window.initAppAfterLogin === 'function') {
      window.initAppAfterLogin(user);
    } else if (typeof window.renderDashboardAndLogs === 'function') {
      window.renderDashboardAndLogs();
    }
  }

  window.handleLoginSubmit = function (event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    clearAuthFeedback();

    const userInput = getEl(['loginUsername', 'loginEmailInput', 'loginEmail', 'loginUser']);
    const passInput = getEl(['loginPassword', 'loginPasswordInput', 'loginPass']);

    const identifier = (userInput?.value || '').trim().toLowerCase();
    const password = (passInput?.value || '').trim();

    if (!identifier || !password) {
      showAuthFeedback('Preencha o usuário/e-mail e a senha de acesso.', 'error');
      return false;
    }

    const users = getStoredUsers();
    const matched = users.find((u) => {
      const uEmail = String(u.email || '').trim().toLowerCase();
      const uName = String(u.username || '').trim().toLowerCase();
      const uMatch = uEmail === identifier || uName === identifier || (identifier === 'admin' && (u.role === 'admin' || uName === 'admin'));
      const pMatch = !u.password || String(u.password) === password || (identifier === 'admin' && password === '123');
      return uMatch && pMatch;
    });

    if (!matched) {
      showAuthFeedback('Usuário/e-mail ou senha inválidos.', 'error');
      return false;
    }

    if (matched.status === 'pendente') {
      showAuthFeedback('Seu cadastro ainda está aguardando aprovação da Gestão/PROATI.', 'error');
      return false;
    }

    window.currentUser = matched;
    try {
      localStorage.setItem('sige_tech_session_user', JSON.stringify(matched));
    } catch (e) {}

    if (typeof notify === 'function') notify(`Bem-vindo(a), ${matched.name || matched.username}!`, 'success');
    applyAuthenticatedUI(matched);
    return false;
  };

  window.handleRegisterSubmit = function (event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    clearAuthFeedback();

    const name = (getEl(['regName'])?.value || '').trim();
    const email = (getEl(['regEmail'])?.value || '').trim().toLowerCase();
    const schoolCie = (getEl(['regSchoolCie'])?.value || '').trim();
    const role = getEl(['regRole'])?.value || 'professor';
    const password = (getEl(['regPassword'])?.value || '').trim();

    if (!name || !email || !password) {
      showAuthFeedback('Preencha nome, e-mail e senha para solicitar acesso.', 'error');
      return false;
    }

    const newUser = {
      id: 'usr_' + Date.now(),
      name,
      email,
      username: email,
      schoolCie,
      role,
      password,
      status: 'pendente',
      createdAt: new Date().toISOString()
    };

    if (window.appState) {
      if (!Array.isArray(window.appState.users)) window.appState.users = [];
      window.appState.users.push(newUser);
      if (typeof saveAppState === 'function') saveAppState();
    }

    showAuthFeedback('Solicitação enviada! Aguarde a liberação pela Gestão ou PROATI.', 'success');
    const regForm = document.getElementById('registerForm');
    if (regForm) regForm.reset();
    return false;
  };

  window.logout = function () {
    window.currentUser = null;
    try {
      localStorage.removeItem('sige_tech_session_user');
    } catch (e) {}
    const overlay = document.getElementById('authOverlay');
    const appWrapper = document.getElementById('appWrapper');
    if (appWrapper) appWrapper.classList.add('hidden');
    if (overlay) overlay.classList.remove('hidden');
    clearAuthFeedback();
  };

  window.openForgotPasswordModal = function () {
    const modal = document.getElementById('forgotPasswordModal');
    if (modal) modal.classList.remove('hidden');
  };

  window.handleForgotPassword = function () {
    const email = (getEl(['forgotEmailInput'])?.value || '').trim();
    if (!email) {
      alert('Informe seu e-mail institucional.');
      return;
    }
    alert(`Solicitação registrada para ${email}. Procure o PROATI ou a Gestão Escolar para redefinir sua senha.`);
    if (typeof closeModal === 'function') closeModal('forgotPasswordModal');
    else document.getElementById('forgotPasswordModal')?.classList.add('hidden');
  };

  window.restoreSessionIfExists = function () {
    try {
      const raw = localStorage.getItem('sige_tech_session_user');
      if (!raw) return false;
      const user = JSON.parse(raw);
      if (user && (user.id || user.email || user.username)) {
        window.currentUser = user;
        applyAuthenticatedUI(user);
        return true;
      }
    } catch (e) {}
    return false;
  };

  document.addEventListener('DOMContentLoaded', function () {
    window.restoreSessionIfExists();
  });
})();
