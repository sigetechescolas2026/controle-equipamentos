// ==========================================================================
// service-auth.js — SIGE-Tech v71 (Autenticação, Sessão e Perfis)
// Integrado exatamente com service-db.js (superAdmin, schools[].users, SHA-256)
// Corrigido: IDs de login/cadastro (loginUsernameInput, reg*Input) e alias handleLogout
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
      if (typeof window.notify === 'function') window.notify(msg, type);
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

  async function passwordMatches(stored, typed) {
    if (!stored) return false;
    const s = String(stored);
    const t = String(typed);
    if (s === t) return true;
    if (typeof window.hashPasswordSha256 === 'function') {
      const hashed = await window.hashPasswordSha256(t);
      if (s === hashed) return true;
    }
    return false;
  }

  function applyAuthenticatedUI(sessionUser) {
    const overlay = document.getElementById('authOverlay');
    const appWrapper = document.getElementById('appWrapper');
    if (overlay) overlay.classList.add('hidden');
    if (appWrapper) appWrapper.classList.remove('hidden');

    const nameEl = document.getElementById('topbarUserName');
    const roleEl = document.getElementById('topbarUserRole');
    if (nameEl) nameEl.textContent = sessionUser.name || sessionUser.username || sessionUser.email || 'Usuário';
    if (roleEl) roleEl.textContent = String(sessionUser.role || 'professor').toUpperCase();

    if (typeof window.initAppAfterLogin === 'function') {
      window.initAppAfterLogin(sessionUser);
    } else if (typeof window.refreshAllTablesAndViews === 'function') {
      window.refreshAllTablesAndViews();
    } else if (typeof window.renderDashboardAndLogs === 'function') {
      window.renderDashboardAndLogs();
    }
  }

  window.handleLoginSubmit = async function (event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    clearAuthFeedback();

    const userInput = getEl(['loginUsernameInput', 'loginUsername', 'loginEmailInput', 'loginEmail', 'loginUser']);
    const passInput = getEl(['loginPasswordInput', 'loginPassword', 'loginPass']);

    const identifier = (userInput?.value || '').trim().toLowerCase();
    const password = (passInput?.value || '').trim();

    if (!identifier || !password) {
      showAuthFeedback('Preencha o usuário/e-mail e a senha de acesso.', 'error');
      return false;
    }

    const state = window.appState;
    if (!state) {
      showAuthFeedback('Erro: banco de dados (service-db.js) não carregado.', 'error');
      return false;
    }

    // 1. Verifica Super Admin (appState.superAdmin)
    const sa = state.superAdmin || {};
    const saUser = String(sa.username || 'admin').trim().toLowerCase();
    const saEmail = String(sa.email || 'admin@sige-tech.educacao.local').trim().toLowerCase();
    const saStoredPass = sa.passwordHash || sa.password || 'admin123';

    if (identifier === saUser || identifier === saEmail) {
      const ok = await passwordMatches(saStoredPass, password);
      if (ok) {
        const session = {
          id: 'super_admin',
          userId: 'super_admin',
          name: 'Administrador Geral',
          username: sa.username || 'admin',
          email: sa.email || 'admin@sige-tech.educacao.local',
          role: 'super_admin',
          isSuperAdmin: true,
          schoolId: state.activeSchoolId || state.schools?.[0]?.id || null
        };
        state.currentSession = session;
        state.currentUser = session;
        if (typeof window.saveStateLocalOnly === 'function') window.saveStateLocalOnly();

        if (typeof window.notify === 'function') window.notify('Bem-vindo(a), Administrador!', 'success');
        applyAuthenticatedUI(session);
        return false;
      }
      showAuthFeedback('Senha do administrador incorreta.', 'error');
      return false;
    }

    // 2. Verifica usuários dentro das escolas (appState.schools[].users)
    const schools = Array.isArray(state.schools) ? state.schools : [];
    for (const sc of schools) {
      const users = Array.isArray(sc.users) ? sc.users : [];
      for (const u of users) {
        const uEmail = String(u.email || '').trim().toLowerCase();
        const uUser = String(u.username || '').trim().toLowerCase();
        if (uEmail === identifier || uUser === identifier) {
          const storedPass = u.passwordHash || u.password || u.senha || '';
          const ok = await passwordMatches(storedPass, password);
          if (!ok) {
            showAuthFeedback('Usuário/e-mail ou senha inválidos.', 'error');
            return false;
          }
          if (u.status === 'pendente') {
            showAuthFeedback('Seu cadastro ainda está aguardando aprovação da Gestão/PROATI.', 'error');
            return false;
          }
          const session = {
            id: u.id,
            userId: u.id,
            name: u.name || u.username || u.email,
            username: u.username || u.email,
            email: u.email,
            role: u.role || 'professor',
            isSuperAdmin: false,
            schoolId: sc.id
          };
          state.activeSchoolId = sc.id;
          state.currentSession = session;
          state.currentUser = session;
          if (typeof window.saveStateLocalOnly === 'function') window.saveStateLocalOnly();

          if (typeof window.notify === 'function') window.notify(`Bem-vindo(a), ${session.name}!`, 'success');
          applyAuthenticatedUI(session);
          return false;
        }
      }
    }

    showAuthFeedback('Usuário/e-mail ou senha inválidos.', 'error');
    return false;
  };

  window.handleRegisterSubmit = async function (event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    clearAuthFeedback();

    const name = (getEl(['regNameInput', 'regName'])?.value || '').trim();
    const email = (getEl(['regEmailInput', 'regEmail'])?.value || '').trim().toLowerCase();
    const schoolCie = (getEl(['regSchoolCieInput', 'regSchoolCie'])?.value || '').trim();
    const role = getEl(['regRoleSelect', 'regRole'])?.value || 'professor';
    const password = (getEl(['regPasswordInput', 'regPassword'])?.value || '').trim();

    if (!name || !email || !password) {
      showAuthFeedback('Preencha nome, e-mail e senha para solicitar acesso.', 'error');
      return false;
    }

    const state = window.appState;
    const sc = (state?.schools || []).find(s => String(s.cie || '').trim() === schoolCie) || (typeof window.getSchool === 'function' ? window.getSchool() : null);

    if (!sc) {
      showAuthFeedback('Escola (CIE) não encontrada no sistema.', 'error');
      return false;
    }

    const passwordHash = typeof window.hashPasswordSha256 === 'function'
      ? await window.hashPasswordSha256(password)
      : password;

    if (!Array.isArray(sc.users)) sc.users = [];
    sc.users.push({
      id: 'usr_' + Date.now(),
      name,
      email,
      username: email,
      role,
      passwordHash,
      status: 'pendente',
      allowedClassIds: [],
      createdAt: new Date().toISOString()
    });

    if (typeof window.saveAppState === 'function') window.saveAppState();

    showAuthFeedback('Solicitação enviada! Aguarde a liberação pela Gestão ou PROATI.', 'success');
    const regForm = document.getElementById('registerForm');
    if (regForm) regForm.reset();
    return false;
  };

  window.logout = function () {
    if (window.appState) {
      window.appState.currentSession = null;
      window.appState.currentUser = null;
      if (typeof window.saveStateLocalOnly === 'function') window.saveStateLocalOnly();
    }
    const overlay = document.getElementById('authOverlay');
    const appWrapper = document.getElementById('appWrapper');
    if (appWrapper) appWrapper.classList.add('hidden');
    if (overlay) overlay.classList.remove('hidden');
    clearAuthFeedback();
  };

  // Alias para compatibilidade com o botão Sair do index.html
  window.handleLogout = window.logout;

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
    if (typeof window.closeModal === 'function') window.closeModal('forgotPasswordModal');
    else document.getElementById('forgotPasswordModal')?.classList.add('hidden');
  };

  window.restoreSessionIfExists = function () {
    const sess = window.appState?.currentSession || window.appState?.currentUser;
    if (sess && (sess.id || sess.userId || sess.email || sess.username)) {
      applyAuthenticatedUI(sess);
      return true;
    }
    return false;
  };

  document.addEventListener('DOMContentLoaded', function () {
    window.restoreSessionIfExists();
  });
})();
