function formatRoleLabel(role) {
  const map = {
    professor: 'Professor(a)',
    administrativo: 'Administrativo',
    gestao: 'Gestão Escolar',
    proati: 'Apoio Tech / Coord. Tech'
  };
  return map[String(role || '').toLowerCase()] || role || 'Usuário';
}

function openLoginHelpModal() {
  const m = document.getElementById('loginHelpModal');
  if (m) m.classList.remove('hidden');
}

function getUserInitials(nameOrEmail) {
  const clean = String(nameOrEmail || 'US').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

let tempPwdPopupItems = [];

function getLoginSiteUrl() {
  try {
    const clean = String(window.location.href || '').split('#')[0].split('?')[0];
    if (clean && /^https?:\/\//i.test(clean)) return clean;
  } catch (e) {}
  return '';
}

function getSelectedLoginUrlForShare() {
  const chk = document.getElementById('includeLoginUrlChk');
  const inp = document.getElementById('tempPwdLoginUrlInput');
  if (chk && !chk.checked) return '';
  return String(inp?.value || getLoginSiteUrl() || '').trim();
}

function buildTempPwdShareMessage() {
  if (!tempPwdPopupItems.length) return '';
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const schoolLine = s ? `Unidade Escolar: ${s.name}\n` : '';
  const loginUrl = getSelectedLoginUrlForShare();
  const urlLine = loginUrl ? `\nSite de Login: ${loginUrl}` : '';

  if (tempPwdPopupItems.length === 1) {
    const it = tempPwdPopupItems[0];
    return `${schoolLine}Nome: ${it.name}\nE-mail: ${it.email}\nSenha Provisória (1º Acesso): ${it.password}${urlLine}`;
  }
  const listText = tempPwdPopupItems.map(it => `${it.name} | ${it.email} | Senha: ${it.password}`).join('\n');
  return `${schoolLine}${listText}${urlLine}`;
}

function openTempPwdPopup(title, subtitle, items) {
  const modal = document.getElementById('tempPwdPopupModal');
  const titleEl = document.getElementById('tempPwdPopupTitle');
  const subEl = document.getElementById('tempPwdPopupSubtitle');
  const bodyEl = document.getElementById('tempPwdPopupBody');
  const csvBtn = document.getElementById('btnDownloadTempPwdCsv');
  const emailBtn = document.getElementById('btnSendTempPwdEmail');
  const urlInp = document.getElementById('tempPwdLoginUrlInput');
  const urlChk = document.getElementById('includeLoginUrlChk');

  tempPwdPopupItems = Array.isArray(items) ? items : [];
  if (!modal || !bodyEl || !tempPwdPopupItems.length) return;

  if (titleEl) titleEl.textContent = title || '🔑 Senha Provisória de 1º Acesso Gerada';
  if (subEl) subEl.textContent = subtitle || '';
  if (csvBtn) csvBtn.classList.toggle('hidden', tempPwdPopupItems.length <= 1);
  if (emailBtn) emailBtn.classList.toggle('hidden', tempPwdPopupItems.length !== 1);
  if (urlInp) urlInp.value = getLoginSiteUrl();
  if (urlChk) urlChk.checked = true;

  if (tempPwdPopupItems.length === 1) {
    const it = tempPwdPopupItems[0];
    bodyEl.innerHTML = `
      <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:10px; padding:14px;">
        <div style="font-size:0.86rem; margin-bottom:4px;"><strong>Nome:</strong> ${escapeHtml(it.name || '-')}</div>
        <div style="font-size:0.86rem; margin-bottom:4px;"><strong>E-mail:</strong> ${escapeHtml(it.email || '-')}</div>
        ${it.roleLabel ? `<div style="font-size:0.86rem; margin-bottom:10px;"><strong>Função:</strong> ${escapeHtml(it.roleLabel)}</div>` : ''}
        <div style="background:#eff6ff; border:1.5px dashed var(--primary); border-radius:8px; padding:12px; text-align:center;">
          <div style="font-size:0.75rem; color:var(--muted); font-weight:700; text-transform:uppercase;">Senha Provisória (1º Acesso)</div>
          <div style="font-size:1.45rem; font-weight:800; color:var(--primary); letter-spacing:1px; margin-top:4px; user-select:all;">${escapeHtml(it.password || '')}</div>
        </div>
      </div>`;
  } else {
    bodyEl.innerHTML = `
      <div class="table-wrap" style="max-height:42vh; border:1px solid #cbd5e1; border-radius:8px;">
        <table>
          <thead><tr><th>Nome</th><th>E-mail</th><th>Função</th><th>Senha Provisória</th></tr></thead>
          <tbody>
            ${tempPwdPopupItems.map(it => `
              <tr>
                <td><strong>${escapeHtml(it.name || '-')}</strong></td>
                <td>${escapeHtml(it.email || '-')}</td>
                <td>${escapeHtml(it.roleLabel || '-')}</td>
                <td><code style="font-weight:800; color:var(--primary); font-size:0.9rem; user-select:all;">${escapeHtml(it.password || '')}</code></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  modal.classList.remove('hidden');
}

async function copyTempPwdPopupAll() {
  const text = buildTempPwdShareMessage();
  if (!text) return;

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    notify('Dados de acesso e link de login copiados!', 'success');
  } catch (e) {
    notify('Selecione e copie a senha diretamente no pop-up.', 'info');
  }
}

function sendTempPwdViaWhatsApp() {
  const text = buildTempPwdShareMessage();
  if (!text) return;
  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}

function sendTempPwdViaEmail() {
  if (tempPwdPopupItems.length !== 1) return;
  const it = tempPwdPopupItems[0];
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const subject = `Acesso SIGE-Tech${s ? ' — ' + s.name : ''}`;
  const body = buildTempPwdShareMessage();
  window.location.href = `mailto:${encodeURIComponent(it.email || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function downloadTempPwdPopupCsv() {
  if (!tempPwdPopupItems.length || typeof triggerDownload !== 'function') return;
  const loginUrl = getSelectedLoginUrlForShare();
  const header = loginUrl
    ? 'Nome;Email;Funcao;Senha_Provisoria;Site_Login\n'
    : 'Nome;Email;Funcao;Senha_Provisoria\n';
  const rows = tempPwdPopupItems.map(it => {
    const cols = loginUrl
      ? [it.name, it.email, it.roleLabel || '', it.password, loginUrl]
      : [it.name, it.email, it.roleLabel || '', it.password];
    return cols.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';');
  }).join('\n');
  triggerDownload(header + rows, 'senhas_provisorias_1_acesso.csv', 'text/csv;charset=utf-8;');
}

function isAdminLikeRole(role) {
  const r = String(role || '').toLowerCase();
  return r === 'proati' || r === 'gestao' || r === 'administrativo';
}

function isCurrentUserAdmin() {
  return Boolean(appState.currentUser && isAdminLikeRole(appState.currentUser.role));
}

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out + 'A1!';
}

function refreshNewUserTempPwd() {
  const inp = document.getElementById('usrTempPwd');
  if (inp) inp.value = generateTempPassword();
}

function toggleNewUserClassPicker() {
  const roleEl = document.getElementById('usrRole');
  const box = document.getElementById('newUserClassesWrap');
  const subjWrap = document.getElementById('newUserSubjectWrap');
  if (!roleEl || !box) return;
  if (roleEl.value === 'professor') {
    box.classList.remove('hidden');
    if (subjWrap) subjWrap.classList.remove('hidden');
    renderNewUserClassCheckboxes();
  } else {
    box.classList.add('hidden');
    if (subjWrap) subjWrap.classList.add('hidden');
  }
}

function renderNewUserClassCheckboxes(selectedIds = []) {
  const wrap = document.getElementById('newUserClassesCheckboxes');
  if (!wrap) return;
  const s = getSchool();
  const classes = s?.classes || [];
  if (!classes.length) {
    wrap.innerHTML = '<span style="font-size:0.78rem; color:var(--muted);">Nenhuma turma cadastrada ainda.</span>';
    return;
  }
  wrap.innerHTML = classes.map(c => {
    const checked = selectedIds.includes(c.id) ? 'checked' : '';
    const label = `${escapeHtml(c.name)}${c.period ? ' (' + escapeHtml(c.period) + ')' : ''}`;
    return `<label class="class-chip"><input type="checkbox" class="new-usr-cls-chk" value="${escapeHtml(c.id)}" ${checked} /> ${label}</label>`;
  }).join('');
}

function getSelectedNewUserClassIds() {
  return Array.from(document.querySelectorAll('.new-usr-cls-chk:checked')).map(el => el.value);
}

function renderSchoolSelector() {
  const schools = appState.schools || [];
  const activeId = appState.activeSchoolId || (schools[0]?.id || '');
  const optionsHtml = schools.length
    ? schools.map(s => `<option value="${escapeHtml(s.id)}" ${s.id === activeId ? 'selected' : ''}>${escapeHtml(s.name)} (CIE ${escapeHtml(s.cie || '-')})</option>`).join('')
    : '<option value="">Nenhuma escola cadastrada</option>';

  const sel = document.getElementById('loginSchoolSelect');
  if (sel) {
    sel.innerHTML = optionsHtml;
    sel.onchange = async () => {
      appState.activeSchoolId = sel.value;
      saveStateLocalOnly();
      updateLoginBranding();
      if (typeof syncSchoolUsersFromSupabase === 'function' && hasSupabase()) {
        await syncSchoolUsersFromSupabase(sel.value);
      }
    };
  }

  const adminSel = document.getElementById('adminSchoolManageSelect');
  if (adminSel) {
    adminSel.innerHTML = optionsHtml;
  }

  updateLoginBranding();
}

function updateLoginBranding() {
  const s = getSchool();
  const img = document.getElementById('loginSchoolLogo');
  if (!img) return;
  if (s && s.logoDataUrl) {
    img.src = s.logoDataUrl;
    img.classList.remove('hidden');
  } else {
    img.src = '';
    img.classList.add('hidden');
  }
}

function openNewSchoolModal() {
  if (!isCurrentUserAdmin()) {
    notify('Apenas administradores autenticados podem incluir novas escolas.', 'error');
    return;
  }
  ['nsName', 'nsCie', 'nsDe', 'nsAdminEmail', 'nsErrorMsg'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if ('value' in el) el.value = '';
    else el.textContent = '';
  });
  const m = document.getElementById('newSchoolModal');
  if (m) m.classList.remove('hidden');
}

function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add('hidden');
}

async function createSchool() {
  if (!isCurrentUserAdmin()) {
    notify('Apenas administradores autenticados podem incluir novas escolas.', 'error');
    return;
  }
  const name = (document.getElementById('nsName')?.value || '').trim();
  const cie = (document.getElementById('nsCie')?.value || '').trim();
  const de = (document.getElementById('nsDe')?.value || '').trim();
  const adminEmail = (document.getElementById('nsAdminEmail')?.value || '').trim().toLowerCase();
  const errEl = document.getElementById('nsErrorMsg');

  if (!name || !cie || !adminEmail) {
    if (errEl) errEl.textContent = 'Preencha Nome da Escola, Código CIE e E-mail do Gestor / Apoio Tech.';
    return;
  }
  if (!adminEmail.includes('@') || !adminEmail.includes('educacao.sp.gov.br')) {
    if (errEl) errEl.textContent = 'Use um e-mail institucional válido (@educacao.sp.gov.br ou @prof.educacao.sp.gov.br).';
    return;
  }

  const schoolId = 'sch_' + Date.now();
  const tempPwd = generateTempPassword();
  const creatorRole = adminEmail.includes('@prof.') ? 'proati' : 'gestao';

  const newSchool = {
    id: schoolId,
    name,
    cie,
    de,
    logoDataUrl: '',
    seducLogoDataUrl: '',
    salaFuturoLogoDataUrl: '',
    users: [
      {
        id: 'usr_' + Date.now(),
        name: 'Gestor / Apoio Tech',
        email: adminEmail,
        role: creatorRole,
        subject: '',
        password: tempPwd,
        mustChangePassword: true,
        blocked: false,
        allowedClassIds: []
      }
    ],
    equipments: [],
    classes: [],
    loans: [],
    logs: []
  };

  appState.schools.push(newSchool);
  saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase()) {
    try {
      await sbUpsert('schools', [{ id: newSchool.id, name: newSchool.name, cie: newSchool.cie, de: newSchool.de, logo_data_url: '' }]);
      await sbUpsert('users', [{
        id: newSchool.users[0].id,
        school_id: schoolId,
        name: newSchool.users[0].name,
        email: newSchool.users[0].email,
        role: newSchool.users[0].role,
        password_hash: tempPwd,
        must_change_password: true,
        blocked: false,
        allowed_class_ids: []
      }]);
    } catch (e) {}
  }

  closeModal('newSchoolModal');
  renderSchoolSelector();
  openTempPwdPopup(
    '🏫 Escola Criada — Senha Provisória Gerada',
    `Unidade escolar "${name}" cadastrada com sucesso. Repasse os dados abaixo para o 1º acesso:`,
    [{ name: 'Gestor / Apoio Tech', email: adminEmail, roleLabel: formatRoleLabel(creatorRole), password: tempPwd }]
  );
  notify(`Escola "${name}" criada com sucesso!`, 'success');
}

async function deleteSelectedSchool() {
  if (!isCurrentUserAdmin()) {
    notify('Apenas administradores autenticados podem excluir escolas.', 'error');
    return;
  }
  const adminSel = document.getElementById('adminSchoolManageSelect');
  const sid = adminSel ? adminSel.value : appState.activeSchoolId;
  if (!sid) return;
  const school = (appState.schools || []).find(x => x.id === sid);
  if (!school) return;
  if (appState.schools.length <= 1) {
    notify('É necessário manter ao menos uma unidade escolar.', 'warning');
    return;
  }
  if (appState.editLockPassword) {
    const typed = prompt('Digite a Senha de Permissão de Alteração para excluir esta unidade escolar:');
    if (typed !== appState.editLockPassword) {
      notify('Senha de permissão incorreta. Exclusão cancelada.', 'error');
      return;
    }
  }
  if (!confirm(`Deseja realmente excluir a unidade "${school.name}"?`)) return;

  const deletedActive = sid === appState.activeSchoolId;
  appState.schools = appState.schools.filter(x => x.id !== sid);
  if (deletedActive) {
    appState.activeSchoolId = appState.schools[0]?.id || '';
  }
  saveStateLocalOnly();
  if (typeof hasSupabase === 'function' && hasSupabase()) {
    try { await sbRequest('schools', 'DELETE', null, `id=eq.${encodeURIComponent(sid)}`); } catch (e) {}
  }
  renderSchoolSelector();
  if (deletedActive) {
    logout();
    notify('Unidade escolar ativa removida. Faça login na unidade desejada.', 'info');
  } else {
    notify(`Unidade escolar "${school.name}" removida.`, 'info');
  }
}

async function handleLogin(ev) {
  ev.preventDefault();
  const selSchool = document.getElementById('loginSchoolSelect');
  if (selSchool && selSchool.value) {
    appState.activeSchoolId = selSchool.value;
  }

  const email = (document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
  const pwd = document.getElementById('loginPassword')?.value || '';
  const errEl = document.getElementById('loginError');
  const submitBtn = document.querySelector('#loginForm button[type="submit"]');
  if (errEl) errEl.textContent = '';

  const school = getSchool();
  if (!school) {
    if (errEl) errEl.textContent = 'Selecione uma unidade escolar.';
    return;
  }

  const setLoading = loading => {
    if (!submitBtn) return;
    submitBtn.disabled = loading;
    submitBtn.textContent = loading ? 'Verificando acesso...' : 'Entrar no Sistema';
  };

  let user = (school.users || []).find(u => String(u.email || '').trim().toLowerCase() === email);

  if ((!user || String(user.password || '') !== pwd) && typeof hasSupabase === 'function' && hasSupabase()) {
    setLoading(true);
    try {
      if (typeof syncSchoolUsersFromSupabase === 'function') {
        await syncSchoolUsersFromSupabase(school.id);
      }
      user = (school.users || []).find(u => String(u.email || '').trim().toLowerCase() === email);

      if (!user && typeof sbRequest === 'function') {
        const matches = await sbRequest('users', 'GET', null, `email=ilike.${encodeURIComponent(email)}&select=school_id,email`).catch(() => []);
        if (Array.isArray(matches) && matches.length) {
          const otherSchoolId = matches[0].school_id;
          const otherSchool = (appState.schools || []).find(s => s.id === otherSchoolId);
          const otherName = otherSchool ? otherSchool.name : otherSchoolId;
          if (errEl) {
            errEl.textContent = `Este e-mail está cadastrado na unidade "${otherName}". Selecione essa unidade acima e tente novamente.`;
          }
          return;
        }
      }
    } finally {
      setLoading(false);
    }
  }

  if (!user) {
    if (errEl) {
      errEl.textContent = 'Usuário não encontrado nesta unidade escolar. Verifique o e-mail digitado ou peça à Gestão / Apoio Tech para cadastrar/sincronizar seu acesso.';
    }
    return;
  }
  if (user.blocked) {
    if (errEl) errEl.textContent = 'Este usuário está bloqueado. Procure a Gestão / Apoio Tech.';
    return;
  }
  if (String(user.password || '') !== pwd) {
    if (errEl) errEl.textContent = 'E-mail ou senha inválidos.';
    return;
  }

  appState.currentUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    subject: user.subject || '',
    schoolId: school.id,
    allowedClassIds: user.allowedClassIds || []
  };
  saveSession(appState.currentUser);

  if (user.mustChangePassword) {
    openForcePwdModal();
    return;
  }

  enterAuthenticatedShell();
}

function openForcePwdModal() {
  ['newPwdInput', 'confirmPwdInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  validatePwdUI();
  const m = document.getElementById('forcePwdModal');
  if (m) m.classList.remove('hidden');
}

function validatePwdUI() {
  const p1 = document.getElementById('newPwdInput')?.value || '';
  const p2 = document.getElementById('confirmPwdInput')?.value || '';
  const okLen = p1.length >= 8;
  const okCase = /[a-z]/.test(p1) && /[A-Z]/.test(p1);
  const okNum = /[0-9]/.test(p1);
  const okSpec = /[!@#$%&*]/.test(p1);
  const okMatch = p1.length > 0 && p1 === p2;

  const setRule = (id, ok) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = ok ? 'ok' : 'no';
  };
  setRule('ruleLen', okLen);
  setRule('ruleCase', okCase);
  setRule('ruleNum', okNum);
  setRule('ruleSpec', okSpec);
  setRule('ruleMatch', okMatch);

  const btn = document.getElementById('saveNewPwdBtn');
  if (btn) btn.disabled = !(okLen && okCase && okNum && okSpec && okMatch);
}

async function confirmNewPassword() {
  const p1 = document.getElementById('newPwdInput')?.value || '';
  const school = getSchool();
  const curr = appState.currentUser;
  if (!school || !curr) return;

  const user = (school.users || []).find(u => u.id === curr.id || u.email === curr.email);
  if (user) {
    user.password = p1;
    user.mustChangePassword = false;
    saveStateLocalOnly();
    if (typeof hasSupabase === 'function' && hasSupabase()) {
      try {
        await sbUpsert('users', [{
          id: user.id,
          school_id: school.id,
          name: user.name,
          email: user.email,
          role: user.role,
          password_hash: user.password,
          must_change_password: false,
          blocked: !!user.blocked,
          allowed_class_ids: typeof serializeUserAllowedClasses === 'function'
            ? serializeUserAllowedClasses(user)
            : (user.allowedClassIds || [])
        }]);
      } catch (e) {}
    }
  }

  closeModal('forcePwdModal');
  enterAuthenticatedShell();
  notify('Senha atualizada com sucesso!', 'success');
}

function enterAuthenticatedShell() {
  const authScreen = document.getElementById('authScreen');
  const appShell = document.getElementById('appShell');
  if (authScreen) authScreen.classList.add('hidden');
  if (appShell) appShell.classList.remove('hidden');

  applySchoolBranding();
  applyRolePermissionsUI();
  renderSchoolSelector();
  refreshNewUserTempPwd();
  toggleNewUserClassPicker();
  switchTab('classroom');
}

function applySchoolBranding() {
  const s = getSchool();
  const u = appState.currentUser;
  if (!s) return;

  const hdrName = document.getElementById('hdrSchoolName');
  const hdrUser = document.getElementById('hdrUserInfo');
  const hdrLogo = document.getElementById('hdrSchoolLogo');
  const footerInfo = document.getElementById('footerSchoolInfo');

  const avatarEl = document.getElementById('hdrUserAvatar');
  const nameEl = document.getElementById('hdrUserName');
  const roleBadgeEl = document.getElementById('hdrUserRoleBadge');
  const emailEl = document.getElementById('hdrUserEmail');

  if (hdrName) hdrName.textContent = `${s.name} • CIE ${s.cie || '-'}`;
  if (hdrUser) {
    hdrUser.textContent = s.de ? `Regional: ${s.de}` : 'Controle de Equipamentos';
  }
  if (u) {
    const displayName = u.name || u.email || 'Usuário';
    const roleLabel = formatRoleLabel(u.role);
    const subjPart = u.subject ? ` • ${u.subject}` : '';
    if (avatarEl) avatarEl.textContent = getUserInitials(displayName);
    if (nameEl) nameEl.textContent = displayName;
    if (roleBadgeEl) roleBadgeEl.textContent = `${roleLabel}${subjPart}`;
    if (emailEl) emailEl.textContent = u.email || '';
  }
  if (hdrLogo) {
    if (s.logoDataUrl) {
      hdrLogo.src = s.logoDataUrl;
      hdrLogo.classList.remove('hidden');
    } else {
      hdrLogo.src = '';
      hdrLogo.classList.add('hidden');
    }
  }
  if (footerInfo) {
    footerInfo.textContent = `${s.name} • CIE ${s.cie || '-'} • Sincronização em Tempo Real`;
  }
}

function applyRolePermissionsUI() {
  const role = String(appState.currentUser?.role || 'professor').toLowerCase();
  const canManage = isAdminLikeRole(role);

  const show = (id, visible) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (visible) el.classList.remove('hidden');
    else el.classList.add('hidden');
  };

  show('tabBtnClassroom', true);
  show('tabBtnLive', true);
  show('tabBtnCustody', canManage);
  show('tabBtnInventory', canManage);
  show('tabBtnReports', canManage);
  show('tabBtnLabels', canManage);
  show('tabBtnCards', canManage);
  show('tabBtnLogs', canManage);
  show('tabBtnAdmin', canManage);
}

function restoreSavedSessionIfValid() {
  try {
    const raw = sessionStorage.getItem('SIGE_TECH_SESSION_V19') || localStorage.getItem('SIGE_TECH_SESSION_V19');
    if (!raw) return;
    const sess = JSON.parse(raw);
    if (!sess || !sess.email || !sess.schoolId) return;
    const school = (appState.schools || []).find(s => s.id === sess.schoolId);
    if (!school) return;
    const user = (school.users || []).find(u => String(u.email).toLowerCase() === String(sess.email).toLowerCase() && !u.blocked);
    if (!user) return;
    appState.activeSchoolId = school.id;
    appState.currentUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      subject: user.subject || '',
      schoolId: school.id,
      allowedClassIds: user.allowedClassIds || []
    };
    if (user.mustChangePassword) {
      openForcePwdModal();
    } else {
      enterAuthenticatedShell();
    }
  } catch (e) {}
}

function saveSession(userObj) {
  try {
    sessionStorage.setItem('SIGE_TECH_SESSION_V19', JSON.stringify(userObj));
    localStorage.setItem('SIGE_TECH_SESSION_V19', JSON.stringify(userObj));
  } catch (e) {}
}

function logout() {
  if (typeof stopQrCamera === 'function') stopQrCamera();
  try {
    sessionStorage.removeItem('SIGE_TECH_SESSION_V19');
    localStorage.removeItem('SIGE_TECH_SESSION_V19');
  } catch (e) {}
  appState.currentUser = null;

  const pwdInp = document.getElementById('loginPassword');
  if (pwdInp) pwdInp.value = '';
  const teachSel = document.getElementById('clsTeacherSelect');
  if (teachSel) {
    teachSel.innerHTML = '';
    teachSel.disabled = false;
    delete teachSel.dataset.sessionUser;
  }

  const appShell = document.getElementById('appShell');
  const authScreen = document.getElementById('authScreen');
  if (appShell) appShell.classList.add('hidden');
  if (authScreen) authScreen.classList.remove('hidden');
  renderSchoolSelector();
}

function switchTab(tabName) {
  if (typeof stopQrCamera === 'function') stopQrCamera();
  const adminTabs = ['custody', 'inventory', 'reports', 'labels', 'cards', 'logs', 'admin'];
  if (adminTabs.includes(tabName) && !isCurrentUserAdmin()) {
    notify('Acesso restrito ao perfil cadastrado.', 'warning');
    tabName = 'classroom';
  }

  const sections = ['classroom', 'live', 'custody', 'inventory', 'reports', 'labels', 'cards', 'logs', 'admin'];
  sections.forEach(t => {
    const sec = document.getElementById('tab' + t.charAt(0).toUpperCase() + t.slice(1));
    const btn = document.getElementById('tabBtn' + t.charAt(0).toUpperCase() + t.slice(1));
    if (sec) sec.classList.toggle('hidden', t !== tabName);
    if (btn) btn.classList.toggle('active', t === tabName);
  });

  if (tabName === 'classroom' && typeof initClassroomTab === 'function') initClassroomTab();
  if (tabName === 'live' && typeof renderLivePosse === 'function') renderLivePosse();
  if (tabName === 'custody' && typeof initCustodyTab === 'function') initCustodyTab();
  if (tabName === 'inventory' && typeof renderGeneralInventory === 'function') renderGeneralInventory();
  if (tabName === 'reports' && typeof initReportsTab === 'function') initReportsTab();
  if (tabName === 'labels' && typeof initLabelsTab === 'function') initLabelsTab();
  if (tabName === 'cards' && typeof initCardsTab === 'function') initCardsTab();
  if (tabName === 'logs' && typeof renderLogs === 'function') renderLogs();
  if (tabName === 'admin' && typeof renderAdminAll === 'function') {
    renderAdminAll();
    renderSchoolSelector();
  }
}
