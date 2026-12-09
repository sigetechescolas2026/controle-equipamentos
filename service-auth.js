// service-auth.js — SIGE-Tech v51 (Autenticação, Permissões, Férias e Sincronização de Views/Atalhos)

let pendingFirstAccessContext = null;

function isSuperAdminUser() {
  return appState?.currentUser?.role === 'super_admin' || appState?.currentUser?.id === 'super_admin';
}

function isCurrentUserSchoolAdmin() {
  if (!appState?.currentUser) return false;
  if (isSuperAdminUser()) return true;
  const r = String(appState.currentUser.role || '').toLowerCase();
  return ['master', 'proati', 'diretor', 'vice', 'coordenador'].includes(r);
}

function getRoleDisplayName(role) {
  const map = {
    super_admin: 'Administrador Geral (Super Admin)',
    master: 'Usuário Master da Escola',
    proati: 'PROATI / Master Técnico',
    diretor: 'Diretor(a) de Escola',
    vice: 'Vice-Diretor(a)',
    coordenador: 'Coordenador(a) Pedagógico(a)',
    professor: 'Professor(a)',
    professor_eventual: 'Professor(a) Eventual',
    gestao: 'Apoio Escolar'
  };
  return map[role] || role || 'Usuário';
}

function validateStrongPassword(pwd) {
  const s = String(pwd || '');
  if (s.length < 8) return { ok: false, msg: 'A senha deve ter no mínimo 8 caracteres.' };
  if (!/[A-Z]/.test(s)) return { ok: false, msg: 'A senha deve conter pelo menos uma letra MAIÚSCULA.' };
  if (!/[a-z]/.test(s)) return { ok: false, msg: 'A senha deve conter pelo menos uma letra minúscula.' };
  if (!/[0-9]/.test(s)) return { ok: false, msg: 'A senha deve conter pelo menos um número (0-9).' };
  if (!/[^A-Za-z0-9]/.test(s)) return { ok: false, msg: 'A senha deve conter pelo menos um símbolo (ex: @, #, $, !, _).' };
  return { ok: true };
}

function isUserOnScheduledVacation(user) {
  if (!user || !user.vacationStart || !user.vacationEnd) return false;
  const today = new Date().toISOString().slice(0, 10);
  return today >= user.vacationStart && today <= user.vacationEnd;
}

function clearAllAuthInputs() {
  const ids = [
    'loginEmail', 'loginPassword',
    'regName', 'regEmail', 'regSubject', 'regPassword',
    'firstAccessNewPwd', 'firstAccessConfirmPwd',
    'resetEmailInput', 'resetOfflineKeyInput', 'resetOfflineNewPwd',
    'sbTokenNewPwd', 'sbTokenConfirmPwd',
    'cfgSuperAdminNewPwd', 'cfgSuperAdminConfirmPwd',
    'userPasswordInput', 'deleteSchoolAdminPwdInput'
  ];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
}

function showAuthFeedback(msg, isSuccess = false) {
  const box = document.getElementById('authFeedbackBox');
  if (!box) return;
  if (!msg) {
    box.classList.add('hidden');
    box.textContent = '';
    return;
  }
  box.textContent = msg;
  box.classList.remove('hidden');
  box.style.background = isSuccess ? '#ecfdf5' : '#fef2f2';
  box.style.color = isSuccess ? '#065f46' : '#991b1b';
  box.style.borderColor = isSuccess ? '#a7f3d0' : '#fecaca';
}

function populateLoginSchoolSelect() {
  const sel = document.getElementById('loginSchoolSelect');
  const noSchoolBanner = document.getElementById('loginNoSchoolBanner');
  if (!sel) return;

  const schools = Array.isArray(appState?.schools) ? appState.schools : [];
  let html = '<option value="super_admin">🛡️ Administração Central (Super Admin)</option>';
  schools.forEach(sc => {
    html += `<option value="${escapeHtml(sc.id)}">🏫 ${escapeHtml(sc.name)} (CIE: ${escapeHtml(sc.cie || '-')})</option>`;
  });
  sel.innerHTML = html;

  if (schools.length === 0) {
    sel.value = 'super_admin';
    if (noSchoolBanner) noSchoolBanner.classList.remove('hidden');
  } else {
    if (noSchoolBanner) noSchoolBanner.classList.add('hidden');
    if (appState.activeSchoolId && schools.some(s => s.id === appState.activeSchoolId)) {
      sel.value = appState.activeSchoolId;
    } else {
      sel.value = schools[0].id;
    }
  }
  onLoginSchoolChange();
}

