// ==========================================================================
// SIGE-Tech v52 • Serviço Completo de Autenticação, Primeiro Acesso e Recuperação
// ==========================================================================

// 1. UTILIDADES GLOBAIS DE UI E SEGURANÇA
window.escapeHtml = window.escapeHtml || function (str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.showAuthFeedback = function (message, type = 'error') {
  const box = document.getElementById('authFeedbackBox');
  if (!box) {
    alert(message);
    return;
  }
  box.textContent = message;
  box.className = 'auth-feedback ' + (type === 'success' ? 'success' : type === 'info' ? '' : 'error');
  box.classList.remove('hidden');
};

window.hideAuthFeedback = function () {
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

window.isStrongPassword = function (pwd) {
  const s = String(pwd || '');
  return (
    s.length >= 8 &&
    /[A-Z]/.test(s) &&
    /[a-z]/.test(s) &&
    /[0-9]/.test(s) &&
    /[^A-Za-z0-9]/.test(s)
  );
};

async function computeSha256Hex(text) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const enc = new TextEncoder().encode(String(text));
      const buf = await window.crypto.subtle.digest('SHA-256', enc);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) {}
  return String(text);
}

// 2. ABAS E SELETOR DE UNIDADE ESCOLAR NA TELA DE LOGIN
window.switchAuthTab = function (tab) {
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

window.onLoginSchoolChange = function () {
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

function hydrateStateFromLocalStorage() {
  if (typeof window.appState === 'undefined' || !window.appState.superAdmin) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.toLowerCase().includes('sige')) {
          const parsed = JSON.parse(localStorage.getItem(k));
          if (parsed && typeof parsed === 'object') {
            window.appState = Object.assign(window.appState || {}, parsed);
            break;
          }
        }
      }
    } catch (e) {}
  }

  if (typeof window.appState === 'undefined') {
    window.appState = { schools: [], superAdmin: { username: 'admin', passwordHash: 'admin123' } };
  }
  if (!Array.isArray(window.appState.schools)) window.appState.schools = [];
  if (!window.appState.superAdmin) {
    window.appState.superAdmin = { username: 'admin', passwordHash: 'admin123' };
  }
}

window.populateLoginSchoolSelector = function () {
  const sel = document.getElementById('loginSchoolSelect');
  if (!sel) return;

  hydrateStateFromLocalStorage();
  const schools = window.appState.schools || [];

  let html = '<option value="__super_admin__">🛡️ Administração Geral do Sistema (Super Admin)</option>';
  schools.forEach(sc => {
    const label = sc.cie ? `${sc.name} (CIE: ${sc.cie})` : sc.name;
    html += `<option value="${sc.id}">🏫 ${escapeHtml(label)}</option>`;
  });
  sel.innerHTML = html;

  const noSchoolBanner = document.getElementById('loginNoSchoolBanner');
  if (noSchoolBanner) {
    noSchoolBanner.classList.toggle('hidden', schools.length > 0);
  }
  onLoginSchoolChange();
};

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(populateLoginSchoolSelector, 100);
});

// 3. LOGIN PRINCIPAL (SUPER ADMIN + USUÁRIOS DA ESCOLA)
let pendingFirstAccessTarget = null;

