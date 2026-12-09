// ==========================================================================
// SIGE-Tech v52 • Serviço Completo de Autenticação, Permissões e Administração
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

// 2. ESTADO GLOBAL E PERMISSÕES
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
  if (!window.appState.superAdmin.recoveryKey) {
    window.appState.superAdmin.recoveryKey =
      'SIGE-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-' +
      Math.random().toString(36).substring(2, 6).toUpperCase();
  }
}

window.getSchool = function () {
  hydrateStateFromLocalStorage();
  const s = window.appState || {};
  const id = s.currentSession?.schoolId || s.activeSchoolId || s.schools?.[0]?.id;
  return (s.schools || []).find(sc => String(sc.id) === String(id)) || s.schools?.[0] || null;
};

window.isCurrentUserAdmin = function () {
  const sess = window.appState?.currentSession;
  if (!sess) return false;
  if (sess.isSuperAdmin) return true;
  const adminRoles = ['super_admin', 'master', 'proati', 'diretor', 'vice', 'coordenador', 'gestao'];
  return adminRoles.includes(String(sess.role || '').toLowerCase());
};

window.canUserAccessClass = function (classId) {
  if (window.isCurrentUserAdmin()) return true;
  const sess = window.appState?.currentSession;
  if (!sess) return false;
  if (sess.role === 'professor_eventual') return true;
  const school = window.getSchool();
  const user = school?.users?.find(u => String(u.id) === String(sess.userId));
  if (!user) return false;
  return Array.isArray(user.allowedClassIds) && user.allowedClassIds.includes(String(classId));
};

// 3. TELA DE LOGIN E SELETOR DE ESCOLAS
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

// 4. AUTENTICAÇÃO (SUPER ADMIN + ESCOLAS)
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
      showAuthFeedback('Usuário ou senha inválidos para o Administrador Geral.', 'error');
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

  const school = (window.appState.schools || []).find(s => String(s.id) === String(schoolVal));
  if (!school) {
    showAuthFeedback('Unidade Escolar não encontrada.', 'error');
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
    alert('A nova senha deve ter no mínimo 8 caracteres, incluindo letra maiúscula, letra minúscula, número e símbolo.');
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

  renderAdminAllSections();

  if (typeof refreshAllTablesAndViews === 'function') {
    try { refreshAllTablesAndViews(); } catch (e) { console.warn(e); }
  }
  if (typeof switchView === 'function') {
    switchView(session.isSuperAdmin && (!window.appState.schools || window.appState.schools.length === 0) ? 'admin' : 'home');
  }

  showToast(`Bem-vindo(a), ${session.name}!`, 'success');
}

// 5. AUTOCADASTRO, RECUPERAÇÃO E LOGOUT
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
    name, email, role, subject,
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

