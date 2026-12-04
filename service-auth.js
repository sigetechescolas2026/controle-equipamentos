function isValidSeducDomain(email) {
  const e = email.trim().toLowerCase();
  return e.endsWith(DOMAIN_PROF) || e.endsWith(DOMAIN_ADM);
}

function applySchoolBranding() {
  const school = getSchool();
  const hdrLogo = document.getElementById('hdrSchoolLogo');
  const loginLogo = document.getElementById('loginSchoolLogo');
  const footerInfo = document.getElementById('footerSchoolInfo');
  const hasLogo = Boolean(school && school.logoDataUrl);

  if (hdrLogo) {
    hdrLogo.src = hasLogo ? school.logoDataUrl : '';
    hdrLogo.classList.toggle('hidden', !hasLogo);
  }
  if (loginLogo) {
    loginLogo.src = hasLogo ? school.logoDataUrl : '';
    loginLogo.classList.toggle('hidden', !hasLogo);
  }
  if (footerInfo && school) {
    footerInfo.textContent = `${school.name} (CIE: ${school.cie}) • ${APP_VERSION} • Supabase Tempo Real`;
  }
}

function renderSchoolSelector() {
  const sel = document.getElementById('loginSchoolSelect');
  if (!sel) return;
  sel.innerHTML = state.schools.map(s => `<option value="${s.id}" ${s.id === state.currentSchoolId ? 'selected' : ''}>${s.name} (CIE: ${s.cie})</option>`).join('');
  sel.onchange = async () => {
    state.currentSchoolId = sel.value;
    saveStateLocalOnly();
    applySchoolBranding();
    if (hasSupabase()) await syncFromSupabase(false);
  };
  applySchoolBranding();
}

async function handleLogin(ev) {
  ev.preventDefault();
  state.currentSchoolId = document.getElementById('loginSchoolSelect').value;
  if (hasSupabase()) await syncFromSupabase(false);

  const school = getSchool();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const pwd = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginError');

  if (!isValidSeducDomain(email)) {
    errEl.textContent = 'Use e-mail @prof.educacao.sp.gov.br ou @educacao.sp.gov.br.';
    return;
  }
  const user = school.users.find(u => u.email.toLowerCase() === email && u.password === pwd);
  if (!user) {
    errEl.textContent = 'E-mail ou senha inválidos para a escola selecionada.';
    return;
  }
  if (!user.active) {
    errEl.textContent = '🔒 Acesso temporariamente bloqueado (Férias / Licença Médica / Afastamento).';
    return;
  }
  if (user.role === 'professor' && !email.endsWith(DOMAIN_PROF)) {
    errEl.textContent = 'E-mails @educacao.sp.gov.br são exclusivos para Administrativo / Gestão.';
    return;
  }

  errEl.textContent = '';
  if (user.mustChangePwd) {
    state.pendingPwdUserId = user.id;
    document.getElementById('newPwdInput').value = '';
    document.getElementById('confirmPwdInput').value = '';
    validatePwdUI();
    document.getElementById('forcePwdModal').classList.remove('hidden');
    return;
  }
  completeLogin(user);
}

function checkStrongPassword(pwd) {
  return {
    len: pwd.length >= 8,
    cases: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd),
    num: /[0-9]/.test(pwd),
    spec: /[^A-Za-z0-9]/.test(pwd)
  };
}

function validatePwdUI() {
  const s = getSchool();
  const user = s.users.find(u => u.id === state.pendingPwdUserId);
  const p1 = document.getElementById('newPwdInput').value;
  const p2 = document.getElementById('confirmPwdInput').value;
  const r = checkStrongPassword(p1);
  const match = p1.length > 0 && p1 === p2;
  const recentPwds = user ? getRecentPasswordsList(user) : [];
  const isRepeated = p1.length > 0 && recentPwds.includes(p1);

  document.getElementById('ruleLen').className = r.len ? 'ok' : 'no';
  document.getElementById('ruleCase').className = r.cases ? 'ok' : 'no';
  document.getElementById('ruleNum').className = r.num ? 'ok' : 'no';
  document.getElementById('ruleSpec').className = r.spec ? 'ok' : 'no';
  document.getElementById('ruleMatch').className = match ? 'ok' : 'no';

  let ruleHist = document.getElementById('ruleHist');
  if (!ruleHist) {
    const ul = document.querySelector('#forcePwdModal .pwd-rules');
    if (ul) {
      ruleHist = document.createElement('li');
      ruleHist.id = 'ruleHist';
      ruleHist.textContent = 'Não pode repetir nenhuma das últimas 3 senhas';
      ul.appendChild(ruleHist);
    }
  }
  if (ruleHist) ruleHist.className = !isRepeated ? 'ok' : 'no';

  document.getElementById('saveNewPwdBtn').disabled = !(r.len && r.cases && r.num && r.spec && match && !isRepeated);
}