async function handleLoginSubmit(event) {
  if (event) event.preventDefault();
  hideAuthFeedback();

  const sel = document.getElementById('loginSchoolSelect');
  const schoolVal = sel ? sel.value : '__super_admin__';
  const emailRaw = (document.getElementById('loginEmail')?.value || '').trim();
  const password = document.getElementById('loginPassword')?.value || '';

  if (!emailRaw || !password) {
    showAuthFeedback('Preencha o usuário/e-mail e a senha de acesso.', 'error');
    return;
  }

  hydrateStateFromLocalStorage();
  const pwdHash = await computeSha256Hex(password);

  const isSuperAdminMode =
    schoolVal === '__super_admin__' ||
    schoolVal === 'super_admin' ||
    schoolVal === 'admin' ||
    schoolVal === '' ||
    emailRaw.toLowerCase() === 'admin';

  // --- MODO SUPER ADMIN ---
  if (isSuperAdminMode) {
    const sa = window.appState.superAdmin || { username: 'admin', passwordHash: 'admin123' };
    const validUser = (sa.username || 'admin').toLowerCase();
    const validEmail = (sa.email || '').toLowerCase();
    const inputUser = emailRaw.toLowerCase();
    const storedPwd = String(sa.passwordHash || sa.password || 'admin123');

    const userMatches =
      inputUser === validUser ||
      (validEmail && inputUser === validEmail) ||
      inputUser === 'admin';

    const pwdMatches =
      password === storedPwd ||
      pwdHash === storedPwd ||
      (storedPwd === 'admin123' && password === 'admin123');

    if (!userMatches || !pwdMatches) {
      showAuthFeedback(
        'Usuário ou senha inválidos. Se já definiu uma senha forte anteriormente neste navegador, digite-a (ou limpe os dados do site para voltar para admin123).',
        'error'
      );
      return;
    }

    if (storedPwd === 'admin123' || password === 'admin123') {
      pendingFirstAccessTarget = { type: 'super_admin' };
      const titleEl = document.getElementById('firstAccessModalTitle');
      if (titleEl) titleEl.textContent = '🔐 Defina a Senha Forte do Administrador Geral';
      document.getElementById('firstAccessNewPwd').value = '';
      document.getElementById('firstAccessConfirmPwd').value = '';
      openModal('firstAccessModal');
      return;
    }

    finalizeSuperAdminSession();
    return;
  }

  // --- MODO ESCOLA ---
  const school = (window.appState.schools || []).find(s => String(s.id) === String(schoolVal));
  if (!school) {
    showAuthFeedback('Unidade Escolar não encontrada. Selecione "Administração Geral do Sistema" para cadastrar a escola.', 'error');
    return;
  }

  const user = (school.users || []).find(
    u => (u.email || '').toLowerCase() === emailRaw.toLowerCase()
  );

  if (!user) {
    showAuthFeedback('E-mail institucional não encontrado nesta Unidade Escolar.', 'error');
    return;
  }

  if (user.blocked) {
    showAuthFeedback('Seu acesso está bloqueado. Procure o PROATI ou a Direção.', 'error');
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  if (user.vacationStart && user.vacationEnd && todayStr >= user.vacationStart && todayStr <= user.vacationEnd) {
    showAuthFeedback(`Acesso suspenso temporariamente por férias programadas (${user.vacationStart} a ${user.vacationEnd}).`, 'error');
    return;
  }

  const userStored = String(user.passwordHash || user.password || '');
  const userPwdMatches = password === userStored || pwdHash === userStored;

  if (!userPwdMatches) {
    showAuthFeedback('Senha incorreta. Tente novamente ou clique em "Esqueci minha senha".', 'error');
    return;
  }

  if (user.mustChangePassword) {
    pendingFirstAccessTarget = { type: 'user', schoolId: school.id, userId: user.id };
    const titleEl = document.getElementById('firstAccessModalTitle');
    if (titleEl) titleEl.textContent = '🔐 Primeiro Acesso: Defina sua Nova Senha Forte';
    document.getElementById('firstAccessNewPwd').value = '';
    document.getElementById('firstAccessConfirmPwd').value = '';
    openModal('firstAccessModal');
    return;
  }

  finalizeUserSession(school, user);
}

async function saveFirstAccessPassword() {
  const newPwd = document.getElementById('firstAccessNewPwd')?.value || '';
  const confirmPwd = document.getElementById('firstAccessConfirmPwd')?.value || '';

  if (!isStrongPassword(newPwd)) {
    alert('A nova senha deve ter no mínimo 8 caracteres, incluindo letra maiúscula, letra minúscula, número e símbolo (ex: Escola@2026).');
    return;
  }
  if (newPwd !== confirmPwd) {
    alert('A confirmação da senha não confere.');
    return;
  }
  if (!pendingFirstAccessTarget) return;

  const newHash = await computeSha256Hex(newPwd);

  if (pendingFirstAccessTarget.type === 'super_admin') {
    if (!window.appState.superAdmin) window.appState.superAdmin = { username: 'admin' };
    window.appState.superAdmin.passwordHash = newHash;
    delete window.appState.superAdmin.password;
    if (typeof saveAppState === 'function') saveAppState();
    closeModal('firstAccessModal');
    finalizeSuperAdminSession();
    return;
  }

  const school = (window.appState.schools || []).find(s => s.id === pendingFirstAccessTarget.schoolId);
  const user = school?.users?.find(u => u.id === pendingFirstAccessTarget.userId);
  if (school && user) {
    user.passwordHash = newHash;
    delete user.password;
    user.mustChangePassword = false;
    if (typeof saveAppState === 'function') saveAppState();
    closeModal('firstAccessModal');
    finalizeUserSession(school, user);
  }
}

function finalizeSuperAdminSession() {
  const sa = window.appState.superAdmin || {};
  const session = {
    isSuperAdmin: true,
    userId: 'super_admin',
    name: 'Administrador Geral do Sistema',
    email: sa.email || 'admin@sige-tech.local',
    role: 'super_admin',
    schoolId: window.appState.schools[0]?.id || ''
  };
  window.appState.currentSession = session;
  if (typeof saveAppState === 'function') saveAppState();
  enterAuthenticatedApp(session);
}

function finalizeUserSession(school, user) {
  const session = {
    isSuperAdmin: false,
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    schoolId: school.id
  };
  window.appState.currentSession = session;
  window.appState.activeSchoolId = school.id;
  if (typeof saveAppState === 'function') saveAppState();
  enterAuthenticatedApp(session);
}

function enterAuthenticatedApp(session) {
  const loginScreen = document.getElementById('loginScreen');
  const appWrapper = document.getElementById('appWrapper');
  if (loginScreen) loginScreen.classList.add('hidden');
  if (appWrapper) appWrapper.classList.remove('hidden');

  const nameEl = document.getElementById('currentUserName');
  const roleEl = document.getElementById('currentUserRoleLabel');
  if (nameEl) nameEl.textContent = session.name || 'Usuário';
  if (roleEl) roleEl.textContent = session.isSuperAdmin ? 'Super Admin' : (session.role || 'Docente');

  const saSec = document.getElementById('superAdminSecurityCard');
  const saSchools = document.getElementById('superAdminSchoolsSection');
  if (saSec) saSec.classList.toggle('hidden', !session.isSuperAdmin);
  if (saSchools) saSchools.classList.toggle('hidden', !session.isSuperAdmin);

  if (typeof initAuthenticatedSession === 'function') {
    try { initAuthenticatedSession(); } catch (e) { console.warn(e); }
  }
  if (typeof refreshAllTablesAndViews === 'function') {
    try { refreshAllTablesAndViews(); } catch (e) { console.warn(e); }
  }
  if (typeof switchView === 'function') {
    switchView(session.isSuperAdmin && (!window.appState.schools || window.appState.schools.length === 0) ? 'admin' : 'home');
  }

  showToast(`Bem-vindo(a), ${session.name}!`, 'success');
}

// 4. AUTOCADASTRO PÚBLICO NA ESCOLA SELECIONADA
async function handlePublicRegisterSubmit(event) {
  if (event) event.preventDefault();
  hideAuthFeedback();

  const schoolId = document.getElementById('loginSchoolSelect')?.value || '';
  const school = (window.appState.schools || []).find(s => String(s.id) === String(schoolId));
  if (!school) {
    showAuthFeedback('Selecione uma Unidade Escolar válida antes de concluir o cadastro.', 'error');
    return;
  }

  const name = (document.getElementById('regName')?.value || '').trim();
  const email = (document.getElementById('regEmail')?.value || '').trim().toLowerCase();
  const role = document.getElementById('regRole')?.value || 'professor';
  const subject = (document.getElementById('regSubject')?.value || '').trim();
  const password = document.getElementById('regPassword')?.value || '';

  if (!name || !email) {
    showAuthFeedback('Informe seu nome completo e e-mail institucional.', 'error');
    return;
  }
  if (!isStrongPassword(password)) {
    showAuthFeedback('A senha deve ter no mínimo 8 caracteres com maiúscula, minúscula, número e símbolo.', 'error');
    return;
  }

  if (!Array.isArray(school.users)) school.users = [];
  if (school.users.some(u => (u.email || '').toLowerCase() === email)) {
    showAuthFeedback('Este e-mail já está cadastrado nesta Unidade Escolar.', 'error');
    return;
  }

  const pwdHash = await computeSha256Hex(password);

  school.users.push({
    id: 'usr_' + Date.now(),
    name,
    email,
    role,
    subject,
    passwordHash: pwdHash,
    allowedClassIds: [],
    blocked: false,
    mustChangePassword: false,
    createdAt: new Date().toISOString()
  });

  if (typeof saveAppState === 'function') saveAppState();
  switchAuthTab('login');
  document.getElementById('loginEmail').value = email;
  document.getElementById('loginPassword').value = '';
  showAuthFeedback('Cadastro realizado com sucesso! Entre com seu e-mail e senha.', 'success');
}

// 5. RECUPERAÇÃO DE SENHA E LOGOUT SEGURO
function openPasswordResetModal() {
  const fb = document.getElementById('resetModalFeedback');
  if (fb) fb.classList.add('hidden');
  openModal('passwordResetModal');
}

function onResetModeChange() {
  const mode = document.getElementById('resetTargetMode')?.value || 'super_admin';
  const sec = document.getElementById('resetOfflineKeySection');
  if (sec) sec.classList.toggle('hidden', mode !== 'super_admin');
}

async function applyOfflineRecoveryKeyReset() {
  const key = (document.getElementById('resetOfflineKeyInput')?.value || '').trim();
  const newPwd = document.getElementById('resetOfflineNewPwd')?.value || '';
  const sa = window.appState.superAdmin || {};

  if (!key || key !== sa.recoveryKey) {
    alert('Chave de recuperação inválida.');
    return;
  }
  if (!isStrongPassword(newPwd)) {
    alert('Digite uma nova senha forte (mínimo 8 caracteres, maiúscula, minúscula, número e símbolo).');
    return;
  }

  sa.passwordHash = await computeSha256Hex(newPwd);
  delete sa.password;
  if (typeof saveAppState === 'function') saveAppState();
  closeModal('passwordResetModal');
  showAuthFeedback('Senha do Administrador Geral redefinida com sucesso!', 'success');
}

function handleLogout() {
  if (typeof window.appState !== 'undefined') {
    window.appState.currentSession = null;
    if (typeof saveAppState === 'function') saveAppState();
  }
  ['loginPassword', 'regPassword', 'firstAccessNewPwd', 'firstAccessConfirmPwd'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('appWrapper')?.classList.add('hidden');
  document.getElementById('loginScreen')?.classList.remove('hidden');
  populateLoginSchoolSelector();
}
