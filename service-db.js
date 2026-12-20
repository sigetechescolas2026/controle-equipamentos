// ==========================================================================
// service-db.js — SIGE-Tech v72 (Estado Global, Helpers Unificados & Supabase)
// Preservado 100% do original + senha inicial Admin@2026 + createSchoolRecord
// ==========================================================================

window.STORAGE_KEY_SIGE = 'sigetech_state_v71';

// Helpers globais compatíveis com janelas flutuantes (evitam bugs com IDs duplicados)
window.getActiveEl = function (id) {
  const all = document.querySelectorAll('#' + id);
  if (!all.length) return null;
  for (let i = all.length - 1; i >= 0; i--) {
    if (all[i].offsetParent !== null) return all[i];
  }
  return all[all.length - 1];
};

window.getAllEls = function (id) {
  return Array.from(document.querySelectorAll('#' + id));
};

// Normalizador único de status de equipamentos (fonte da verdade para todos os módulos)
window.normalizeEquipStatus = function (rawStatus) {
  const key = String(rawStatus || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (!key || key === 'todos' || key === 'all') return 'todos';
  if (['disponivel', 'funcionando', 'ok', 'ativo', 'operacional', 'bom', 'emfuncionamento'].includes(key)) return 'disponivel';
  if (['comdefeito', 'defeito', 'quebrado', 'danificado'].includes(key)) return 'defeito';
  if (['manutencao', 'emmanutencao', 'reparo', 'assistencia'].includes(key)) return 'manutencao';
  if (['extraviado', 'perdido', 'roubado', 'furtado', 'desaparecido', 'sumido'].includes(key)) return 'extraviado';
  if (['emuso', 'uso', 'emprestado', 'sala', 'aula'].includes(key)) return 'em_uso';
  if (['posse', 'termodeposse', 'cautela', 'custodia'].includes(key)) return 'posse';
  if (['baixado', 'inativo', 'descartado', 'sucata'].includes(key)) return 'baixado';
  return 'disponivel';
};

window.getEquipStatusLabel = function (internalStatus) {
  const norm = window.normalizeEquipStatus(internalStatus);
  const labels = {
    disponivel: 'Funcionando',
    em_uso: 'Em Uso (Sala)',
    posse: 'Termo de Posse',
    manutencao: 'Em Manutenção',
    defeito: 'Com Defeito',
    extraviado: 'Extraviado',
    baixado: 'Baixado'
  };
  return labels[norm] || 'Funcionando';
};

function getDefaultAppState() {
  return {
    version: 'v72',
    activeSchoolId: null,
    currentSession: null,
    currentUser: null,
    superAdmin: {
      username: 'admin',
      email: 'admin@sige-tech.educacao.local',
      passwordHash: 'Admin@2026',
      mustChangePassword: true,
      recoveryKey: 'SIGE-2026-MASTER-9901'
    },
    supabase: { url: '', anonKey: '' },
    schools: []
  };
}

function loadInitialAppState() {
  const base = getDefaultAppState();
  try {
    const keysToTry = [
      window.STORAGE_KEY_SIGE,
      'sigetech_state_v70',
      'sigetech_state_70',
      'sigetech_state_v53',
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
            version: 'v72',
            superAdmin: Object.assign(base.superAdmin, parsed.superAdmin || {}),
            supabase: Object.assign(base.supabase, parsed.supabase || {}),
            schools: Array.isArray(parsed.schools) ? parsed.schools : []
          });
        }
      }
    }
  } catch (e) {}
  return base;
}

window.appState = window.appState || loadInitialAppState();
window.loadAppState = function () { return window.appState; };

window.saveStateLocalOnly = function () {
  try {
    localStorage.setItem(window.STORAGE_KEY_SIGE, JSON.stringify(window.appState));
  } catch (e) {}
};

window.saveAppState = function () {
  window.saveStateLocalOnly();
  if (typeof window.hasSupabase === 'function' && window.hasSupabase()) {
    window.pushStateToSupabase().catch(() => {});
  }
};

window.getSchool = function () {
  const s = window.appState || loadInitialAppState();
  if (!Array.isArray(s.schools) || s.schools.length === 0) return null;
  const id = s.currentSession?.schoolId || s.activeSchoolId || s.schools[0].id;
  return s.schools.find(sc => String(sc.id) === String(id)) || s.schools[0] || null;
};

