// ==========================================================================
// service-db.js — SIGE-Tech v53 (Estado Global, Persistência Local & Supabase)
// ==========================================================================
window.appState = window.appState || JSON.parse(localStorage.getItem('sigetech_state_v53') || 'null') || {
  version: 'v53',
  activeSchoolId: null,
  currentSession: null,
  currentUser: null,
  superAdmin: { username: 'admin', email: 'admin@sige-tech.educacao.local', passwordHash: 'admin123', mustChangePassword: true, recoveryKey: 'SIGE-2026-MASTER-9901' },
  supabase: { url: '', anonKey: '' },
  schools: []
};
window.STORAGE_KEY_SIGE = 'sigetech_state_v53';

function getDefaultAppState() {
  return {
    version: 'v53',
    activeSchoolId: null,
    currentSession: null,
    currentUser: null,
    superAdmin: {
      username: 'admin',
      email: 'admin@sige-tech.educacao.local',
      passwordHash: 'admin123',
      mustChangePassword: true,
      recoveryKey: 'SIGE-2026-MASTER-9901'
    },
    supabase: {
      url: '',
      anonKey: ''
    },
    schools: []
  };
}

function loadInitialAppState() {
  const base = getDefaultAppState();
  try {
    const keysToTry = [
      window.STORAGE_KEY_SIGE,
      'sigetech_state_v52',
      'sigetech_state_v51',
      'sige_tech_state'
    ];
    for (const k of keysToTry) {
      const raw = localStorage.getItem(k);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return Object.assign(base, parsed, {
            superAdmin: Object.assign(base.superAdmin, parsed.superAdmin || {}),
            supabase: Object.assign(base.supabase, parsed.supabase || {}),
            schools: Array.isArray(parsed.schools) ? parsed.schools : []
          });
        }
      }
    }
  } catch (e) {
    console.warn('Falha ao ler estado local:', e);
  }
  return base;
}

window.appState = loadInitialAppState();

window.saveStateLocalOnly = function () {
  try {
    localStorage.setItem(window.STORAGE_KEY_SIGE, JSON.stringify(window.appState));
  } catch (e) {
    console.error('Erro ao salvar no localStorage:', e);
  }
};

window.saveAppState = function () {
  window.saveStateLocalOnly();
  if (typeof window.hasSupabase === 'function' && window.hasSupabase()) {
    window.pushStateToSupabase().catch(err => console.warn('Sync nuvem pendente:', err));
  }
};

// ==================== HELPERS DE ESCOLA E PERMISSÕES ====================
window.getSchool = function () {
  if (!window.appState) window.appState = loadInitialAppState();
  const s = window.appState;
  const id = s.currentSession?.schoolId || s.activeSchoolId || s.schools?.[0]?.id;
  return (s.schools || []).find(sc => String(sc.id) === String(id)) || s.schools?.[0] || null;
};

window.isSuperAdminUser = function () {
  const sess = window.appState?.currentSession || window.appState?.currentUser;
  return !!(sess && (sess.isSuperAdmin || sess.role === 'super_admin'));
};

window.isCurrentUserAdmin = function () {
  if (window.isSuperAdminUser()) return true;
  const sess = window.appState?.currentSession || window.appState?.currentUser;
  if (!sess) return false;
  const adminRoles = ['super_admin', 'master', 'proati', 'diretor', 'vice', 'coordenador', 'gestao'];
  return adminRoles.includes(String(sess.role || '').toLowerCase());
};

window.getAllowedClassesForCurrentUser = function () {
  const sc = window.getSchool();
  if (!sc) return [];
  const all = Array.isArray(sc.classes) ? sc.classes : [];
  if (window.isCurrentUserAdmin()) return all;
  const sess = window.appState?.currentSession || window.appState?.currentUser;
  if (!sess) return [];
  if (sess.role === 'professor_eventual') return all;
  const user = (sc.users || []).find(u => String(u.id) === String(sess.userId || sess.id));
  if (!user || !Array.isArray(user.allowedClassIds)) return [];
  return all.filter(c => user.allowedClassIds.includes(String(c.id)));
};

window.canUserAccessClass = function (classId) {
  if (window.isCurrentUserAdmin()) return true;
  return window.getAllowedClassesForCurrentUser().some(c => String(c.id) === String(classId));
};

// ==================== HELPERS GLOBAIS DE UI, DATAS E CRIPTOGRAFIA ====================
window.escapeHtml = window.escapeHtml || function (str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

window.notify = window.notify || function (message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) {
    console.log(`[${type}]`, message);
    return;
  }
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'info');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3400);
};
window.showToast = window.notify;