async function sendPasswordResetEmailSupabase() {
  const email = (document.getElementById('resetEmailInput')?.value || '').trim();
  if (!email) {
    alert('Informe o e-mail institucional cadastrado.');
    return;
  }
  const url = window.appState?.supabaseConfig?.url;
  const key = window.appState?.supabaseConfig?.anonKey;
  if (!url || !key) {
    alert('O Supabase ainda não está configurado neste navegador. Utilize a Chave de Emergência Offline abaixo.');
    return;
  }
  try {
    const redirectTo = window.location.origin + window.location.pathname.replace(/index\.html$/, '') + 'nova-senha.html';
    const res = await fetch(`${url.replace(/\/$/, '')}/auth/v1/recover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': key },
      body: JSON.stringify({ email, redirect_to: redirectTo })
    });
    if (!res.ok) throw new Error('Falha ao solicitar e-mail no Supabase Auth.');
    alert('Link de redefinição enviado para o seu e-mail! Verifique sua caixa de entrada.');
  } catch (e) {
    alert('Não foi possível enviar via Supabase Auth: ' + e.message);
  }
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

// 6. GESTÃO ADMINISTRATIVA COMPLETA (ESCOLAS, USUÁRIOS, IDENTIDADE, DISCIPLINAS, NUVEM)
let pendingDeleteSchoolId = '';

window.renderAdminAllSections = function () {
  populateSchoolSwitcher();
  renderAdminSchoolsTable();
  renderAdminUsersTable();
  loadSchoolIdentityFields();
  renderAdminSubjectsAndSlots();

  const sa = window.appState?.superAdmin || {};
  const emailEl = document.getElementById('cfgSuperAdminEmail');
  const keyEl = document.getElementById('cfgSuperAdminRecoveryKey');
  if (emailEl) emailEl.value = sa.email || '';
  if (keyEl) keyEl.value = sa.recoveryKey || '';

  const sb = window.appState?.supabaseConfig || {};
  const sbUrlEl = document.getElementById('cfgSupabaseUrl');
  const sbKeyEl = document.getElementById('cfgSupabaseKey');
  if (sbUrlEl) sbUrlEl.value = sb.url || '';
  if (sbKeyEl) sbKeyEl.value = sb.anonKey || '';
};

window.saveSuperAdminSecurityConfig = function () {
  const email = (document.getElementById('cfgSuperAdminEmail')?.value || '').trim();
  if (!window.appState.superAdmin) window.appState.superAdmin = { username: 'admin' };
  window.appState.superAdmin.email = email;
  if (typeof saveAppState === 'function') saveAppState();
  showToast('E-mail de recuperação do Super Admin salvo!', 'success');
};

window.regenerateSuperAdminRecoveryKey = function () {
  if (!window.appState.superAdmin) window.appState.superAdmin = { username: 'admin' };
  window.appState.superAdmin.recoveryKey =
    'SIGE-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-' +
    Math.random().toString(36).substring(2, 6).toUpperCase();
  if (typeof saveAppState === 'function') saveAppState();
  renderAdminAllSections();
  showToast('Nova chave de emergência gerada!', 'warning');
};

window.changeSuperAdminPasswordFromAdmin = async function () {
  const p1 = document.getElementById('cfgSuperAdminNewPwd')?.value || '';
  const p2 = document.getElementById('cfgSuperAdminConfirmPwd')?.value || '';
  if (!isStrongPassword(p1)) {
    alert('A senha deve ser forte (mínimo 8 caracteres, maiúscula, minúscula, número e símbolo).');
    return;
  }
  if (p1 !== p2) {
    alert('A confirmação da senha não confere.');
    return;
  }
  window.appState.superAdmin.passwordHash = await computeSha256Hex(p1);
  delete window.appState.superAdmin.password;
  if (typeof saveAppState === 'function') saveAppState();
  document.getElementById('cfgSuperAdminNewPwd').value = '';
  document.getElementById('cfgSuperAdminConfirmPwd').value = '';
  showToast('Senha do Administrador Geral atualizada!', 'success');
};

window.renderAdminSchoolsTable = function () {
  const tbody = document.getElementById('schoolsAdminTableBody');
  if (!tbody) return;
  const schools = window.appState?.schools || [];
  if (!schools.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Nenhuma Unidade Escolar cadastrada. Clique em "➕ Cadastrar Nova Escola".</td></tr>';
    return;
  }
  tbody.innerHTML = schools.map(sc => `
    <tr>
      <td><strong>${escapeHtml(sc.name)}</strong><br/><small class="muted-hint">${escapeHtml(sc.city || '')}</small></td>
      <td><code>${escapeHtml(sc.cie || '-')}</code></td>
      <td>${escapeHtml(sc.de || '-')}</td>
      <td>${(sc.users || []).length} usu. • ${(sc.equipments || []).length} equip.</td>
      <td>
        <button type="button" class="btn btn-outline btn-sm" onclick="handleSchoolSwitch('${sc.id}')">Selecionar</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="openEditSchoolModal('${sc.id}')">Editar</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="openDeleteSchoolModal('${sc.id}')">Excluir</button>
      </td>
    </tr>
  `).join('');
};

window.openDeleteSchoolModal = function (schoolId) {
  const sc = (window.appState?.schools || []).find(s => String(s.id) === String(schoolId));
  if (!sc) return;
  pendingDeleteSchoolId = sc.id;
  document.getElementById('deleteSchoolModalDesc').innerHTML =
    `Você está prestes a excluir permanentemente a unidade <strong>${escapeHtml(sc.name)}</strong> (CIE: <code>${escapeHtml(sc.cie)}</code>). Digite o CIE abaixo para confirmar:`;
  document.getElementById('deleteSchoolConfirmNameInput').value = '';
  document.getElementById('deleteSchoolAdminPwdInput').value = '';
  openModal('deleteSchoolConfirmModal');
};

window.confirmDeleteSchool = async function () {
  const sc = (window.appState?.schools || []).find(s => String(s.id) === String(pendingDeleteSchoolId));
  if (!sc) return;
  const typedCie = (document.getElementById('deleteSchoolConfirmNameInput')?.value || '').trim();
  const adminPwd = document.getElementById('deleteSchoolAdminPwdInput')?.value || '';
  if (typedCie !== String(sc.cie || '').trim()) {
    alert('O código CIE digitado não corresponde à escola selecionada.');
    return;
  }
  const sa = window.appState.superAdmin || {};
  const hash = await computeSha256Hex(adminPwd);
  if (adminPwd !== sa.passwordHash && hash !== sa.passwordHash) {
    alert('Senha do Administrador Geral incorreta.');
    return;
  }
  window.appState.schools = window.appState.schools.filter(s => String(s.id) !== String(sc.id));
  if (window.appState.activeSchoolId === sc.id) {
    window.appState.activeSchoolId = window.appState.schools[0]?.id || '';
  }
  if (typeof saveAppState === 'function') saveAppState();
  closeModal('deleteSchoolConfirmModal');
  renderAdminAllSections();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Unidade Escolar excluída.', 'warning');
};

window.openNewSchoolModal = function () {
  document.getElementById('editSchoolIdInput').value = '';
  document.getElementById('newSchoolModalTitle').textContent = '🏫 Cadastrar Nova Unidade Escolar';
  ['newSchoolName', 'newSchoolCie', 'newSchoolDe', 'newSchoolCity', 'newSchoolPhone', 'newSchoolEmail', 'newSchoolAddress', 'newSchoolMasterName', 'newSchoolMasterEmail', 'newSchoolMasterPwd'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const masterSec = document.getElementById('newSchoolMasterSection');
  if (masterSec) masterSec.classList.remove('hidden');
  openModal('newSchoolModal');
};

window.openEditSchoolModal = function (schoolId) {
  const sc = (window.appState?.schools || []).find(s => String(s.id) === String(schoolId));
  if (!sc) return;
  document.getElementById('editSchoolIdInput').value = sc.id;
  document.getElementById('newSchoolModalTitle').textContent = '✏️ Editar Unidade Escolar';
  document.getElementById('newSchoolName').value = sc.name || '';
  document.getElementById('newSchoolCie').value = sc.cie || '';
  document.getElementById('newSchoolDe').value = sc.de || '';
  document.getElementById('newSchoolCity').value = sc.city || '';
  document.getElementById('newSchoolPhone').value = sc.phone || '';
  document.getElementById('newSchoolEmail').value = sc.email || '';
  document.getElementById('newSchoolAddress').value = sc.address || '';
  const masterSec = document.getElementById('newSchoolMasterSection');
  if (masterSec) masterSec.classList.add('hidden');
  openModal('newSchoolModal');
};

window.saveNewSchool = async function () {
  const editId = document.getElementById('editSchoolIdInput')?.value || '';
  const name = (document.getElementById('newSchoolName')?.value || '').trim();
  const cie = (document.getElementById('newSchoolCie')?.value || '').trim();
  const de = (document.getElementById('newSchoolDe')?.value || '').trim();
  const city = (document.getElementById('newSchoolCity')?.value || '').trim();
  const phone = (document.getElementById('newSchoolPhone')?.value || '').trim();
  const email = (document.getElementById('newSchoolEmail')?.value || '').trim();
  const address = (document.getElementById('newSchoolAddress')?.value || '').trim();

  if (!name || !cie || !de) {
    alert('Preencha Nome da Escola, Código CIE e Diretoria de Ensino.');
    return;
  }

  if (editId) {
    const sc = (window.appState.schools || []).find(s => String(s.id) === String(editId));
    if (sc) Object.assign(sc, { name, cie, de, city, phone, email, address });
  } else {
    const mName = (document.getElementById('newSchoolMasterName')?.value || '').trim();
    const mEmail = (document.getElementById('newSchoolMasterEmail')?.value || '').trim().toLowerCase();
    const mPwd = document.getElementById('newSchoolMasterPwd')?.value || '';

    if (!mName || !mEmail || !isStrongPassword(mPwd)) {
      alert('Informe o Nome, E-mail e uma Senha Forte (mín. 8 chars, maiúscula, minúscula, número e símbolo) para o Usuário Master da escola.');
      return;
    }

    const mHash = await computeSha256Hex(mPwd);
    const newSchool = {
      id: 'sch_' + Date.now(),
      name, cie, de, city, phone, email, address,
      subjects: ['Língua Portuguesa', 'Matemática', 'Ciências / Biologia', 'História', 'Geografia', 'Inglês', 'Tecnologia e Inovação'],
      scheduleSlots: [
        { id: 'slot_1', label: '1ª Aula (07h00 - 07h50)', period: 'Manhã' },
        { id: 'slot_2', label: '2ª Aula (07h50 - 08h40)', period: 'Manhã' },
        { id: 'slot_3', label: '3ª Aula (08h40 - 09h30)', period: 'Manhã' },
        { id: 'slot_4', label: '4ª Aula (09h50 - 10h40)', period: 'Manhã' },
        { id: 'slot_5', label: '5ª Aula (10h40 - 11h30)', period: 'Manhã' }
      ],
      classes: [],
      equipments: [],
      loans: [],
      bookings: [],
      custodies: [],
      logs: [],
      users: [{
        id: 'usr_' + Date.now(),
        name: mName,
        email: mEmail,
        role: 'proati',
        subject: 'PROATI / Master',
        passwordHash: mHash,
        allowedClassIds: [],
        blocked: false,
        mustChangePassword: false,
        createdAt: new Date().toISOString()
      }]
    };
    window.appState.schools.push(newSchool);
    window.appState.activeSchoolId = newSchool.id;
    if (window.appState.currentSession) window.appState.currentSession.schoolId = newSchool.id;
  }

  if (typeof saveAppState === 'function') saveAppState();
  closeModal('newSchoolModal');
  renderAdminAllSections();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Unidade Escolar salva com sucesso!', 'success');
};

window.populateSchoolSwitcher = function () {
  const sel = document.getElementById('schoolSelector');
  if (!sel) return;
  const schools = window.appState?.schools || [];
  const activeId = window.appState?.activeSchoolId || window.appState?.currentSession?.schoolId || schools[0]?.id || '';
  sel.innerHTML = schools.length
    ? schools.map(s => `<option value="${s.id}" ${String(s.id) === String(activeId) ? 'selected' : ''}>🏫 ${escapeHtml(s.name)} (CIE: ${escapeHtml(s.cie || '')})</option>`).join('')
    : '<option value="">Nenhuma escola cadastrada</option>';
};

window.handleSchoolSwitch = function (schoolId) {
  if (!schoolId) return;
  window.appState.activeSchoolId = schoolId;
  if (window.appState.currentSession) window.appState.currentSession.schoolId = schoolId;
  if (typeof saveAppState === 'function') saveAppState();
  renderAdminAllSections();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Unidade Escolar ativa alternada.', 'info');
};

window.onUserRoleModalChange = function () {
  const role = document.getElementById('userRoleSelect')?.value || 'professor';
  const box = document.getElementById('userAllowedClassesBox');
  if (box) {
    const fullAccessRoles = ['proati', 'diretor', 'vice', 'coordenador', 'master', 'gestao', 'professor_eventual'];
    box.classList.toggle('hidden', fullAccessRoles.includes(role));
  }
};

window.openUserModal = function (userId = '') {
  const school = getSchool();
  if (!school) {
    alert('Cadastre ou selecione uma Unidade Escolar antes de adicionar usuários.');
    return;
  }

  document.getElementById('editUserIdInput').value = userId || '';
  document.getElementById('userModalTitle').textContent = userId ? '✏️ Editar Usuário da Escola' : '👤 Cadastrar Novo Usuário';

  const classesBox = document.getElementById('userAllowedClassesCheckboxes');
  const classes = school.classes || [];
  if (classesBox) {
    classesBox.innerHTML = classes.length
      ? classes.map(c => `<label style="display:flex;align-items:center;gap:6px;font-size:12px;"><input type="checkbox" class="user-class-chk" value="${c.id}" /> ${escapeHtml(c.name)}</label>`).join('')
      : '<span class="muted-hint">Nenhuma turma cadastrada ainda.</span>';
  }

  if (userId) {
    const u = (school.users || []).find(x => String(x.id) === String(userId));
    if (u) {
      document.getElementById('userNameInput').value = u.name || '';
      document.getElementById('userEmailInput').value = u.email || '';
      document.getElementById('userRoleSelect').value = u.role || 'professor';
      document.getElementById('userSubjectInput').value = u.subject || '';
      document.getElementById('userPasswordInput').value = '';
      document.getElementById('userMustChangePwdChk').checked = !!u.mustChangePassword;
      document.getElementById('userBlockedChk').checked = !!u.blocked;
      document.getElementById('userVacationStartInput').value = u.vacationStart || '';
      document.getElementById('userVacationEndInput').value = u.vacationEnd || '';
      document.querySelectorAll('.user-class-chk').forEach(chk => {
        chk.checked = Array.isArray(u.allowedClassIds) && u.allowedClassIds.includes(String(chk.value));
      });
    }
  } else {
    document.getElementById('userNameInput').value = '';
    document.getElementById('userEmailInput').value = '';
    document.getElementById('userRoleSelect').value = 'professor';
    document.getElementById('userSubjectInput').value = '';
    document.getElementById('userPasswordInput').value = '';
    document.getElementById('userMustChangePwdChk').checked = true;
    document.getElementById('userBlockedChk').checked = false;
    document.getElementById('userVacationStartInput').value = '';
    document.getElementById('userVacationEndInput').value = '';
  }

  onUserRoleModalChange();
  openModal('userModal');
};

window.saveUserAdmin = async function () {
  const school = getSchool();
  if (!school) return;
  if (!Array.isArray(school.users)) school.users = [];

  const editId = document.getElementById('editUserIdInput')?.value || '';
  const name = (document.getElementById('userNameInput')?.value || '').trim();
  const email = (document.getElementById('userEmailInput')?.value || '').trim().toLowerCase();
  const role = document.getElementById('userRoleSelect')?.value || 'professor';
  const subject = (document.getElementById('userSubjectInput')?.value || '').trim();
  const rawPwd = document.getElementById('userPasswordInput')?.value || '';
  const mustChangePassword = !!document.getElementById('userMustChangePwdChk')?.checked;
  const blocked = !!document.getElementById('userBlockedChk')?.checked;
  const vacationStart = document.getElementById('userVacationStartInput')?.value || '';
  const vacationEnd = document.getElementById('userVacationEndInput')?.value || '';

  if (!name || !email) {
    alert('Informe o Nome Completo e o E-mail Institucional do usuário.');
    return;
  }

  const allowedClassIds = Array.from(document.querySelectorAll('.user-class-chk:checked')).map(c => String(c.value));

  if (editId) {
    const u = school.users.find(x => String(x.id) === String(editId));
    if (!u) return;
    if (rawPwd) {
      if (!isStrongPassword(rawPwd)) {
        alert('A senha informada deve ser forte (mín. 8 caracteres, maiúscula, minúscula, número e símbolo).');
        return;
      }
      u.passwordHash = await computeSha256Hex(rawPwd);
      delete u.password;
    }
    Object.assign(u, { name, email, role, subject, allowedClassIds, mustChangePassword, blocked, vacationStart, vacationEnd });
  } else {
    if (school.users.some(x => (x.email || '').toLowerCase() === email)) {
      alert('Já existe um usuário com este e-mail nesta escola.');
      return;
    }
    const finalPwd = rawPwd || 'Sige@2026';
    if (!isStrongPassword(finalPwd)) {
      alert('A senha deve ser forte (mín. 8 caracteres, maiúscula, minúscula, número e símbolo).');
      return;
    }
    const hash = await computeSha256Hex(finalPwd);
    school.users.push({
      id: 'usr_' + Date.now(),
      name, email, role, subject,
      passwordHash: hash,
      allowedClassIds,
      mustChangePassword,
      blocked,
      vacationStart,
      vacationEnd,
      createdAt: new Date().toISOString()
    });
  }

  if (typeof saveAppState === 'function') saveAppState();
  closeModal('userModal');
  renderAdminUsersTable();
  if (typeof populateRoomSelectors === 'function') populateRoomSelectors();
  showToast('Usuário salvo com sucesso!', 'success');
};

window.deleteUserAdmin = function (userId) {
  const school = getSchool();
  if (!school) return;
  if (!confirm('Deseja realmente excluir este usuário da Unidade Escolar?')) return;
  school.users = (school.users || []).filter(u => String(u.id) !== String(userId));
  if (typeof saveAppState === 'function') saveAppState();
  renderAdminUsersTable();
  showToast('Usuário removido.', 'warning');
};

window.renderAdminUsersTable = function () {
  const tbody = document.getElementById('usersAdminTableBody');
  if (!tbody) return;
  const school = getSchool();
  const users = school?.users || [];
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum usuário cadastrado nesta escola. Clique em "➕ Novo Usuário".</td></tr>';
    return;
  }

  const roleLabels = {
    proati: '⭐ PROATI / Master',
    diretor: 'Diretor(a)',
    vice: 'Vice-Diretor(a)',
    coordenador: 'Coordenador(a)',
    master: 'Master Escola',
    gestao: 'Apoio Escolar',
    professor: 'Professor(a)',
    professor_eventual: 'Prof. Eventual'
  };

  tbody.innerHTML = users.map(u => {
    const isFull = ['proati', 'diretor', 'vice', 'coordenador', 'master', 'gestao', 'professor_eventual'].includes(u.role);
    const turmasTxt = isFull
      ? '<span class="badge badge-info">Todas as turmas</span>'
      : `${(u.allowedClassIds || []).length} turma(s)`;

    let statusBadge = '<span class="badge badge-success">Ativo</span>';
    if (u.blocked) statusBadge = '<span class="badge badge-danger">Bloqueado</span>';
    else if (u.vacationStart && u.vacationEnd) statusBadge = `<span class="badge badge-warning">Férias: ${u.vacationStart}</span>`;

    return `
      <tr>
        <td><strong>${escapeHtml(u.name)}</strong><br/><small class="muted-hint">${escapeHtml(u.subject || '')}</small></td>
        <td>${escapeHtml(u.email)}</td>
        <td>${roleLabels[u.role] || escapeHtml(u.role)}</td>
        <td>${turmasTxt}</td>
        <td>${statusBadge}</td>
        <td>
          <button type="button" class="btn btn-secondary btn-sm" onclick="openUserModal('${u.id}')">Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteUserAdmin('${u.id}')">Excluir</button>
        </td>
      </tr>
    `;
  }).join('');
};

window.loadSchoolIdentityFields = function () {
  const sc = getSchool();
  if (!sc) return;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('cfgSchoolName', sc.name);
  setVal('cfgSchoolCie', sc.cie);
  setVal('cfgSchoolDe', sc.de);
  setVal('cfgSchoolCity', sc.city);
  setVal('cfgSchoolPhone', sc.phone);
  setVal('cfgSchoolEmail', sc.email);
  setVal('cfgSchoolAddress', sc.address);

  const mapLogo = [
    ['logoDataUrl', 'previewLogoSchool'],
    ['seducLogoDataUrl', 'previewLogoSeduc'],
    ['salaFuturoLogoDataUrl', 'previewLogoSalaFuturo']
  ];
  mapLogo.forEach(([field, imgId]) => {
    const img = document.getElementById(imgId);
    if (!img) return;
    if (sc[field]) {
      img.src = sc[field];
      img.classList.remove('hidden');
    } else {
      img.classList.add('hidden');
    }
  });
};

window.saveSchoolIdentityConfig = function () {
  const sc = getSchool();
  if (!sc) return;
  sc.name = document.getElementById('cfgSchoolName')?.value || sc.name;
  sc.cie = document.getElementById('cfgSchoolCie')?.value || sc.cie;
  sc.de = document.getElementById('cfgSchoolDe')?.value || sc.de;
  sc.city = document.getElementById('cfgSchoolCity')?.value || sc.city;
  sc.phone = document.getElementById('cfgSchoolPhone')?.value || sc.phone;
  sc.email = document.getElementById('cfgSchoolEmail')?.value || sc.email;
  sc.address = document.getElementById('cfgSchoolAddress')?.value || sc.address;
  if (typeof saveAppState === 'function') saveAppState();
  populateSchoolSwitcher();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Dados da Unidade Escolar atualizados!', 'success');
};

window.handleSchoolImageUpload = function (event, fieldName) {
  const sc = getSchool();
  const file = event?.target?.files?.[0];
  if (!sc || !file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      const maxW = 260;
      const scale = Math.min(1, maxW / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      sc[fieldName] = canvas.toDataURL('image/png', 0.85);
      if (typeof saveAppState === 'function') saveAppState();
      loadSchoolIdentityFields();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      showToast('Imagem otimizada e salva!', 'success');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
};

window.clearSchoolImage = function (fieldName) {
  const sc = getSchool();
  if (!sc) return;
  delete sc[fieldName];
  if (typeof saveAppState === 'function') saveAppState();
  loadSchoolIdentityFields();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Logotipo removido.', 'info');
};

// --- DISCIPLINAS, HORÁRIOS, BACKUP E SANEAMENTO ---
window.renderAdminSubjectsAndSlots = function () {
  const sc = getSchool();
  const subBox = document.getElementById('subjectsTagsList');
  if (subBox) {
    const subs = sc?.subjects || [];
    subBox.innerHTML = subs.length
      ? subs.map((s, i) => `<span class="badge badge-info" style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;">${escapeHtml(s)} <button type="button" style="border:none;background:none;color:#1e40af;font-weight:800;cursor:pointer;" onclick="removeSchoolSubject(${i})">×</button></span>`).join('')
      : '<span class="muted-hint">Nenhuma disciplina cadastrada.</span>';
  }

  const slotBox = document.getElementById('scheduleSlotsList');
  if (slotBox) {
    const slots = sc?.scheduleSlots || [];
    slotBox.innerHTML = slots.length
      ? slots.map((sl, i) => `<span class="badge badge-neutral" style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;">[${escapeHtml(sl.period || 'Manhã')}] ${escapeHtml(sl.label)} <button type="button" style="border:none;background:none;color:#475569;font-weight:800;cursor:pointer;" onclick="removeScheduleSlot(${i})">×</button></span>`).join('')
      : '<span class="muted-hint">Nenhum horário cadastrado.</span>';
  }
};

window.addSchoolSubject = function () {
  const sc = getSchool();
  const inp = document.getElementById('newSubjectInput');
  const val = (inp?.value || '').trim();
  if (!sc || !val) return;
  if (!Array.isArray(sc.subjects)) sc.subjects = [];
  if (!sc.subjects.includes(val)) sc.subjects.push(val);
  inp.value = '';
  if (typeof saveAppState === 'function') saveAppState();
  renderAdminSubjectsAndSlots();
  showToast('Disciplina adicionada.', 'success');
};

window.removeSchoolSubject = function (idx) {
  const sc = getSchool();
  if (!sc || !Array.isArray(sc.subjects)) return;
  sc.subjects.splice(idx, 1);
  if (typeof saveAppState === 'function') saveAppState();
  renderAdminSubjectsAndSlots();
};

window.addScheduleSlot = function () {
  const sc = getSchool();
  const lbl = (document.getElementById('newSlotLabelInput')?.value || '').trim();
  const period = document.getElementById('newSlotPeriodSelect')?.value || 'Manhã';
  if (!sc || !lbl) return;
  if (!Array.isArray(sc.scheduleSlots)) sc.scheduleSlots = [];
  sc.scheduleSlots.push({ id: 'slot_' + Date.now(), label: lbl, period });
  document.getElementById('newSlotLabelInput').value = '';
  if (typeof saveAppState === 'function') saveAppState();
  renderAdminSubjectsAndSlots();
  showToast('Horário adicionado.', 'success');
};

window.removeScheduleSlot = function (idx) {
  const sc = getSchool();
  if (!sc || !Array.isArray(sc.scheduleSlots)) return;
  sc.scheduleSlots.splice(idx, 1);
  if (typeof saveAppState === 'function') saveAppState();
  renderAdminSubjectsAndSlots();
};

window.saveSupabaseConfig = function () {
  const url = (document.getElementById('cfgSupabaseUrl')?.value || '').trim();
  const anonKey = (document.getElementById('cfgSupabaseKey')?.value || '').trim();
  window.appState.supabaseConfig = { url, anonKey };
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof manualFullSync === 'function') manualFullSync();
  showToast('Configuração Supabase salva!', 'success');
};