function onLoginSchoolChange() {
  const sel = document.getElementById('loginSchoolSelect');
  const badge = document.getElementById('loginSchoolBadge');
  const hint = document.getElementById('loginSuperAdminHint');
  const tabReg = document.getElementById('tabAuthRegister');
  if (!sel) return;

  showAuthFeedback('');
  const val = sel.value;
  if (val === 'super_admin') {
    if (badge) badge.textContent = 'ACESSO CENTRAL • ADMINISTRAÇÃO';
    if (hint) hint.classList.remove('hidden');
    if (tabReg) tabReg.classList.add('hidden');
    switchAuthTab('login');
  } else {
    const sc = (appState.schools || []).find(s => s.id === val);
    if (badge) badge.textContent = sc ? `CIE ${sc.cie || '-'} • ${sc.de || 'UNIDADE ESCOLAR'}` : 'UNIDADE ESCOLAR';
    if (hint) hint.classList.add('hidden');
    if (tabReg) tabReg.classList.remove('hidden');
  }
}

function switchAuthTab(tab) {
  const loginForm = document.getElementById('loginForm');
  const regForm = document.getElementById('registerForm');
  const tabL = document.getElementById('tabAuthLogin');
  const tabR = document.getElementById('tabAuthRegister');
  showAuthFeedback('');

  if (tab === 'register') {
    loginForm?.classList.add('hidden');
    regForm?.classList.remove('hidden');
    tabL?.classList.remove('active');
    tabR?.classList.add('active');
  } else {
    regForm?.classList.add('hidden');
    loginForm?.classList.remove('hidden');
    tabR?.classList.remove('active');
    tabL?.classList.add('active');
  }
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  showAuthFeedback('');

  const mode = document.getElementById('loginSchoolSelect')?.value || 'super_admin';
  const emailOrUser = (document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
  const pwd = document.getElementById('loginPassword')?.value || '';

  if (!emailOrUser || !pwd) {
    showAuthFeedback('Informe seu usuário/e-mail e sua senha.');
    return;
  }

  const pwdHash = await sha256Hex(pwd);

  // 1. Login do Super Admin
  if (mode === 'super_admin') {
    const sa = appState.superAdmin || {};
    const validUser = emailOrUser === 'admin' || emailOrUser === String(sa.email || '').toLowerCase();
    const defaultAdminHash = await sha256Hex('admin123');
    const storedHash = sa.passwordHash || defaultAdminHash;

    if (!validUser || pwdHash !== storedHash) {
      showAuthFeedback('Credenciais do Administrador Geral inválidas.');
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
    appendAuditLog('LOGIN_SUPER_ADMIN', '-', appState.currentUser.name, 'Central', 'Acesso ao painel central');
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
  appendAuditLog('LOGIN_ESCOLA', '-', user.name, school.name, `Perfil: ${getRoleDisplayName(user.role)}`);
}

async function saveFirstAccessPassword() {
  const newPwd = document.getElementById('firstAccessNewPwd')?.value || '';
  const confirmPwd = document.getElementById('firstAccessConfirmPwd')?.value || '';

  const check = validateStrongPassword(newPwd);
  if (!check.ok) {
    notify(check.msg, 'error');
    return;
  }
  if (newPwd !== confirmPwd) {
    notify('A confirmação da senha não confere.', 'error');
    return;
  }

  const newHash = await sha256Hex(newPwd);

  if (pendingFirstAccessContext?.type === 'super_admin') {
    appState.superAdmin.passwordHash = newHash;
    appState.superAdmin.mustChangePassword = false;
    saveStateLocalOnly();
    closeModal('firstAccessModal');
    clearAllAuthInputs();
    notify('Senha forte do Administrador Geral salva! Faça login com a nova senha.', 'success');
    return;
  }

  if (pendingFirstAccessContext?.type === 'school_user') {
    const sc = (appState.schools || []).find(s => s.id === pendingFirstAccessContext.schoolId);
    const usr = sc?.users?.find(u => u.id === pendingFirstAccessContext.userId);
    if (usr) {
      usr.passwordHash = newHash;
      usr.mustChangePassword = false;
      saveStateLocalOnly();
      if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
        await sbUpsert('school_users', [{
          id: usr.id,
          school_id: sc.id,
          name: usr.name,
          email: usr.email,
          role: usr.role,
          subject: usr.subject || '',
          password_hash: usr.passwordHash,
          must_change_password: false
        }]);
      }
    }
    closeModal('firstAccessModal');
    clearAllAuthInputs();
    notify('Nova senha definida com sucesso! Entre com sua senha atualizada.', 'success');
  }
}

async function handlePublicRegisterSubmit(event) {
  event.preventDefault();
  showAuthFeedback('');

  const schoolId = document.getElementById('loginSchoolSelect')?.value;
  const school = (appState.schools || []).find(s => s.id === schoolId);
  if (!school) {
    showAuthFeedback('Selecione uma Unidade Escolar válida para se cadastrar.');
    return;
  }

  const name = (document.getElementById('regName')?.value || '').trim();
  const email = (document.getElementById('regEmail')?.value || '').trim().toLowerCase();
  const role = document.getElementById('regRole')?.value || 'professor';
  const subject = (document.getElementById('regSubject')?.value || '').trim();
  const pwd = document.getElementById('regPassword')?.value || '';

  if (!name || !email || !pwd) {
    showAuthFeedback('Preencha todos os campos obrigatórios.');
    return;
  }

  const check = validateStrongPassword(pwd);
  if (!check.ok) {
    showAuthFeedback(check.msg);
    return;
  }

  if (!Array.isArray(school.users)) school.users = [];
  if (school.users.some(u => String(u.email || '').toLowerCase() === email)) {
    showAuthFeedback('Este e-mail já está cadastrado nesta escola. Utilize a aba "Entrar no Sistema".');
    return;
  }

  const newUser = {
    id: 'usr_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    email,
    role,
    subject,
    passwordHash: await sha256Hex(pwd),
    mustChangePassword: false,
    blocked: false,
    allowedClassIds: []
  };

  school.users.push(newUser);
  saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('school_users', [{
      id: newUser.id,
      school_id: school.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      subject: newUser.subject,
      password_hash: newUser.passwordHash,
      must_change_password: false,
      blocked: false
    }]);
  }

  appendAuditLog('AUTOCADASTRO_USUARIO', '-', name, school.name, `E-mail: ${email} • Perfil: ${role}`);
  clearAllAuthInputs();
  switchAuthTab('login');
  showAuthFeedback('Cadastro concluído! Faça login abaixo. Lembre-se de solicitar ao PROATI/Master a vinculação das suas turmas.', true);
}

function persistSession() {
  try {
    sessionStorage.setItem('sigetech_v51_session', JSON.stringify({
      currentUser: appState.currentUser,
      activeSchoolId: appState.activeSchoolId
    }));
  } catch (e) {}
}

function restoreSession() {
  try {
    const raw = sessionStorage.getItem('sigetech_v51_session');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.currentUser) return false;

    if (parsed.currentUser.id === 'super_admin') {
      appState.currentUser = parsed.currentUser;
      appState.activeSchoolId = parsed.activeSchoolId || (appState.schools[0]?.id || null);
      enterAuthenticatedApp();
      return true;
    }

    const sc = (appState.schools || []).find(s => s.id === parsed.currentUser.schoolId);
    const usr = sc?.users?.find(u => u.id === parsed.currentUser.id);
    if (!sc || !usr || usr.blocked || isUserOnScheduledVacation(usr)) {
      sessionStorage.removeItem('sigetech_v51_session');
      return false;
    }

    appState.activeSchoolId = sc.id;
    appState.currentUser = {
      id: usr.id,
      name: usr.name,
      email: usr.email,
      role: usr.role,
      subject: usr.subject || '',
      allowedClassIds: Array.isArray(usr.allowedClassIds) ? usr.allowedClassIds : [],
      schoolId: sc.id
    };
    enterAuthenticatedApp();
    return true;
  } catch (e) {
    return false;
  }
}

