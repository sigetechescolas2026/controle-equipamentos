// app.js — SIGE-Tech v51 (Limpeza total de senha no Logout, Regra de Senha Forte e Exclusões Diretas no Banco)

function notify(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function isSuperAdminUser() {
  return !!(typeof appState !== 'undefined' && (
    appState.isSuperAdmin === true ||
    appState.currentUser?.role === 'super_admin' ||
    appState.currentUser?.id === 'super_admin'
  ));
}

// ==================== VALIDADOR CENTRAL DE SENHA FORTE ====================
function validateStrongPassword(password) {
  const pwd = String(password || '');
  if (pwd.length < 8) {
    return { valid: false, reason: 'A senha deve ter no mínimo 8 caracteres.' };
  }
  if (!/[A-Z]/.test(pwd)) {
    return { valid: false, reason: 'A senha deve conter pelo menos 1 letra MAIÚSCULA (A-Z).' };
  }
  if (!/[a-z]/.test(pwd)) {
    return { valid: false, reason: 'A senha deve conter pelo menos 1 letra minúscula (a-z).' };
  }
  if (!/[0-9]/.test(pwd)) {
    return { valid: false, reason: 'A senha deve conter pelo menos 1 número (0-9).' };
  }
  if (!/[^A-Za-z0-9]/.test(pwd)) {
    return { valid: false, reason: 'A senha deve conter pelo menos 1 caractere especial (ex: @, #, $, !, %, &).' };
  }
  const weakList = ['12345678', 'admin123', 'admin@123', 'senha123', 'senha@123', 'qwerty123', 'mudar123'];
  if (weakList.includes(pwd.toLowerCase())) {
    return { valid: false, reason: 'Esta senha é muito comum. Escolha uma combinação mais segura.' };
  }
  return { valid: true, reason: '' };
}

function clearAllAuthInputs() {
  const fieldIds = [
    'loginEmail',
    'loginPassword',
    'regPassword',
    'firstAccessNewPwd',
    'firstAccessConfirmPwd',
    'resetOfflineKeyInput',
    'resetOfflineNewPwd',
    'sbTokenNewPwd',
    'sbTokenConfirmPwd',
    'userPasswordInput',
    'cfgSuperAdminNewPwd',
    'cfgSuperAdminConfirmPwd',
    'deleteSchoolAdminPwdInput'
  ];
  fieldIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.value = '';
      el.defaultValue = '';
    }
  });
  document.getElementById('loginForm')?.reset();
  document.getElementById('registerForm')?.reset();
}

// ==================== PROTEÇÃO CONTRA ESCOLA NULA & LOGOUT SEGURO ====================
(function installNullSchoolGuards() {
  const origGetSchool = typeof window.getSchool === 'function' ? window.getSchool : null;
  window.getSchool = function () {
    const res = origGetSchool ? origGetSchool() : null;
    if (res) return res;
    if (typeof appState !== 'undefined' && Array.isArray(appState.schools)) {
      const valid = appState.schools.filter(s => s && (typeof isFictitiousSchool !== 'function' || !isFictitiousSchool(s)));
      if (valid.length > 0) {
        appState.activeSchoolId = valid[0].id;
        return valid[0];
      }
    }
    return null;
  };

  const origRenderSchoolSelector = typeof window.renderSchoolSelector === 'function' ? window.renderSchoolSelector : null;
  window.renderSchoolSelector = function () {
    const s = window.getSchool();
    if (!s) {
      const sel = document.getElementById('schoolSelector');
      if (sel) {
        sel.innerHTML = '<option value="">Nenhuma Unidade Escolar Cadastrada</option>';
      }
      const nameEl = document.getElementById('headerSchoolName');
      const metaEl = document.getElementById('headerSchoolMeta');
      const logoImg = document.getElementById('headerSchoolLogo');
      const logoPh = document.getElementById('headerSchoolLogoPlaceholder');
      if (nameEl) nameEl.textContent = 'Administração Central (Sem Escola)';
      if (metaEl) metaEl.textContent = 'Cadastre a primeira Unidade Escolar na aba Administração';
      if (logoImg) { logoImg.src = ''; logoImg.classList.add('hidden'); }
      if (logoPh) logoPh.classList.remove('hidden');
      return;
    }

    const logoImg = document.getElementById('headerSchoolLogo');
    const logoPh = document.getElementById('headerSchoolLogoPlaceholder');
    if (logoImg && logoPh) {
      if (s.logoDataUrl) {
        logoImg.src = s.logoDataUrl;
        logoImg.classList.remove('hidden');
        logoPh.classList.add('hidden');
      } else {
        logoImg.src = '';
        logoImg.classList.add('hidden');
        logoPh.classList.remove('hidden');
      }
    }

    if (origRenderSchoolSelector) {
      try {
        origRenderSchoolSelector();
      } catch (e) {
        console.warn('Aviso em renderSchoolSelector:', e);
      }
    }
  };

  const origRenderCustodyView = typeof window.renderCustodyView === 'function' ? window.renderCustodyView : null;
  window.renderCustodyView = function () {
    const s = window.getSchool();
    if (!s) {
      const tbody = document.getElementById('custodyTableBody');
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px;">Cadastre ou selecione uma Unidade Escolar para gerenciar termos de posse.</td></tr>';
      }
      return;
    }
    if (origRenderCustodyView) {
      try {
        origRenderCustodyView();
      } catch (e) {
        console.warn('Aviso em renderCustodyView:', e);
      }
    }
  };

  // Sobrescreve handleLogout garantindo limpeza total dos campos de senha
  window.handleLogout = function () {
    try {
      const s = window.getSchool();
      if (s && s.id && typeof appendAuditLog === 'function' && typeof appState !== 'undefined' && appState.currentUser) {
        appendAuditLog('LOGOUT', '-', appState.currentUser.name, s.name, 'Saída do sistema');
      }
    } catch (_) {}

    if (typeof appState !== 'undefined') {
      appState.currentUser = null;
      appState.isSuperAdmin = false;
    }
    try {
      sessionStorage.removeItem('sige_tech_session');
      localStorage.removeItem('sige_tech_session');
    } catch (_) {}

    clearAllAuthInputs();

    document.getElementById('appWrapper')?.classList.add('hidden');
    document.getElementById('loginScreen')?.classList.remove('hidden');

    if (typeof renderRoleSpecificLoginScreen === 'function') {
      try {
        renderRoleSpecificLoginScreen();
      } catch (_) {}
    }

    clearAllAuthInputs();
    setTimeout(clearAllAuthInputs, 60);
    notify('Sessão encerrada com segurança.', 'info');
  };
})();