window.exportFullBackupJson = function () {
  const blob = new Blob([JSON.stringify(window.appState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sige-tech-v52-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
};

window.handleImportBackupJson = function (event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || !Array.isArray(parsed.schools)) throw new Error('Arquivo JSON inválido.');
      const curSess = window.appState.currentSession;
      window.appState = parsed;
      window.appState.currentSession = curSess;
      if (typeof saveAppState === 'function') saveAppState();
      renderAdminAllSections();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      showToast('Backup restaurado com sucesso!', 'success');
    } catch (err) {
      alert('Erro ao restaurar backup: ' + err.message);
    }
  };
  reader.readAsText(file);
};

window.adminClearReturnedLoansHistoryDb = function () {
  const sc = getSchool();
  if (!sc || !confirm('Remover todos os registros de empréstimos já devolvidos desta escola?')) return;
  sc.loans = (sc.loans || []).filter(l => l.status === 'ativo');
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Histórico de devolvidos limpo.', 'info');
};

window.adminClearCanceledBookingsDb = function () {
  const sc = getSchool();
  if (!sc || !confirm('Remover agendamentos já concluídos ou cancelados?')) return;
  sc.bookings = (sc.bookings || []).filter(b => b.status === 'confirmada' || b.status === 'pendente');
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Agendamentos antigos removidos.', 'info');
};

window.adminClearAuditLogsDb = function () {
  const sc = getSchool();
  if (!sc || !confirm('Limpar toda a trilha de auditoria desta escola?')) return;
  sc.logs = [];
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  showToast('Logs de auditoria limpos.', 'info');
};