function handleLogout() {
  const userName = appState?.currentUser?.name || 'Usuário';
  const schoolName = (typeof getSchool === 'function' ? getSchool()?.name : '') || 'Central';
  appendAuditLog('LOGOUT', '-', userName, schoolName, 'Encerramento de sessão');

  clearAllAuthInputs();
  appState.currentUser = null;
  try {
    sessionStorage.removeItem('sigetech_v51_session');
  } catch (e) {}

  document.getElementById('appWrapper')?.classList.add('hidden');
  document.getElementById('loginScreen')?.classList.remove('hidden');
  populateLoginSchoolSelect();
  clearAllAuthInputs();
}

function enterAuthenticatedApp() {
  document.getElementById('loginScreen')?.classList.add('hidden');
  document.getElementById('appWrapper')?.classList.remove('hidden');

  updateTopbarContext();
  applyRolePermissions();

  // Abre na view padrão (Controle em Sala) ou Administração se não houver escolas cadastradas
  const hasSchools = Array.isArray(appState.schools) && appState.schools.length > 0;
  if (!hasSchools && isSuperAdminUser()) {
    switchView('admin');
  } else {
    switchView('loans');
  }

  if (typeof refreshAllTablesAndViews === 'function') {
    refreshAllTablesAndViews();
  }
}