// ==================== INTERCEPTAÇÃO DE SENHA FORTE NOS FLUXOS DE AUTH ====================
(function installStrongPasswordWrappers() {
  const origHandlePublicRegister = typeof window.handlePublicRegisterSubmit === 'function' ? window.handlePublicRegisterSubmit : null;
  if (origHandlePublicRegister) {
    window.handlePublicRegisterSubmit = function (event) {
      if (event) event.preventDefault();
      const pwd = document.getElementById('regPassword')?.value || '';
      const check = validateStrongPassword(pwd);
      if (!check.valid) {
        notify(`⚠️ Senha fraca: ${check.reason}`, 'error');
        document.getElementById('regPassword')?.focus();
        return;
      }
      return origHandlePublicRegister(event);
    };
  }

  const origSaveFirstAccess = typeof window.saveFirstAccessPassword === 'function' ? window.saveFirstAccessPassword : null;
  if (origSaveFirstAccess) {
    window.saveFirstAccessPassword = function () {
      const pwd = document.getElementById('firstAccessNewPwd')?.value || '';
      const check = validateStrongPassword(pwd);
      if (!check.valid) {
        notify(`⚠️ Senha fraca: ${check.reason}`, 'error');
        document.getElementById('firstAccessNewPwd')?.focus();
        return;
      }
      return origSaveFirstAccess();
    };
  }

  const origApplyOfflineReset = typeof window.applyOfflineRecoveryKeyReset === 'function' ? window.applyOfflineRecoveryKeyReset : null;
  if (origApplyOfflineReset) {
    window.applyOfflineRecoveryKeyReset = function () {
      const pwd = document.getElementById('resetOfflineNewPwd')?.value || '';
      const check = validateStrongPassword(pwd);
      if (!check.valid) {
        notify(`⚠️ Senha fraca: ${check.reason}`, 'error');
        document.getElementById('resetOfflineNewPwd')?.focus();
        return;
      }
      return origApplyOfflineReset();
    };
  }

  const origConfirmSbTokenPwd = typeof window.confirmSupabaseTokenNewPassword === 'function' ? window.confirmSupabaseTokenNewPassword : null;
  if (origConfirmSbTokenPwd) {
    window.confirmSupabaseTokenNewPassword = function () {
      const pwd = document.getElementById('sbTokenNewPwd')?.value || '';
      const check = validateStrongPassword(pwd);
      if (!check.valid) {
        notify(`⚠️ Senha fraca: ${check.reason}`, 'error');
        document.getElementById('sbTokenNewPwd')?.focus();
        return;
      }
      return origConfirmSbTokenPwd();
    };
  }

  const origChangeSuperAdminPwd = typeof window.changeSuperAdminPasswordFromAdmin === 'function' ? window.changeSuperAdminPasswordFromAdmin : null;
  if (origChangeSuperAdminPwd) {
    window.changeSuperAdminPasswordFromAdmin = function () {
      const pwd = document.getElementById('cfgSuperAdminNewPwd')?.value || '';
      const check = validateStrongPassword(pwd);
      if (!check.valid) {
        notify(`⚠️ Senha fraca: ${check.reason}`, 'error');
        document.getElementById('cfgSuperAdminNewPwd')?.focus();
        return;
      }
      return origChangeSuperAdminPwd();
    };
  }
})();

// ==================== REGRA DE SEGURANÇA: EXCLUSÃO DE UNIDADE ESCOLAR ====================
window.pendingDeleteSchoolId = window.pendingDeleteSchoolId || '';

function alertUnauthorizedSchoolDeleteAttempt(actionLabel = 'excluir uma Unidade Escolar') {
  const actor = appState?.currentUser?.name || 'Usuário Desconhecido';
  const role = appState?.currentUser?.role || 'desconhecido';
  const s = typeof getSchool === 'function' ? getSchool() : null;

  if (s && s.id) {
    appendAuditLog(
      'TENTATIVA_BLOQUEADA_EXCLUSAO_ESCOLA',
      s.cie || '-',
      actor,
      s.name,
      `Bloqueada tentativa não autorizada de ${actionLabel} pelo perfil "${role}".`
    );
  }

  alert(
    '🚨 ALERTA DE SEGURANÇA — PERMISSÃO NEGADA\n\n' +
    'Você não possui autorização para excluir uma Unidade Escolar.\n' +
    'A exclusão definitiva de escolas e seus respectivos bancos de dados é uma operação crítica restrita exclusivamente ao Administrador Geral do Sistema (Super Admin).\n\n' +
    'Esta tentativa foi bloqueada e registrada na Trilha de Auditoria.'
  );
  notify('🚨 Acesso negado: somente o Super Admin pode excluir Unidades Escolares.', 'error');
}

