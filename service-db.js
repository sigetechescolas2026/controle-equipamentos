// service-db.js — SIGE-Tech v50 (Núcleo Completo, Seguro e Íntegro)
const STORAGE_KEY = 'SIGE_TECH_STATE_V46';
const LEGACY_KEYS = ['SIGE_TECH_STATE_V45', 'SIGE_TECH_STATE_V44', 'sigetech_state_v46', 'sigetech_state'];

const SYSTEM_ADMIN_SCHOOL_ID = '__SUPER_ADMIN__';
const DEFAULT_SUPER_ADMIN_USER = 'admin';
const DEFAULT_SUPER_ADMIN_EMAIL = 'admin@sige-tech.educacao.sp.gov.br';
const DEFAULT_SUPER_ADMIN_PWD = 'admin';

let appState = {
  schools: [],
  activeSchoolId: '',
  currentUser: null,
  superAdmin: {
    id: 'super-admin-root',
    name: 'Administrador Geral do Sistema',
    username: DEFAULT_SUPER_ADMIN_USER,
    email: DEFAULT_SUPER_ADMIN_EMAIL,
    password: DEFAULT_SUPER_ADMIN_PWD,
    recoveryKey: 'SIGE-2026-ADMIN-ROOT',
    mustChangePassword: true
  },
  supabase: {
    url: '',
    key: ''
  },
  editLockPassword: '',
  studentPhotos: {},
  seducLogoDataUrl: '',
  salaFuturoLogoDataUrl: ''
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setTxt(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function closeModal(id) {
  document.getElementById(id)?.classList.add('hidden');
}

function notify(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3600);
}

async function hashPasswordSha256(plainText) {
  const raw = String(plainText || '').trim();
  if (!raw) return '';
  if (raw.startsWith('sha256:')) return raw;
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(raw);
    const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, '0')).join('');
    return 'sha256:' + hex;
  }
  return raw;
}

async function verifyPasswordMatch(plainTyped, storedHashOrPlain) {
  const typed = String(plainTyped || '').trim();
  const stored = String(storedHashOrPlain || '').trim();
  if (!typed || !stored) return false;
  if (typed === stored) return true;
  if (stored.startsWith('sha256:')) {
    const computed = await hashPasswordSha256(typed);
    return computed === stored;
  }
  if (/^[a-f0-9]{64}$/i.test(stored)) {
    const computed = await hashPasswordSha256(typed);
    return computed.replace('sha256:', '').toLowerCase() === stored.toLowerCase();
  }
  return false;
}

function createDefaultSuperAdmin() {
  return {
    id: 'super-admin-root',
    name: 'Administrador Geral do Sistema',
    username: DEFAULT_SUPER_ADMIN_USER,
    email: DEFAULT_SUPER_ADMIN_EMAIL,
    password: DEFAULT_SUPER_ADMIN_PWD,
    recoveryKey: 'SIGE-2026-ADMIN-ROOT',
    mustChangePassword: true
  };
}

function normalizeSchoolCompareKey(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeCieCompareKey(cie) {
  return String(cie || '').replace(/\D/g, '').replace(/^0+/, '');
}

function isFictitiousSchool(school) {
  if (!school) return true;
  const k = normalizeSchoolCompareKey(school.name);
  return !k || k.includes('exemploescola') || k.includes('escolateste') || k.includes('demo');
}

function getSchool(schoolId) {
  const targetId = schoolId || appState.activeSchoolId;
  return (appState.schools || []).find(s => s.id === targetId) || (appState.schools || [])[0] || null;
}

function saveStateLocalOnly() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.warn('Falha ao salvar estado local:', e);
  }
}

