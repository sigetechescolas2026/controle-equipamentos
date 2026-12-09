// ==================== UTILIDADES GLOBAIS DE AUTENTICAÇÃO E UI (BLINDAGEM V52) ====================
window.escapeHtml = window.escapeHtml || function (str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.showAuthFeedback = window.showAuthFeedback || function (message, type = 'error') {
  const box = document.getElementById('authFeedbackBox');
  if (!box) {
    alert(message);
    return;
  }
  box.textContent = message;
  box.className = 'auth-feedback ' + (type === 'success' ? 'success' : type === 'info' ? '' : 'error');
  box.classList.remove('hidden');
};

window.hideAuthFeedback = window.hideAuthFeedback || function () {
  const box = document.getElementById('authFeedbackBox');
  if (box) box.classList.add('hidden');
};

window.showToast = window.showToast || function (message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'info');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3400);
};

window.openModal = window.openModal || function (id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
};

window.closeModal = window.closeModal || function (id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
};

window.switchAuthTab = window.switchAuthTab || function (tab) {
  const loginForm = document.getElementById('loginForm');
  const regForm = document.getElementById('registerForm');
  const tabLogin = document.getElementById('tabAuthLogin');
  const tabReg = document.getElementById('tabAuthRegister');
  hideAuthFeedback();
  if (tab === 'register') {
    if (loginForm) loginForm.classList.add('hidden');
    if (regForm) regForm.classList.remove('hidden');
    if (tabLogin) tabLogin.classList.remove('active');
    if (tabReg) tabReg.classList.add('active');
  } else {
    if (regForm) regForm.classList.add('hidden');
    if (loginForm) loginForm.classList.remove('hidden');
    if (tabReg) tabReg.classList.remove('active');
    if (tabLogin) tabLogin.classList.add('active');
  }
};

window.onLoginSchoolChange = window.onLoginSchoolChange || function () {
  const sel = document.getElementById('loginSchoolSelect');
  const badge = document.getElementById('loginSchoolBadge');
  const hint = document.getElementById('loginSuperAdminHint');
  const tabReg = document.getElementById('tabAuthRegister');
  if (!sel) return;

  const val = sel.value;
  if (val === '__super_admin__') {
    if (badge) badge.textContent = 'ACESSO CENTRAL • ADMINISTRAÇÃO';
    if (hint) hint.classList.remove('hidden');
    if (tabReg) tabReg.classList.add('hidden');
    switchAuthTab('login');
  } else {
    const label = sel.options[sel.selectedIndex]?.text || 'UNIDADE ESCOLAR';
    if (badge) badge.textContent = label.toUpperCase();
    if (hint) hint.classList.add('hidden');
    if (tabReg) tabReg.classList.remove('hidden');
  }
};
async function handleLoginSubmit(event) {
  if (event) event.preventDefault();
  showAuthFeedback('');

  try {
    const mode = document.getElementById('loginSchoolSelect')?.value || 'super_admin';
    const emailOrUser = (document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
    const pwd = (document.getElementById('loginPassword')?.value || '').trim();

    if (!emailOrUser || !pwd) {
      showAuthFeedback('Informe seu usuário/e-mail e sua senha.');
      return;
    }

    if (typeof sha256Hex !== 'function') {
      showAuthFeedback('Erro interno: service-db.js não carregado. Atualize a página com Ctrl+Shift+R.');
      return;
    }

    const pwdHash = await sha256Hex(pwd);

    // 1. Login do Super Admin
    if (mode === 'super_admin') {
      if (!appState.superAdmin) {
        appState.superAdmin = {
          email: 'admin@sige-tech.educacao.local',
          passwordHash: '',
          mustChangePassword: true,
          recoveryKey: 'SIGE-2026-ADMIN-9981'
        };
      }

      const sa = appState.superAdmin;
      const validUser = emailOrUser === 'admin' || emailOrUser === String(sa.email || '').toLowerCase();
      const defaultAdminHash = await sha256Hex('admin123');
      const storedHash = sa.passwordHash || defaultAdminHash;

      if (!validUser || pwdHash !== storedHash) {
        showAuthFeedback('Credenciais do Administrador Geral inválidas. Use usuário "admin" e senha "admin123" (ou sua senha forte cadastrada).');
        return;
      }

      if (pwd === 'admin123' || sa.mustChangePassword) {
        pendingFirstAccessContext = { type: 'super_admin' };
        clearAllAuthInputs();
        openModal('firstAccessModal');
        return;
      }

      appState.currentUser = {
        id: 'super_admin',
        name: 'Administrador Geral do Sistema',
        email: sa.email || 'admin@sige-tech.educacao.local',
        role: 'super_admin',
        schoolId: null
      };

      if (!appState.activeSchoolId && Array.isArray(appState.schools) && appState.schools.length > 0) {
        appState.activeSchoolId = appState.schools[0].id;
      }

      persistSession();
      clearAllAuthInputs();
      enterAuthenticatedApp();
      if (typeof appendAuditLog === 'function') {
        appendAuditLog('LOGIN_SUPER_ADMIN', '-', appState.currentUser.name, 'Central', 'Acesso ao painel central');
      }
      return;
    }

    // 2. Login de Usuário da Unidade Escolar
    const school = (appState.schools || []).find(s => s.id === mode);
    if (!school) {
      showAuthFeedback('Unidade Escolar não encontrada.');
      return;
    }

    const user = (school.users || []).find(u => String(u.email || '').toLowerCase() === emailOrUser);
    if (!user) {
      showAuthFeedback('E-mail não cadastrado nesta Unidade Escolar.');
      return;
    }

    if (user.blocked) {
      showAuthFeedback('Seu acesso está bloqueado pelo Administrador da Escola. Procure a direção ou o PROATI.');
      return;
    }

    if (isUserOnScheduledVacation(user)) {
      showAuthFeedback(`Acesso suspenso temporariamente por férias programadas (${user.vacationStart} até ${user.vacationEnd}).`);
      return;
    }

    const fallbackHash = await sha256Hex('Sige@2026');
    const userHash = user.passwordHash || fallbackHash;
    if (pwdHash !== userHash) {
      showAuthFeedback('Senha incorreta. Verifique e tente novamente.');
      return;
    }

    if (user.mustChangePassword) {
      pendingFirstAccessContext = { type: 'school_user', schoolId: school.id, userId: user.id };
      clearAllAuthInputs();
      openModal('firstAccessModal');
      return;
    }

    appState.activeSchoolId = school.id;
    appState.currentUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      subject: user.subject || '',
      allowedClassIds: Array.isArray(user.allowedClassIds) ? user.allowedClassIds : [],
      schoolId: school.id
    };

    persistSession();
    clearAllAuthInputs();
    enterAuthenticatedApp();
    if (typeof appendAuditLog === 'function') {
      appendAuditLog('LOGIN_ESCOLA', '-', user.name, school.name, `Perfil: ${getRoleDisplayName(user.role)}`);
    }
  } catch (err) {
    console.error('Erro no login:', err);
    showAuthFeedback(`Falha ao processar login: ${err?.message || err}`);
  }
}