function openDeleteSchoolModal(schoolId) {
  if (!isSuperAdminUser()) {
    alertUnauthorizedSchoolDeleteAttempt('abrir exclusão de Unidade Escolar');
    return;
  }

  const target = (appState?.schools || []).find(sc => sc.id === schoolId);
  if (!target) {
    notify('Unidade Escolar não encontrada.', 'error');
    return;
  }

  window.pendingDeleteSchoolId = target.id;
  const descEl = document.getElementById('deleteSchoolModalDesc');
  if (descEl) {
    descEl.innerHTML = `
      Você está prestes a <strong>excluir permanentemente</strong> a Unidade Escolar:<br/>
      <strong>${escapeHtml(target.name)}</strong> (CIE: <strong>${escapeHtml(target.cie || '-')}</strong>)<br/><br/>
      <span style="color:#b91c1c;">Esta ação apagará diretamente do banco de dados todos os usuários, turmas, alunos, inventário, empréstimos, termos de posse e logs vinculados a esta escola.</span>
    `;
  }

  const cieInp = document.getElementById('deleteSchoolConfirmNameInput');
  const pwdInp = document.getElementById('deleteSchoolAdminPwdInput');
  if (cieInp) cieInp.value = '';
  if (pwdInp) pwdInp.value = '';

  document.getElementById('deleteSchoolConfirmModal')?.classList.remove('hidden');
}

async function confirmDeleteSchool() {
  if (!isSuperAdminUser()) {
    alertUnauthorizedSchoolDeleteAttempt('confirmar exclusão de Unidade Escolar');
    return;
  }

  const target = (appState?.schools || []).find(sc => sc.id === window.pendingDeleteSchoolId);
  if (!target) {
    notify('Unidade Escolar não encontrada.', 'error');
    return;
  }

  const typedCie = (document.getElementById('deleteSchoolConfirmNameInput')?.value || '').trim();
  const typedPwd = (document.getElementById('deleteSchoolAdminPwdInput')?.value || '').trim();

  if (!typedCie || typedCie !== String(target.cie || '').trim()) {
    notify(`O código CIE digitado não confere. Digite exatamente: ${target.cie || ''}`, 'error');
    return;
  }

  if (!typedPwd) {
    notify('Informe a senha do Administrador Geral (admin) para confirmar.', 'error');
    return;
  }

  let pwdOk = false;
  const storedHash = appState?.superAdmin?.passwordHash || appState?.superAdmin?.password || '';
  if (typeof hashPasswordSha256 === 'function') {
    const h = await hashPasswordSha256(typedPwd);
    pwdOk = (h === storedHash) || (typedPwd === 'admin123' && !storedHash);
  } else {
    pwdOk = (typedPwd === storedHash) || (typedPwd === 'admin123');
  }

  if (!pwdOk) {
    notify('Senha do Administrador Geral incorreta.', 'error');
    return;
  }

  const btn = document.getElementById('confirmDeleteSchoolBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Excluindo do Banco...';
  }

  try {
    if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbDelete === 'function') {
      const filter = `school_id=eq.${encodeURIComponent(target.id)}`;
      const childTables = [
        'audit_logs',
        'custody_terms',
        'bookings',
        'loans',
        'students',
        'classes',
        'equipments',
        'users'
      ];
      for (const tbl of childTables) {
        try {
          await sbDelete(tbl, filter);
        } catch (errChild) {
          console.warn(`Aviso ao limpar tabela ${tbl}:`, errChild);
        }
      }
      await sbDelete('schools', `id=eq.${encodeURIComponent(target.id)}`);
    }

    appState.schools = (appState.schools || []).filter(sc => sc.id !== target.id);
    if (appState.activeSchoolId === target.id) {
      appState.activeSchoolId = appState.schools[0]?.id || '';
    }
    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

    if (typeof closeModal === 'function') closeModal('deleteSchoolConfirmModal');
    renderSchoolsAdminTable();
    if (typeof renderSchoolSelector === 'function') renderSchoolSelector();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();

    notify(`✅ Unidade Escolar "${target.name}" excluída definitivamente do sistema e do banco!`, 'success');
  } catch (err) {
    console.error('Erro ao excluir escola:', err);
    notify('Erro ao excluir Unidade Escolar no banco de dados.', 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Excluir Definitivamente';
    }
  }
}

// ==================== AUDITORIA & DASHBOARD ====================
function appendAuditLog(action, patrimony, actorName, schoolName, details) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;
  if (!Array.isArray(s.logs)) s.logs = [];

  const logEntry = {
    id: 'log_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    timestamp: new Date().toISOString(),
    action: String(action || 'ACAO'),
    patrimony: String(patrimony || '-'),
    user: String(actorName || appState?.currentUser?.name || 'Sistema'),
    schoolName: String(schoolName || s.name || ''),
    details: String(details || '')
  };

  s.logs.unshift(logEntry);
  if (s.logs.length > 1500) {
    s.logs = s.logs.slice(0, 1500);
  }
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    sbUpsert('audit_logs', [{
      id: logEntry.id,
      school_id: s.id,
      timestamp: logEntry.timestamp,
      action: logEntry.action,
      patrimony: logEntry.patrimony,
      actor_name: logEntry.user,
      details: logEntry.details
    }]).catch(() => {});
  }
}