function updateTopbarContext() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const user = appState.currentUser;

  const nameEl = document.getElementById('headerSchoolName');
  const metaEl = document.getElementById('headerSchoolMeta');
  const logoImg = document.getElementById('headerSchoolLogo');
  const logoPlaceholder = document.getElementById('headerSchoolLogoPlaceholder');
  const switcher = document.getElementById('schoolSelector');

  if (s) {
    if (nameEl) nameEl.textContent = s.name || 'Unidade Escolar';
    if (metaEl) metaEl.textContent = `CIE: ${s.cie || '-'} • ${s.de || 'Diretoria de Ensino'}`;
    if (s.logoDataUrl && logoImg) {
      logoImg.src = s.logoDataUrl;
      logoImg.classList.remove('hidden');
      logoPlaceholder?.classList.add('hidden');
    } else {
      logoImg?.classList.add('hidden');
      logoPlaceholder?.classList.remove('hidden');
    }
  } else {
    if (nameEl) nameEl.textContent = 'Administração Central (Sem Escola)';
    if (metaEl) metaEl.textContent = 'Cadastre a primeira Unidade Escolar na aba Administração';
    logoImg?.classList.add('hidden');
    logoPlaceholder?.classList.remove('hidden');
  }

  if (switcher) {
    const schools = appState.schools || [];
    if (schools.length === 0) {
      switcher.innerHTML = '<option value="">Nenhuma Unidade Escolar Cadastrada</option>';
    } else if (isSuperAdminUser()) {
      switcher.innerHTML = schools.map(sc =>
        `<option value="${escapeHtml(sc.id)}" ${sc.id === appState.activeSchoolId ? 'selected' : ''}>🏫 ${escapeHtml(sc.name)}</option>`
      ).join('');
      switcher.disabled = false;
    } else {
      switcher.innerHTML = s ? `<option value="${escapeHtml(s.id)}">🏫 ${escapeHtml(s.name)}</option>` : '';
      switcher.disabled = true;
    }
  }

  const uNameEl = document.getElementById('currentUserName');
  const uRoleEl = document.getElementById('currentUserRoleLabel');
  if (uNameEl) uNameEl.textContent = user?.name || 'Usuário';
  if (uRoleEl) uRoleEl.textContent = getRoleDisplayName(user?.role);

  const syncBadge = document.getElementById('syncStatusBadge');
  if (syncBadge) {
    const cloud = typeof hasSupabase === 'function' && hasSupabase();
    syncBadge.className = `sync-pill ${cloud ? 'cloud' : 'local'}`;
    syncBadge.textContent = cloud ? '☁️ Nuvem' : '💾 Local';
  }
}

function handleSchoolSwitch(newSchoolId) {
  if (!isSuperAdminUser() || !newSchoolId) return;
  appState.activeSchoolId = newSchoolId;
  persistSession();
  updateTopbarContext();
  if (typeof refreshAllTablesAndViews === 'function') {
    refreshAllTablesAndViews();
  }
}

