// service-db.js — SIGE-Tech v51 (Estado Global, Persistência Local, SHA-256 e Sincronização Supabase)

const STORAGE_KEY_V51 = 'sigetech_v51_state';

window.appState = {
  version: 'v51',
  activeSchoolId: null,
  currentUser: null,
  superAdmin: {
    email: 'admin@sige-tech.educacao.local',
    passwordHash: '',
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

async function sha256Hex(text) {
  const str = String(text ?? '');
  if (window.crypto && window.crypto.subtle && window.TextEncoder) {
    const data = new TextEncoder().encode(str);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback seguro caso o navegador restrinja crypto.subtle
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

function getSchool() {
  if (!Array.isArray(appState.schools) || appState.schools.length === 0) return null;
  if (appState.activeSchoolId) {
    const found = appState.schools.find(s => s.id === appState.activeSchoolId);
    if (found) return found;
  }
  appState.activeSchoolId = appState.schools[0].id;
  return appState.schools[0];
}

function safeLoadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V51);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      appState.activeSchoolId = parsed.activeSchoolId || null;
      appState.superAdmin = Object.assign({}, appState.superAdmin, parsed.superAdmin || {});
      appState.supabase = Object.assign({}, appState.supabase, parsed.supabase || {});
      appState.schools = Array.isArray(parsed.schools) ? parsed.schools : [];
      appState.globalLogs = Array.isArray(parsed.globalLogs) ? parsed.globalLogs : [];
    }
  } catch (e) {
    console.warn('Falha ao carregar estado local:', e);
  }
}

function saveStateLocalOnly() {
  try {
    const snapshot = {
      version: 'v51',
      activeSchoolId: appState.activeSchoolId,
      superAdmin: appState.superAdmin,
      supabase: appState.supabase,
      schools: appState.schools,
      globalLogs: appState.globalLogs
    };
    localStorage.setItem(STORAGE_KEY_V51, JSON.stringify(snapshot));
  } catch (e) {
    console.warn('Erro ao salvar no localStorage:', e);
  }
}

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

async function syncFromSupabase(showToast = false) {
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
    if (showToast && typeof notify === 'function') {
      notify('☁️ Sincronização com Supabase concluída!', 'success');
    }
    return true;
  } catch (e) {
    if (showToast && typeof notify === 'function') {
      notify(`Falha na sincronização: ${e.message}`, 'error');
    }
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