function renderLogs() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const tbody = document.getElementById('logsTableBody');
  if (!tbody) return;
  if (!s) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px;">Nenhuma Unidade Escolar selecionada.</td></tr>';
    return;
  }

  const q = (document.getElementById('logsSearchInput')?.value || '').trim().toLowerCase();
  let logs = Array.isArray(s.logs) ? [...s.logs] : [];
  if (q) {
    logs = logs.filter(l =>
      String(l.action || '').toLowerCase().includes(q) ||
      String(l.patrimony || '').toLowerCase().includes(q) ||
      String(l.user || '').toLowerCase().includes(q) ||
      String(l.details || '').toLowerCase().includes(q)
    );
  }

  if (!logs.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:20px;">Nenhum registro de auditoria encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = logs.slice(0, 300).map(l => `
    <tr>
      <td>${typeof formatDateTimeBr === 'function' ? formatDateTimeBr(l.timestamp) : l.timestamp}</td>
      <td><span class="badge badge-info">${escapeHtml(l.action)}</span></td>
      <td><strong>${escapeHtml(l.patrimony || '-')}</strong></td>
      <td>${escapeHtml(l.user || '-')}</td>
      <td>${escapeHtml(l.details || '')}</td>
    </tr>
  `).join('');
}

function exportLogsCsv() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !Array.isArray(s.logs) || !s.logs.length) {
    notify('Não há registros de auditoria para exportar.', 'warning');
    return;
  }
  const header = ['Data/Hora', 'Acao', 'Patrimonio', 'Usuario', 'Detalhes'];
  const rows = s.logs.map(l => [
    typeof formatDateTimeBr === 'function' ? formatDateTimeBr(l.timestamp) : l.timestamp,
    l.action,
    l.patrimony,
    l.user,
    l.details
  ].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(';'));

  const csvContent = '\uFEFF' + [header.join(';'), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Auditoria_SIGE_Tech_${(s.cie || 'Escola')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function renderDashboard() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const equips = s ? (s.equipments || []) : [];
  const total = equips.length;
  const avail = equips.filter(e => e.status === 'disponivel').length;
  const loaned = equips.filter(e => e.status === 'emprestado').length;
  const custody = equips.filter(e => e.status === 'posse').length;
  const maint = equips.filter(e => e.status === 'manutencao' || e.status === 'danificado' || e.status === 'baixado').length;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setTxt('kpiTotalEquip', total);
  setTxt('kpiAvailEquip', avail);
  setTxt('kpiLoanedEquip', loaned);
  setTxt('kpiCustodyEquip', custody);
  setTxt('kpiMaintEquip', maint);

  const catBox = document.getElementById('dashboardCategoryBars');
  if (catBox) {
    const counts = {};
    equips.forEach(e => {
      const c = e.category || 'Outro';
      counts[c] = (counts[c] || 0) + 1;
    });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (!entries.length) {
      catBox.innerHTML = '<p class="muted-hint">Nenhum equipamento cadastrado no inventário.</p>';
    } else {
      catBox.innerHTML = entries.map(([cat, qty]) => {
        const pct = total > 0 ? Math.round((qty / total) * 100) : 0;
        return `
          <div class="bar-row">
            <div class="bar-label"><span>${escapeHtml(cat)}</span><strong>${qty} (${pct}%)</strong></div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
          </div>
        `;
      }).join('');
    }
  }

  const rankBox = document.getElementById('dashboardTopClassesList');
  if (rankBox) {
    const classCounts = {};
    (s?.loans || []).forEach(l => {
      const k = l.className || 'Sem Turma';
      classCounts[k] = (classCounts[k] || 0) + 1;
    });
    const sorted = Object.entries(classCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (!sorted.length) {
      rankBox.innerHTML = '<p class="muted-hint">Nenhum empréstimo registrado até o momento.</p>';
    } else {
      rankBox.innerHTML = sorted.map(([clsName, qty], idx) => `
        <div class="ranking-item">
          <span><strong>#${idx + 1}</strong> ${escapeHtml(clsName)}</span>
          <span class="badge badge-info">${qty} empréstimo(s)</span>
        </div>
      `).join('');
    }
  }
}

// ==================== ADMINISTRAÇÃO DE ESCOLAS, BRASÃO E LIMPEZA ====================
function renderSchoolsAdminTable() {
  const tbody = document.getElementById('schoolsAdminTableBody');
  if (!tbody || typeof appState === 'undefined') return;
  const schools = (appState.schools || []).filter(s => s && (typeof isFictitiousSchool !== 'function' || !isFictitiousSchool(s)));
  const canDeleteSchool = isSuperAdminUser();

  if (!schools.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:18px;">Nenhuma Unidade Escolar cadastrada. Clique em "+ Cadastrar Nova Escola".</td></tr>';
    return;
  }

  tbody.innerHTML = schools.map(sc => {
    const isActive = sc.id === appState.activeSchoolId;
    return `
      <tr>
        <td><strong>${escapeHtml(sc.name)}</strong> ${isActive ? '<span class="badge badge-success">Ativa</span>' : ''}</td>
        <td>${escapeHtml(sc.cie || '-')}</td>
        <td>${escapeHtml(sc.de || '-')}</td>
        <td>${(sc.users || []).length} usuários • ${(sc.equipments || []).length} equip.</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${!isActive ? `<button type="button" class="btn btn-outline btn-xs" onclick="switchActiveSchoolAsSuperAdmin('${escapeHtml(sc.id)}')">Acessar</button>` : ''}
            <button type="button" class="btn btn-secondary btn-xs" onclick="openNewSchoolModal('${escapeHtml(sc.id)}')">Editar</button>
            ${canDeleteSchool
              ? `<button type="button" class="btn btn-danger btn-xs" onclick="openDeleteSchoolModal('${escapeHtml(sc.id)}')">🗑️ Excluir Escola</button>`
              : `<button type="button" class="btn btn-outline btn-xs" style="color:#991b1b;border-color:#fecaca;" onclick="alertUnauthorizedSchoolDeleteAttempt('excluir a escola ${escapeHtml(sc.name)}')">🔒 Excluir</button>`}
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function populateSyncFields() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v || '';
  };

  setVal('cfgSchoolName', s?.name || '');
  setVal('cfgSchoolCie', s?.cie || '');
  setVal('cfgSchoolDe', s?.de || '');
  setVal('cfgSchoolCity', s?.city || '');
  setVal('cfgSchoolPhone', s?.phone || '');
  setVal('cfgSchoolEmail', s?.schoolEmail || '');
  setVal('cfgSchoolAddress', s?.address || '');

  const updatePreview = (imgId, dataUrl) => {
    const img = document.getElementById(imgId);
    if (!img) return;
    if (dataUrl) {
      img.src = dataUrl;
      img.classList.remove('hidden');
    } else {
      img.src = '';
      img.classList.add('hidden');
    }
  };
  updatePreview('previewLogoSchool', s?.logoDataUrl);
  updatePreview('previewLogoSeduc', s?.seducLogoDataUrl);
  updatePreview('previewLogoSalaFuturo', s?.salaFuturoLogoDataUrl);

  setVal('cfgSupabaseUrl', appState?.supabaseConfig?.url || '');
  setVal('cfgSupabaseKey', appState?.supabaseConfig?.anonKey || '');

  renderSubjectsAndSlotsAdmin();
}