function loadState() {
  let raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    for (const k of LEGACY_KEYS) {
      const legacy = localStorage.getItem(k);
      if (legacy) { raw = legacy; break; }
    }
  }
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      appState = {
        ...appState,
        ...parsed,
        schools: Array.isArray(parsed.schools) ? parsed.schools : [],
        superAdmin: { ...createDefaultSuperAdmin(), ...(parsed.superAdmin || {}) },
        supabase: { url: '', key: '', ...(parsed.supabase || {}) },
        studentPhotos: parsed.studentPhotos || {}
      };
    } catch (e) {
      console.error('Erro ao ler estado salvo:', e);
    }
  }

  if (!appState.superAdmin || (!appState.superAdmin.username && !appState.superAdmin.email)) {
    appState.superAdmin = createDefaultSuperAdmin();
  }
  if (!appState.superAdmin.password && appState.superAdmin.passwordHash) {
    appState.superAdmin.password = appState.superAdmin.passwordHash;
  }
  if (!appState.superAdmin.password) {
    appState.superAdmin.password = DEFAULT_SUPER_ADMIN_PWD;
  }
  if (appState.superAdmin.password === DEFAULT_SUPER_ADMIN_PWD) {
    appState.superAdmin.mustChangePassword = true;
  }

  appState.schools.forEach(s => {
    s.users = Array.isArray(s.users) ? s.users : [];
    s.users.forEach(u => {
      if (!u.password && u.passwordHash) u.password = u.passwordHash;
    });
    s.classes = Array.isArray(s.classes) ? s.classes : [];
    s.equipments = Array.isArray(s.equipments) ? s.equipments : [];
    s.loans = Array.isArray(s.loans) ? s.loans : [];
    s.custodies = Array.isArray(s.custodies) ? s.custodies : [];
    s.logs = Array.isArray(s.logs) ? s.logs : [];
  });

  if (!appState.activeSchoolId && appState.schools.length > 0) {
    appState.activeSchoolId = appState.schools[0].id;
  }
  saveStateLocalOnly();
}

function appendAuditLog(action, equipLabel, targetName, classOrLocal, details) {
  const s = getSchool();
  if (!s) return;
  s.logs = Array.isArray(s.logs) ? s.logs : [];
  const actor = appState.currentUser ? `${appState.currentUser.name} (${appState.currentUser.email})` : 'Sistema';
  const entry = {
    id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    timestamp: new Date().toISOString(),
    action: action || 'Registro',
    equip: equipLabel || '-',
    target: targetName || '-',
    location: classOrLocal || '-',
    user: actor,
    details: details || ''
  };
  s.logs.unshift(entry);
  if (s.logs.length > 3000) s.logs.length = 3000;
  saveStateLocalOnly();
  if (hasSupabase()) {
    sbUpsert('logs', [{
      id: entry.id,
      school_id: s.id,
      timestamp: entry.timestamp,
      action: entry.action,
      equip: entry.equip,
      target: entry.target,
      location: entry.location,
      user_actor: entry.user,
      details: entry.details
    }]).catch(() => {});
  }
}

// ==================== SERIALIZADORES DE METADADOS ====================
function serializeSchoolDe(schoolOrDe, extraMeta) {
  if (schoolOrDe && typeof schoolOrDe === 'object') {
    return JSON.stringify({
      de: schoolOrDe.de || '',
      city: schoolOrDe.city || '',
      phone: schoolOrDe.phone || '',
      address: schoolOrDe.address || '',
      email: schoolOrDe.email || ''
    });
  }
  return JSON.stringify({ de: schoolOrDe || '', ...(extraMeta || {}) });
}

function parseSchoolDe(rawDe) {
  if (!rawDe) return { de: '' };
  try {
    if (String(rawDe).trim().startsWith('{')) return JSON.parse(rawDe);
  } catch (e) {}
  return { de: String(rawDe) };
}

function serializeUserAllowedClasses(user) {
  return JSON.stringify({
    allowedClassIds: Array.isArray(user?.allowedClassIds) ? user.allowedClassIds : [],
    subject: user?.subject || '',
    mustChangePassword: Boolean(user?.mustChangePassword)
  });
}

