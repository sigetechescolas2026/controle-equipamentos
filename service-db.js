// service-db.js — SIGE-Tech v53 (Núcleo Único: Estado, Persistência, Helpers Globais e Supabase)

const STORAGE_KEY_SIGE = 'sigetech_v51_state';

window.appState = {
  version: 'v53',
  activeSchoolId: null,
  currentUser: null,
  currentSession: null,
  superAdmin: {
    username: 'admin',
    email: 'admin@sige-tech.educacao.local',
    passwordHash: 'admin123',
    mustChangePassword: true,
    recoveryKey: 'SIGE-2026-ADMIN-9981'
  },
  supabase: {
    url: '',
    anonKey: ''
  },
  schools: [],
  globalLogs: []
};

// ==================== HELPERS GLOBAIS COMPARTILHADOS ====================
window.todayIsoDate = function () {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

window.formatDateBr = function (isoStr) {
  if (!isoStr) return '-';
  const raw = String(isoStr).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  try {
    const dt = new Date(isoStr);
    return isNaN(dt.getTime()) ? String(isoStr) : dt.toLocaleDateString('pt-BR');
  } catch (e) {
    return String(isoStr);
  }
};

window.escapeHtml = window.escapeHtml || function (str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.notify = window.notify || function (message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) {
    console.log(`[${String(type).toUpperCase()}] ${message}`);
    return;
  }
  const toast = document.createElement('div');
  toast.className = `toast toast-${type} ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3400);
};
window.showToast = window.notify;

// ==================== CRIPTOGRAFIA SHA-256 ====================
async function sha256Hex(text) {
  const str = String(text ?? '');
  if (window.crypto && window.crypto.subtle && window.TextEncoder) {
    try {
      const data = new TextEncoder().encode(str);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {}
  }
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
}
window.hashPasswordSha256 = sha256Hex;

// ==================== ESCOLA ATIVA, SESSÃO E PERMISSÕES ====================
function syncSessionAliases() {
  const sess = appState.currentSession || appState.currentUser || null;
  if (sess) {
    if (!sess.id && sess.userId) sess.id = sess.userId;
    if (!sess.userId && sess.id) sess.userId = sess.id;
    appState.currentSession = sess;
    appState.currentUser = sess;
  } else {
    appState.currentSession = null;
    appState.currentUser = null;
  }
}

window.getSchool = function () {
  if (!Array.isArray(appState.schools) || appState.schools.length === 0) return null;
  const targetId = appState.activeSchoolId || appState.currentSession?.schoolId || appState.currentUser?.schoolId;
  if (targetId) {
    const found = appState.schools.find(s => String(s.id) === String(targetId));
    if (found) {
      appState.activeSchoolId = found.id;
      return found;
    }
  }
  appState.activeSchoolId = appState.schools[0].id;
  return appState.schools[0];
};

window.isSuperAdminUser = function () {
  syncSessionAliases();
  const u = appState.currentUser;
  return Boolean(u && (u.isSuperAdmin || String(u.role).toLowerCase() === 'super_admin'));
};
window.isSuperAdmin = window.isSuperAdminUser;

window.isCurrentUserAdmin = function () {
  syncSessionAliases();
  const u = appState.currentUser;
  if (!u) return false;
  if (u.isSuperAdmin) return true;
  const adminRoles = ['super_admin', 'master', 'proati', 'diretor', 'vice', 'coordenador', 'gestao'];
  return adminRoles.includes(String(u.role || '').toLowerCase());
};
window.isCurrentUserSchoolAdmin = window.isCurrentUserAdmin;
window.canCurrentUserManageClasses = window.isCurrentUserAdmin;

window.getAllowedClassesForCurrentUser = function () {
  const s = getSchool();
  if (!s) return [];
  const allClasses = Array.isArray(s.classes) ? s.classes : [];
  if (isCurrentUserAdmin()) return allClasses;

  syncSessionAliases();
  const sess = appState.currentUser;
  if (!sess) return [];
  if (String(sess.role || '').toLowerCase() === 'professor_eventual') return allClasses;

  const user = (s.users || []).find(u => String(u.id) === String(sess.id));
  if (!user || !Array.isArray(user.allowedClassIds)) return [];
  return allClasses.filter(c => user.allowedClassIds.includes(String(c.id)));
};

window.getEffectiveAllowedClassIds = function () {
  return getAllowedClassesForCurrentUser().map(c => String(c.id));
};

window.canUserAccessClass = function (classId) {
  return getEffectiveAllowedClassIds().includes(String(classId));
};

window.isEquipInActiveCustody = function (school, equipId) {
  const s = school || getSchool();
  if (!s || !Array.isArray(s.custodies)) return false;
  return s.custodies.some(c => c.status === 'ativa' && String(c.equipId) === String(equipId));
};

window.getActiveCustodyForEquip = function (school, equipId) {
  const s = school || getSchool();
  if (!s || !Array.isArray(s.custodies)) return null;
  return s.custodies.find(c => c.status === 'ativa' && String(c.equipId) === String(equipId)) || null;
};

window.formatEquipBadge = function (eq) {
  if (!eq) return '-';
  const num = String(eq.num || 0).padStart(2, '0');
  return `#${num} ${eq.category || ''} ${eq.brand || ''}`.trim();
};

// ==================== PERSISTÊNCIA LOCAL ====================
function safeLoadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SIGE);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      appState.activeSchoolId = parsed.activeSchoolId || null;
      appState.superAdmin = Object.assign({}, appState.superAdmin, parsed.superAdmin || {});
      appState.supabase = Object.assign({}, appState.supabase, parsed.supabase || {});
      appState.schools = Array.isArray(parsed.schools) ? parsed.schools : [];
      appState.globalLogs = Array.isArray(parsed.globalLogs) ? parsed.globalLogs : [];
      if (parsed.currentSession || parsed.currentUser) {
        appState.currentSession = parsed.currentSession || parsed.currentUser;
        syncSessionAliases();
      }
    }
  } catch (e) {
    console.warn('Falha ao carregar estado local:', e);
  }
}
window.loadState = safeLoadLocalState;