async function saveSchoolIdentityConfig() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) {
    notify('Cadastre ou selecione uma Unidade Escolar antes de salvar.', 'warning');
    return;
  }

  s.name = (document.getElementById('cfgSchoolName')?.value || '').trim() || s.name;
  s.cie = (document.getElementById('cfgSchoolCie')?.value || '').trim();
  s.de = (document.getElementById('cfgSchoolDe')?.value || '').trim();
  s.city = (document.getElementById('cfgSchoolCity')?.value || '').trim();
  s.phone = (document.getElementById('cfgSchoolPhone')?.value || '').trim();
  s.schoolEmail = (document.getElementById('cfgSchoolEmail')?.value || '').trim();
  s.address = (document.getElementById('cfgSchoolAddress')?.value || '').trim();

  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('schools', [{
      id: s.id,
      name: s.name,
      cie: s.cie,
      de: typeof serializeSchoolDe === 'function' ? serializeSchoolDe(s) : s.de,
      logo_data_url: s.logoDataUrl || ''
    }]);
  }
  if (typeof renderSchoolSelector === 'function') renderSchoolSelector();
  notify('Identidade e dados da Unidade Escolar salvos no banco!', 'success');
}

function handleSchoolImageUpload(event, fieldName) {
  const file = event.target.files?.[0];
  if (!file) return;
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) {
    notify('Cadastre uma Unidade Escolar primeiro.', 'warning');
    return;
  }
  const reader = new FileReader();
  reader.onload = async (e) => {
    s[fieldName] = e.target.result;
    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
    populateSyncFields();
    if (typeof renderSchoolSelector === 'function') renderSchoolSelector();
    if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
      await sbUpsert('schools', [{
        id: s.id,
        name: s.name,
        cie: s.cie,
        de: typeof serializeSchoolDe === 'function' ? serializeSchoolDe(s) : s.de,
        logo_data_url: s.logoDataUrl || ''
      }]);
    }
    notify('Brasão / Imagem atualizada e sincronizada com o banco!', 'success');
  };
  reader.readAsDataURL(file);
}

async function clearSchoolImage(fieldName) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const labels = {
    logoDataUrl: 'Brasão / Logo da Escola',
    seducLogoDataUrl: 'Logo Secretaria / SEDUC',
    salaFuturoLogoDataUrl: 'Logo Sala do Futuro'
  };

  if (!confirm(`Deseja excluir o "${labels[fieldName] || 'Brasão'}" desta Unidade Escolar?`)) return;

  s[fieldName] = '';
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  populateSyncFields();
  if (typeof renderSchoolSelector === 'function') renderSchoolSelector();

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('schools', [{
      id: s.id,
      name: s.name,
      cie: s.cie,
      de: typeof serializeSchoolDe === 'function' ? serializeSchoolDe(s) : s.de,
      logo_data_url: s.logoDataUrl || ''
    }]);
  }

  appendAuditLog('BRASAO_EXCLUIDO', s.cie || '-', appState?.currentUser?.name || 'Sistema', s.name, `Excluído ${labels[fieldName] || fieldName}`);
  notify(`${labels[fieldName] || 'Imagem'} excluído com sucesso do banco!`, 'success');
}

// ==================== OUTROS PONTOS DE EXCLUSÃO NA ABA ADMIN ====================
async function adminClearAuditLogsDb() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;
  if (!confirm(`Deseja excluir TODO o histórico da Trilha de Auditoria da escola "${s.name}"? Esta ação não pode ser desfeita.`)) return;

  s.logs = [];
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbDelete === 'function') {
    await sbDelete('audit_logs', `school_id=eq.${encodeURIComponent(s.id)}`);
  }

  renderLogs();
  notify('Trilha de Auditoria limpa no sistema e no banco de dados!', 'success');
}

async function adminClearReturnedLoansHistoryDb() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;
  const returned = (s.loans || []).filter(l => l.status === 'devolvido');
  if (!returned.length) {
    notify('Não há empréstimos devolvidos para excluir.', 'info');
    return;
  }
  if (!confirm(`Deseja excluir ${returned.length} registro(s) de empréstimos JÁ DEVOLVIDOS do histórico? (Empréstimos em andamento serão mantidos.)`)) return;

  s.loans = (s.loans || []).filter(l => l.status !== 'devolvido');
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbDelete === 'function') {
    await sbDelete('loans', `school_id=eq.${encodeURIComponent(s.id)}&status=eq.devolvido`);
  }

  appendAuditLog('LIMPEZA_HISTORICO_LOANS', `${returned.length} registros`, appState?.currentUser?.name || 'Sistema', s.name, 'Exclusão de histórico de empréstimos devolvidos');
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify(`${returned.length} registro(s) devolvido(s) excluído(s) do banco!`, 'success');
}

async function adminClearCanceledBookingsDb() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;
  const canceled = (s.bookings || []).filter(b => b.status === 'cancelada' || b.status === 'concluida');
  if (!canceled.length) {
    notify('Não há agendamentos encerrados ou cancelados para excluir.', 'info');
    return;
  }
  if (!confirm(`Deseja excluir ${canceled.length} agendamento(s) já concluídos ou cancelados?`)) return;

  s.bookings = (s.bookings || []).filter(b => b.status !== 'cancelada' && b.status !== 'concluida');
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbDelete === 'function') {
    await sbDelete('bookings', `school_id=eq.${encodeURIComponent(s.id)}&status=in.(cancelada,concluida)`);
  }

  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify(`${canceled.length} agendamento(s) encerrado(s) excluído(s)!`, 'success');
}