function parseUserAllowedClasses(rawVal) {
  if (Array.isArray(rawVal)) return { allowedClassIds: rawVal, subject: '', mustChangePassword: false };
  if (!rawVal) return { allowedClassIds: [], subject: '', mustChangePassword: false };
  try {
    const parsed = typeof rawVal === 'string' ? JSON.parse(rawVal) : rawVal;
    if (Array.isArray(parsed)) return { allowedClassIds: parsed, subject: '', mustChangePassword: false };
    return {
      allowedClassIds: Array.isArray(parsed.allowedClassIds) ? parsed.allowedClassIds : [],
      subject: parsed.subject || '',
      mustChangePassword: Boolean(parsed.mustChangePassword)
    };
  } catch (e) {
    return { allowedClassIds: [], subject: '', mustChangePassword: false };
  }
}

function serializeEquipNote(eq) {
  return JSON.stringify({
    note: eq?.note || '',
    category: eq?.category || '',
    usageMode: eq?.usageMode || 'sala',
    department: eq?.department || '',
    assignedTeacherId: eq?.assignedTeacherId || '',
    imei: eq?.imei || '',
    ean: eq?.ean || ''
  });
}

function parseEquipNote(rawNote) {
  if (!rawNote) return { note: '' };
  try {
    if (String(rawNote).trim().startsWith('{')) return JSON.parse(rawNote);
  } catch (e) {}
  return { note: String(rawNote) };
}

// ==================== INTEGRAÇÃO SUPABASE ====================
function hasSupabase() {
  return Boolean(appState.supabase?.url && appState.supabase?.key);
}

function updateConnBadge(online) {
  const el = document.getElementById('connStatus');
  if (!el) return;
  el.className = 'status-pill ' + (online ? 'status-online' : 'status-offline');
  el.textContent = online ? '● Conectado' : '● Modo Local';
}

async function sbRequest(tableOrPath, method = 'GET', body = null, queryFilter = '') {
  if (!hasSupabase()) return null;
  const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
  const key = String(appState.supabase.key).trim();

  let fullPath = tableOrPath;
  if (queryFilter) {
    fullPath += (fullPath.includes('?') ? '&' : '?') + queryFilter;
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  };

  const resp = await fetch(`${baseUrl}/rest/v1/${fullPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Supabase HTTP ${resp.status}: ${errText}`);
  }
  updateConnBadge(true);
  const txt = await resp.text();
  return txt ? JSON.parse(txt) : [];
}

async function sbUpsert(table, rows, onConflict = 'id') {
  if (!hasSupabase() || !rows) return null;
  const payload = Array.isArray(rows) ? rows : [rows];
  if (payload.length === 0) return [];
  const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
  const key = String(appState.supabase.key).trim();
  const resp = await fetch(`${baseUrl}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation'
    },
    body: JSON.stringify(payload)
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Supabase Upsert ${table} (${resp.status}): ${errText}`);
  }
  updateConnBadge(true);
  const txt = await resp.text();
  return txt ? JSON.parse(txt) : [];
}