function applyRolePermissions() {
  const isAdmin = isCurrentUserSchoolAdmin();
  const isSuper = isSuperAdminUser();
  const role = String(appState?.currentUser?.role || '').toLowerCase();

  // Controles exclusivos de gestão/administração
  document.querySelectorAll('.admin-only-control').forEach(el => {
    el.classList.toggle('hidden', !isAdmin);
  });

  // Botão da Sidebar e Cartão Flutuante de Administração
  const navAdmin = document.getElementById('navBtnAdmin');
  const tileAdmin = document.querySelector('.launcher-tile[data-view="admin"]');
  if (navAdmin) navAdmin.classList.toggle('hidden', !isAdmin);
  if (tileAdmin) tileAdmin.classList.toggle('hidden', !isAdmin);

  // Seções exclusivas do Super Admin dentro da aba Administração
  document.getElementById('superAdminSecurityCard')?.classList.toggle('hidden', !isSuper);
  document.getElementById('superAdminSchoolsSection')?.classList.toggle('hidden', !isSuper);
  document.getElementById('masterOnlySchoolsNotice')?.classList.toggle('hidden', isSuper || !isAdmin);

  // Banner informativo para professores
  const teacherBanner = document.getElementById('teacherClassRestrictionBanner');
  if (teacherBanner) {
    const isTeacher = role === 'professor' || role === 'professor_eventual';
    teacherBanner.classList.toggle('hidden', !isTeacher);
  }
}

function getAllowedClassesForCurrentUser() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !Array.isArray(s.classes)) return [];
  if (isCurrentUserSchoolAdmin()) return s.classes;

  const role = String(appState?.currentUser?.role || '').toLowerCase();
  if (role === 'professor_eventual') return s.classes;

  const allowedIds = Array.isArray(appState?.currentUser?.allowedClassIds)
    ? appState.currentUser.allowedClassIds
    : [];
  if (!allowedIds.length) return s.classes;
  return s.classes.filter(c => allowedIds.includes(c.id));
}

// ==================== NAVEGAÇÃO SINCRONIZADA (SIDEBAR + CARTÕES FLUTUANTES) ====================
function switchView(viewName) {
  if (viewName === 'admin' && !isCurrentUserSchoolAdmin()) {
    notify('Acesso restrito aos perfis de Gestão, PROATI e Administração.', 'warning');
    viewName = 'loans';
  }

  // Oculta todas as seções e ativa a selecionada
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.toggle('active', sec.id === `view-${viewName}`);
  });

  // Sincroniza estado ativo tanto na Sidebar Lateral quanto nos Cartões Flutuantes Compactos
  document.querySelectorAll('.nav-btn, .launcher-tile').forEach(el => {
    el.classList.toggle('active', el.dataset.view === viewName);
  });

  // Atualiza dados específicos da aba aberta
  if (viewName === 'loans' && typeof renderRoomSessionView === 'function') {
    renderLoansSelectors();
    renderRoomSessionView();
  } else if (viewName === 'activeposse' && typeof renderActiveLoans === 'function') {
    renderActiveLoans();
  } else if (viewName === 'bookings' && typeof renderBookingsView === 'function') {
    renderBookingsView();
  } else if (viewName === 'custody' && typeof renderCustodyView === 'function') {
    renderCustodyView();
  } else if (viewName === 'dashboard' && typeof renderDashboard === 'function') {
    renderDashboard();
  } else if (viewName === 'inventory' && typeof renderInventory === 'function') {
    renderInventory();
  } else if (viewName === 'classes' && typeof renderClasses === 'function') {
    renderClasses();
  } else if (viewName === 'cards' && typeof renderStudentCardsView === 'function') {
    renderStudentCardsView();
  } else if (viewName === 'labels' && typeof renderLabelsView === 'function') {
    renderLabelsView();
  } else if (viewName === 'reports' && typeof renderReports === 'function') {
    renderReports();
  } else if (viewName === 'logs' && typeof renderLogs === 'function') {
    renderLogs();
  } else if (viewName === 'admin' && typeof renderAdminView === 'function') {
    renderAdminView();
  }
}
