const SESSION_STORAGE_KEY = 'SIGE_TECH_SESSION_V20';
const PUBLIC_ROLES = new Set(['professor', 'proati', 'gestao']);
const ADMIN_ROLES = new Set(['super_admin', 'master', 'admin', 'diretor', 'vice', 'coordenador']);

let pendingFirstAccessUser = null;
let pendingFirstAccessSchoolId = '';
let pendingFirstAccessSuperAdmin = false;
let pendingDeleteSchoolId = '';

function isSuperAdmin() {
  return String(appState.currentUser?.role || '').toLowerCase() === 'super_admin';
}

function isSchoolMaster() {
  const role = String(appState.currentUser?.role || '').toLowerCase();
  return role === 'master' || role === 'super_admin';
}

function isCurrentUserAdmin() {
  if (!appState.currentUser) return false;
  const role = String(appState.currentUser.role || '').toLowerCase();
  return ADMIN_ROLES.has(role);
}

function canCurrentUserManageClasses() {
  return isCurrentUserAdmin();
}

function getEffectiveAllowedClassIds() {
  const s = getSchool();
  if (!appState.currentUser || !s) return [];
  if (isCurrentUserAdmin()) {
    return (s.classes || []).map(c => c.id);
  }
  const dbUser = (s.users || []).find(u =>
    u.id === appState.currentUser.id ||
    String(u.email || '').toLowerCase() === String(appState.currentUser.email || '').toLowerCase()
  );
  if (dbUser && ADMIN_ROLES.has(String(dbUser.role || '').toLowerCase())) {
    return (s.classes || []).map(c => c.id);
  }
  const rawIds = dbUser && Array.isArray(dbUser.allowedClassIds)
    ? dbUser.allowedClassIds
    : (Array.isArray(appState.currentUser.allowedClassIds) ? appState.currentUser.allowedClassIds : []);
  const validIds = new Set((s.classes || []).map(c => c.id));
  return rawIds.filter(id => validIds.has(id));
}

function getAllowedClassesForCurrentUser() {
  const s = getSchool();
  if (!s || !s.id) return [];
  if (!appState.currentUser) return [];
  if (isCurrentUserAdmin()) return s.classes || [];
  const allowedSet = new Set(getEffectiveAllowedClassIds());
  return (s.classes || []).filter(c => allowedSet.has(c.id));
}

function canAccessClass(classId) {
  if (!classId || !appState.currentUser) return false;
  if (isCurrentUserAdmin()) return true;
  return getEffectiveAllowedClassIds().includes(classId);
}

function showAuthFeedback(msg, isSuccess = false) {
  const box = document.getElementById('authFeedbackBox');
  if (!box) return;
  box.textContent = msg;
  box.classList.remove('hidden');
  box.style.background = isSuccess ? '#ecfdf5' : '#fef2f2';
  box.style.color = isSuccess ? '#065f46' : '#991b1b';
  box.style.borderColor = isSuccess ? '#a7f3d0' : '#fecaca';
}

function hideAuthFeedback() {
  const box = document.getElementById('authFeedbackBox');
  if (box) box.classList.add('hidden');
}

function saveSession(userObj) {
  appState.currentUser = userObj;
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(userObj));
  } catch (e) {}
}

function clearSession() {
  appState.currentUser = null;
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (e) {}
}

function restoreSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return false;
    const user = JSON.parse(raw);
    if (!user) return false;

    if (String(user.role || '').toLowerCase() === 'super_admin') {
      const sa = appState.superAdmin || createDefaultSuperAdmin();
      appState.currentUser = {
        id: sa.id,
        schoolId: appState.activeSchoolId || '',
        name: sa.name || 'Administrador Geral',
        email: sa.username || DEFAULT_SUPER_ADMIN_USER,
        role: 'super_admin',
        subject: 'Administração Central do Sistema',
        allowedClassIds: []
      };
      return true;
    }

    if (!user.schoolId) return false;
    const school = appState.schools.find(s => s.id === user.schoolId);
    if (!school) return false;
    const dbUser = (school.users || []).find(u =>
      u.id === user.id || String(u.email || '').toLowerCase() === String(user.email || '').toLowerCase()
    );
    if (!dbUser || dbUser.blocked) return false;
    appState.activeSchoolId = school.id;
    appState.currentUser = {
      id: dbUser.id,
      schoolId: school.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      subject: dbUser.subject || '',
      allowedClassIds: Array.isArray(dbUser.allowedClassIds) ? dbUser.allowedClassIds : []
    };
    return true;
  } catch (e) {
    return false;
  }
}