async function confirmNewPassword() {
  const s = getSchool();
  const user = s.users.find(u => u.id === state.pendingPwdUserId);
  if (!user) return;
  const newPwd = document.getElementById('newPwdInput').value;
  const recentPwds = getRecentPasswordsList(user);

  if (recentPwds.includes(newPwd)) {
    notify('Não é permitido usar a mesma senha utilizada nas últimas 3x.', 'error');
    validatePwdUI();
    return;
  }

  const prevHistory = Array.isArray(user.passwordHistory) ? user.passwordHistory : [];
  const updatedHistory = [user.password, ...prevHistory]
    .filter(p => p && p !== newPwd)
    .slice(0, 2);

  user.passwordHistory = updatedHistory;
  user.password = newPwd;
  user.mustChangePwd = false;
  state.pendingPwdUserId = null;
  document.getElementById('forcePwdModal').classList.add('hidden');
  saveStateLocalOnly();

  await sbUpsert('users', [{
    id: user.id, school_id: s.id, name: user.name, email: user.email,
    role: encodeUserRoleForDb(user), password: encodeUserPasswordForDb(user),
    active: user.active, must_change_pwd: false
  }]);
  completeLogin(user);
}

function completeLogin(user, preferredTab = null) {
  state.currentUser = user;
  state.sessionUserId = user.id;

  const school = getSchool();
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appShell').classList.remove('hidden');

  const roleLabels = {
    proati: 'PROATI (Admin)',
    gestao: 'Gestão Escolar',
    administrativo: 'Administrativo',
    professor: 'Professor'
  };
  document.getElementById('hdrSchoolName').textContent = `${school.name} (CIE: ${school.cie})`;
  document.getElementById('hdrUserInfo').textContent = `${user.name} (${user.email}) • ${roleLabels[user.role] || user.role} • ${APP_VERSION}`;
  applySchoolBranding();

  const isProati = user.role === 'proati';
  const isGestao = user.role === 'gestao';
  const isAdm = user.role === 'administrativo' || isGestao || isProati;

  ['Inventory', 'Reports', 'Labels', 'Cards', 'Logs', 'Admin'].forEach(t => {
    document.getElementById('tabBtn' + t).classList.toggle('hidden', !isAdm);
  });

  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('clsDate').value = today;
  document.getElementById('repMonthPicker').value = today.slice(0, 7);
  populateClassSelect();
  populateTeacherSelectForClass();
  updateConnectivityUI();

  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(() => syncFromSupabase(false), 8000);

  const allowedTabs = isAdm
    ? ['classroom', 'live', 'inventory', 'reports', 'labels', 'cards', 'logs', 'admin']
    : ['classroom', 'live'];
  const initialTab = (preferredTab && allowedTabs.includes(preferredTab))
    ? preferredTab
    : (isAdm ? 'live' : 'classroom');

  switchTab(initialTab);
  saveStateLocalOnly();
}

function restoreSavedSessionIfValid() {
  if (!state.sessionUserId || state.currentUser) return false;
  const school = getSchool();
  if (!school || !Array.isArray(school.users)) return false;
  const savedUser = school.users.find(u => u.id === state.sessionUserId);
  if (!savedUser || !savedUser.active || savedUser.mustChangePwd) {
    state.sessionUserId = null;
    state.sessionActiveTab = null;
    saveStateLocalOnly();
    return false;
  }
  completeLogin(savedUser, state.sessionActiveTab);
  return true;
}

function logout() {
  stopQrCamera();
  if (syncTimer) clearInterval(syncTimer);
  state.currentUser = null;
  state.sessionUserId = null;
  state.sessionActiveTab = null;
  saveStateLocalOnly();
  document.getElementById('appShell').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('loginPassword').value = '';
  applySchoolBranding();
}