// Compatível com o formulário de cadastro de escola da aba Administração Geral
window.createSchoolRecord = function (data) {
  const state = window.appState || loadInitialAppState();
  const name = String(data?.name || '').trim();
  const cie = String(data?.cie || '').trim();
  const city = String(data?.city || '').trim();
  const year = Number(data?.year) || 2026;
  if (!name || !cie) throw new Error('Informe o Nome da Escola e o código CIE.');

  const newSchool = {
    id: 'sch_' + cie.replace(/\D/g, '') + '_' + Date.now(),
    name,
    cie,
    city,
    year,
    equipments: [],
    classes: [],
    loans: [],
    bookings: [],
    custodies: [],
    users: [],
    logs: []
  };

  if (!Array.isArray(state.schools)) state.schools = [];
  state.schools.push(newSchool);
  state.activeSchoolId = newSchool.id;
  window.saveAppState();
  if (typeof window.appendAuditLog === 'function') {
    window.appendAuditLog('CADASTRO_ESCOLA', '-', state.currentSession?.name || 'Administrador Geral', name, `Unidade Escolar cadastrada: ${name} (CIE: ${cie}).`);
  }
  return newSchool;
};

window.getUnifiedEquipments = function (school) {
  const sc = school || window.getSchool();
  if (!sc) return [];
  if (!Array.isArray(sc.equipments)) sc.equipments = [];
  if (Array.isArray(sc.inventory) && sc.inventory.length > 0 && sc.equipments.length === 0) {
    sc.equipments = sc.inventory.map((it, i) => ({
      id: it.id || `eq_mig_${Date.now()}_${i}`,
      num: Number(it.num || it.number || i + 1),
      patrimony: it.patrimony || it.patrimonio || '',
      category: String(it.category || 'CHROMEBOOK').toUpperCase(),
      brand: it.brand || '',
      model: it.model || '',
      serial: it.serial || it.serialNumber || it.sn || '',
      invoiceNumber: it.invoiceNumber || it.notaFiscal || '',
      status: window.normalizeEquipStatus(it.status || 'disponivel'),
      notes: it.notes || '',
      warrantyHistory: Array.isArray(it.warrantyHistory) ? it.warrantyHistory : []
    }));
    sc.inventory = [];
  }
  return sc.equipments;
};

window.isSuperAdminUser = function () {
  const sess = window.appState?.currentSession || window.appState?.currentUser;
  return !!(sess && (sess.isSuperAdmin || sess.role === 'super_admin'));
};

window.isCurrentUserAdmin = function () {
  if (window.isSuperAdminUser()) return true;
  const sess = window.appState?.currentSession || window.appState?.currentUser;
  if (!sess) return false;
  return ['super_admin', 'master', 'proati', 'diretor', 'vice', 'coordenador', 'gestao'].includes(String(sess.role || '').toLowerCase());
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

window.escapeHtml = window.escapeHtml || function (str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
};

window.notify = window.notify || function (message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'info');
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 260); }, 3400);
};
window.showToast = window.notify;

window.openModal = function (id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hidden');
  const firstInput = el.querySelector('input:not([type="hidden"]), select');
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
};

window.closeModal = function (id) {
  document.getElementById(id)?.classList.add('hidden');
};

window.todayIsoDate = function () {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

window.formatDateBr = function (isoStr) {
  if (!isoStr) return '-';
  const p = String(isoStr).slice(0, 10).split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : isoStr;
};

window.formatDateTimeBr = function (isoStr) {
  if (!isoStr) return '-';
  const dt = new Date(isoStr);
  return isNaN(dt.getTime()) ? String(isoStr) : dt.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
};

window.hashPasswordSha256 = async function (text) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) {}
  return String(text);
};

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
    responsible: responsible || window.appState?.currentSession?.name || 'Sistema',
    target: target || sc.name || '-',
    details: details || ''
  });
  window.saveStateLocalOnly();
};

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
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

window.pushStateToSupabase = async function () {
  if (!window.hasSupabase()) return;
  await window.sbRequest('app_backups?on_conflict=id', {
    method: 'POST',
    headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ id: 'sigetech_master_state', payload: window.appState, updated_at: new Date().toISOString() }])
  });
};

window.syncFromSupabase = async function () {
  if (!window.hasSupabase()) return false;
  try {
    const rows = await window.sbRequest('app_backups?id=eq.sigetech_master_state&select=payload');
    if (Array.isArray(rows) && rows[0]?.payload?.schools) {
      window.appState.schools = rows[0].payload.schools;
      if (rows[0].payload.superAdmin) Object.assign(window.appState.superAdmin, rows[0].payload.superAdmin);
      window.saveStateLocalOnly();
      return true;
    }
  } catch (e) {}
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

window.sbAuthRequest = async function (endpoint, method = 'GET', body = null, userToken = null) {
  if (!window.hasSupabase()) throw new Error('Supabase não configurado.');
  const baseUrl = String(window.appState.supabase.url).replace(/\/+$/, '');
  const anonKey = window.appState.supabase.anonKey;
  const res = await fetch(`${baseUrl}/auth/v1/${endpoint}`, {
    method,
    headers: {
      'apikey': anonKey,
      'Authorization': `Bearer ${userToken || anonKey}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.msg || data.error_description || `HTTP ${res.status}`);
  return data;
};
