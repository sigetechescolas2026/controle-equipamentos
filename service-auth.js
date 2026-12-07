const SESSION_STORAGE_KEY = 'SIGE_TECH_SESSION_V19';
const LAST_ACTIVITY_STORAGE_KEY = 'SIGE_TECH_LAST_ACTIVITY_V19';
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
const INACTIVITY_WARNING_MS = 29 * 60 * 1000;

let inactivityTimerInterval = null;
let inactivityListenersAttached = false;
let inactivityWarningShown = false;
let lastActivityWriteMs = 0;

let pendingDeleteSchoolId = '';
let pendingDeleteSchoolSnapshot = null;

function setLoginSessionExpiredBanner(visible) {
  const banner = document.getElementById('loginSessionExpiredBanner');
  if (!banner) return;
  banner.classList.toggle('hidden', !visible);
}

function getLastActivityTimestamp() {
  try {
    return Number(localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY) || 0);
  } catch (e) {
    return 0;
  }
}

function hasSessionExpiredByInactivity() {
  const last = getLastActivityTimestamp();
  if (!last || Number.isNaN(last)) return false;
  return (Date.now() - last) >= INACTIVITY_LIMIT_MS;
}

function recordUserActivity(force = false) {
  if (!appState.currentUser) return;
  const now = Date.now();
  if (inactivityWarningShown) {
    inactivityWarningShown = false;
  }
  if (!force && (now - lastActivityWriteMs) < 5000) return;
  lastActivityWriteMs = now;
  try {
    localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
  } catch (e) {}
}

function checkInactivityStatus() {
  if (!appState.currentUser) {
    stopInactivityMonitor();
    return;
  }
  const last = getLastActivityTimestamp();
  if (!last) {
    recordUserActivity(true);
    return;
  }
  const idleMs = Date.now() - last;
  if (idleMs >= INACTIVITY_LIMIT_MS) {
    logout('inactivity');
    if (typeof notify === 'function') {
      notify('🔒 Sessão encerrada após 30 minutos de inatividade.', 'warning');
    }
    return;
  }
  if (idleMs >= INACTIVITY_WARNING_MS && !inactivityWarningShown) {
    inactivityWarningShown = true;
    if (typeof notify === 'function') {
      notify('⚠️ Sessão ociosa: você será desconectado em 1 minuto por segurança.', 'warning');
    }
  }
}

function startInactivityMonitor() {
  recordUserActivity(true);

  if (!inactivityListenersAttached) {
    inactivityListenersAttached = true;
    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    activityEvents.forEach(evtName => {
      window.addEventListener(evtName, () => recordUserActivity(false), { passive: true });
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && appState.currentUser) {
        checkInactivityStatus();
      }
    });

    window.addEventListener('storage', ev => {
      if (ev.key === LAST_ACTIVITY_STORAGE_KEY && ev.newValue) {
        inactivityWarningShown = false;
      } else if (ev.key === SESSION_STORAGE_KEY && !ev.newValue && appState.currentUser) {
        logout('manual');
      }
    });
  }

  if (inactivityTimerInterval) clearInterval(inactivityTimerInterval);
  inactivityTimerInterval = setInterval(checkInactivityStatus, 10000);
}

function stopInactivityMonitor() {
  if (inactivityTimerInterval) {
    clearInterval(inactivityTimerInterval);
    inactivityTimerInterval = null;
  }
  inactivityWarningShown = false;
  lastActivityWriteMs = 0;
}

function formatRoleLabel(role) {
  const map = {
    super_admin: 'Administrador Geral',
    master: 'Usuário Master',
    professor: 'Professor(a) (Restrito)',
    administrativo: 'Administrativo (Restrito)',
    gestao: 'Gestão Escolar (Restrito)',
    proati: 'Apoio Tech (Restrito)'
  };
  return map[String(role || '').toLowerCase()] || role || 'Usuário';
}

function isSuperAdmin() {
  return Boolean(appState.currentUser && String(appState.currentUser.role || '').toLowerCase() === 'super_admin');
}

function isSchoolMaster() {
  return Boolean(appState.currentUser && String(appState.currentUser.role || '').toLowerCase() === 'master');
}

function isAdminLikeRole(role) {
  const r = String(role || '').toLowerCase();
  return r === 'super_admin' || r === 'master';
}

function isOperationalRestrictedRole(role) {
  const r = String(role || '').toLowerCase();
  return r === 'proati' || r === 'gestao' || r === 'administrativo';
}

