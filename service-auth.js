// Blindagem inicial de estado global (evita ReferenceError caso scripts carreguem fora de ordem)
window.appState = window.appState || JSON.parse(localStorage.getItem('sigetech_state_v53') || localStorage.getItem('sigetech_state_v52') || 'null') || { ... }
  version: 'v53',
  activeSchoolId: null,
  currentSession: null,
  currentUser: null,
  superAdmin: {
    username: 'admin',
    email: 'admin@sige-tech.educacao.local',
    passwordHash: 'admin123',
    mustChangePassword: true,
    recoveryKey: 'SIGE-2026-MASTER-9901'
  },
  supabase: { url: '', anonKey: '' },
  schools: []
};

// ==========================================================================
// SIGE-Tech v53 • Serviço Completo de Autenticação, Permissões e Administração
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

// 2. ESTADO GLOBAL E PERMISSÕES (DEFINIDOS ANTES DE QUALQUER MÓDULO)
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

// 3. ABAS E SELETOR DE UNIDADE ESCOLAR NA TELA DE LOGIN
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

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(populateLoginSchoolSelector, 100);
});

// 4. LOGIN PRINCIPAL (SUPER ADMIN + USUÁRIOS DA ESCOLA)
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
      const newPwdEl = document.getElementById('firstAccessNewPwd');
      const confPwdEl = document.getElementById('firstAccessConfirmPwd');
      if (newPwdEl) newPwdEl.value = '';
      if (confPwdEl) confPwdEl.value = '';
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
    const newPwdEl = document.getElementById('firstAccessNewPwd');
    const confPwdEl = document.getElementById('firstAccessConfirmPwd');
    if (newPwdEl) newPwdEl.value = '';
    if (confPwdEl) confPwdEl.value = '';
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

  populateSchoolSwitcher();
  renderAdminSchoolsTable();
  renderAdminUsersTable();
  loadSchoolIdentityFields();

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

// 5. AUTOCADASTRO, RECUPERAÇÃO DE SENHA E LOGOUT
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
  const loginEmailEl = document.getElementById('loginEmail');
  const loginPwdEl = document.getElementById('loginPassword');
  if (loginEmailEl) loginEmailEl.value = email;
  if (loginPwdEl) loginPwdEl.value = '';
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

