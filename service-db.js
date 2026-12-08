// service-db.js — SIGE-Tech v47 (Núcleo Limpo e Unificado)
const STORAGE_KEY = 'SIGE_TECH_STATE_V46';
const LEGACY_KEYS = ['SIGE_TECH_STATE_V45', 'SIGE_TECH_STATE_V44', 'sigetech_state_v46', 'sigetech_state'];

let appState = {
  schools: [],
  activeSchoolId: '',
  currentUser: null,
  superAdmin: {
    id: 'super-admin-root',
    name: 'Administrador Geral do Sistema',
    email: 'admin',
    passwordHash: '',
    recoveryEmail: '',
    recoveryKey: 'SIGE-2026-ADMIN-ROOT',
    mustChangePassword: false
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
  const raw = String(plainText || '');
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
  const typed = String(plainTyped || '');
  const stored = String(storedHashOrPlain || '');
  if (!typed || !stored) return false;
  if (stored.startsWith('sha256:')) {
    const computed = await hashPasswordSha256(typed);
    return computed === stored;
  }
  return typed === stored;
}

function createDefaultSuperAdmin() {
  return {
    id: 'super-admin-root',
    name: 'Administrador Geral do Sistema',
    email: 'admin',
    passwordHash: 'admin',
    recoveryEmail: '',
    recoveryKey: 'SIGE-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-ROOT',
    mustChangePassword: false
  };
}

function normalizeSchoolCompareKey(name) {
  return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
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
  if (!appState.superAdmin || !appState.superAdmin.email) {
    appState.superAdmin = createDefaultSuperAdmin();
  }
  appState.schools.forEach(s => {
    s.users = Array.isArray(s.users) ? s.users : [];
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
  s.logs.unshift({
    id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    timestamp: new Date().toISOString(),
    action: action || 'Registro',
    equip: equipLabel || '-',
    target: targetName || '-',
    location: classOrLocal || '-',
    user: actor,
    details: details || ''
  });
  if (s.logs.length > 3000) s.logs.length = 3000;
  saveStateLocalOnly();
}

// Serializadores auxiliares usados por service-auth, service-inventory, service-loans e service-custody
function serializeSchoolDe(deText, metaObj) {
  return JSON.stringify({ de: deText || '', ...(metaObj || {}) });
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

function serializeEquipNote(eq) {
  return JSON.stringify({
    note: eq?.note || '',
    usageMode: eq?.usageMode || 'sala',
    department: eq?.department || '',
    assignedTeacherId: eq?.assignedTeacherId || '',
    imei: eq?.imei || '',
    ean: eq?.ean || ''
  });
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

async function sbRequest(path, options = {}) {
  if (!hasSupabase()) return null;
  const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
  const key = String(appState.supabase.key).trim();
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: options.prefer || 'return=representation',
    ...(options.headers || {})
  };
  const resp = await fetch(`${baseUrl}/rest/v1/${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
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
  return sbRequest(`${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: payload
  });
}

async function sbAuthRequest(endpoint, bodyObj) {
  if (!hasSupabase()) throw new Error('Supabase não configurado.');
  const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
  const key = String(appState.supabase.key).trim();
  const resp = await fetch(`${baseUrl}/auth/v1/${endpoint}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(bodyObj)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data.msg || data.error_description || 'Erro na autenticação Supabase.');
  return data;
}

async function syncSuperAdminFromSupabase() {
  if (!hasSupabase()) return;
  try {
    const rows = await sbRequest(`sige_users?id=eq.${encodeURIComponent(appState.superAdmin.id)}&limit=1`);
    if (Array.isArray(rows) && rows.length > 0) {
      const r = rows[0];
      appState.superAdmin.name = r.name || appState.superAdmin.name;
      appState.superAdmin.email = r.email || appState.superAdmin.email;
      if (r.password_hash) appState.superAdmin.passwordHash = r.password_hash;
      saveStateLocalOnly();
    }
  } catch (e) {}
}

async function syncSuperAdminToSupabase() {
  if (!hasSupabase()) return;
  try {
    await sbUpsert('sige_users', {
      id: appState.superAdmin.id,
      school_id: '__GLOBAL__',
      name: appState.superAdmin.name,
      email: appState.superAdmin.email,
      password_hash: appState.superAdmin.passwordHash,
      role: 'super_admin',
      blocked: false
    });
  } catch (e) {}
}

async function syncSchoolUsersFromSupabase(schoolId) {
  if (!hasSupabase() || !schoolId) return;
  const s = getSchool(schoolId);
  if (!s) return;
  try {
    const rows = await sbRequest(`sige_users?school_id=eq.${encodeURIComponent(schoolId)}`);
    if (Array.isArray(rows) && rows.length > 0) {
      rows.forEach(r => {
        let meta = {};
        try { if (r.allowed_classes) meta = JSON.parse(r.allowed_classes); } catch (e) {}
        const idx = s.users.findIndex(u => u.id === r.id || String(u.email).toLowerCase() === String(r.email).toLowerCase());
        const mapped = {
          id: r.id,
          name: r.name,
          email: r.email,
          passwordHash: r.password_hash || '',
          role: r.role || 'professor',
          subject: meta.subject || '',
          allowedClassIds: Array.isArray(meta.allowedClassIds) ? meta.allowedClassIds : [],
          mustChangePassword: Boolean(meta.mustChangePassword),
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
    await sbUpsert('sige_custodies', {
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
    });
  } catch (e) {}
}

async function deleteSchoolFromAllSupabaseTables(schoolId) {
  if (!hasSupabase() || !schoolId) return;
  const tables = ['sige_logs', 'sige_custodies', 'sige_loans', 'sige_equipments', 'sige_classes', 'sige_users'];
  for (const t of tables) {
    try { await sbRequest(`${t}?school_id=eq.${encodeURIComponent(schoolId)}`, { method: 'DELETE' }); } catch (e) {}
  }
  try { await sbRequest(`sige_schools?id=eq.${encodeURIComponent(schoolId)}`, { method: 'DELETE' }); } catch (e) {}
}

async function syncFromSupabase(showToast = false) {
  if (!hasSupabase()) {
    updateConnBadge(false);
    return;
  }
  try {
    await syncSuperAdminFromSupabase();
    const schoolsRows = await sbRequest('sige_schools?select=*');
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
            logoDataUrl: sr.logo_url || '',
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
        }
      });
    }
    const active = getSchool();
    if (active) {
      await syncSchoolUsersFromSupabase(active.id);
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
    await sbUpsert('sige_schools', {
      id: s.id,
      name: s.name,
      cie: s.cie || '',
      de: serializeSchoolDe(s.de, { city: s.city, phone: s.phone, address: s.address, email: s.email }),
      logo_url: s.logoDataUrl || ''
    });
    if (s.users.length) {
      await sbUpsert('sige_users', s.users.map(u => ({
        id: u.id,
        school_id: s.id,
        name: u.name,
        email: u.email,
        password_hash: u.passwordHash || '',
        role: u.role || 'professor',
        allowed_classes: serializeUserAllowedClasses(u),
        blocked: Boolean(u.blocked)
      })));
    }
    notify('Dados da escola enviados ao Supabase com sucesso!', 'success');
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