function saveStateLocalOnly() {
  try {
    syncSessionAliases();
    const snapshot = {
      version: 'v53',
      activeSchoolId: appState.activeSchoolId,
      currentSession: appState.currentSession,
      superAdmin: appState.superAdmin,
      supabase: appState.supabase,
      schools: appState.schools,
      globalLogs: appState.globalLogs
    };
    localStorage.setItem(STORAGE_KEY_SIGE, JSON.stringify(snapshot));
  } catch (e) {
    console.warn('Erro ao salvar no localStorage:', e);
  }
}
window.saveAppState = saveStateLocalOnly;

// ==================== SUPABASE REST API ====================
function hasSupabase() {
  return Boolean(
    appState?.supabase?.url &&
    appState?.supabase?.anonKey &&
    String(appState.supabase.url).startsWith('http')
  );
}

async function sbFetch(path, options = {}) {
  if (!hasSupabase()) return null;
  const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
  const key = appState.supabase.anonKey;
  const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Prefer': 'resolution=merge-duplicates,return=representation',
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase (${res.status}): ${errText}`);
  }
  return res.status === 204 ? [] : res.json().catch(() => []);
}
window.sbRequest = sbFetch;

async function sbUpsert(table, rows) {
  if (!hasSupabase() || !Array.isArray(rows) || !rows.length) return null;
  try {
    return await sbFetch(table, {
      method: 'POST',
      body: JSON.stringify(rows)
    });
  } catch (e) {
    console.warn(`Erro ao sincronizar tabela ${table}:`, e);
    return null;
  }
}

async function syncFromSupabase(showMsg = false) {
  if (!hasSupabase()) return false;
  try {
    const schoolsRows = await sbFetch('schools?select=*');
    if (Array.isArray(schoolsRows) && schoolsRows.length > 0) {
      for (const row of schoolsRows) {
        let localSc = appState.schools.find(s => s.id === row.id);
        if (!localSc) {
          localSc = {
            id: row.id,
            name: row.name || 'Unidade Escolar',
            cie: row.cie || '',
            de: row.de || '',
            city: row.city || '',
            phone: row.phone || '',
            email: row.email || '',
            address: row.address || '',
            logoDataUrl: row.logo_data_url || '',
            seducLogoDataUrl: row.seduc_logo_data_url || '',
            salaFuturoLogoDataUrl: row.sala_futuro_logo_data_url || '',
            users: [],
            equipments: [],
            classes: [],
            loans: [],
            bookings: [],
            custodies: [],
            subjects: ['Língua Portuguesa', 'Matemática', 'Ciências', 'História', 'Geografia', 'Inglês', 'Tecnologia e Inovação'],
            scheduleSlots: [
              { id: 'slot_1', label: '1ª Aula (07h00 - 07h50)', period: 'Manhã' },
              { id: 'slot_2', label: '2ª Aula (07h50 - 08h40)', period: 'Manhã' },
              { id: 'slot_3', label: '3ª Aula (08h40 - 09h30)', period: 'Manhã' },
              { id: 'slot_4', label: '4ª Aula (09h50 - 10h40)', period: 'Manhã' },
              { id: 'slot_5', label: '5ª Aula (10h40 - 11h30)', period: 'Manhã' },
              { id: 'slot_6', label: '6ª Aula (11h30 - 12h20)', period: 'Manhã' }
            ],
            logs: []
          };
          appState.schools.push(localSc);
        } else {
          localSc.name = row.name || localSc.name;
          localSc.cie = row.cie || localSc.cie;
          localSc.de = row.de || localSc.de;
        }
      }
      saveStateLocalOnly();
    }
    if (showMsg) notify('☁️ Sincronização com Supabase concluída!', 'success');
    return true;
  } catch (e) {
    if (showMsg) notify(`Falha na sincronização: ${e.message}`, 'error');
    return false;
  }
}

async function manualFullSync() {
  if (!hasSupabase()) {
    notify('Modo Local ativo. Configure a URL e Chave do Supabase na aba Administração para sincronizar na nuvem.', 'info');
    return;
  }
  await syncFromSupabase(true);
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
}