function renderLoginSchoolOptions() {
  const sel = document.getElementById('loginSchoolSelect');
  const noSchoolBanner = document.getElementById('loginNoSchoolBanner');
  if (!sel) return;
  const schools = (appState.schools || []).filter(s => s && !isFictitiousSchool(s));

  if (!schools.length) {
    sel.innerHTML = `<option value="${SYSTEM_ADMIN_SCHOOL_ID}">⚙️ Acesso Inicial — Administrador Geral (admin)</option>`;
    sel.value = SYSTEM_ADMIN_SCHOOL_ID;
    if (noSchoolBanner) noSchoolBanner.classList.remove('hidden');
    onLoginSchoolChange();
    return;
  }

  if (noSchoolBanner) noSchoolBanner.classList.add('hidden');
  sel.innerHTML =
    schools.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (CIE: ${escapeHtml(s.cie || '-')})</option>`).join('') +
    `<option value="${SYSTEM_ADMIN_SCHOOL_ID}">⚙️ Administração Geral do Sistema (Super Admin)</option>`;

  if (appState.activeSchoolId && schools.some(s => s.id === appState.activeSchoolId)) {
    sel.value = appState.activeSchoolId;
  } else {
    sel.value = schools[0].id;
  }
  onLoginSchoolChange();
}

function onLoginSchoolChange() {
  const sel = document.getElementById('loginSchoolSelect');
  const badge = document.getElementById('loginSchoolBadge');
  const hint = document.getElementById('loginSuperAdminHint');
  if (!sel) return;

  if (sel.value === SYSTEM_ADMIN_SCHOOL_ID) {
    if (badge) badge.textContent = 'Administração Central do Sistema • Usuário padrão: admin';
    if (hint) hint.classList.remove('hidden');
    return;
  }

  if (hint) hint.classList.add('hidden');
  const school = (appState.schools || []).find(s => s.id === sel.value);
  if (school && badge) {
    badge.textContent = `CIE: ${school.cie || '-'} • ${school.de || 'Rede Escolar'}`;
  }
}

function switchAuthTab(tabName) {
  hideAuthFeedback();
  const isLogin = tabName === 'login';
  document.getElementById('tabAuthLogin')?.classList.toggle('active', isLogin);
  document.getElementById('tabAuthRegister')?.classList.toggle('active', !isLogin);
  document.getElementById('loginForm')?.classList.toggle('hidden', !isLogin);
  document.getElementById('registerForm')?.classList.toggle('hidden', isLogin);
}

function renderRoleSpecificLoginScreen() {
  const loginOverlay = document.getElementById('loginScreen');
  const appWrapper = document.getElementById('appWrapper');
  if (!loginOverlay || !appWrapper) return;
  loginOverlay.classList.remove('hidden');
  appWrapper.classList.add('hidden');
  renderLoginSchoolOptions();
  switchAuthTab('login');
}

function renderAuthenticatedWorkspace() {
  const loginOverlay = document.getElementById('loginScreen');
  const appWrapper = document.getElementById('appWrapper');
  if (!appState.currentUser) {
    renderRoleSpecificLoginScreen();
    return;
  }
  if (loginOverlay) loginOverlay.classList.add('hidden');
  if (appWrapper) appWrapper.classList.remove('hidden');

  const superAdm = isSuperAdmin();
  const masterAdm = isSchoolMaster();
  const isAdmin = isCurrentUserAdmin();

  const adminNavBtn = document.getElementById('navBtnAdmin');
  if (adminNavBtn) {
    adminNavBtn.classList.toggle('hidden', !isAdmin);
  }

  const superAdminMgmtSection = document.getElementById('superAdminSchoolsSection');
  if (superAdminMgmtSection) {
    superAdminMgmtSection.classList.toggle('hidden', !superAdm);
  }

  const masterOnlyBanner = document.getElementById('masterOnlySchoolsNotice');
  if (masterOnlyBanner) {
    masterOnlyBanner.classList.toggle('hidden', superAdm || !masterAdm);
  }

  const newSchoolBtn = document.getElementById('btnOpenNewSchoolModal');
  if (newSchoolBtn) {
    newSchoolBtn.classList.toggle('hidden', !superAdm);
  }

  const userNameEl = document.getElementById('currentUserName');
  const userRoleEl = document.getElementById('currentUserRoleLabel');
  if (userNameEl) userNameEl.textContent = appState.currentUser.name || appState.currentUser.email;
  if (userRoleEl) {
    const roleMap = {
      super_admin: 'Administrador Geral (Super Admin)',
      master: 'Usuário Master da Escola',
      admin: 'Gestor / Master',
      diretor: 'Diretor(a) de Escola',
      vice: 'Vice-Diretor(a)',
      coordenador: 'Coordenador(a) Pedagógico(a)',
      professor: 'Professor(a)',
      proati: 'PROATI / Tecnologia',
      gestao: 'Apoio Escolar'
    };
    const r = String(appState.currentUser.role || '').toLowerCase();
    userRoleEl.textContent = roleMap[r] || appState.currentUser.role;
  }

  renderSchoolSelector();
  applyRoleAccessRestrictions();
  refreshAllTablesAndViews();

  const validSchools = (appState.schools || []).filter(s => s && !isFictitiousSchool(s));
  if (superAdm && !validSchools.length) {
    switchView('admin');
  }
}

function applyRoleAccessRestrictions() {
  const isAdmin = isCurrentUserAdmin();
  document.querySelectorAll('.admin-only-control').forEach(el => {
    el.classList.toggle('hidden', !isAdmin);
  });
  const restrictBanner = document.getElementById('teacherClassRestrictionBanner');
  if (restrictBanner) {
    restrictBanner.classList.toggle('hidden', isAdmin);
  }
}

function renderSchoolSelector() {
  const s = getSchool();
  const sel = document.getElementById('schoolSelector');
  const validSchools = (appState.schools || []).filter(x => x && !isFictitiousSchool(x));

  if (sel) {
    if (!validSchools.length) {
      sel.innerHTML = '<option value="">Nenhuma escola cadastrada (Cadastre na aba Administração)</option>';
    } else {
      sel.innerHTML = validSchools
        .map(sc => `<option value="${escapeHtml(sc.id)}" ${sc.id === s.id ? 'selected' : ''}>${escapeHtml(sc.name)} (CIE: ${escapeHtml(sc.cie || '-')})</option>`)
        .join('');
    }
    sel.disabled = !isSuperAdmin();
  }

  const hdrName = document.getElementById('headerSchoolName');
  const hdrMeta = document.getElementById('headerSchoolMeta');
  if (hdrName) hdrName.textContent = s.name;
  if (hdrMeta) {
    const cityPart = s.city ? ` • ${s.city}` : '';
    hdrMeta.textContent = s.id
      ? `CIE: ${s.cie || '-'} • ${s.de || 'Diretoria de Ensino'}${cityPart}`
      : 'Acesse Administração → Unidades Escolares para cadastrar a primeira escola';
  }

  const logoImg = document.getElementById('headerSchoolLogo');
  const logoPlaceholder = document.getElementById('headerSchoolLogoPlaceholder');
  if (logoImg && logoPlaceholder) {
    if (s.logoDataUrl) {
      logoImg.src = s.logoDataUrl;
      logoImg.classList.remove('hidden');
      logoPlaceholder.classList.add('hidden');
    } else {
      logoImg.src = '';
      logoImg.classList.add('hidden');
      logoPlaceholder.classList.remove('hidden');
    }
  }
}

async function handleSchoolSwitch(newSchoolId) {
  if (!isSuperAdmin()) {
    notify('Apenas o Administrador Geral (admin) pode alternar entre unidades escolares.', 'warning');
    renderSchoolSelector();
    return;
  }
  const target = (appState.schools || []).find(s => s.id === newSchoolId && !isFictitiousSchool(s));
  if (!target) return;
  appState.activeSchoolId = target.id;
  if (appState.currentUser) {
    appState.currentUser.schoolId = target.id;
    saveSession(appState.currentUser);
  }
  saveStateLocalOnly();
  if (hasSupabase()) {
    await syncFromSupabase(false);
  }
  renderSchoolSelector();
  refreshAllTablesAndViews();
  notify(`Unidade Escolar ativa: ${target.name}`, 'info');
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  hideAuthFeedback();

  const schoolId = document.getElementById('loginSchoolSelect')?.value;
  const emailRaw = (document.getElementById('loginEmail')?.value || '').trim();
  const email = emailRaw.toLowerCase();
  const pwd = (document.getElementById('loginPassword')?.value || '').trim();

  if (!email || !pwd) {
    showAuthFeedback('Informe o usuário/e-mail e a senha de acesso.');
    return;
  }

  const sa = appState.superAdmin || createDefaultSuperAdmin();
  const isSuperAdminAttempt =
    schoolId === SYSTEM_ADMIN_SCHOOL_ID ||
    email === String(sa.username || DEFAULT_SUPER_ADMIN_USER).toLowerCase() ||
    email === String(sa.email || DEFAULT_SUPER_ADMIN_EMAIL).toLowerCase();

  if (isSuperAdminAttempt) {
    if (hasSupabase()) {
      await syncSuperAdminFromSupabase();
    }
    const currentSa = appState.superAdmin || createDefaultSuperAdmin();
    const validUser =
      email === String(currentSa.username || DEFAULT_SUPER_ADMIN_USER).toLowerCase() ||
      email === String(currentSa.email || DEFAULT_SUPER_ADMIN_EMAIL).toLowerCase();

    if (!validUser || pwd !== String(currentSa.password || DEFAULT_SUPER_ADMIN_PWD)) {
      showAuthFeedback('Credenciais inválidas para o Administrador Geral (admin).');
      return;
    }

    if (currentSa.mustChangePassword) {
      pendingFirstAccessSuperAdmin = true;
      pendingFirstAccessUser = null;
      pendingFirstAccessSchoolId = '';
      document.getElementById('firstAccessNewPwd').value = '';
      document.getElementById('firstAccessConfirmPwd').value = '';
      const titleEl = document.getElementById('firstAccessModalTitle');
      if (titleEl) titleEl.textContent = '🔐 Alteração Obrigatória da Senha do Administrador Geral (admin)';
      document.getElementById('firstAccessModal')?.classList.remove('hidden');
      return;
    }

    const firstValidSchool = (appState.schools || []).find(s => s && !isFictitiousSchool(s));
    appState.activeSchoolId = firstValidSchool ? firstValidSchool.id : '';
    saveSession({
      id: currentSa.id,
      schoolId: appState.activeSchoolId,
      name: currentSa.name || 'Administrador Geral',
      email: currentSa.username || DEFAULT_SUPER_ADMIN_USER,
      role: 'super_admin',
      subject: 'Administração Central do Sistema',
      allowedClassIds: []
    });
    saveStateLocalOnly();
    if (hasSupabase() && appState.activeSchoolId) {
      await syncFromSupabase(false);
    }
    renderAuthenticatedWorkspace();
    notify(`Bem-vindo(a), ${currentSa.name || 'Administrador Geral'}!`, 'success');
    return;
  }

  const school = (appState.schools || []).find(s => s.id === schoolId && !isFictitiousSchool(s));
  if (!school) {
    showAuthFeedback('Nenhuma Unidade Escolar selecionada. Entre como Administrador Geral (admin) para cadastrar a escola.');
    return;
  }

  if (hasSupabase()) {
    await syncSchoolUsersFromSupabase(school.id);
  }

  const user = (school.users || []).find(u => String(u.email || '').trim().toLowerCase() === email);
  if (!user) {
    showAuthFeedback('E-mail não cadastrado nesta Unidade Escolar. Use a aba "Primeiro Acesso / Cadastro".');
    return;
  }
  if (user.blocked) {
    showAuthFeedback('Este usuário está bloqueado pela Gestão Escolar.');
    return;
  }

  const expectedPwd = String(user.password || '').trim();
  const isFirstAccessBlank = !expectedPwd && pwd === '123456';
  if (expectedPwd && pwd !== expectedPwd) {
    showAuthFeedback('Senha incorreta. Tente novamente.');
    return;
  }
  if (!expectedPwd && !isFirstAccessBlank) {
    showAuthFeedback('No primeiro acesso sem senha definida, utilize a senha temporária 123456.');
    return;
  }

  if (user.mustChangePassword || isFirstAccessBlank) {
    pendingFirstAccessSuperAdmin = false;
    pendingFirstAccessUser = user;
    pendingFirstAccessSchoolId = school.id;
    document.getElementById('firstAccessNewPwd').value = '';
    document.getElementById('firstAccessConfirmPwd').value = '';
    const titleEl = document.getElementById('firstAccessModalTitle');
    if (titleEl) titleEl.textContent = '🔐 Defina sua Nova Senha Pessoal';
    document.getElementById('firstAccessModal')?.classList.remove('hidden');
    return;
  }

  completeUserLogin(school, user);
}

async function completeUserLogin(school, user) {
  appState.activeSchoolId = school.id;
  saveSession({
    id: user.id,
    schoolId: school.id,
    name: user.name,
    email: user.email,
    role: user.role,
    subject: user.subject || '',
    allowedClassIds: Array.isArray(user.allowedClassIds) ? user.allowedClassIds : []
  });
  saveStateLocalOnly();
  if (hasSupabase()) {
    await syncFromSupabase(false);
  }
  appendAuditLog('LOGIN', '-', user.name, school.name, `Acesso autenticado (${user.role})`);
  renderAuthenticatedWorkspace();
  notify(`Bem-vindo(a), ${user.name}!`, 'success');
}

async function saveFirstAccessPassword() {
  const newPwd = (document.getElementById('firstAccessNewPwd')?.value || '').trim();
  const confPwd = (document.getElementById('firstAccessConfirmPwd')?.value || '').trim();

  if (newPwd.length < 6) {
    notify('A nova senha deve ter no mínimo 6 caracteres.', 'error');
    return;
  }
  if (newPwd !== confPwd) {
    notify('As senhas digitadas não conferem.', 'error');
    return;
  }

  if (pendingFirstAccessSuperAdmin) {
    if (newPwd === DEFAULT_SUPER_ADMIN_PWD) {
      notify('Escolha uma senha diferente da senha inicial padrão.', 'warning');
      return;
    }
    const sa = appState.superAdmin || createDefaultSuperAdmin();
    sa.password = newPwd;
    sa.mustChangePassword = false;
    appState.superAdmin = sa;
    pendingFirstAccessSuperAdmin = false;
    saveStateLocalOnly();
    if (hasSupabase()) {
      await syncSuperAdminToSupabase();
    }
    closeModal('firstAccessModal');
    const firstValidSchool = (appState.schools || []).find(s => s && !isFictitiousSchool(s));
    appState.activeSchoolId = firstValidSchool ? firstValidSchool.id : '';
    saveSession({
      id: sa.id,
      schoolId: appState.activeSchoolId,
      name: sa.name || 'Administrador Geral',
      email: sa.username || DEFAULT_SUPER_ADMIN_USER,
      role: 'super_admin',
      subject: 'Administração Central do Sistema',
      allowedClassIds: []
    });
    renderAuthenticatedWorkspace();
    notify('Senha do Administrador Geral atualizada com sucesso!', 'success');
    return;
  }

  if (!pendingFirstAccessUser) return;
  if (newPwd === '123456') {
    notify('Escolha uma senha pessoal diferente de 123456.', 'warning');
    return;
  }

  const school = (appState.schools || []).find(s => s.id === pendingFirstAccessSchoolId);
  if (!school) return;

  pendingFirstAccessUser.password = newPwd;
  pendingFirstAccessUser.mustChangePassword = false;
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: pendingFirstAccessUser.id,
      school_id: school.id,
      name: pendingFirstAccessUser.name,
      email: pendingFirstAccessUser.email,
      role: pendingFirstAccessUser.role,
      password_hash: newPwd,
      must_change_password: false,
      blocked: !!pendingFirstAccessUser.blocked,
      allowed_class_ids: serializeUserAllowedClasses(pendingFirstAccessUser)
    }]);
  }

  closeModal('firstAccessModal');
  const loggedUser = pendingFirstAccessUser;
  pendingFirstAccessUser = null;
  await completeUserLogin(school, loggedUser);
}

async function handlePublicRegisterSubmit(event) {
  event.preventDefault();
  hideAuthFeedback();

  const schoolId = document.getElementById('loginSchoolSelect')?.value;
  if (!schoolId || schoolId === SYSTEM_ADMIN_SCHOOL_ID) {
    showAuthFeedback('Selecione uma Unidade Escolar válida no topo antes de criar um cadastro.');
    return;
  }

  const school = (appState.schools || []).find(s => s.id === schoolId && !isFictitiousSchool(s));
  if (!school) {
    showAuthFeedback('Selecione uma Unidade Escolar válida.');
    return;
  }

  const name = (document.getElementById('regName')?.value || '').trim();
  const email = (document.getElementById('regEmail')?.value || '').trim().toLowerCase();
  const subject = (document.getElementById('regSubject')?.value || '').trim();
  const roleRaw = (document.getElementById('regRole')?.value || 'professor').trim().toLowerCase();
  const role = PUBLIC_ROLES.has(roleRaw) ? roleRaw : 'professor';
  const pwd = (document.getElementById('regPassword')?.value || '').trim();

  if (!name || !email || pwd.length < 4) {
    showAuthFeedback('Preencha nome completo, e-mail válido e senha com no mínimo 4 caracteres.');
    return;
  }

  if (hasSupabase()) {
    await syncSchoolUsersFromSupabase(school.id);
  }

  const exists = (school.users || []).some(u => String(u.email || '').trim().toLowerCase() === email);
  if (exists) {
    showAuthFeedback('Este e-mail já possui cadastro nesta escola. Faça login ou aguarde liberação do Master.');
    return;
  }

  const newUser = {
    id: 'usr_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    email,
    subject,
    role,
    password: pwd,
    mustChangePassword: false,
    blocked: false,
    allowedClassIds: []
  };

  school.users.push(newUser);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: newUser.id,
      school_id: school.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      password_hash: newUser.password,
      must_change_password: false,
      blocked: false,
      allowed_class_ids: serializeUserAllowedClasses(newUser)
    }]);
  }

  showAuthFeedback('Cadastro criado! Solicite ao Usuário Master da escola o vínculo de suas turmas para liberar o uso.', true);
  document.getElementById('registerForm')?.reset();
  setTimeout(() => {
    switchAuthTab('login');
    const loginEmailEl = document.getElementById('loginEmail');
    if (loginEmailEl) loginEmailEl.value = email;
  }, 1600);
}

function handleLogout() {
  if (appState.currentUser && getSchool().id) {
    appendAuditLog('LOGOUT', '-', appState.currentUser.name, getSchool().name, 'Encerramento de sessão');
  }
  clearSession();
  renderRoleSpecificLoginScreen();
  notify('Sessão encerrada com segurança.', 'info');
}

function openNewSchoolModal(editSchoolId = '') {
  if (!isSuperAdmin()) {
    notify('Somente o Administrador Geral (admin) pode cadastrar ou editar Unidades Escolares.', 'error');
    return;
  }
  const modal = document.getElementById('newSchoolModal');
  const titleEl = document.getElementById('newSchoolModalTitle');
  const editIdInput = document.getElementById('editSchoolIdInput');
  const masterSection = document.getElementById('newSchoolMasterSection');

  const nameEl = document.getElementById('newSchoolName');
  const cieEl = document.getElementById('newSchoolCie');
  const deEl = document.getElementById('newSchoolDe');
  const cityEl = document.getElementById('newSchoolCity');
  const addrEl = document.getElementById('newSchoolAddress');
  const phoneEl = document.getElementById('newSchoolPhone');
  const emailEl = document.getElementById('newSchoolEmail');
  const masterNameEl = document.getElementById('newSchoolMasterName');
  const masterEmailEl = document.getElementById('newSchoolMasterEmail');
  const masterPwdEl = document.getElementById('newSchoolMasterPwd');

  if (editSchoolId) {
    const existing = (appState.schools || []).find(s => s.id === editSchoolId);
    if (!existing) return;
    if (titleEl) titleEl.textContent = '✏️ Editar Unidade Escolar';
    if (editIdInput) editIdInput.value = existing.id;
    if (nameEl) nameEl.value = existing.name || '';
    if (cieEl) cieEl.value = existing.cie || '';
    if (deEl) deEl.value = existing.de || '';
    if (cityEl) cityEl.value = existing.city || '';
    if (addrEl) addrEl.value = existing.address || '';
    if (phoneEl) phoneEl.value = existing.phone || '';
    if (emailEl) emailEl.value = existing.schoolEmail || '';
    if (masterSection) masterSection.classList.add('hidden');
  } else {
    if (titleEl) titleEl.textContent = '🏫 Cadastrar Nova Unidade Escolar';
    if (editIdInput) editIdInput.value = '';
    if (nameEl) nameEl.value = '';
    if (cieEl) cieEl.value = '';
    if (deEl) deEl.value = '';
    if (cityEl) cityEl.value = '';
    if (addrEl) addrEl.value = '';
    if (phoneEl) phoneEl.value = '';
    if (emailEl) emailEl.value = '';
    if (masterNameEl) masterNameEl.value = '';
    if (masterEmailEl) masterEmailEl.value = '';
    if (masterPwdEl) masterPwdEl.value = '';
    if (masterSection) masterSection.classList.remove('hidden');
  }

  if (modal) modal.classList.remove('hidden');
}

async function saveNewSchool() {
  if (!isSuperAdmin()) {
    notify('Apenas o Administrador Geral (admin) pode cadastrar Unidades Escolares.', 'error');
    return;
  }

  const editId = (document.getElementById('editSchoolIdInput')?.value || '').trim();
  const name = (document.getElementById('newSchoolName')?.value || '').trim();
  const cie = (document.getElementById('newSchoolCie')?.value || '').trim();
  const de = (document.getElementById('newSchoolDe')?.value || '').trim();
  const city = (document.getElementById('newSchoolCity')?.value || '').trim();
  const address = (document.getElementById('newSchoolAddress')?.value || '').trim();
  const phone = (document.getElementById('newSchoolPhone')?.value || '').trim();
  const schoolEmail = (document.getElementById('newSchoolEmail')?.value || '').trim().toLowerCase();

  if (!name || !cie || !de) {
    notify('Preencha Nome da Escola, Código CIE e Diretoria de Ensino.', 'error');
    return;
  }

  const nameKey = normalizeSchoolCompareKey(name);
  const cieKey = normalizeCieCompareKey(cie);
  const duplicate = (appState.schools || []).find(s => {
    if (!s || isFictitiousSchool(s)) return false;
    if (editId && s.id === editId) return false;
    return normalizeCieCompareKey(s.cie) === cieKey || normalizeSchoolCompareKey(s.name) === nameKey;
  });

  if (duplicate) {
    notify(`Já existe uma escola cadastrada com este CIE ou Nome: "${duplicate.name}" (CIE: ${duplicate.cie}).`, 'error');
    return;
  }

  if (editId) {
    const target = (appState.schools || []).find(s => s.id === editId);
    if (!target) return;
    target.name = name;
    target.cie = cie;
    target.de = de;
    target.city = city;
    target.address = address;
    target.phone = phone;
    target.schoolEmail = schoolEmail;

    saveStateLocalOnly();
    if (hasSupabase()) {
      await sbUpsert('schools', [{
        id: target.id,
        name: target.name,
        cie: target.cie,
        de: serializeSchoolDe(target),
        logo_data_url: target.logoDataUrl || ''
      }]);
    }
    closeModal('newSchoolModal');
    renderSchoolSelector();
    refreshAllTablesAndViews();
    notify(`Unidade Escolar "${target.name}" atualizada com sucesso!`, 'success');
    return;
  }

  const masterName = (document.getElementById('newSchoolMasterName')?.value || '').trim();
  const masterEmail = (document.getElementById('newSchoolMasterEmail')?.value || '').trim().toLowerCase();
  const masterPwd = (document.getElementById('newSchoolMasterPwd')?.value || '').trim();

  if (!masterName || !masterEmail || masterPwd.length < 6) {
    notify('Informe Nome, E-mail e Senha Inicial (mín. 6 caracteres) do Usuário Master da escola.', 'error');
    return;
  }

  const newSchoolId = 'sch_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const masterUser = {
    id: 'usr_master_' + Date.now(),
    name: masterName,
    email: masterEmail,
    subject: 'Usuário Master / Gestão Escolar',
    role: 'master',
    password: masterPwd,
    mustChangePassword: true,
    blocked: false,
    allowedClassIds: []
  };

  const newSchool = {
    id: newSchoolId,
    name,
    cie,
    de,
    city,
    address,
    phone,
    schoolEmail,
    logoDataUrl: '',
    seducLogoDataUrl: '',
    salaFuturoLogoDataUrl: '',
    users: [masterUser],
    equipments: [],
    classes: [],
    loans: [],
    logs: []
  };

  appState.schools.push(newSchool);
  appState.activeSchoolId = newSchool.id;
  if (appState.currentUser) {
    appState.currentUser.schoolId = newSchool.id;
    saveSession(appState.currentUser);
  }
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('schools', [{
      id: newSchool.id,
      name: newSchool.name,
      cie: newSchool.cie,
      de: serializeSchoolDe(newSchool),
      logo_data_url: ''
    }]);
    await sbUpsert('users', [{
      id: masterUser.id,
      school_id: newSchool.id,
      name: masterUser.name,
      email: masterUser.email,
      role: 'master',
      password_hash: masterUser.password,
      must_change_password: true,
      blocked: false,
      allowed_class_ids: serializeUserAllowedClasses(masterUser)
    }]);
  }

  closeModal('newSchoolModal');
  renderSchoolSelector();
  refreshAllTablesAndViews();
  notify(`Unidade Escolar "${newSchool.name}" e Usuário Master "${masterUser.name}" cadastrados!`, 'success');
}

function openDeleteSchoolModal(schoolId) {
  if (!isSuperAdmin()) {
    notify('Somente o Administrador Geral (admin) pode excluir Unidades Escolares.', 'error');
    return;
  }
  const target = (appState.schools || []).find(s => s.id === schoolId && !isFictitiousSchool(s));
  if (!target) return;

  pendingDeleteSchoolId = target.id;
  const descEl = document.getElementById('deleteSchoolModalDesc');
  const confirmNameInp = document.getElementById('deleteSchoolConfirmNameInput');
  const adminPwdInp = document.getElementById('deleteSchoolAdminPwdInput');
  const modal = document.getElementById('deleteSchoolConfirmModal');

  if (descEl) {
    descEl.innerHTML = `Você está prestes a <strong>EXCLUIR DEFINITIVAMENTE</strong> a unidade escolar <strong>${escapeHtml(target.name)}</strong> (CIE: <strong>${escapeHtml(target.cie)}</strong>), incluindo todos os seus usuários, turmas, equipamentos, empréstimos e logs.<br/><br/>Para confirmar, digite exatamente o código CIE <strong>${escapeHtml(target.cie)}</strong> abaixo e informe a senha do Administrador Geral (<code>admin</code>):`;
  }
  if (confirmNameInp) confirmNameInp.value = '';
  if (adminPwdInp) adminPwdInp.value = '';
  if (modal) modal.classList.remove('hidden');
}

async function confirmDeleteSchool() {
  if (!isSuperAdmin() || !pendingDeleteSchoolId) {
    notify('Operação não autorizada.', 'error');
    return;
  }
  const target = (appState.schools || []).find(s => s.id === pendingDeleteSchoolId);
  if (!target) {
    closeModal('deleteSchoolConfirmModal');
    return;
  }

  const typedCie = (document.getElementById('deleteSchoolConfirmNameInput')?.value || '').trim();
  const typedAdminPwd = (document.getElementById('deleteSchoolAdminPwdInput')?.value || '').trim();
  const sa = appState.superAdmin || createDefaultSuperAdmin();

  if (typedCie !== String(target.cie || '').trim()) {
    notify(`Digite exatamente o código CIE "${target.cie}" para confirmar a exclusão.`, 'error');
    return;
  }
  if (typedAdminPwd !== String(sa.password || DEFAULT_SUPER_ADMIN_PWD)) {
    notify('Senha do Administrador Geral (admin) incorreta.', 'error');
    return;
  }

  const btn = document.getElementById('confirmDeleteSchoolBtn');
  if (btn) btn.disabled = true;

  try {
    if (hasSupabase()) {
      await deleteSchoolFromAllSupabaseTables(target.id);
    }

    const deletedName = target.name;
    appState.schools = (appState.schools || []).filter(s => s.id !== target.id);
    const nextValid = appState.schools.find(s => s && !isFictitiousSchool(s));
    appState.activeSchoolId = nextValid ? nextValid.id : '';

    if (appState.currentUser) {
      appState.currentUser.schoolId = appState.activeSchoolId;
      saveSession(appState.currentUser);
    }
    saveStateLocalOnly();

    pendingDeleteSchoolId = '';
    closeModal('deleteSchoolConfirmModal');
    renderSchoolSelector();
    refreshAllTablesAndViews();
    notify(`Unidade Escolar "${deletedName}" excluída definitivamente.`, 'success');
  } catch (e) {
    notify(`Erro ao excluir escola no Supabase: ${e.message}`, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function switchActiveSchoolAsSuperAdmin(schoolId) {
  await handleSchoolSwitch(schoolId);
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) el.classList.add('hidden');
}

function switchView(viewName) {
  if (viewName === 'admin' && !isCurrentUserAdmin()) {
    notify('Acesso restrito a Usuários Master / Gestão Escolar.', 'error');
    return;
  }
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });
  refreshAllTablesAndViews();
}

function refreshAllTablesAndViews() {
  if (typeof renderLoanFormOptions === 'function') renderLoanFormOptions();
  if (typeof renderActiveLoans === 'function') renderActiveLoans();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof renderInventory === 'function') renderInventory();
  if (typeof renderClasses === 'function') renderClasses();
  if (typeof renderReports === 'function') renderReports();
  if (typeof renderLogs === 'function') renderLogs();
  if (typeof renderSchoolsAdminTable === 'function') renderSchoolsAdminTable();
  if (typeof renderUsersAdmin === 'function') renderUsersAdmin();
  if (typeof populateSyncFields === 'function') populateSyncFields();
}
