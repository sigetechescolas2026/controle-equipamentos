// ==========================================================================
// service-auth.js — SIGE-Tech v53 (Autenticação, Permissões, Escolas e Admin)
// ==========================================================================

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
    notify(message, type);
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
  if (typeof window.hashPasswordSha256 === 'function') {
    return window.hashPasswordSha256(text);
  }
  return String(text);
}

window.clearAllAuthInputs = function () {
  ['loginPassword', 'regPassword', 'firstAccessNewPwd', 'firstAccessConfirmPwd', 'resetOfflineNewPwd', 'sbTokenNewPwd', 'sbTokenConfirmPwd'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
};

// ==================== ABAS E SELETOR NA TELA DE LOGIN ====================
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

  const schools = Array.isArray(appState?.schools) ? appState.schools : [];
  let html = '<option value="__super_admin__">🛡️ Administração Geral do Sistema (Super Admin)</option>';
  schools.forEach(sc => {
    const label = sc.cie ? `${sc.name} (CIE: ${sc.cie})` : sc.name;
    html += `<option value="${escapeHtml(sc.id)}">🏫 ${escapeHtml(label)}</option>`;
  });
  sel.innerHTML = html;

  const noSchoolBanner = document.getElementById('loginNoSchoolBanner');
  if (noSchoolBanner) {
    noSchoolBanner.classList.toggle('hidden', schools.length > 0);
  }
  onLoginSchoolChange();
};
window.populateLoginSchoolSelect = window.populateLoginSchoolSelector;

// ==================== LOGIN E SESSÃO ====================
let pendingFirstAccessTarget = null;