function isCurrentUserAdmin() {
  return Boolean(appState.currentUser && isAdminLikeRole(appState.currentUser.role));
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
  const schoolLine = s && s.id ? `Unidade Escolar: ${s.name}\n` : '';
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
        ${it.roleLabel ? `<div style="font-size:0.86rem; margin-bottom:10px;"><strong>Perfil:</strong> ${escapeHtml(it.roleLabel)}</div>` : ''}
        <div style="background:#eff6ff; border:1.5px dashed var(--primary); border-radius:8px; padding:12px; text-align:center;">
          <div style="font-size:0.75rem; color:var(--muted); font-weight:700; text-transform:uppercase;">Senha Provisória (1º Acesso)</div>
          <div style="font-size:1.45rem; font-weight:800; color:var(--primary); letter-spacing:1px; margin-top:4px; user-select:all;">${escapeHtml(it.password || '')}</div>
        </div>
      </div>`;
  } else {
    bodyEl.innerHTML = `
      <div class="table-wrap" style="max-height:42vh; border:1px solid #cbd5e1; border-radius:8px;">
        <table>
          <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Senha Provisória</th></tr></thead>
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
  const subject = `Acesso SIGE-Tech${s && s.id ? ' — ' + s.name : ''}`;
  const body = buildTempPwdShareMessage();
  window.location.href = `mailto:${encodeURIComponent(it.email || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function downloadTempPwdPopupCsv() {
  if (!tempPwdPopupItems.length || typeof triggerDownload !== 'function') return;
  const loginUrl = getSelectedLoginUrlForShare();
  const header = loginUrl
    ? 'Nome;Email;Perfil;Senha_Provisoria;Site_Login\n'
    : 'Nome;Email;Perfil;Senha_Provisoria\n';
  const rows = tempPwdPopupItems.map(it => {
    const cols = loginUrl
      ? [it.name, it.email, it.roleLabel || '', it.password, loginUrl]
      : [it.name, it.email, it.roleLabel || '', it.password];
    return cols.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';');
  }).join('\n');
  triggerDownload(header + rows, 'senhas_provisorias_1_acesso.csv', 'text/csv;charset=utf-8;');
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
  const schools = (appState.schools || []).filter(s => s && !isFictitiousSchool(s));
  const activeId = appState.activeSchoolId || (schools[0]?.id || '');

  const setupBanner = document.getElementById('initialAdminSetupBanner');
  if (setupBanner) {
    setupBanner.classList.toggle('hidden', schools.length > 0);
  }

  const sel = document.getElementById('loginSchoolSelect');
  if (sel) {
    if (!schools.length) {
      sel.innerHTML = '<option value="__ADMIN__">🛡️ Nenhuma escola cadastrada (Acesso Administrador)</option>';
    } else {
      sel.innerHTML =
        `<option value="__ADMIN__" ${!activeId ? 'selected' : ''}>🛡️ Administração Geral (Acesso Administrador)</option>` +
        schools.map(s => `<option value="${escapeHtml(s.id)}" ${s.id === activeId ? 'selected' : ''}>${escapeHtml(s.name)} (CIE ${escapeHtml(s.cie || '-')})</option>`).join('');
    }
    sel.onchange = async () => {
      if (sel.value && sel.value !== '__ADMIN__') {
        appState.activeSchoolId = sel.value;
        saveStateLocalOnly();
        if (typeof syncSchoolUsersFromSupabase === 'function' && hasSupabase()) {
          await syncSchoolUsersFromSupabase(sel.value);
        }
      }
      updateLoginBranding();
    };
  }

  const hdrWrap = document.getElementById('hdrSuperAdminSchoolWrap');
  const hdrSel = document.getElementById('hdrSuperAdminSchoolSelect');
  if (hdrWrap && hdrSel) {
    if (isSuperAdmin() && schools.length > 0) {
      hdrWrap.classList.remove('hidden');
      hdrSel.innerHTML = schools.map(s =>
        `<option value="${escapeHtml(s.id)}" ${s.id === activeId ? 'selected' : ''}>🏫 ${escapeHtml(s.name)}</option>`
      ).join('');
    } else {
      hdrWrap.classList.add('hidden');
      hdrSel.innerHTML = '';
    }
  }

  updateLoginBranding();
}

async function switchActiveSchoolAsSuperAdmin(schoolId) {
  if (!isSuperAdmin() || !schoolId) return;
  appState.activeSchoolId = schoolId;
  saveStateLocalOnly();
  if (hasSupabase()) {
    await syncFromSupabase(false);
  }
  refreshAllTablesAndViews();
  notify(`Unidade ativa alterada para: ${getSchool().name}`, 'info');
}

function updateLoginBranding() {
  const selVal = document.getElementById('loginSchoolSelect')?.value;
  const img = document.getElementById('loginSchoolLogo');
  if (!img) return;
  if (!selVal || selVal === '__ADMIN__') {
    img.src = '';
    img.classList.add('hidden');
    return;
  }
  const s = (appState.schools || []).find(x => x.id === selVal);
  if (s && s.logoDataUrl) {
    img.src = s.logoDataUrl;
    img.classList.remove('hidden');
  } else {
    img.src = '';
    img.classList.add('hidden');
  }
}

function openNewSchoolModal(editSchoolId = '') {
  if (!isSuperAdmin()) {
    notify('Apenas o Administrador Geral pode cadastrar ou editar unidades escolares.', 'error');
    return;
  }
  const titleEl = document.getElementById('schoolModalTitle');
  const editInp = document.getElementById('editSchoolIdInput');
  const masterSec = document.getElementById('nsMasterSection');
  const errEl = document.getElementById('nsErrorMsg');
  if (errEl) errEl.textContent = '';

  if (editSchoolId) {
    const s = (appState.schools || []).find(x => x.id === editSchoolId);
    if (!s) return;
    if (titleEl) titleEl.textContent = '✏️ Editar Dados da Unidade Escolar';
    if (editInp) editInp.value = s.id;
    if (document.getElementById('nsName')) document.getElementById('nsName').value = s.name || '';
    if (document.getElementById('nsCie')) document.getElementById('nsCie').value = s.cie || '';
    if (document.getElementById('nsDe')) document.getElementById('nsDe').value = s.de || '';
    if (document.getElementById('nsCity')) document.getElementById('nsCity').value = s.city || '';
    if (document.getElementById('nsAddress')) document.getElementById('nsAddress').value = s.address || '';
    if (document.getElementById('nsPhone')) document.getElementById('nsPhone').value = s.phone || '';
    if (document.getElementById('nsSchoolEmail')) document.getElementById('nsSchoolEmail').value = s.schoolEmail || '';
    if (masterSec) masterSec.classList.add('hidden');
  } else {
    if (titleEl) titleEl.textContent = '🏫 Cadastrar Unidade Escolar (Dados Completos)';
    if (editInp) editInp.value = '';
    ['nsName', 'nsCie', 'nsDe', 'nsCity', 'nsAddress', 'nsPhone', 'nsSchoolEmail', 'nsMasterName', 'nsAdminEmail'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    if (document.getElementById('nsMasterBaseRole')) document.getElementById('nsMasterBaseRole').value = 'gestao';
    if (masterSec) masterSec.classList.remove('hidden');
  }

  const m = document.getElementById('newSchoolModal');
  if (m) m.classList.remove('hidden');
}

function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add('hidden');
  if (id === 'deleteSchoolCriticalModal') {
    pendingDeleteSchoolId = '';
    pendingDeleteSchoolSnapshot = null;
  }
}

async function checkDuplicateSchoolInDatabase(name, cie, ignoreSchoolId = '') {
  const normName = normalizeSchoolCompareKey(name);
  const normCie = normalizeCieCompareKey(cie);

  const localDup = (appState.schools || []).find(s => {
    if (ignoreSchoolId && s.id === ignoreSchoolId) return false;
    if (normName && normalizeSchoolCompareKey(s.name) === normName) return true;
    if (normCie && normalizeCieCompareKey(s.cie) === normCie) return true;
    return false;
  });
  if (localDup) {
    return `Já existe uma unidade escolar cadastrada com este nome ou CIE ("${localDup.name}" — CIE ${localDup.cie}). Não é permitido duplicar no banco de dados.`;
  }

  if (hasSupabase()) {
    try {
      const remoteSchools = await sbRequest('schools', 'GET', null, 'select=id,name,cie');
      if (Array.isArray(remoteSchools)) {
        const remoteDup = remoteSchools.find(rs => {
          if (!rs || isFictitiousSchool(rs)) return false;
          if (ignoreSchoolId && rs.id === ignoreSchoolId) return false;
          if (normName && normalizeSchoolCompareKey(rs.name) === normName) return true;
          if (normCie && normalizeCieCompareKey(rs.cie) === normCie) return true;
          return false;
        });
        if (remoteDup) {
          return `Já existe esta escola no banco de dados Supabase ("${remoteDup.name}" — CIE ${remoteDup.cie}). Não é permitido duplicar.`;
        }
      }
    } catch (e) {}
  }

  return '';
}

async function saveSchoolForm() {
  if (!isSuperAdmin()) {
    notify('Apenas o Administrador Geral pode cadastrar ou editar escolas.', 'error');
    return;
  }

  const editId = (document.getElementById('editSchoolIdInput')?.value || '').trim();
  const name = (document.getElementById('nsName')?.value || '').trim();
  const cie = (document.getElementById('nsCie')?.value || '').trim();
  const de = (document.getElementById('nsDe')?.value || '').trim();
  const city = (document.getElementById('nsCity')?.value || '').trim();
  const address = (document.getElementById('nsAddress')?.value || '').trim();
  const phone = (document.getElementById('nsPhone')?.value || '').trim();
  const schoolEmail = (document.getElementById('nsSchoolEmail')?.value || '').trim().toLowerCase();
  const masterName = (document.getElementById('nsMasterName')?.value || '').trim();
  const adminEmail = (document.getElementById('nsAdminEmail')?.value || '').trim().toLowerCase();
  const errEl = document.getElementById('nsErrorMsg');
  const btn = document.getElementById('btnSaveSchoolModal');

  if (errEl) errEl.textContent = '';

  if (!name || !cie || !de) {
    if (errEl) errEl.textContent = 'Preencha Nome Oficial da Escola, Código CIE e Diretoria/Regional de Ensino.';
    return;
  }

  if (!editId) {
    if (!masterName || !adminEmail) {
      if (errEl) errEl.textContent = 'Informe o Nome e o E-mail Institucional do(a) Usuário Master da escola.';
      return;
    }
    if (!adminEmail.includes('@') || !adminEmail.includes('educacao.sp.gov.br')) {
      if (errEl) errEl.textContent = 'Use um e-mail institucional válido (@educacao.sp.gov.br ou @prof.educacao.sp.gov.br) para o Usuário Master.';
      return;
    }
  }

  if (btn) btn.disabled = true;

  try {
    const dupMsg = await checkDuplicateSchoolInDatabase(name, cie, editId);
    if (dupMsg) {
      if (errEl) errEl.textContent = dupMsg;
      return;
    }

    if (editId) {
      const existing = (appState.schools || []).find(s => s.id === editId);
      if (!existing) return;
      existing.name = name;
      existing.cie = cie;
      existing.de = de;
      existing.city = city;
      existing.address = address;
      existing.phone = phone;
      existing.schoolEmail = schoolEmail;

      saveStateLocalOnly();
      if (hasSupabase()) {
        await sbUpsert('schools', [{
          id: existing.id,
          name: existing.name,
          cie: existing.cie,
          de: serializeSchoolDe(existing),
          logo_data_url: existing.logoDataUrl || ''
        }]);
      }

      closeModal('newSchoolModal');
      refreshAllTablesAndViews();
      notify(`Dados da escola "${name}" atualizados com sucesso!`, 'success');
      return;
    }

    const schoolId = 'sch_' + Date.now();
    const tempPwd = generateTempPassword();
    const masterUserId = 'usr_' + Date.now();

    const newSchool = {
      id: schoolId,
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
      users: [
        {
          id: masterUserId,
          name: masterName,
          email: adminEmail,
          role: 'master',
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
    appState.activeSchoolId = schoolId;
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
        id: masterUserId,
        school_id: schoolId,
        name: masterName,
        email: adminEmail,
        role: 'master',
        password_hash: tempPwd,
        must_change_password: true,
        blocked: false,
        allowed_class_ids: []
      }]);
    }

    closeModal('newSchoolModal');
    refreshAllTablesAndViews();
    openTempPwdPopup(
      '🏫 Escola Cadastrada — Acesso do Usuário Master Gerado',
      `Unidade "${name}" salva no banco de dados sem duplicidade. Repasse as credenciais abaixo ao Usuário Master da escola:`,
      [{ name: masterName, email: adminEmail, roleLabel: '⭐ Usuário Master da Escola', password: tempPwd }]
    );
    notify(`Unidade escolar "${name}" cadastrada com sucesso!`, 'success');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderDeleteSchoolSummaryHtml(schoolObj, isLoading = false) {
  const usersCount = (schoolObj.users || []).length;
  const classesList = schoolObj.classes || [];
  const classesCount = classesList.length;
  const studentsCount = classesList.reduce((acc, c) => acc + (Array.isArray(c.students) ? c.students.length : 0), 0);
  const equipsCount = (schoolObj.equipments || []).length;
  const loansCount = (schoolObj.loans || []).length;
  const logsCount = (schoolObj.logs || []).length;

  const loadingTag = isLoading
    ? '<span class="badge b-amber" style="margin-left:6px;">Consultando totais no Supabase...</span>'
    : '<span class="badge b-red" style="margin-left:6px;">Base completa a ser apagada</span>';

  return `
    <div style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
        <div style="font-size:0.95rem; font-weight:800; color:var(--primary);">🏫 ${escapeHtml(schoolObj.name)} (CIE: ${escapeHtml(schoolObj.cie || '-')})</div>
        ${loadingTag}
      </div>
      <div style="font-size:0.8rem; color:var(--muted); margin-bottom:8px;">
        Regional: <strong>${escapeHtml(schoolObj.de || '-')}</strong>${schoolObj.city ? ' • ' + escapeHtml(schoolObj.city) : ''}
      </div>
      <div class="del-summary-grid">
        <div class="del-summary-item"><strong>${usersCount}</strong><span>Usuário(s)</span></div>
        <div class="del-summary-item"><strong>${classesCount}</strong><span>Turma(s) / ${studentsCount} aluno(s)</span></div>
        <div class="del-summary-item"><strong>${equipsCount}</strong><span>Equipamento(s)</span></div>
        <div class="del-summary-item"><strong>${loansCount}</strong><span>Empréstimo(s)</span></div>
        <div class="del-summary-item"><strong>${logsCount}</strong><span>Log(s) Auditoria</span></div>
      </div>
    </div>`;
}

async function openDeleteSchoolModal(schoolId) {
  if (!isSuperAdmin()) {
    notify('Apenas o Administrador Geral pode excluir unidades escolares.', 'error');
    return;
  }
  const school = (appState.schools || []).find(x => x.id === schoolId);
  if (!school) return;

  pendingDeleteSchoolId = schoolId;
  pendingDeleteSchoolSnapshot = JSON.parse(JSON.stringify(school));

  const summaryBox = document.getElementById('delSchoolSummaryBox');
  const pwdWrap = document.getElementById('delSchoolEditPwdWrap');
  const pwdInp = document.getElementById('delSchoolEditPwdInput');
  const wordInp = document.getElementById('delSchoolConfirmWordInput');
  const confirmBtn = document.getElementById('btnConfirmDeleteSchoolCritical');
  const modal = document.getElementById('deleteSchoolCriticalModal');

  if (pwdInp) pwdInp.value = '';
  if (wordInp) wordInp.value = '';
  if (confirmBtn) {
    confirmBtn.disabled = true;
    confirmBtn.textContent = '🗑️ Confirmar Exclusão Definitiva da Base';
  }
  if (pwdWrap) {
    pwdWrap.classList.toggle('hidden', !appState.editLockPassword);
  }
  if (summaryBox) {
    summaryBox.innerHTML = renderDeleteSchoolSummaryHtml(pendingDeleteSchoolSnapshot, hasSupabase());
  }
  if (modal) modal.classList.remove('hidden');

  if (hasSupabase() && typeof sbRequest === 'function') {
    const q = `school_id=eq.${encodeURIComponent(schoolId)}&select=*`;
    try {
      const [rUsers, rEqs, rClasses, rLoans, rLogs] = await Promise.all([
        sbRequest('users', 'GET', null, q).catch(() => null),
        sbRequest('equipments', 'GET', null, q).catch(() => null),
        sbRequest('classes', 'GET', null, q).catch(() => null),
        sbRequest('loans', 'GET', null, q).catch(() => null),
        sbRequest('logs', 'GET', null, q).catch(() => null)
      ]);
      if (pendingDeleteSchoolId !== schoolId || !pendingDeleteSchoolSnapshot) return;
      if (Array.isArray(rUsers)) pendingDeleteSchoolSnapshot.users = rUsers;
      if (Array.isArray(rEqs)) pendingDeleteSchoolSnapshot.equipments = rEqs;
      if (Array.isArray(rClasses)) pendingDeleteSchoolSnapshot.classes = rClasses;
      if (Array.isArray(rLoans)) pendingDeleteSchoolSnapshot.loans = rLoans;
      if (Array.isArray(rLogs)) pendingDeleteSchoolSnapshot.logs = rLogs;
      if (summaryBox) {
        summaryBox.innerHTML = renderDeleteSchoolSummaryHtml(pendingDeleteSchoolSnapshot, false);
      }
    } catch (e) {
      if (summaryBox && pendingDeleteSchoolSnapshot) {
        summaryBox.innerHTML = renderDeleteSchoolSummaryHtml(pendingDeleteSchoolSnapshot, false);
      }
    }
  }
}

function validateDeleteSchoolModalUI() {
  const word = (document.getElementById('delSchoolConfirmWordInput')?.value || '').trim().toUpperCase();
  const pwd = (document.getElementById('delSchoolEditPwdInput')?.value || '').trim();
  const confirmBtn = document.getElementById('btnConfirmDeleteSchoolCritical');
  if (!confirmBtn) return;
  const wordOk = word === 'EXCLUIR';
  const pwdOk = !appState.editLockPassword || pwd.length > 0;
  confirmBtn.disabled = !(wordOk && pwdOk);
}

function downloadSchoolBackupBeforeDelete() {
  const target = pendingDeleteSchoolSnapshot || (appState.schools || []).find(x => x.id === pendingDeleteSchoolId);
  if (!target) {
    notify('Dados da escola não disponíveis para backup.', 'warning');
    return;
  }
  const filename = `backup_antes_excluir_${target.cie || target.id}_${new Date().toISOString().slice(0, 10)}.json`;
  const content = JSON.stringify(target, null, 2);
  if (typeof triggerDownload === 'function') {
    triggerDownload(content, filename, 'application/json');
  } else {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  notify('Backup completo (.JSON) da unidade escolar baixado!', 'success');
}

async function confirmDeleteSchoolCritical() {
  if (!isSuperAdmin()) {
    notify('Apenas o Administrador Geral pode excluir unidades escolares.', 'error');
    return;
  }
  const schoolId = pendingDeleteSchoolId;
  const school = (appState.schools || []).find(x => x.id === schoolId);
  if (!school) return;

  const word = (document.getElementById('delSchoolConfirmWordInput')?.value || '').trim().toUpperCase();
  if (word !== 'EXCLUIR') {
    notify('Digite a palavra EXCLUIR para confirmar a exclusão definitiva.', 'warning');
    return;
  }

  if (appState.editLockPassword) {
    const typedPwd = (document.getElementById('delSchoolEditPwdInput')?.value || '').trim();
    if (typedPwd !== appState.editLockPassword) {
      notify('Senha de Permissão de Alteração incorreta.', 'error');
      return;
    }
  }

  const confirmBtn = document.getElementById('btnConfirmDeleteSchoolCritical');
  if (confirmBtn) {
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Excluindo base...';
  }

  try {
    if (hasSupabase()) {
      await deleteSchoolFromAllSupabaseTables(schoolId);
    }
    appState.schools = (appState.schools || []).filter(x => x.id !== schoolId);
    if (appState.activeSchoolId === schoolId) {
      appState.activeSchoolId = appState.schools[0]?.id || '';
    }
    saveStateLocalOnly();
    closeModal('deleteSchoolCriticalModal');
    refreshAllTablesAndViews();
    notify(`Unidade "${school.name}" e toda a sua base foram excluídas definitivamente!`, 'success');
  } catch (e) {
    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.textContent = '🗑️ Confirmar Exclusão Definitiva da Base';
    }
    notify(`Erro ao excluir escola no Supabase: ${e.message}`, 'error');
  }
}

async function deleteSchoolById(schoolId) {
  await openDeleteSchoolModal(schoolId);
}

function isSuperAdminLoginIdentifier(rawInput) {
  const clean = String(rawInput || '').trim().toLowerCase();
  if (!clean) return false;
  const sa = appState.superAdmin || createDefaultSuperAdmin();
  return (
    clean === DEFAULT_SUPER_ADMIN_USER ||
    clean === DEFAULT_SUPER_ADMIN_EMAIL ||
    clean === String(sa.username || '').trim().toLowerCase() ||
    clean === String(sa.email || '').trim().toLowerCase()
  );
}

async function handleLogin(ev) {
  ev.preventDefault();
  setLoginSessionExpiredBanner(false);
  const selSchool = document.getElementById('loginSchoolSelect');
  const rawLogin = (document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
  const pwd = document.getElementById('loginPassword')?.value || '';
  const errEl = document.getElementById('loginError');
  const submitBtn = document.querySelector('#loginForm button[type="submit"]');
  if (errEl) errEl.textContent = '';

  const setLoading = loading => {
    if (!submitBtn) return;
    submitBtn.disabled = loading;
    submitBtn.textContent = loading ? 'Verificando acesso...' : 'Entrar no Sistema';
  };

  if (isSuperAdminLoginIdentifier(rawLogin)) {
    if (hasSupabase() && typeof syncSuperAdminFromSupabase === 'function') {
      setLoading(true);
      try {
        await syncSuperAdminFromSupabase();
      } finally {
        setLoading(false);
      }
    }
    const sa = appState.superAdmin || createDefaultSuperAdmin();
    if (String(sa.password || '') !== pwd) {
      if (errEl) errEl.textContent = 'Senha do Administrador Geral inválida.';
      return;
    }

    if (selSchool && selSchool.value && selSchool.value !== '__ADMIN__') {
      appState.activeSchoolId = selSchool.value;
    } else if (!appState.activeSchoolId && appState.schools.length) {
      appState.activeSchoolId = appState.schools[0].id;
    }

    appState.currentUser = {
      id: sa.id || 'sys_super_admin',
      name: sa.name || 'Administrador Geral',
      email: sa.username || DEFAULT_SUPER_ADMIN_USER,
      role: 'super_admin',
      subject: '',
      schoolId: appState.activeSchoolId || SYSTEM_ADMIN_SCHOOL_ID,
      allowedClassIds: []
    };
    saveSession(appState.currentUser);
    startInactivityMonitor();

    if (sa.mustChangePassword) {
      openForcePwdModal(true);
      return;
    }

    enterAuthenticatedShell();
    return;
  }

  if (!appState.schools.length) {
    if (errEl) errEl.textContent = 'Nenhuma unidade escolar cadastrada. Entre primeiro como Administrador (usuário: admin) para cadastrar a escola.';
    return;
  }

  if (selSchool && selSchool.value && selSchool.value !== '__ADMIN__') {
    appState.activeSchoolId = selSchool.value;
  }

  const school = getSchool();
  if (!school || !school.id) {
    if (errEl) errEl.textContent = 'Selecione a sua Unidade Escolar antes de entrar.';
    return;
  }

  let user = (school.users || []).find(u => String(u.email || '').trim().toLowerCase() === rawLogin);

  if ((!user || String(user.password || '') !== pwd) && hasSupabase()) {
    setLoading(true);
    try {
      if (typeof syncSchoolUsersFromSupabase === 'function') {
        await syncSchoolUsersFromSupabase(school.id);
      }
      user = (school.users || []).find(u => String(u.email || '').trim().toLowerCase() === rawLogin);

      if (!user && typeof sbRequest === 'function') {
        const matches = await sbRequest('users', 'GET', null, `email=ilike.${encodeURIComponent(rawLogin)}&select=school_id,email`).catch(() => []);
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
      errEl.textContent = 'Usuário não encontrado nesta unidade escolar. Verifique o e-mail ou procure o Usuário Master / Administrador.';
    }
    return;
  }
  if (user.blocked) {
    if (errEl) errEl.textContent = 'Este usuário está bloqueado. Procure o Usuário Master ou o Administrador Geral.';
    return;
  }
  if (String(user.password || '') !== pwd) {
    if (errEl) errEl.textContent = 'Usuário ou senha inválidos.';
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
  startInactivityMonitor();

  if (user.mustChangePassword) {
    openForcePwdModal(false);
    return;
  }

  enterAuthenticatedShell();
}

function openForcePwdModal(isSuperAdminSetup = false) {
  const titleEl = document.getElementById('forcePwdModalTitle');
  const descEl = document.getElementById('forcePwdModalDesc');
  if (titleEl) {
    titleEl.textContent = isSuperAdminSetup
      ? '🔒 Primeiro Acesso do Administrador: Defina sua Senha Definitiva'
      : '🔒 Primeiro Acesso: Defina sua Nova Senha';
  }
  if (descEl) {
    descEl.textContent = isSuperAdminSetup
      ? 'A senha inicial provisória do Administrador deve ser substituída por uma senha forte antes de cadastrar unidades escolares.'
      : 'Por segurança, substitua a senha provisória por uma senha pessoal forte.';
  }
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
  const curr = appState.currentUser;
  if (!curr) return;

  if (curr.role === 'super_admin') {
    appState.superAdmin.password = p1;
    appState.superAdmin.mustChangePassword = false;
    saveStateLocalOnly();
    if (hasSupabase()) {
      await syncSuperAdminToSupabase();
    }
    closeModal('forcePwdModal');
    enterAuthenticatedShell();
    notify('Senha definitiva do Administrador Geral salva com sucesso!', 'success');
    return;
  }

  const school = getSchool();
  const user = (school.users || []).find(u => u.id === curr.id || u.email === curr.email);
  if (user) {
    user.password = p1;
    user.mustChangePassword = false;
    saveStateLocalOnly();
    if (hasSupabase()) {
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
  setLoginSessionExpiredBanner(false);
  const authScreen = document.getElementById('authScreen');
  const appShell = document.getElementById('appShell');
  if (authScreen) authScreen.classList.add('hidden');
  if (appShell) appShell.classList.remove('hidden');

  startInactivityMonitor();
  applySchoolBranding();
  applyRolePermissionsUI();
  renderSchoolSelector();
  refreshNewUserTempPwd();
  toggleNewUserClassPicker();

  if (isSuperAdmin() && (!appState.schools || appState.schools.length === 0)) {
    switchTab('admin');
    if (typeof showAdminSub === 'function') showAdminSub('sync');
    openNewSchoolModal();
  } else {
    switchTab('classroom');
  }
}

function applySchoolBranding() {
  const s = getSchool();
  const u = appState.currentUser;

  const hdrName = document.getElementById('hdrSchoolName');
  const hdrUser = document.getElementById('hdrUserInfo');
  const hdrLogo = document.getElementById('hdrSchoolLogo');
  const footerInfo = document.getElementById('footerSchoolInfo');

  const avatarEl = document.getElementById('hdrUserAvatar');
  const nameEl = document.getElementById('hdrUserName');
  const roleBadgeEl = document.getElementById('hdrUserRoleBadge');
  const emailEl = document.getElementById('hdrUserEmail');

  if (hdrName) {
    hdrName.textContent = s && s.id
      ? `${s.name} • CIE ${s.cie || '-'}`
      : 'Administração Geral • Nenhuma Escola Cadastrada';
  }
  if (hdrUser) {
    hdrUser.textContent = s && s.id
      ? (s.de ? `Regional: ${s.de}${s.city ? ' • ' + s.city : ''}` : 'Controle de Equipamentos')
      : 'Cadastre a primeira Unidade Escolar na aba Administração';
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
    if (s && s.id && s.logoDataUrl) {
      hdrLogo.src = s.logoDataUrl;
      hdrLogo.classList.remove('hidden');
    } else {
      hdrLogo.src = '';
      hdrLogo.classList.add('hidden');
    }
  }
  if (footerInfo) {
    footerInfo.textContent = s && s.id
      ? `${s.name} • CIE ${s.cie || '-'} • Sincronização em Tempo Real`
      : 'SIGE-Tech • Administração Geral';
  }
}

function applyRolePermissionsUI() {
  const role = String(appState.currentUser?.role || 'professor').toLowerCase();
  const isAdminOrMaster = isAdminLikeRole(role);
  const isRestrictedOp = isOperationalRestrictedRole(role);

  const show = (id, visible) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (visible) el.classList.remove('hidden');
    else el.classList.add('hidden');
  };

  show('tabBtnClassroom', true);
  show('tabBtnLive', true);
  show('tabBtnCustody', isAdminOrMaster || isRestrictedOp);
  show('tabBtnInventory', isAdminOrMaster);
  show('tabBtnReports', isAdminOrMaster || isRestrictedOp);
  show('tabBtnLabels', isAdminOrMaster);
  show('tabBtnCards', isAdminOrMaster);
  show('tabBtnLogs', isAdminOrMaster);
  show('tabBtnAdmin', isAdminOrMaster);

  const masterOpt = document.getElementById('usrRoleMasterOption');
  if (masterOpt) {
    masterOpt.disabled = !isSuperAdmin();
    masterOpt.hidden = !isSuperAdmin();
  }

  const schoolsPanel = document.getElementById('superAdminSchoolsPanel');
  if (schoolsPanel) {
    schoolsPanel.classList.toggle('hidden', !isSuperAdmin());
  }
}

function restoreSavedSessionIfValid() {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY) || localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return;

    if (hasSessionExpiredByInactivity()) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
      setLoginSessionExpiredBanner(true);
      return;
    }

    const sess = JSON.parse(raw);
    if (!sess || !sess.email) return;

    if (sess.role === 'super_admin') {
      const sa = appState.superAdmin || createDefaultSuperAdmin();
      appState.currentUser = {
        id: sa.id,
        name: sa.name,
        email: sa.username || DEFAULT_SUPER_ADMIN_USER,
        role: 'super_admin',
        subject: '',
        schoolId: appState.activeSchoolId || SYSTEM_ADMIN_SCHOOL_ID,
        allowedClassIds: []
      };
      startInactivityMonitor();
      if (sa.mustChangePassword) openForcePwdModal(true);
      else enterAuthenticatedShell();
      return;
    }

    if (!sess.schoolId) return;
    const school = (appState.schools || []).find(s => s.id === sess.schoolId && !isFictitiousSchool(s));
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
    startInactivityMonitor();
    if (user.mustChangePassword) {
      openForcePwdModal(false);
    } else {
      enterAuthenticatedShell();
    }
  } catch (e) {}
}

function saveSession(userObj) {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(userObj));
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(userObj));
    localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
  } catch (e) {}
}

function logout(reason = 'manual') {
  stopInactivityMonitor();
  if (typeof stopQrCamera === 'function') stopQrCamera();
  closeModal('forcePwdModal');
  closeModal('deleteSchoolCriticalModal');
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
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

  setLoginSessionExpiredBanner(reason === 'inactivity');
  renderSchoolSelector();
}

function switchTab(tabName) {
  if (typeof stopQrCamera === 'function') stopQrCamera();
  const role = String(appState.currentUser?.role || 'professor').toLowerCase();
  const isAdminOrMaster = isAdminLikeRole(role);
  const isRestrictedOp = isOperationalRestrictedRole(role);

  const masterOnlyTabs = ['inventory', 'labels', 'cards', 'logs', 'admin'];
  const operationalTabs = ['custody', 'reports'];

  if (masterOnlyTabs.includes(tabName) && !isAdminOrMaster) {
    notify('Acesso restrito ao Usuário Master ou Administrador Geral.', 'warning');
    tabName = 'classroom';
  }
  if (operationalTabs.includes(tabName) && !isAdminOrMaster && !isRestrictedOp) {
    notify('Acesso restrito ao perfil autorizado.', 'warning');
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

function refreshAllTablesAndViews() {
  renderSchoolSelector();
  if (typeof applySchoolBranding === 'function' && appState.currentUser) applySchoolBranding();
  if (typeof renderSchoolsAdminTable === 'function') renderSchoolsAdminTable();
  if (typeof renderAdminAll === 'function') renderAdminAll();
  if (typeof initClassroomTab === 'function' && appState.currentUser) initClassroomTab();
  if (typeof renderLivePosse === 'function' && appState.currentUser) renderLivePosse();
  if (typeof initCustodyTab === 'function' && appState.currentUser) initCustodyTab();
  if (typeof renderGeneralInventory === 'function') renderGeneralInventory();
  if (typeof initReportsTab === 'function') initReportsTab();
  if (typeof renderLogs === 'function') renderLogs();
  if (typeof initLabelsTab === 'function') initLabelsTab();
  if (typeof initCardsTab === 'function') initCardsTab();
}