// 6. GESTÃO ADMINISTRATIVA DE ESCOLAS, USUÁRIOS E IDENTIDADE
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
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteSchool('${sc.id}')">Excluir</button>
      </td>
    </tr>
  `).join('');
};

window.openNewSchoolModal = function () {
  const editIdEl = document.getElementById('editSchoolIdInput');
  if (editIdEl) editIdEl.value = '';

  const titleEl = document.getElementById('newSchoolModalTitle');
  if (titleEl) titleEl.textContent = '🏫 Cadastrar Nova Unidade Escolar';

  ['newSchoolName', 'newSchoolCie', 'newSchoolDe', 'newSchoolCity', 'newSchoolPhone', 'newSchoolEmail', 'newSchoolAddress', 'newSchoolMasterName', 'newSchoolMasterEmail', 'newSchoolMasterPwd'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  const masterSec = document.getElementById('newSchoolMasterSection');
  if (masterSec) masterSec.classList.remove('hidden');

  // Oculta o botão de excluir ao cadastrar uma nova escola
  const deleteBtn = document.getElementById('btnDeleteSchool');
  if (deleteBtn) deleteBtn.classList.add('hidden');

  openModal('newSchoolModal');
};

window.openEditSchoolModal = function (schoolId) {
  const sc = (window.appState?.schools || []).find(s => String(s.id) === String(schoolId));
  if (!sc) return;

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val || '';
  };

  setVal('editSchoolIdInput', sc.id);

  const titleEl = document.getElementById('newSchoolModalTitle');
  if (titleEl) titleEl.textContent = '✏️ Editar Unidade Escolar';

  setVal('newSchoolName', sc.name);
  setVal('newSchoolCie', sc.cie);
  setVal('newSchoolDe', sc.de);
  setVal('newSchoolCity', sc.city);
  setVal('newSchoolPhone', sc.phone);
  setVal('newSchoolEmail', sc.email);
  setVal('newSchoolAddress', sc.address);

  const masterSec = document.getElementById('newSchoolMasterSection');
  if (masterSec) masterSec.classList.add('hidden');

  // Exibe e configura o botão de excluir apenas no modo de edição
  const deleteBtn = document.getElementById('btnDeleteSchool');
  if (deleteBtn) {
    deleteBtn.classList.remove('hidden');
    deleteBtn.onclick = () => window.deleteSchool(sc.id);
  }

  openModal('newSchoolModal');
};

window.deleteSchool = function (schoolId) {
  if (!schoolId) return;
  const schools = window.appState?.schools || [];
  const sc = schools.find(s => String(s.id) === String(schoolId));
  if (!sc) return;

  const qtdUsers = (sc.users || []).length;
  const qtdEquips = (sc.equipments || []).length;
  const qtdClasses = (sc.classes || []).length;
  const qtdLoans = (sc.loans || []).length + (sc.bookings || []).length + (sc.custodies || []).length;

  const confirmou = confirm(
    `⚠️ ATENÇÃO: EXCLUSÃO EM CASCATA DO SISTEMA PAI\n\n` +
    `Deseja realmente excluir a Unidade Escolar "${sc.name}" (CIE: ${sc.cie || 'N/A'})?\n\n` +
    `AVISO IMPORTANTE: Ao excluir este sistema pai, TODOS os registros filhos vinculados a ele também serão eliminados permanentemente:\n` +
    `• ${qtdUsers} usuário(s) cadastrado(s)\n` +
    `• ${qtdEquips} equipamento(s)\n` +
    `• ${qtdClasses} turma(s) e horários\n` +
    `• ${qtdLoans} empréstimo(s), reserva(s) e termo(s) de cautela\n` +
    `• Todos os logs e configurações desta unidade\n\n` +
    `Esta ação NÃO pode ser desfeita. Deseja continuar?`
  );

  if (!confirmou) return;

  // Remove a escola pai e toda a sua árvore de dados filhos
  window.appState.schools = schools.filter(s => String(s.id) !== String(schoolId));

  // Atualiza a escola ativa caso a excluída estivesse selecionada
  const nextSchoolId = window.appState.schools[0]?.id || null;
  if (String(window.appState.activeSchoolId) === String(schoolId)) {
    window.appState.activeSchoolId = nextSchoolId;
  }
  if (window.appState.currentSession && String(window.appState.currentSession.schoolId) === String(schoolId)) {
    window.appState.currentSession.schoolId = nextSchoolId || '';
  }

  if (typeof saveAppState === 'function') saveAppState();
  closeModal('newSchoolModal');
  populateSchoolSwitcher();
  renderAdminSchoolsTable();
  renderAdminUsersTable();
  loadSchoolIdentityFields();

  if (typeof refreshAllTablesAndViews === 'function') {
    try { refreshAllTablesAndViews(); } catch (e) {}
  }

  showToast(`Unidade Escolar "${sc.name}" e todos os registros filhos foram excluídos.`, 'warning');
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
  renderAdminSchoolsTable();
  renderAdminUsersTable();
  populateSchoolSwitcher();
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
  populateSchoolSwitcher();
  renderAdminUsersTable();
  loadSchoolIdentityFields();
  if (typeof refreshAllTablesAndViews === 'function') {
    try { refreshAllTablesAndViews(); } catch (e) {}
  }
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

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val || '';
  };

  setVal('editUserIdInput', userId || '');
  const titleEl = document.getElementById('userModalTitle');
  if (titleEl) titleEl.textContent = userId ? '✏️ Editar Usuário da Escola' : '👤 Cadastrar Novo Usuário';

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
      setVal('userNameInput', u.name);
      setVal('userEmailInput', u.email);
      setVal('userRoleSelect', u.role || 'professor');
      setVal('userSubjectInput', u.subject);
      setVal('userPasswordInput', '');
      const mustChk = document.getElementById('userMustChangePwdChk');
      if (mustChk) mustChk.checked = !!u.mustChangePassword;
      const blkChk = document.getElementById('userBlockedChk');
      if (blkChk) blkChk.checked = !!u.blocked;
      setVal('userVacationStartInput', u.vacationStart);
      setVal('userVacationEndInput', u.vacationEnd);
      document.querySelectorAll('.user-class-chk').forEach(chk => {
        chk.checked = Array.isArray(u.allowedClassIds) && u.allowedClassIds.includes(String(chk.value));
      });
    }
  } else {
    setVal('userNameInput', '');
    setVal('userEmailInput', '');
    setVal('userRoleSelect', 'professor');
    setVal('userSubjectInput', '');
    setVal('userPasswordInput', '');
    const mustChk = document.getElementById('userMustChangePwdChk');
    if (mustChk) mustChk.checked = true;
    const blkChk = document.getElementById('userBlockedChk');
    if (blkChk) blkChk.checked = false;
    setVal('userVacationStartInput', '');
    setVal('userVacationEndInput', '');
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
    tbody.innerHTML = '<tr><td colspan="6" class="muted-hint" style="text-align:center;padding:14px;">Nenhum usuário cadastrado nesta Unidade Escolar.</td></tr>';
    return;
  }
  tbody.innerHTML = users.map(u => `
    <tr>
      <td><strong>${escapeHtml(u.name)}</strong></td>
      <td>${escapeHtml(u.email)}</td>
      <td>${escapeHtml(u.role || 'professor')}</td>
      <td>${escapeHtml(u.subject || '-')}</td>
      <td>${u.blocked ? '<span class="badge badge-danger">Bloqueado</span>' : '<span class="badge badge-success">Ativo</span>'}</td>
      <td>
        <button type="button" class="btn btn-secondary btn-sm" onclick="openUserModal('${u.id}')">Editar</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteUserAdmin('${u.id}')">Excluir</button>
      </td>
    </tr>
  `).join('');
};

window.loadSchoolIdentityFields = window.loadSchoolIdentityFields || function () {
  const sc = getSchool();
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val || '';
  };
  setVal('schoolIdentityName', sc?.name);
  setVal('schoolIdentityCie', sc?.cie);
  setVal('schoolIdentityDe', sc?.de);
  setVal('schoolIdentityCity', sc?.city);
  setVal('schoolIdentityPhone', sc?.phone);
  setVal('schoolIdentityEmail', sc?.email);
  setVal('schoolIdentityAddress', sc?.address);
};