async function sbAuthRequest(endpoint, method = 'POST', bodyObj = null, bearerToken = '') {
  if (!hasSupabase()) throw new Error('Supabase não configurado.');
  const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
  const key = String(appState.supabase.key).trim();
  const headers = {
    apikey: key,
    'Content-Type': 'application/json'
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }
  const resp = await fetch(`${baseUrl}/auth/v1/${endpoint}`, {
    method,
    headers,
    body: bodyObj ? JSON.stringify(bodyObj) : undefined
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.msg || data.error_description || 'Erro na autenticação Supabase.');
  return data;
}

async function syncSuperAdminFromSupabase() {
  if (!hasSupabase()) return;
  try {
    const rows = await sbRequest('users', 'GET', null, `id=eq.${encodeURIComponent(appState.superAdmin.id)}&limit=1`);
    if (Array.isArray(rows) && rows.length > 0) {
      const r = rows[0];
      appState.superAdmin.name = r.name || appState.superAdmin.name;
      appState.superAdmin.email = r.email || appState.superAdmin.email;
      if (r.password_hash) {
        appState.superAdmin.password = r.password_hash;
        appState.superAdmin.mustChangePassword = r.password_hash === DEFAULT_SUPER_ADMIN_PWD;
      }
      saveStateLocalOnly();
    }
  } catch (e) {}
}

async function syncSuperAdminToSupabase() {
  if (!hasSupabase()) return;
  try {
    await sbUpsert('users', [{
      id: appState.superAdmin.id,
      school_id: '__GLOBAL__',
      name: appState.superAdmin.name,
      email: appState.superAdmin.email,
      password_hash: appState.superAdmin.password,
      role: 'super_admin',
      blocked: false
    }]);
  } catch (e) {}
}

async function syncSchoolUsersFromSupabase(schoolId) {
  if (!hasSupabase() || !schoolId) return;
  const s = getSchool(schoolId);
  if (!s) return;
  try {
    const rows = await sbRequest('users', 'GET', null, `school_id=eq.${encodeURIComponent(schoolId)}`);
    if (Array.isArray(rows) && rows.length > 0) {
      rows.forEach(r => {
        const meta = parseUserAllowedClasses(r.allowed_class_ids);
        const idx = s.users.findIndex(u => u.id === r.id || String(u.email).toLowerCase() === String(r.email).toLowerCase());
        const mapped = {
          id: r.id,
          name: r.name,
          email: r.email,
          password: r.password_hash || '',
          role: r.role || 'professor',
          subject: meta.subject || '',
          allowedClassIds: meta.allowedClassIds,
          mustChangePassword: Boolean(r.must_change_password ?? meta.mustChangePassword),
          blocked: Boolean(r.blocked)
        };
        if (idx >= 0) s.users[idx] = { ...s.users[idx], ...mapped };
        else s.users.push(mapped);
      });
      saveStateLocalOnly();
    }
  } catch (e) {}
}

async function syncCustodyToSupabase(schoolId, custodyObj) {
  if (!hasSupabase() || !custodyObj) return;
  try {
    await sbUpsert('custodies', [{
      id: custodyObj.id,
      school_id: schoolId,
      term_number: custodyObj.termNumber,
      holder_user_id: custodyObj.holderUserId,
      holder_name: custodyObj.holderName,
      holder_role: custodyObj.holderRole,
      holder_doc: custodyObj.holderDoc || '',
      equip_id: custodyObj.equipId,
      start_date: custodyObj.startDate,
      expected_return: custodyObj.expectedReturn || '',
      returned_at: custodyObj.returnedAt || '',
      accessories: custodyObj.accessories || '',
      notes: custodyObj.notes || '',
      status: custodyObj.status || 'ativa'
    }]);
  } catch (e) {}
}

async function deleteSchoolFromAllSupabaseTables(schoolId) {
  if (!hasSupabase() || !schoolId) return;
  const tables = ['logs', 'custodies', 'loans', 'equipments', 'classes', 'users'];
  for (const t of tables) {
    try { await sbRequest(t, 'DELETE', null, `school_id=eq.${encodeURIComponent(schoolId)}`); } catch (e) {}
  }
  try { await sbRequest('schools', 'DELETE', null, `id=eq.${encodeURIComponent(schoolId)}`); } catch (e) {}
}

async function syncFromSupabase(showToast = false) {
  if (!hasSupabase()) {
    updateConnBadge(false);
    return;
  }
  try {
    await syncSuperAdminFromSupabase();
    const schoolsRows = await sbRequest('schools', 'GET', null, 'select=*');
    if (Array.isArray(schoolsRows)) {
      schoolsRows.forEach(sr => {
        const parsedDe = parseSchoolDe(sr.de);
        let existing = appState.schools.find(s => s.id === sr.id);
        if (!existing) {
          existing = {
            id: sr.id,
            name: sr.name,
            cie: sr.cie || '',
            de: parsedDe.de || '',
            city: parsedDe.city || '',
            phone: parsedDe.phone || '',
            address: parsedDe.address || '',
            email: parsedDe.email || '',
            logoDataUrl: sr.logo_data_url || '',
            users: [],
            classes: [],
            equipments: [],
            loans: [],
            custodies: [],
            logs: []
          };
          appState.schools.push(existing);
        } else {
          existing.name = sr.name || existing.name;
          existing.cie = sr.cie || existing.cie;
          existing.de = parsedDe.de || existing.de;
          if (sr.logo_data_url) existing.logoDataUrl = sr.logo_data_url;
        }
      });
    }

    const active = getSchool();
    if (active) {
      await syncSchoolUsersFromSupabase(active.id);

      const eqRows = await sbRequest('equipments', 'GET', null, `school_id=eq.${encodeURIComponent(active.id)}`).catch(() => null);
      if (Array.isArray(eqRows)) {
        eqRows.forEach(r => {
          const meta = parseEquipNote(r.note);
          const mapped = {
            id: r.id,
            num: r.num,
            category: meta.category || r.category || 'NOTEBOOK',
            brand: r.brand || '',
            patrimonio: r.patrimonio || '',
            serial: r.serial || '',
            imei: meta.imei || '',
            ean: meta.ean || '',
            usageMode: meta.usageMode || 'sala',
            department: meta.department || '',
            assignedTeacherId: meta.assignedTeacherId || '',
            status: r.status || 'disponivel',
            note: meta.note || ''
          };
          const idx = active.equipments.findIndex(e => e.id === r.id);
          if (idx >= 0) active.equipments[idx] = { ...active.equipments[idx], ...mapped };
          else active.equipments.push(mapped);
        });
      }

      const clsRows = await sbRequest('classes', 'GET', null, `school_id=eq.${encodeURIComponent(active.id)}`).catch(() => null);
      if (Array.isArray(clsRows)) {
        clsRows.forEach(r => {
          let students = [];
          try { students = typeof r.students === 'string' ? JSON.parse(r.students) : (r.students || []); } catch (e) {}
          const mapped = { id: r.id, name: r.name, period: r.period || 'Manhã', students };
          const idx = active.classes.findIndex(c => c.id === r.id);
          if (idx >= 0) active.classes[idx] = { ...active.classes[idx], ...mapped };
          else active.classes.push(mapped);
        });
      }

      const loanRows = await sbRequest('loans', 'GET', null, `school_id=eq.${encodeURIComponent(active.id)}`).catch(() => null);
      if (Array.isArray(loanRows)) {
        loanRows.forEach(r => {
          const mapped = {
            id: r.id,
            date: r.loan_date || '',
            period: r.period || '',
            equipId: r.equip_id || '',
            equipNum: r.equip_num || 0,
            equipBrand: r.equip_brand || '',
            targetMode: r.target_mode || 'aluno',
            classId: r.class_id || '',
            className: r.class_name || '',
            studentId: r.student_id || '',
            studentName: r.student_name || '',
            studentRa: r.student_ra || '',
            borrowerUserId: r.borrower_user_id || '',
            borrowerName: r.borrower_name || '',
            teacherId: r.teacher_id || '',
            teacherName: r.teacher_name || '',
            status: r.status || 'emprestado',
            returnedAt: r.returned_at || '',
            incidentNote: r.incident_note || ''
          };
          const idx = active.loans.findIndex(l => l.id === r.id);
          if (idx >= 0) active.loans[idx] = { ...active.loans[idx], ...mapped };
          else active.loans.push(mapped);
        });
      }
    }

    saveStateLocalOnly();
    updateConnBadge(true);
    if (showToast) notify('Sincronização com Supabase concluída!', 'success');
  } catch (e) {
    updateConnBadge(false);
    if (showToast) notify('Modo offline ativo (falha ao conectar ao Supabase).', 'warning');
  }
}

async function pushFullSchoolToSupabase() {
  if (!hasSupabase()) {
    notify('Configure a URL e Chave do Supabase antes de enviar.', 'warning');
    return;
  }
  const s = getSchool();
  if (!s) return;
  try {
    await syncSuperAdminToSupabase();
    await sbUpsert('schools', [{
      id: s.id,
      name: s.name,
      cie: s.cie || '',
      de: serializeSchoolDe(s),
      logo_data_url: s.logoDataUrl || ''
    }]);
    if (s.users.length) {
      await sbUpsert('users', s.users.map(u => ({
        id: u.id,
        school_id: s.id,
        name: u.name,
        email: u.email,
        password_hash: u.password || '',
        role: u.role || 'professor',
        must_change_password: Boolean(u.mustChangePassword),
        allowed_class_ids: serializeUserAllowedClasses(u),
        blocked: Boolean(u.blocked)
      })));
    }
    if (s.classes.length) {
      await sbUpsert('classes', s.classes.map(c => ({
        id: c.id,
        school_id: s.id,
        name: c.name,
        period: c.period || 'Manhã',
        students: JSON.stringify(c.students || [])
      })));
    }
    if (s.equipments.length) {
      await sbUpsert('equipments', s.equipments.map(eq => ({
        id: eq.id,
        school_id: s.id,
        num: eq.num,
        brand: eq.brand,
        patrimonio: eq.patrimonio || '',
        serial: eq.serial || '',
        status: eq.status || 'disponivel',
        note: serializeEquipNote(eq)
      })));
    }
    notify('Todos os dados da escola foram enviados ao Supabase!', 'success');
  } catch (e) {
    notify('Erro ao enviar dados ao Supabase: ' + e.message, 'error');
  }
}

function openInstitutionalPrintWindow(title, bodyHtml) {
  const s = getSchool();
  const win = window.open('', '_blank', 'width=980,height=760');
  if (!win) {
    notify('Permita pop-ups no navegador para imprimir.', 'warning');
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 24px; font-size: 12px; }
    .inst-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0a2540; padding-bottom: 10px; margin-bottom: 16px; }
    .inst-header h1 { font-size: 15px; margin: 0; color: #0a2540; }
    .inst-header p { margin: 2px 0 0; font-size: 11px; color: #475569; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    @media print { .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="inst-header">
    <div>
      <h1>${escapeHtml(s?.name || 'SIGE-Tech')}</h1>
      <p>CIE: ${escapeHtml(s?.cie || '-')} • Diretoria: ${escapeHtml(s?.de || '-')} • Emitido em ${new Date().toLocaleString('pt-BR')}</p>
    </div>
    <button class="no-print" onclick="window.print()" style="padding:8px 14px; background:#0a2540; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:700;">🖨️ Imprimir</button>
  </div>
  ${bodyHtml}
</body>
</html>`);
  win.document.close();
}

function exportInventoryPrintReport() {
  const s = getSchool();
  const equips = s?.equipments || [];
  const tableHtml = `<table>
    <thead><tr><th>Nº</th><th>Categoria / Modelo</th><th>Patrimônio</th><th>Nº Série</th><th>Destinação</th><th>Status</th></tr></thead>
    <tbody>
      ${equips.map(eq => `<tr>
        <td>#${String(eq.num || 0).padStart(2, '0')}</td>
        <td>${escapeHtml(eq.category || '')} ${escapeHtml(eq.brand || '')}</td>
        <td>${escapeHtml(eq.patrimonio || '-')}</td>
        <td>${escapeHtml(eq.serial || '-')}</td>
        <td>${eq.usageMode === 'setor' ? escapeHtml(eq.department || 'Setor') : 'Sala de Aula'}</td>
        <td>${escapeHtml(eq.status || 'disponivel')}</td>
      </tr>`).join('')}
    </tbody>
  </table>`;
  openInstitutionalPrintWindow('Inventário Patrimonial de Equipamentos', tableHtml);
}

function exportFullBackupJson() {
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `SIGE-Tech-Backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  notify('Backup JSON exportado!', 'success');
}

function importFullBackupJson(event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || !Array.isArray(parsed.schools)) throw new Error('Arquivo inválido.');
      appState = { ...appState, ...parsed };
      saveStateLocalOnly();
      notify('Backup restaurado! Recarregando...', 'success');
      setTimeout(() => location.reload(), 700);
    } catch (e) {
      notify('Falha ao restaurar backup: ' + e.message, 'error');
    }
  };
  reader.readAsText(file);
}