function renderSubjectsAndSlotsAdmin() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const subjList = document.getElementById('subjectsTagsList');
  if (subjList) {
    subjList.innerHTML = (s?.subjects || []).map((sub, idx) => `
      <span class="tag-chip">
        ${escapeHtml(sub)}
        <button type="button" onclick="removeSchoolSubject(${idx})" title="Remover">×</button>
      </span>
    `).join('');
  }

  const slotList = document.getElementById('scheduleSlotsList');
  if (slotList) {
    slotList.innerHTML = (s?.scheduleSlots || []).map((sl, idx) => `
      <span class="tag-chip">
        ${escapeHtml(sl.label)} (${escapeHtml(sl.period || '-')})
        <button type="button" onclick="removeScheduleSlot(${idx})" title="Remover">×</button>
      </span>
    `).join('');
  }
}

function addSchoolSubject() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const inp = document.getElementById('newSubjectInput');
  const val = (inp?.value || '').trim();
  if (!val || !s) return;
  if (!Array.isArray(s.subjects)) s.subjects = [];
  if (!s.subjects.includes(val)) {
    s.subjects.push(val);
    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
    renderSubjectsAndSlotsAdmin();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  }
  inp.value = '';
}

function removeSchoolSubject(idx) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !Array.isArray(s.subjects)) return;
  s.subjects.splice(idx, 1);
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  renderSubjectsAndSlotsAdmin();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
}

function addScheduleSlot() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const lblInp = document.getElementById('newSlotLabelInput');
  const perSel = document.getElementById('newSlotPeriodSelect');
  const label = (lblInp?.value || '').trim();
  const period = perSel?.value || 'Manhã';
  if (!label || !s) return;
  if (!Array.isArray(s.scheduleSlots)) s.scheduleSlots = [];
  s.scheduleSlots.push({ id: 'slot_' + Date.now(), label, period });
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  lblInp.value = '';
  renderSubjectsAndSlotsAdmin();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
}

function removeScheduleSlot(idx) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !Array.isArray(s.scheduleSlots)) return;
  s.scheduleSlots.splice(idx, 1);
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  renderSubjectsAndSlotsAdmin();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
}

