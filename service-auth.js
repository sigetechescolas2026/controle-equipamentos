// service-auth.js — SIGE-Tech v51 (Autenticação, Férias, Professor Eventual e Multi-Escola)
const SESSION_STORAGE_KEY = 'SIGE_TECH_SESSION_V20';
const PUBLIC_ROLES = new Set(['professor', 'professor_eventual', 'gestao']);
const ADMIN_ROLES = new Set(['super_admin', 'master', 'proati', 'admin', 'diretor', 'vice', 'coordenador']);

let pendingFirstAccessUser = null;
let pendingFirstAccessSchoolId = '';
let pendingFirstAccessSuperAdmin = false;
let pendingDeleteSchoolId = '';

function isSuperAdmin() {
  return String(appState.currentUser?.role || '').toLowerCase() === 'super_admin';
}

function isSchoolMaster() {
  const role = String(appState.currentUser?.role || '').toLowerCase();
  return role === 'master' || role === 'proati' || role === 'super_admin';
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
    if (typeof isUserOnScheduledVacation === 'function' && isUserOnScheduledVacation(dbUser)) {
      return false;
    }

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
    if (badge) badge.textContent = 'Administração Central do Sistema • Acesso Restrito';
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
      professor_eventual: 'Professor(a) Eventual',
      proati: '⭐ PROATI / Master Técnico',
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

    const validPwd = await verifyPasswordMatch(pwd, String(currentSa.password || DEFAULT_SUPER_ADMIN_PWD));
    if (!validUser || !validPwd) {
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
  if (typeof isUserOnScheduledVacation === 'function' && isUserOnScheduledVacation(user)) {
    showAuthFeedback(`Acesso temporariamente suspenso: período de férias programadas (${formatDateBr(user.vacationStart)} a ${formatDateBr(user.vacationEnd)}).`);
    return;
  }

  const expectedPwd = String(user.password || '').trim();
  const isFirstAccessBlank = !expectedPwd && pwd === '123456';
  const pwdMatches = expectedPwd ? await verifyPasswordMatch(pwd, expectedPwd) : false;
  if (expectedPwd && !pwdMatches) {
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
    sa.password = await hashPasswordSha256(newPwd);
    sa.mustChangePassword = false;
    if (!sa.recoveryKey) {
      sa.recoveryKey = generateSuperAdminRecoveryKey();
    }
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

  const hashedUserPwd = await hashPasswordSha256(newPwd);
  pendingFirstAccessUser.password = hashedUserPwd;
  pendingFirstAccessUser.mustChangePassword = false;
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: pendingFirstAccessUser.id,
      school_id: school.id,
      name: pendingFirstAccessUser.name,
      email: pendingFirstAccessUser.email,
      role: pendingFirstAccessUser.role,
      password_hash: hashedUserPwd,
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

  const hashedRegPwd = await hashPasswordSha256(pwd);
  const newUser = {
    id: 'usr_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    email,
    subject,
    role,
    password: hashedRegPwd,
    mustChangePassword: false,
    blocked: false,
    vacationStart: '',
    vacationEnd: '',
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
    vacationStart: '',
    vacationEnd: '',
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
    custodies: [],
    bookings: [],
    subjects: [
      'Língua Portuguesa', 'Matemática', 'Ciências / Biologia', 'Física', 'Química',
      'História', 'Geografia', 'Filosofia / Sociologia', 'Língua Inglesa', 'Arte',
      'Educação Física', 'Tecnologia / Robótica', 'Projeto de Vida', 'Itinerário Formativo'
    ],
    scheduleSlots: [],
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
  const validDelPwd = await verifyPasswordMatch(typedAdminPwd, String(sa.password || DEFAULT_SUPER_ADMIN_PWD));
  if (!validDelPwd) {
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
  if (typeof renderSuperAdminSecurityCard === 'function') renderSuperAdminSecurityCard();
  if (typeof renderCustodyView === 'function') renderCustodyView();
  if (typeof renderStudentCardsView === 'function') renderStudentCardsView();
  if (typeof renderLabelsView === 'function') renderLabelsView();
  if (typeof renderBookingsView === 'function') renderBookingsView();
}

// ==================== RECUPERAÇÃO DE SENHA (SUPABASE AUTH + CHAVE OFFLINE) ====================
let pendingSupabaseRecoveryToken = '';

function generateSuperAdminRecoveryKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `SIGE-${block()}-${block()}-${block()}`;
}

function openPasswordResetModal() {
  const selSchool = document.getElementById('loginSchoolSelect')?.value || '';
  const modeSel = document.getElementById('resetTargetMode');
  const emailInp = document.getElementById('resetEmailInput');
  const fbBox = document.getElementById('resetModalFeedback');
  const keyInp = document.getElementById('resetOfflineKeyInput');
  const newPwdInp = document.getElementById('resetOfflineNewPwd');

  if (fbBox) fbBox.classList.add('hidden');
  if (keyInp) keyInp.value = '';
  if (newPwdInp) newPwdInp.value = '';

  if (modeSel) {
    modeSel.value = selSchool === SYSTEM_ADMIN_SCHOOL_ID ? 'super_admin' : 'user';
  }
  if (emailInp) {
    const typedLogin = (document.getElementById('loginEmail')?.value || '').trim();
    if (typedLogin.includes('@')) {
      emailInp.value = typedLogin;
    } else if (selSchool === SYSTEM_ADMIN_SCHOOL_ID) {
      const sa = appState.superAdmin || createDefaultSuperAdmin();
      emailInp.value = sa.email || DEFAULT_SUPER_ADMIN_EMAIL;
    } else {
      emailInp.value = '';
    }
  }
  onResetModeChange();
  document.getElementById('passwordResetModal')?.classList.remove('hidden');
}

function onResetModeChange() {
  const mode = document.getElementById('resetTargetMode')?.value || 'super_admin';
  const offlineBox = document.getElementById('resetOfflineKeySection');
  const emailHint = document.getElementById('resetEmailHint');
  if (offlineBox) {
    offlineBox.classList.toggle('hidden', mode !== 'super_admin');
  }
  if (emailHint) {
    emailHint.textContent = mode === 'super_admin'
      ? 'O link oficial será enviado pelo Supabase Auth exclusivamente para o e-mail institucional cadastrado do Administrador Geral.'
      : 'Informe seu e-mail institucional cadastrado na escola para receber o link de redefinição.';
  }
}

function showResetModalFeedback(msg, isSuccess = false) {
  const box = document.getElementById('resetModalFeedback');
  if (!box) return;
  box.textContent = msg;
  box.classList.remove('hidden');
  box.style.background = isSuccess ? '#ecfdf5' : '#fef2f2';
  box.style.color = isSuccess ? '#065f46' : '#991b1b';
  box.style.borderColor = isSuccess ? '#a7f3d0' : '#fecaca';
}

async function sendPasswordResetEmailSupabase() {
  const mode = document.getElementById('resetTargetMode')?.value || 'super_admin';
  const email = (document.getElementById('resetEmailInput')?.value || '').trim().toLowerCase();
  const btn = document.getElementById('btnSendResetEmail');

  if (!email || !email.includes('@')) {
    showResetModalFeedback('Informe um e-mail institucional válido.');
    return;
  }

  if (!hasSupabase()) {
    showResetModalFeedback('Sem conexão com o Supabase no momento. Use a Chave de Emergência Offline abaixo.');
    return;
  }

  if (mode === 'super_admin') {
    await syncSuperAdminFromSupabase();
    const sa = appState.superAdmin || createDefaultSuperAdmin();
    const registeredSaEmail = String(sa.email || DEFAULT_SUPER_ADMIN_EMAIL).trim().toLowerCase();
    if (email !== registeredSaEmail) {
      showResetModalFeedback('Este e-mail não corresponde ao e-mail institucional vinculado ao Administrador Geral.');
      return;
    }
  } else {
    const schoolId = document.getElementById('loginSchoolSelect')?.value;
    const school = (appState.schools || []).find(s => s.id === schoolId && !isFictitiousSchool(s));
    if (!school) {
      showResetModalFeedback('Selecione sua Unidade Escolar na tela de login antes de solicitar o reset.');
      return;
    }
    await syncSchoolUsersFromSupabase(school.id);
    const found = (school.users || []).find(u => String(u.email || '').trim().toLowerCase() === email);
    if (!found) {
      showResetModalFeedback('E-mail não encontrado no cadastro desta Unidade Escolar.');
      return;
    }
  }

  if (btn) btn.disabled = true;
  try {
    const redirectUrl = window.location.origin + window.location.pathname;
    await sbAuthRequest('recover', 'POST', {
      email,
      redirect_to: redirectUrl
    });
    showResetModalFeedback(
      `✅ Link seguro de redefinição enviado para ${email}! Verifique sua caixa de entrada (e spam) e clique no link para cadastrar a nova senha.`,
      true
    );
  } catch (e) {
    showResetModalFeedback(
      `Não foi possível enviar via Supabase Auth (${e.message}). Verifique se o usuário existe em Authentication → Users no painel do Supabase ou utilize a Chave de Emergência Offline.`
    );
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function applyOfflineRecoveryKeyReset() {
  const keyTyped = (document.getElementById('resetOfflineKeyInput')?.value || '').trim().toUpperCase();
  const newPwd = (document.getElementById('resetOfflineNewPwd')?.value || '').trim();

  if (!keyTyped || newPwd.length < 6) {
    showResetModalFeedback('Informe a Chave de Recuperação e a nova senha (mínimo 6 caracteres).');
    return;
  }

  const sa = appState.superAdmin || createDefaultSuperAdmin();
  const validKey = String(sa.recoveryKey || '').trim().toUpperCase();
  if (!validKey || keyTyped !== validKey) {
    showResetModalFeedback('Chave de Recuperação Offline inválida.');
    return;
  }

  sa.password = await hashPasswordSha256(newPwd);
  sa.mustChangePassword = false;
  sa.recoveryKey = generateSuperAdminRecoveryKey();
  appState.superAdmin = sa;
  saveStateLocalOnly();

  if (hasSupabase()) {
    await syncSuperAdminToSupabase();
  }

  showResetModalFeedback(
    `✅ Senha do Administrador Geral redefinida! Sua NOVA Chave de Emergência é: ${sa.recoveryKey} (anote em local seguro).`,
    true
  );
  notify('Senha do Administrador Geral redefinida com sucesso!', 'success');
}

function checkUrlForSupabaseRecoveryToken() {
  try {
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    const rawParams = hash.startsWith('#') ? hash.slice(1) : (search.startsWith('?') ? search.slice(1) : '');
    if (!rawParams) return false;

    const params = new URLSearchParams(rawParams);
    const type = params.get('type');
    const accessToken = params.get('access_token');

    if (type === 'recovery' && accessToken) {
      pendingSupabaseRecoveryToken = accessToken;
      window.history.replaceState({}, document.title, window.location.pathname);
      document.getElementById('supabaseNewPasswordModal')?.classList.remove('hidden');
      return true;
    }
  } catch (e) {}
  return false;
}

async function confirmSupabaseTokenNewPassword() {
  const newPwd = (document.getElementById('sbTokenNewPwd')?.value || '').trim();
  const confPwd = (document.getElementById('sbTokenConfirmPwd')?.value || '').trim();

  if (newPwd.length < 6) {
    notify('A nova senha deve ter no mínimo 6 caracteres.', 'error');
    return;
  }
  if (newPwd !== confPwd) {
    notify('As senhas digitadas não conferem.', 'error');
    return;
  }
  if (!pendingSupabaseRecoveryToken) {
    notify('Token de recuperação expirado ou inválido.', 'error');
    return;
  }

  try {
    const updated = await sbAuthRequest('user', 'PUT', { password: newPwd }, pendingSupabaseRecoveryToken);
    const recoveredEmail = String(updated?.email || updated?.user?.email || '').trim().toLowerCase();
    const hashed = await hashPasswordSha256(newPwd);

    const sa = appState.superAdmin || createDefaultSuperAdmin();
    if (recoveredEmail && recoveredEmail === String(sa.email || DEFAULT_SUPER_ADMIN_EMAIL).toLowerCase()) {
      sa.password = hashed;
      sa.mustChangePassword = false;
      appState.superAdmin = sa;
      saveStateLocalOnly();
      await syncSuperAdminToSupabase();
    } else if (recoveredEmail) {
      for (const s of (appState.schools || [])) {
        const u = (s.users || []).find(x => String(x.email || '').trim().toLowerCase() === recoveredEmail);
        if (u) {
          u.password = hashed;
          u.mustChangePassword = false;
          saveStateLocalOnly();
          await sbUpsert('users', [{
            id: u.id,
            school_id: s.id,
            name: u.name,
            email: u.email,
            role: u.role,
            password_hash: hashed,
            must_change_password: false,
            blocked: !!u.blocked,
            allowed_class_ids: serializeUserAllowedClasses(u)
          }]);
        }
      }
    }

    pendingSupabaseRecoveryToken = '';
    closeModal('supabaseNewPasswordModal');
    notify('Nova senha salva com sucesso! Faça login com sua nova credencial.', 'success');
  } catch (e) {
    notify(`Erro ao atualizar senha no Supabase: ${e.message}`, 'error');
  }
}

async function saveSuperAdminSecurityConfig() {
  if (!isSuperAdmin()) return;
  const emailInp = document.getElementById('cfgSuperAdminEmail');
  const newEmail = (emailInp?.value || '').trim().toLowerCase();
  if (!newEmail || !newEmail.includes('@')) {
    notify('Informe um e-mail institucional válido para o Administrador Geral.', 'error');
    return;
  }
  const sa = appState.superAdmin || createDefaultSuperAdmin();
  sa.email = newEmail;
  if (!sa.recoveryKey) {
    sa.recoveryKey = generateSuperAdminRecoveryKey();
  }
  appState.superAdmin = sa;
  saveStateLocalOnly();
  if (hasSupabase()) {
    await syncSuperAdminToSupabase();
  }
  renderSuperAdminSecurityCard();
  notify('E-mail institucional do Administrador Geral atualizado!', 'success');
}

async function changeSuperAdminPasswordFromAdmin() {
  if (!isSuperAdmin()) return;
  const newPwd = (document.getElementById('cfgSuperAdminNewPwd')?.value || '').trim();
  const confPwd = (document.getElementById('cfgSuperAdminConfirmPwd')?.value || '').trim();

  if (newPwd.length < 6) {
    notify('A nova senha deve ter no mínimo 6 caracteres.', 'error');
    return;
  }
  if (newPwd === DEFAULT_SUPER_ADMIN_PWD) {
    notify('Escolha uma senha forte diferente da senha padrão.', 'warning');
    return;
  }
  if (newPwd !== confPwd) {
    notify('As senhas digitadas não conferem.', 'error');
    return;
  }

  const sa = appState.superAdmin || createDefaultSuperAdmin();
  sa.password = await hashPasswordSha256(newPwd);
  sa.mustChangePassword = false;
  if (!sa.recoveryKey) sa.recoveryKey = generateSuperAdminRecoveryKey();
  appState.superAdmin = sa;
  saveStateLocalOnly();

  if (hasSupabase()) {
    await syncSuperAdminToSupabase();
  }

  const p1 = document.getElementById('cfgSuperAdminNewPwd');
  const p2 = document.getElementById('cfgSuperAdminConfirmPwd');
  if (p1) p1.value = '';
  if (p2) p2.value = '';
  notify('Senha do Administrador Geral alterada e protegida com sucesso!', 'success');
}

function regenerateSuperAdminRecoveryKey() {
  if (!isSuperAdmin()) return;
  const sa = appState.superAdmin || createDefaultSuperAdmin();
  sa.recoveryKey = generateSuperAdminRecoveryKey();
  appState.superAdmin = sa;
  saveStateLocalOnly();
  renderSuperAdminSecurityCard();
  notify('Nova Chave de Recuperação Offline gerada! Guarde-a em local seguro.', 'success');
}

function renderSuperAdminSecurityCard() {
  const card = document.getElementById('superAdminSecurityCard');
  if (!card) return;
  const superAdm = isSuperAdmin();
  card.classList.toggle('hidden', !superAdm);
  if (!superAdm) return;

  const sa = appState.superAdmin || createDefaultSuperAdmin();
  if (!sa.recoveryKey) {
    sa.recoveryKey = generateSuperAdminRecoveryKey();
    appState.superAdmin = sa;
    saveStateLocalOnly();
  }
  const emailEl = document.getElementById('cfgSuperAdminEmail');
  const keyEl = document.getElementById('cfgSuperAdminRecoveryKey');
  if (emailEl) emailEl.value = sa.email || DEFAULT_SUPER_ADMIN_EMAIL;
  if (keyEl) keyEl.value = sa.recoveryKey;
}