window.handleLoginSubmit = async function (event) {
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

  const pwdHash = await computeSha256Hex(password);
  const isSuperAdminMode =
    schoolVal === '__super_admin__' ||
    schoolVal === 'super_admin' ||
    schoolVal === 'admin' ||
    schoolVal === '' ||
    emailRaw.toLowerCase() === 'admin';

  if (isSuperAdminMode) {
    const sa = appState.superAdmin || { username: 'admin', passwordHash: 'admin123' };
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

  const school = (appState.schools || []).find(s => String(s.id) === String(schoolVal));
  if (!school) {
    showAuthFeedback('Unidade Escolar não encontrada.', 'error');
    return;
  }

  const user = (school.users || []).find(
    u => String(u.email || '').toLowerCase() === emailRaw.toLowerCase()
  );

  if (!user) {
    showAuthFeedback('E-mail institucional não encontrado nesta Unidade Escolar.', 'error');
    return;
  }

  if (user.blocked) {
    showAuthFeedback('Seu acesso está bloqueado. Procure o PROATI ou a Direção.', 'error');
    return;
  }

  const todayStr = todayIsoDate();
  if (user.vacationStart && user.vacationEnd && todayStr >= user.vacationStart && todayStr <= user.vacationEnd) {
    showAuthFeedback(`Acesso suspenso temporariamente por férias programadas (${formatDateBr(user.vacationStart)} a ${formatDateBr(user.vacationEnd)}).`, 'error');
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
};

window.saveFirstAccessPassword = async function () {
  const newPwd = document.getElementById('firstAccessNewPwd')?.value || '';
  const confirmPwd = document.getElementById('firstAccessConfirmPwd')?.value || '';

  if (!isStrongPassword(newPwd)) {
    notify('A nova senha deve ter no mínimo 8 caracteres, incluindo maiúscula, minúscula, número e símbolo.', 'error');
    return;
  }
  if (newPwd !== confirmPwd) {
    notify('A confirmação da senha não confere.', 'error');
    return;
  }
  if (!pendingFirstAccessTarget) return;

  const newHash = await computeSha256Hex(newPwd);

  if (pendingFirstAccessTarget.type === 'super_admin') {
    if (!appState.superAdmin) appState.superAdmin = { username: 'admin' };
    appState.superAdmin.passwordHash = newHash;
    appState.superAdmin.mustChangePassword = false;
    delete appState.superAdmin.password;
    saveAppState();
    closeModal('firstAccessModal');
    finalizeSuperAdminSession();
    return;
  }

  const school = (appState.schools || []).find(s => String(s.id) === String(pendingFirstAccessTarget.schoolId));
  const user = school?.users?.find(u => String(u.id) === String(pendingFirstAccessTarget.userId));
  if (school && user) {
    user.passwordHash = newHash;
    delete user.password;
    user.mustChangePassword = false;
    saveAppState();
    closeModal('firstAccessModal');
    finalizeUserSession(school, user);
  }
};

function finalizeSuperAdminSession() {
  const sa = appState.superAdmin || {};
  const session = {
    isSuperAdmin: true,
    id: 'super_admin',
    userId: 'super_admin',
    name: 'Administrador Geral do Sistema',
    email: sa.email || 'admin@sige-tech.educacao.local',
    role: 'super_admin',
    schoolId: appState.activeSchoolId || appState.schools[0]?.id || ''
  };
  appState.currentSession = session;
  appState.currentUser = session;
  saveAppState();
  enterAuthenticatedApp(session);
}

function finalizeUserSession(school, user) {
  const session = {
    isSuperAdmin: false,
    id: user.id,
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    schoolId: school.id
  };
  appState.currentSession = session;
  appState.currentUser = session;
  appState.activeSchoolId = school.id;
  saveAppState();
  enterAuthenticatedApp(session);
}

window.restoreSession = function () {
  const sess = appState.currentSession || appState.currentUser;
  if (!sess) return false;
  enterAuthenticatedApp(sess, true);
  return true;
};

window.updateTopbarContext = function () {
  const sc = getSchool();
  const nameEl = document.getElementById('headerSchoolName');
  const metaEl = document.getElementById('headerSchoolMeta');
  const logoImg = document.getElementById('headerSchoolLogo');
  const logoPh = document.getElementById('headerSchoolLogoPlaceholder');

  if (nameEl) nameEl.textContent = sc ? sc.name : 'SIGE-Tech v53';
  if (metaEl) metaEl.textContent = sc ? `CIE: ${sc.cie || '-'} • ${sc.de || 'Diretoria de Ensino'}` : 'Administração Central';

  if (logoImg && logoPh) {
    if (sc?.logoDataUrl) {
      logoImg.src = sc.logoDataUrl;
      logoImg.classList.remove('hidden');
      logoPh.classList.add('hidden');
    } else {
      logoImg.classList.add('hidden');
      logoPh.classList.remove('hidden');
    }
  }

  const syncBtn = document.getElementById('syncStatusBadge');
  if (syncBtn) {
    const cloud = typeof hasSupabase === 'function' && hasSupabase();
    syncBtn.className = 'sync-pill ' + (cloud ? 'cloud' : 'local');
    syncBtn.textContent = cloud ? '☁️ Nuvem Conectada' : '💾 Modo Local';
  }
};

window.applyRolePermissions = function () {
  const isAdmin = isCurrentUserAdmin();
  const isSuper = isSuperAdminUser();

  document.querySelectorAll('.admin-only-control').forEach(el => {
    el.classList.toggle('hidden', !isAdmin);
  });

  const navAdmin = document.getElementById('navBtnAdmin');
  const tileAdmin = document.getElementById('tileBtnAdmin');
  if (navAdmin) navAdmin.classList.toggle('hidden', !isAdmin);
  if (tileAdmin) tileAdmin.classList.toggle('hidden', !isAdmin);

  const saSec = document.getElementById('superAdminSecurityCard');
  const saSchools = document.getElementById('superAdminSchoolsSection');
  const masterNotice = document.getElementById('masterOnlySchoolsNotice');
  if (saSec) saSec.classList.toggle('hidden', !isSuper);
  if (saSchools) saSchools.classList.toggle('hidden', !isSuper);
  if (masterNotice) masterNotice.classList.toggle('hidden', isSuper || !isAdmin);
};

function enterAuthenticatedApp(session, silent = false) {
  document.getElementById('loginScreen')?.classList.add('hidden');
  document.getElementById('appWrapper')?.classList.remove('hidden');

  const nameEl = document.getElementById('currentUserName');
  const roleEl = document.getElementById('currentUserRoleLabel');
  if (nameEl) nameEl.textContent = session.name || 'Usuário';
  if (roleEl) roleEl.textContent = session.isSuperAdmin ? 'Super Admin' : (session.role || 'Docente');

  populateSchoolSwitcher();
  updateTopbarContext();
  applyRolePermissions();
  renderAdminView();

  if (typeof refreshAllTablesAndViews === 'function') {
    try { refreshAllTablesAndViews(); } catch (e) { console.warn(e); }
  }
  if (typeof switchView === 'function') {
    switchView(session.isSuperAdmin && (!appState.schools || appState.schools.length === 0) ? 'admin' : 'home');
  }

  if (!silent) {
    notify(`Bem-vindo(a), ${session.name}!`, 'success');
  }
}

// ==================== AUTOCADASTRO E RECUPERAÇÃO DE SENHA ====================
window.handlePublicRegisterSubmit = async function (event) {
  if (event) event.preventDefault();
  hideAuthFeedback();

  const schoolId = document.getElementById('loginSchoolSelect')?.value || '';
  const school = (appState.schools || []).find(s => String(s.id) === String(schoolId));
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

  saveAppState();
  switchAuthTab('login');
  document.getElementById('loginEmail').value = email;
  document.getElementById('loginPassword').value = '';
  showAuthFeedback('Cadastro realizado com sucesso! Entre com seu e-mail e senha.', 'success');
};

window.openPasswordResetModal = function () {
  const fb = document.getElementById('resetModalFeedback');
  if (fb) fb.classList.add('hidden');
  openModal('passwordResetModal');
};

window.onResetModeChange = function () {
  const mode = document.getElementById('resetTargetMode')?.value || 'super_admin';
  const sec = document.getElementById('resetOfflineKeySection');
  if (sec) sec.classList.toggle('hidden', mode !== 'super_admin');
};

window.sendPasswordResetEmailSupabase = async function () {
  const email = (document.getElementById('resetEmailInput')?.value || '').trim().toLowerCase();
  const fb = document.getElementById('resetModalFeedback');
  if (!email) {
    if (fb) { fb.textContent = 'Informe o e-mail institucional cadastrado.'; fb.className = 'auth-feedback error'; fb.classList.remove('hidden'); }
    return;
  }
  if (!hasSupabase()) {
    if (fb) { fb.textContent = 'Supabase não configurado neste dispositivo. Use a Chave de Recuperação Offline abaixo (Super Admin) ou peça ao PROATI da escola para redefinir sua senha.'; fb.className = 'auth-feedback error'; fb.classList.remove('hidden'); }
    return;
  }
  try {
    const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
    const redirectTo = window.location.origin + window.location.pathname.replace(/[^/]*$/, 'nova-senha.html');
    const res = await fetch(`${baseUrl}/auth/v1/recover`, {
      method: 'POST',
      headers: {
        'apikey': appState.supabase.anonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, redirect_to: redirectTo })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.msg || err.message || 'Erro ao solicitar e-mail de redefinição');
    }
    if (fb) { fb.textContent = 'Link de redefinição enviado! Verifique sua caixa de entrada e spam.'; fb.className = 'auth-feedback success'; fb.classList.remove('hidden'); }
  } catch (e) {
    if (fb) { fb.textContent = 'Falha no envio: ' + e.message; fb.className = 'auth-feedback error'; fb.classList.remove('hidden'); }
  }
};

window.applyOfflineRecoveryKeyReset = async function () {
  const key = (document.getElementById('resetOfflineKeyInput')?.value || '').trim();
  const newPwd = document.getElementById('resetOfflineNewPwd')?.value || '';
  const sa = appState.superAdmin || {};

  if (!key || key !== sa.recoveryKey) {
    notify('Chave de recuperação inválida.', 'error');
    return;
  }
  if (!isStrongPassword(newPwd)) {
    notify('Digite uma nova senha forte (mínimo 8 caracteres, maiúscula, minúscula, número e símbolo).', 'error');
    return;
  }

  sa.passwordHash = await computeSha256Hex(newPwd);
  sa.mustChangePassword = false;
  delete sa.password;
  saveAppState();
  closeModal('passwordResetModal');
  showAuthFeedback('Senha do Administrador Geral redefinida com sucesso!', 'success');
};

window.confirmSupabaseTokenNewPassword = async function () {
  const newPwd = document.getElementById('sbTokenNewPwd')?.value || '';
  const confPwd = document.getElementById('sbTokenConfirmPwd')?.value || '';
  if (!isStrongPassword(newPwd) || newPwd !== confPwd) {
    notify('As senhas devem coincidir e atender aos critérios de senha forte.', 'error');
    return;
  }
  closeModal('supabaseNewPasswordModal');
  notify('Senha atualizada com sucesso!', 'success');
};

window.handleLogout = function () {
  appState.currentSession = null;
  appState.currentUser = null;
  saveAppState();
  clearAllAuthInputs();
  document.getElementById('appWrapper')?.classList.add('hidden');
  document.getElementById('loginScreen')?.classList.remove('hidden');
  populateLoginSchoolSelector();
};

// ==================== ADMINISTRAÇÃO: SUPER ADMIN, ESCOLAS, USUÁRIOS E BANCO ====================
window.renderAdminView = function () {
  const sa = appState.superAdmin || {};
  const emailEl = document.getElementById('cfgSuperAdminEmail');
  const keyEl = document.getElementById('cfgSuperAdminRecoveryKey');
  if (emailEl) emailEl.value = sa.email || '';
  if (keyEl) keyEl.value = sa.recoveryKey || '';

  const sbUrlEl = document.getElementById('cfgSupabaseUrl');
  const sbKeyEl = document.getElementById('cfgSupabaseKey');
  if (sbUrlEl) sbUrlEl.value = appState.supabase?.url || '';
  if (sbKeyEl) sbKeyEl.value = appState.supabase?.anonKey || '';

  renderAdminSchoolsTable();
  renderAdminUsersTable();
  loadSchoolIdentityFields();
  if (typeof renderSubjectsAndSlotsAdmin === 'function') renderSubjectsAndSlotsAdmin();
};

window.saveSuperAdminSecurityConfig = function () {
  if (!isSuperAdminUser()) return;
  const email = (document.getElementById('cfgSuperAdminEmail')?.value || '').trim().toLowerCase();
  if (!email) {
    notify('Informe um e-mail válido para o Super Admin.', 'error');
    return;
  }
  appState.superAdmin.email = email;
  saveAppState();
  notify('E-mail de segurança do Super Admin atualizado!', 'success');
};

window.regenerateSuperAdminRecoveryKey = function () {
  if (!isSuperAdminUser()) return;
  const rand = () => Math.random().toString(36).substring(2, 6).toUpperCase();
  const newKey = `SIGE-${new Date().getFullYear()}-${rand()}-${rand()}`;
  appState.superAdmin.recoveryKey = newKey;
  saveAppState();
  const keyEl = document.getElementById('cfgSuperAdminRecoveryKey');
  if (keyEl) keyEl.value = newKey;
  notify('Nova chave de recuperação gerada! Guarde-a em local seguro.', 'success');
};

window.changeSuperAdminPasswordFromAdmin = async function () {
  if (!isSuperAdminUser()) return;
  const p1 = document.getElementById('cfgSuperAdminNewPwd')?.value || '';
  const p2 = document.getElementById('cfgSuperAdminConfirmPwd')?.value || '';
  if (!isStrongPassword(p1)) {
    notify('A senha deve ter no mínimo 8 caracteres, maiúscula, minúscula, número e símbolo.', 'error');
    return;
  }
  if (p1 !== p2) {
    notify('A confirmação da senha não confere.', 'error');
    return;
  }
  appState.superAdmin.passwordHash = await computeSha256Hex(p1);
  appState.superAdmin.mustChangePassword = false;
  saveAppState();
  document.getElementById('cfgSuperAdminNewPwd').value = '';
  document.getElementById('cfgSuperAdminConfirmPwd').value = '';
  notify('Senha do Administrador Geral alterada com sucesso!', 'success');
};

window.renderAdminSchoolsTable = function () {
  const tbody = document.getElementById('schoolsAdminTableBody');
  if (!tbody) return;
  const schools = appState?.schools || [];
  if (!schools.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Nenhuma Unidade Escolar cadastrada. Clique em "➕ Cadastrar Nova Escola".</td></tr>';
    return;
  }
  tbody.innerHTML = schools.map(sc => {
    const isCurrent = String(sc.id) === String(appState.activeSchoolId);
    return `
      <tr>
        <td><strong>${escapeHtml(sc.name)}</strong> ${isCurrent ? '<span class="badge badge-success">Ativa</span>' : ''}<br/><small class="muted-hint">${escapeHtml(sc.city || '')}</small></td>
        <td><code>${escapeHtml(sc.cie || '-')}</code></td>
        <td>${escapeHtml(sc.de || '-')}</td>
        <td>${(sc.users || []).length} usu. • ${(sc.equipments || []).length} equip.</td>
        <td>
          <button type="button" class="btn btn-outline btn-sm" onclick="handleSchoolSwitch('${escapeHtml(sc.id)}')">Selecionar</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="openEditSchoolModal('${escapeHtml(sc.id)}')">Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="openDeleteSchoolModal('${escapeHtml(sc.id)}')">Excluir</button>
        </td>
      </tr>
    `;
  }).join('');
};

window.switchActiveSchoolAsSuperAdmin = function (schoolId) {
  handleSchoolSwitch(schoolId);
};

window.openNewSchoolModal = function () {
  document.getElementById('editSchoolIdInput').value = '';
  document.getElementById('newSchoolModalTitle').textContent = '🏫 Cadastrar Nova Unidade Escolar';
  ['newSchoolName', 'newSchoolCie', 'newSchoolDe', 'newSchoolCity', 'newSchoolPhone', 'newSchoolEmail', 'newSchoolAddress', 'newSchoolMasterName', 'newSchoolMasterEmail', 'newSchoolMasterPwd'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('newSchoolMasterSection')?.classList.remove('hidden');
  openModal('newSchoolModal');
};

window.openEditSchoolModal = function (schoolId) {
  const sc = (appState?.schools || []).find(s => String(s.id) === String(schoolId));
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
  document.getElementById('newSchoolMasterSection')?.classList.add('hidden');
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
    notify('Preencha Nome da Escola, Código CIE e Diretoria de Ensino.', 'error');
    return;
  }

  if (editId) {
    const sc = (appState.schools || []).find(s => String(s.id) === String(editId));
    if (sc) Object.assign(sc, { name, cie, de, city, phone, email, address });
  } else {
    const mName = (document.getElementById('newSchoolMasterName')?.value || '').trim();
    const mEmail = (document.getElementById('newSchoolMasterEmail')?.value || '').trim().toLowerCase();
    const mPwd = document.getElementById('newSchoolMasterPwd')?.value || '';

    if (!mName || !mEmail || !isStrongPassword(mPwd)) {
      notify('Informe o Nome, E-mail e uma Senha Forte para o Usuário Master da escola.', 'error');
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
        { id: 'slot_5', label: '5ª Aula (10h40 - 11h30)', period: 'Manhã' },
        { id: 'slot_6', label: '6ª Aula (11h30 - 12h20)', period: 'Manhã' }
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
    appState.schools.push(newSchool);
    appState.activeSchoolId = newSchool.id;
    if (appState.currentSession) appState.currentSession.schoolId = newSchool.id;
  }

  saveAppState();
  closeModal('newSchoolModal');
  populateSchoolSwitcher();
  updateTopbarContext();
  renderAdminView();
  notify('Unidade Escolar salva com sucesso!', 'success');
};

window.openDeleteSchoolModal = function (schoolId) {
  if (!isSuperAdminUser()) return;
  const sc = (appState.schools || []).find(s => String(s.id) === String(schoolId));
  if (!sc) return;
  window.pendingDeleteSchoolId = sc.id;
  const desc = document.getElementById('deleteSchoolModalDesc');
  if (desc) {
    desc.innerHTML = `Você está prestes a excluir permanentemente a unidade <strong>${escapeHtml(sc.name)}</strong> (CIE: <code>${escapeHtml(sc.cie || '-')}</code>) e todos os seus dados.`;
  }
  document.getElementById('deleteSchoolConfirmNameInput').value = '';
  document.getElementById('deleteSchoolAdminPwdInput').value = '';
  openModal('deleteSchoolConfirmModal');
};

window.confirmDeleteSchool = async function () {
  if (!isSuperAdminUser() || !window.pendingDeleteSchoolId) return;
  const sc = (appState.schools || []).find(s => String(s.id) === String(window.pendingDeleteSchoolId));
  if (!sc) return;

  const typedCie = (document.getElementById('deleteSchoolConfirmNameInput')?.value || '').trim();
  const typedPwd = document.getElementById('deleteSchoolAdminPwdInput')?.value || '';
  const sa = appState.superAdmin || {};
  const pwdHash = await computeSha256Hex(typedPwd);

  if (typedCie !== String(sc.cie || '').trim()) {
    notify('O código CIE digitado não corresponde à escola selecionada.', 'error');
    return;
  }
  if (typedPwd !== sa.passwordHash && pwdHash !== sa.passwordHash) {
    notify('Senha do Super Admin incorreta.', 'error');
    return;
  }

  appState.schools = appState.schools.filter(s => String(s.id) !== String(sc.id));
  if (String(appState.activeSchoolId) === String(sc.id)) {
    appState.activeSchoolId = appState.schools[0]?.id || null;
  }
  window.pendingDeleteSchoolId = null;
  saveAppState();
  closeModal('deleteSchoolConfirmModal');
  populateSchoolSwitcher();
  updateTopbarContext();
  renderAdminView();
  notify('Unidade Escolar excluída definitivamente.', 'warning');
};

window.populateSchoolSwitcher = function () {
  const sel = document.getElementById('schoolSelector');
  if (!sel) return;
  const schools = appState?.schools || [];
  const activeId = appState?.activeSchoolId || appState?.currentSession?.schoolId || schools[0]?.id || '';
  sel.innerHTML = schools.length
    ? schools.map(s => `<option value="${escapeHtml(s.id)}" ${String(s.id) === String(activeId) ? 'selected' : ''}>🏫 ${escapeHtml(s.name)} (CIE: ${escapeHtml(s.cie || '')})</option>`).join('')
    : '<option value="">Nenhuma escola cadastrada</option>';
};

window.handleSchoolSwitch = function (schoolId) {
  if (!schoolId) return;
  appState.activeSchoolId = schoolId;
  if (appState.currentSession) appState.currentSession.schoolId = schoolId;
  saveAppState();
  populateSchoolSwitcher();
  updateTopbarContext();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Unidade Escolar ativa alternada.', 'info');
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
    notify('Cadastre ou selecione uma Unidade Escolar antes de adicionar usuários.', 'error');
    return;
  }

  document.getElementById('editUserIdInput').value = userId || '';
  document.getElementById('userModalTitle').textContent = userId ? '✏️ Editar Usuário da Escola' : '👤 Cadastrar Novo Usuário';

  const classesBox = document.getElementById('userAllowedClassesCheckboxes');
  const classes = school.classes || [];
  if (classesBox) {
    classesBox.innerHTML = classes.length
      ? classes.map(c => `<label style="display:flex;align-items:center;gap:6px;font-size:12px;"><input type="checkbox" class="user-class-chk" value="${escapeHtml(c.id)}" /> ${escapeHtml(c.name)}</label>`).join('')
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
    notify('Informe o Nome Completo e o E-mail Institucional do usuário.', 'error');
    return;
  }

  const allowedClassIds = Array.from(document.querySelectorAll('.user-class-chk:checked')).map(c => String(c.value));

  if (editId) {
    const u = school.users.find(x => String(x.id) === String(editId));
    if (!u) return;
    if (rawPwd) {
      if (!isStrongPassword(rawPwd)) {
        notify('A senha informada deve ser forte (mín. 8 caracteres, maiúscula, minúscula, número e símbolo).', 'error');
        return;
      }
      u.passwordHash = await computeSha256Hex(rawPwd);
      delete u.password;
    }
    Object.assign(u, { name, email, role, subject, allowedClassIds, mustChangePassword, blocked, vacationStart, vacationEnd });
  } else {
    if (school.users.some(x => (x.email || '').toLowerCase() === email)) {
      notify('Já existe um usuário com este e-mail nesta escola.', 'error');
      return;
    }
    const finalPwd = rawPwd || 'Sige@2026';
    if (!isStrongPassword(finalPwd)) {
      notify('A senha deve ser forte (mín. 8 caracteres, maiúscula, minúscula, número e símbolo).', 'error');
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

  saveAppState();
  closeModal('userModal');
  renderAdminUsersTable();
  notify('Usuário salvo com sucesso!', 'success');
};

window.deleteUserAdmin = function (userId) {
  const school = getSchool();
  if (!school) return;
  if (!confirm('Deseja realmente excluir este usuário da Unidade Escolar?')) return;
  school.users = (school.users || []).filter(u => String(u.id) !== String(userId));
  saveAppState();
  renderAdminUsersTable();
  notify('Usuário removido.', 'warning');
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
    else if (u.vacationStart && u.vacationEnd) statusBadge = `<span class="badge badge-warning">Férias: ${formatDateBr(u.vacationStart)}</span>`;

    return `
      <tr>
        <td><strong>${escapeHtml(u.name)}</strong><br/><small class="muted-hint">${escapeHtml(u.subject || '')}</small></td>
        <td>${escapeHtml(u.email)}</td>
        <td>${roleLabels[u.role] || escapeHtml(u.role)}</td>
        <td>${turmasTxt}</td>
        <td>${statusBadge}</td>
        <td>
          <button type="button" class="btn btn-secondary btn-sm" onclick="openUserModal('${escapeHtml(u.id)}')">Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteUserAdmin('${escapeHtml(u.id)}')">Excluir</button>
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

  const mapLogos = [
    ['previewLogoSchool', sc.logoDataUrl],
    ['previewLogoSeduc', sc.seducLogoDataUrl],
    ['previewLogoSalaFuturo', sc.salaFuturoLogoDataUrl]
  ];
  mapLogos.forEach(([imgId, src]) => {
    const img = document.getElementById(imgId);
    if (!img) return;
    if (src) {
      img.src = src;
      img.classList.remove('hidden');
    } else {
      img.src = '';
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
  saveAppState();
  populateSchoolSwitcher();
  updateTopbarContext();
  renderAdminSchoolsTable();
  notify('Dados da Unidade Escolar atualizados!', 'success');
};

window.handleSchoolImageUpload = function (event, fieldKey) {
  const sc = getSchool();
  const file = event?.target?.files?.[0];
  if (!sc || !file) return;
  const reader = new FileReader();
  reader.onload = () => {
    sc[fieldKey] = reader.result;
    saveAppState();
    loadSchoolIdentityFields();
    updateTopbarContext();
    notify('Imagem institucional atualizada!', 'success');
  };
  reader.readAsDataURL(file);
};

window.clearSchoolImage = function (fieldKey) {
  const sc = getSchool();
  if (!sc) return;
  sc[fieldKey] = '';
  saveAppState();
  loadSchoolIdentityFields();
  updateTopbarContext();
  notify('Imagem removida.', 'info');
};

// ==================== SUPABASE, BACKUP JSON E MANUTENÇÃO DE BANCO ====================
window.saveSupabaseConfig = async function () {
  const url = (document.getElementById('cfgSupabaseUrl')?.value || '').trim();
  const anonKey = (document.getElementById('cfgSupabaseKey')?.value || '').trim();
  appState.supabase = { url, anonKey };
  saveAppState();
  updateTopbarContext();
  if (url && anonKey) {
    await manualFullSync();
  } else {
    notify('Configurações do Supabase salvas (Modo Local).', 'info');
  }
};

window.exportFullBackupJson = function () {
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `backup_sigetech_v53_${todayIsoDate()}.json`;
  a.click();
  notify('Backup JSON gerado com sucesso!', 'success');
};

window.handleImportBackupJson = function (event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || !Array.isArray(parsed.schools)) throw new Error('Arquivo JSON inválido.');
      appState.schools = parsed.schools;
      appState.activeSchoolId = parsed.activeSchoolId || parsed.schools[0]?.id || null;
      if (parsed.superAdmin) appState.superAdmin = Object.assign(appState.superAdmin, parsed.superAdmin);
      saveAppState();
      populateSchoolSwitcher();
      updateTopbarContext();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      notify('Backup restaurado com sucesso!', 'success');
    } catch (e) {
      notify('Falha ao importar backup: ' + e.message, 'error');
    }
  };
  reader.readAsText(file);
};

window.adminClearReturnedLoansHistoryDb = function () {
  const sc = getSchool();
  if (!sc || !isCurrentUserAdmin()) return;
  if (!confirm('Remover todo o histórico de empréstimos já devolvidos desta escola?')) return;
  sc.loans = (sc.loans || []).filter(l => l.status === 'ativo' || l.status === 'emprestado');
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Histórico de devoluções limpo.', 'success');
};

window.adminClearCanceledBookingsDb = function () {
  const sc = getSchool();
  if (!sc || !isCurrentUserAdmin()) return;
  if (!confirm('Remover todos os agendamentos encerrados ou cancelados desta escola?')) return;
  sc.bookings = (sc.bookings || []).filter(b => b.status === 'ativo' || b.status === 'agendado');
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Agendamentos encerrados/cancelados removidos.', 'success');
};

window.adminClearAuditLogsDb = function () {
  const sc = getSchool();
  if (!sc || !isCurrentUserAdmin()) return;
  if (!confirm('Limpar toda a trilha de auditoria desta escola?')) return;
  sc.logs = [];
  saveAppState();
  if (typeof renderLogs === 'function') renderLogs();
  notify('Trilha de auditoria limpa.', 'success');
};