function openNewSchoolModal() {
  ['nsName', 'nsCie', 'nsDe', 'nsAdminEmail'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('nsErrorMsg').textContent = '';
  document.getElementById('newSchoolModal').classList.remove('hidden');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

async function createSchool() {
  const name = document.getElementById('nsName').value.trim();
  const cie = document.getElementById('nsCie').value.trim();
  const de = document.getElementById('nsDe').value.trim();
  const adminEmail = document.getElementById('nsAdminEmail').value.trim().toLowerCase();
  const errEl = document.getElementById('nsErrorMsg');

  if (!name || !cie || !isValidSeducDomain(adminEmail)) {
    errEl.textContent = 'Preencha Nome, CIE e um e-mail institucional SEDUC válido.';
    return;
  }
  const schoolId = 'esc-' + Date.now();
  const role = adminEmail.endsWith(DOMAIN_PROF) ? 'proati' : 'gestao';
  const tempPwd = generateRandomPassword(10);
  const adminUser = {
    id: 'u-' + Date.now(), name: 'Gestão ' + name, email: adminEmail,
    role, allowedClassIds: [], password: tempPwd, passwordHistory: [], active: true, mustChangePwd: true
  };
  const newSchool = {
    id: schoolId, name, cie, de: de || 'SEDUC-SP', logoDataUrl: '',
    users: [adminUser],
    classes: [],
    equipments: [],
    loans: [],
    logs: []
  };
  state.schools.push(newSchool);
  state.currentSchoolId = schoolId;
  saveStateLocalOnly();
  await sbUpsert('schools', [{ id: schoolId, name, cie, de: de || 'SEDUC-SP', logo_data_url: '' }]);
  await sbUpsert('users', [{ id: adminUser.id, school_id: schoolId, name: adminUser.name, email: adminEmail, role, password: tempPwd, active: true, must_change_pwd: true }]);
  renderSchoolSelector();
  closeModal('newSchoolModal');
  document.getElementById('loginEmail').value = adminEmail;
  prompt(`Escola criada! Senha inicial aleatória de ${adminEmail} (troca obrigatória no 1º acesso):`, tempPwd);
  notify(`Escola cadastrada! Senha gerada: ${tempPwd}`, 'success');
}

async function deleteSelectedSchool() {
  const sel = document.getElementById('loginSchoolSelect');
  const schoolId = sel ? sel.value : state.currentSchoolId;
  const school = state.schools.find(s => s.id === schoolId);
  if (!school) return;
  if (!requireEditPermission(`excluir a escola "${school.name}"`)) return;
  if (!confirm(`Deseja realmente excluir a escola "${school.name}" (CIE: ${school.cie}) e todos os seus dados?`)) return;

  for (const t of ['loans', 'audit_logs', 'students', 'classes', 'equipments', 'users']) {
    await sbDelete(t, `school_id=eq.${encodeURIComponent(school.id)}`);
  }
  await sbDelete('schools', `id=eq.${encodeURIComponent(school.id)}`);

  state.schools = state.schools.filter(s => s.id !== school.id);
  state.currentSchoolId = state.schools[0]?.id || null;
  saveStateLocalOnly();
  renderSchoolSelector();
  notify('Unidade escolar excluída!', 'success');
}

function switchTab(tab) {
  activeTabName = tab;
  if (state.currentUser) {
    state.sessionActiveTab = tab;
    saveStateLocalOnly();
  }
  document.body.classList.remove('print-monthly-pdf');
  ['classroom', 'live', 'inventory', 'reports', 'labels', 'cards', 'logs', 'admin'].forEach(t => {
    const cap = t.charAt(0).toUpperCase() + t.slice(1);
    document.getElementById('tab' + cap)?.classList.toggle('hidden', t !== tab);
    document.getElementById('tabBtn' + cap)?.classList.toggle('active', t === tab);
  });
  if (tab === 'classroom') { populateTeacherSelectForClass(); renderClassroom(); }
  if (tab === 'live') renderLivePosse();
  if (tab === 'inventory') renderGeneralInventory();
  if (tab === 'reports') { monthlyPage = 1; renderReports(); }
  if (tab === 'labels') initLabelsTab();
  if (tab === 'cards') initCardsTab();
  if (tab === 'logs') renderLogs();
  if (tab === 'admin') renderAdminAll();
}

function refreshCurrentView() {
  if (activeTabName === 'classroom') renderClassroom();
  if (activeTabName === 'live') renderLivePosse();
  if (activeTabName === 'inventory') renderGeneralInventory();
  if (activeTabName === 'reports') renderReports();
  if (activeTabName === 'logs') renderLogs();
  if (activeTabName === 'admin') renderAdminAll();
}

function printSimpleView() {
  document.body.classList.remove('print-monthly-pdf');
  window.print();
}