window.openModal = window.openModal || function (id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
};

window.closeModal = window.closeModal || function (id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
};

window.todayIsoDate = function () {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

window.formatDateBr = function (isoStr) {
  if (!isoStr) return '-';
  const clean = String(isoStr).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return isoStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
};

window.formatDateTimeBr = function (isoStr) {
  if (!isoStr) return '-';
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return String(isoStr);
  return dt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

window.hashPasswordSha256 = async function (text) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const enc = new TextEncoder().encode(String(text));
      const buf = await window.crypto.subtle.digest('SHA-256', enc);
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) {}
  return String(text);
};

// ==================== HELPERS DE EQUIPAMENTOS, CUSTÓDIA E AUDITORIA ====================
window.formatEquipBadge = function (eq) {
  if (!eq) return '-';
  const num = eq.num != null ? `#${String(eq.num).padStart(2, '0')} ` : '';
  const pat = eq.patrimony || eq.patrimonio || '';
  const brandModel = [eq.brand, eq.model].filter(Boolean).join(' ');
  return `${num}${pat ? `[${pat}] ` : ''}${brandModel || eq.category || 'Equipamento'}`.trim();
};

window.getActiveCustodyForEquip = function (school, equipId) {
  const sc = school || window.getSchool();
  if (!sc || !Array.isArray(sc.custodies)) return null;
  return sc.custodies.find(c => String(c.equipId) === String(equipId) && c.status === 'ativo') || null;
};

window.isEquipInActiveCustody = function (school, equipId) {
  return !!window.getActiveCustodyForEquip(school, equipId);
};

window.appendAuditLog = function (action, patrimonio, responsible, target, details) {
  const sc = window.getSchool();
  if (!sc) return;
  if (!Array.isArray(sc.logs)) sc.logs = [];
  sc.logs.unshift({
    id: 'log_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    timestamp: new Date().toISOString(),
    action: action || 'REGISTRO',
    patrimonio: patrimonio || '-',
    responsible: responsible || window.appState?.currentUser?.name || 'Sistema',
    target: target || sc.name || '-',
    details: details || ''
  });
  if (sc.logs.length > 1000) sc.logs.length = 1000;
  window.saveStateLocalOnly();
};

// ==================== INTEGRAÇÃO SUPABASE (NUVEM) ====================
window.hasSupabase = function () {
  const sb = window.appState?.supabase;
  return !!(sb && sb.url && sb.anonKey && sb.url.startsWith('http'));
};

window.sbRequest = async function (path, options = {}) {
  if (!window.hasSupabase()) throw new Error('Supabase não configurado.');
  const baseUrl = String(window.appState.supabase.url).replace(/\/+$/, '');
  const anonKey = window.appState.supabase.anonKey;
  const headers = Object.assign({
    'apikey': anonKey,
    'Authorization': `Bearer ${anonKey}`,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
  }, options.headers || {});

  const res = await fetch(`${baseUrl}/rest/v1/${path}`, Object.assign({}, options, { headers }));
  if (!res.ok) {
    const errTxt = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${errTxt}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

window.pushStateToSupabase = async function () {
  if (!window.hasSupabase()) return;
  await window.sbRequest('app_backups?on_conflict=id', {
    method: 'POST',
    headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{
      id: 'sigetech_master_state',
      payload: window.appState,
      updated_at: new Date().toISOString()
    }])
  });
};

window.syncFromSupabase = async function () {
  if (!window.hasSupabase()) return false;
  try {
    const rows = await window.sbRequest('app_backups?id=eq.sigetech_master_state&select=payload');
    if (Array.isArray(rows) && rows[0]?.payload?.schools) {
      const remote = rows[0].payload;
      window.appState.schools = remote.schools;
      if (remote.superAdmin) {
        window.appState.superAdmin = Object.assign(window.appState.superAdmin, remote.superAdmin);
      }
      window.saveStateLocalOnly();
      return true;
    }
  } catch (e) {
    console.warn('Erro ao baixar estado do Supabase:', e);
  }
  return false;
};

window.manualFullSync = async function () {
  if (!window.hasSupabase()) {
    window.notify('Configure a URL e Chave do Supabase em Administração > Nuvem.', 'warning');
    return;
  }
  try {
    await window.pushStateToSupabase();
    await window.syncFromSupabase();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify('Sincronização com a nuvem concluída!', 'success');
  } catch (e) {
    window.notify('Falha na sincronização: ' + e.message, 'error');
  }
};