// ==================== GESTÃO DE USUÁRIOS DA ESCOLA (SENHA FORTE + EXCLUSÃO DIRETA) ====================
function renderUsersAdmin() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const tbody = document.getElementById('usersAdminTableBody');
  if (!tbody) return;
  if (!s) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:18px;">Cadastre uma Unidade Escolar acima para gerenciar usuários.</td></tr>';
    return;
  }

  const users = s.users || [];
  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:18px;">Nenhum usuário cadastrado nesta escola.</td></tr>';
    return;
  }

  const roleNames = {
    master: '⭐ Master da Escola',
    proati: '⭐ PROATI / Técnico',
    diretor: 'Diretor(a)',
    vice: 'Vice-Diretor(a)',
    coordenador: 'Coordenador(a)',
    professor: 'Professor(a)',
    professor_eventual: 'Professor(a) Eventual',
    gestao: 'Apoio Escolar'
  };

  const adminRolesSet = typeof ADMIN_ROLES !== 'undefined'
    ? ADMIN_ROLES
    : new Set(['master', 'proati', 'diretor', 'vice', 'coordenador']);

  tbody.innerHTML = users.map(u => {
    const r = String(u.role || 'professor').toLowerCase();
    const isAdminRole = adminRolesSet.has(r);
    let classesLabel = isAdminRole ? '<em>Acesso Total (Gestão)</em>' : '';
    if (!isAdminRole) {
      const ids = Array.isArray(u.allowedClassIds) ? u.allowedClassIds : [];
      if (!ids.length) {
        classesLabel = '<span style="color:#b45309;">Nenhuma turma vinculada</span>';
      } else {
        const names = (s.classes || []).filter(c => ids.includes(c.id)).map(c => c.name);
        classesLabel = escapeHtml(names.join(', '));
      }
    }

    const onVacation = typeof isUserOnScheduledVacation === 'function' && isUserOnScheduledVacation(u);
    let statusHtml = u.blocked
      ? '<span class="badge badge-danger">Bloqueado</span>'
      : (onVacation
        ? `<span class="badge badge-warning">🏖️ Em Férias (${formatDateBr(u.vacationStart)} a ${formatDateBr(u.vacationEnd)})</span>`
        : '<span class="badge badge-success">Ativo</span>');

    if (!onVacation && u.vacationStart && u.vacationEnd) {
      statusHtml += `<br/><small class="muted-hint">Férias ag.: ${formatDateBr(u.vacationStart)} a ${formatDateBr(u.vacationEnd)}</small>`;
    }

    return `
      <tr>
        <td><strong>${escapeHtml(u.name)}</strong>${u.subject ? `<br/><small class="muted-hint">${escapeHtml(u.subject)}</small>` : ''}</td>
        <td>${escapeHtml(u.email)}</td>
        <td>${roleNames[r] || escapeHtml(u.role)}</td>
        <td>${classesLabel}</td>
        <td>${statusHtml}</td>
        <td>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-xs" onclick="openUserModal('${escapeHtml(u.id)}')">Editar</button>
            <button type="button" class="btn btn-danger btn-xs" onclick="deleteUserAdmin('${escapeHtml(u.id)}')">🗑️ Excluir</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function openUserModal(userId = '') {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s) {
    notify('Cadastre uma Unidade Escolar primeiro.', 'warning');
    return;
  }

  const titleEl = document.getElementById('userModalTitle');
  const editIdEl = document.getElementById('editUserIdInput');
  const nameEl = document.getElementById('userNameInput');
  const emailEl = document.getElementById('userEmailInput');
  const roleEl = document.getElementById('userRoleSelect');
  const subjEl = document.getElementById('userSubjectInput');
  const pwdEl = document.getElementById('userPasswordInput');
  const mustChk = document.getElementById('userMustChangePwdChk');
  const blockChk = document.getElementById('userBlockedChk');
  const vacStartEl = document.getElementById('userVacationStartInput');
  const vacEndEl = document.getElementById('userVacationEndInput');
  const classesContainer = document.getElementById('userAllowedClassesCheckboxes');

  const existing = userId ? (s.users || []).find(u => u.id === userId) : null;
  const selectedClassIds = new Set(existing && Array.isArray(existing.allowedClassIds) ? existing.allowedClassIds : []);

  if (classesContainer) {
    const classes = s.classes || [];
    if (!classes.length) {
      classesContainer.innerHTML = '<small class="muted-hint">Cadastre turmas na aba "Turmas & Alunos" para vincular aqui.</small>';
    } else {
      classesContainer.innerHTML = classes.map(c => `
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;">
          <input type="checkbox" class="user-class-chk" value="${escapeHtml(c.id)}" ${selectedClassIds.has(c.id) ? 'checked' : ''} />
          ${escapeHtml(c.name)} (${escapeHtml(c.period || '-')})
        </label>
      `).join('');
    }
  }

  if (existing) {
    if (titleEl) titleEl.textContent = '✏️ Editar Usuário da Escola';
    editIdEl.value = existing.id;
    nameEl.value = existing.name || '';
    emailEl.value = existing.email || '';
    roleEl.value = existing.role || 'professor';
    subjEl.value = existing.subject || '';
    pwdEl.value = '';
    mustChk.checked = !!existing.mustChangePassword;
    blockChk.checked = !!existing.blocked;
    vacStartEl.value = existing.vacationStart || '';
    vacEndEl.value = existing.vacationEnd || '';
  } else {
    if (titleEl) titleEl.textContent = '👤 Cadastrar Novo Usuário';
    editIdEl.value = '';
    nameEl.value = '';
    emailEl.value = '';
    roleEl.value = 'professor';
    subjEl.value = '';
    pwdEl.value = '';
    mustChk.checked = true;
    blockChk.checked = false;
    vacStartEl.value = '';
    vacEndEl.value = '';
  }

  onUserRoleModalChange();
  document.getElementById('userModal')?.classList.remove('hidden');
}

function onUserRoleModalChange() {
  const role = (document.getElementById('userRoleSelect')?.value || 'professor').toLowerCase();
  const box = document.getElementById('userAllowedClassesBox');
  if (!box) return;
  const adminRolesSet = typeof ADMIN_ROLES !== 'undefined'
    ? ADMIN_ROLES
    : new Set(['master', 'proati', 'diretor', 'vice', 'coordenador']);
  box.classList.toggle('hidden', adminRolesSet.has(role));

  if (role === 'professor_eventual') {
    const chks = document.querySelectorAll('.user-class-chk');
    const anyChecked = Array.from(chks).some(c => c.checked);
    if (!anyChecked) {
      chks.forEach(c => { c.checked = true; });
    }
  }
}

async function saveUserAdmin() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const editId = (document.getElementById('editUserIdInput')?.value || '').trim();
  const name = (document.getElementById('userNameInput')?.value || '').trim();
  const email = (document.getElementById('userEmailInput')?.value || '').trim().toLowerCase();
  const role = (document.getElementById('userRoleSelect')?.value || 'professor').trim().toLowerCase();
  const subject = (document.getElementById('userSubjectInput')?.value || '').trim();
  const rawPwd = (document.getElementById('userPasswordInput')?.value || '').trim();
  const mustChangePassword = !!document.getElementById('userMustChangePwdChk')?.checked;
  const blocked = !!document.getElementById('userBlockedChk')?.checked;
  const vacationStart = document.getElementById('userVacationStartInput')?.value || '';
  const vacationEnd = document.getElementById('userVacationEndInput')?.value || '';

  if (!name || !email) {
    notify('Informe o nome completo e o e-mail institucional.', 'error');
    return;
  }
  if ((vacationStart && !vacationEnd) || (!vacationStart && vacationEnd)) {
    notify('Informe tanto a data de início quanto a data de término das férias programadas.', 'error');
    return;
  }

  // Validação de senha forte se uma nova senha foi digitada
  if (rawPwd) {
    const pwdCheck = validateStrongPassword(rawPwd);
    if (!pwdCheck.valid) {
      notify(`⚠️ Senha fraca: ${pwdCheck.reason}`, 'error');
      return;
    }
  }

  const allowedClassIds = Array.from(document.querySelectorAll('.user-class-chk:checked')).map(c => c.value);

  if (editId) {
    const target = (s.users || []).find(u => u.id === editId);
    if (!target) return;
    target.name = name;
    target.email = email;
    target.role = role;
    target.subject = subject;
    target.mustChangePassword = mustChangePassword;
    target.blocked = blocked;
    target.vacationStart = vacationStart;
    target.vacationEnd = vacationEnd;
    target.allowedClassIds = allowedClassIds;
    if (rawPwd && typeof hashPasswordSha256 === 'function') {
      target.password = await hashPasswordSha256(rawPwd);
    }

    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
    if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
      await sbUpsert('users', [{
        id: target.id,
        school_id: s.id,
        name: target.name,
        email: target.email,
        role: target.role,
        password_hash: target.password || '',
        must_change_password: !!target.mustChangePassword,
        blocked: !!target.blocked,
        allowed_class_ids: typeof serializeUserAllowedClasses === 'function'
          ? serializeUserAllowedClasses(target)
          : JSON.stringify(target.allowedClassIds || [])
      }]);
    }
    if (typeof closeModal === 'function') closeModal('userModal');
    renderUsersAdmin();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify('Usuário atualizado no sistema e no banco!', 'success');
    return;
  }

  const dup = (s.users || []).some(u => String(u.email || '').toLowerCase() === email);
  if (dup) {
    notify('Já existe um usuário cadastrado com este e-mail nesta escola.', 'error');
    return;
  }

  // Senha provisória padrão forte ('Sige@2026') caso deixada em branco, exigindo troca no 1º acesso
  const initialPlainPwd = rawPwd || 'Sige@2026';
  const finalPwd = typeof hashPasswordSha256 === 'function'
    ? await hashPasswordSha256(initialPlainPwd)
    : initialPlainPwd;

  const newUser = {
    id: 'usr_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    email,
    role,
    subject,
    password: finalPwd,
    mustChangePassword: rawPwd ? mustChangePassword : true,
    blocked,
    vacationStart,
    vacationEnd,
    allowedClassIds
  };

  s.users.push(newUser);
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('users', [{
      id: newUser.id,
      school_id: s.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      password_hash: newUser.password,
      must_change_password: !!newUser.mustChangePassword,
      blocked: !!newUser.blocked,
      allowed_class_ids: typeof serializeUserAllowedClasses === 'function'
        ? serializeUserAllowedClasses(newUser)
        : JSON.stringify(newUser.allowedClassIds || [])
    }]);
  }
  if (typeof closeModal === 'function') closeModal('userModal');
  renderUsersAdmin();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify(
    rawPwd
      ? 'Novo usuário cadastrado e sincronizado com o banco!'
      : 'Usuário cadastrado com senha provisória "Sige@2026" (troca obrigatória no 1º login).',
    'success'
  );
}

async function deleteUserAdmin(userId) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const target = (s.users || []).find(u => u.id === userId);
  if (!target) return;

  if (appState?.currentUser && target.id === appState.currentUser.id) {
    notify('Você não pode excluir o próprio usuário atualmente logado.', 'warning');
    return;
  }

  if (target.role === 'master' && !isSuperAdminUser() && appState?.currentUser?.role !== 'master') {
    notify('Apenas o Super Admin ou um Usuário Master pode excluir outro perfil Master.', 'error');
    return;
  }

  if (!confirm(`Deseja excluir permanentemente o usuário "${target.name}" (${target.email}) do sistema e do banco de dados?`)) return;

  try {
    if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbDelete === 'function') {
      await sbDelete('users', `id=eq.${encodeURIComponent(userId)}&school_id=eq.${encodeURIComponent(s.id)}`);
    }

    s.users = (s.users || []).filter(u => u.id !== userId);
    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

    appendAuditLog('USUARIO_EXCLUIDO', target.email, appState?.currentUser?.name || 'Sistema', s.name, `Usuário ${target.name} excluído do banco`);
    renderUsersAdmin();
    if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
    notify(`✅ Usuário "${target.name}" excluído definitivamente do banco de dados!`, 'success');
  } catch (err) {
    console.error('Erro ao excluir usuário no banco:', err);
    notify('Erro ao excluir usuário no banco de dados.', 'error');
  }
}

// ==================== BACKUP JSON & BOOT BLINDADO ====================
function exportFullBackupJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 'v51',
    schools: appState?.schools || [],
    activeSchoolId: appState?.activeSchoolId || ''
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_SIGE_Tech_v51_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  notify('Backup JSON exportado com sucesso!', 'success');
}

function handleImportBackupJson(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || !Array.isArray(parsed.schools)) {
        notify('Arquivo de backup inválido.', 'error');
        return;
      }
      appState.schools = parsed.schools;
      if (parsed.activeSchoolId) appState.activeSchoolId = parsed.activeSchoolId;
      if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
      if (typeof renderSchoolSelector === 'function') renderSchoolSelector();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      notify('Backup restaurado com sucesso!', 'success');
    } catch (err) {
      notify('Erro ao ler arquivo JSON de backup.', 'error');
    }
  };
  reader.readAsText(file);
}

function safeLoadLocalState() {
  if (typeof loadStateFromStorage === 'function') return loadStateFromStorage();
  if (typeof loadState === 'function') return loadState();
  if (typeof initDatabase === 'function') return initDatabase();
  if (typeof loadAppState === 'function') return loadAppState();

  try {
    const keysToTry = ['sige_tech_state_v51', 'sige_tech_state_v50', 'sige_tech_state_v1', 'sige_tech_state'];
    for (const k of keysToTry) {
      const raw = localStorage.getItem(k);
      if (raw && typeof appState !== 'undefined') {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.schools)) appState.schools = parsed.schools;
        if (parsed && parsed.activeSchoolId) appState.activeSchoolId = parsed.activeSchoolId;
        if (parsed && parsed.supabaseConfig) appState.supabaseConfig = parsed.supabaseConfig;
        if (parsed && parsed.superAdmin) appState.superAdmin = parsed.superAdmin;
        break;
      }
    }
  } catch (err) {
    console.warn('Aviso ao ler localStorage:', err);
  }
}

window.addEventListener('DOMContentLoaded', async () => {
  safeLoadLocalState();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof syncFromSupabase === 'function') {
    await syncFromSupabase(false);
  }

  const hasRecoveryToken = typeof checkUrlForSupabaseRecoveryToken === 'function'
    ? checkUrlForSupabaseRecoveryToken()
    : false;

  const sessionOk = typeof restoreSession === 'function'
    ? restoreSession()
    : false;

  if (sessionOk && typeof appState !== 'undefined' && appState.currentUser) {
    if (typeof renderAuthenticatedWorkspace === 'function') {
      renderAuthenticatedWorkspace();
    }
  } else {
    clearAllAuthInputs();
    if (typeof renderRoleSpecificLoginScreen === 'function') {
      renderRoleSpecificLoginScreen();
    }
  }

  if (hasRecoveryToken) {
    document.getElementById('supabaseNewPasswordModal')?.classList.remove('hidden');
  }
});
