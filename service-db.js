const APP_VERSION = 'v19';
const DB_STORAGE_KEY = 'SIGE_TECH_DB_V19_STATE';
const TWELVE_MONTHS_MS = 365 * 24 * 60 * 60 * 1000;

let appState = {
  version: APP_VERSION,
  supabaseUrl: '',
  supabaseKey: '',
  editLockPassword: '',
  activeSchoolId: 'sch_default_01',
  currentUser: null,
  schools: []
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, ''');
}

function createDefaultDemoSchool() {
  return {
    id: 'sch_default_01',
    name: 'E.E. Modelo Rede Estadual',
    cie: '000000',
    de: 'Regional de Ensino',
    logoDataUrl: '',
    seducLogoDataUrl: '',
    salaFuturoLogoDataUrl: '',
    users: [
      {
        id: 'usr_admin_01',
        name: 'Apoio Tech / Gestão',
        email: 'gestao@educacao.sp.gov.br',
        role: 'gestao',
        password: '',
        mustChangePassword: false,
        blocked: false,
        allowedClassIds: []
      },
      {
        id: 'usr_prof_01',
        name: 'Docente Exemplo',
        email: 'docente@prof.educacao.sp.gov.br',
        role: 'professor',
        password: '',
        mustChangePassword: false,
        blocked: false,
        allowedClassIds: []
      }
    ],
    equipments: [],
    classes: [],
    loans: [],
    logs: []
  };
}

function getSchool() {
  if (!Array.isArray(appState.schools) || !appState.schools.length) {
    appState.schools = [createDefaultDemoSchool()];
  }
  let school = appState.schools.find(s => s.id === appState.activeSchoolId);
  if (!school) {
    school = appState.schools[0];
    appState.activeSchoolId = school.id;
  }
  school.users = Array.isArray(school.users) ? school.users : [];
  school.equipments = Array.isArray(school.equipments) ? school.equipments : [];
  school.classes = Array.isArray(school.classes) ? school.classes : [];
  school.loans = Array.isArray(school.loans) ? school.loans : [];
  school.logs = Array.isArray(school.logs) ? school.logs : [];
  return school;
}

function pruneOldRecords(school) {
  if (!school) return;
  const cutoff = Date.now() - TWELVE_MONTHS_MS;
  const filterRecent = item => {
    const rawDate = item?.timestamp || item?.date || item?.createdAt;
    if (!rawDate) return true;
    const ms = new Date(rawDate).getTime();
    return Number.isNaN(ms) ? true : ms >= cutoff;
  };
  school.loans = (school.loans || []).filter(filterRecent);
  school.logs = (school.logs || []).filter(filterRecent);
}

function saveStateLocalOnly() {
  try {
    appState.schools.forEach(pruneOldRecords);
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify({
      version: APP_VERSION,
      supabaseUrl: appState.supabaseUrl || '',
      supabaseKey: appState.supabaseKey || '',
      editLockPassword: appState.editLockPassword || '',
      activeSchoolId: appState.activeSchoolId || '',
      schools: appState.schools || []
    }));
  } catch (e) {
    if (typeof notify === 'function') {
      notify('Aviso: armazenamento local cheio; alguns dados podem exigir exportação JSON.', 'warning');
    }
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      appState.supabaseUrl = parsed.supabaseUrl || '';
      appState.supabaseKey = parsed.supabaseKey || '';
      appState.editLockPassword = parsed.editLockPassword || '';
      appState.activeSchoolId = parsed.activeSchoolId || '';
      appState.schools = Array.isArray(parsed.schools) && parsed.schools.length
        ? parsed.schools
        : [createDefaultDemoSchool()];
    } else {
      appState.schools = [createDefaultDemoSchool()];
      appState.activeSchoolId = appState.schools[0].id;
    }
  } catch (e) {
    appState.schools = [createDefaultDemoSchool()];
    appState.activeSchoolId = appState.schools[0].id;
  }
  appState.schools.forEach(pruneOldRecords);
  getSchool();
}

function hasSupabase() {
  return Boolean(
    String(appState.supabaseUrl || '').trim() &&
    String(appState.supabaseKey || '').trim()
  );
}

function setConnectionStatusUI(online, labelText) {
  const pill = document.getElementById('connStatus');
  if (!pill) return;
  if (online) {
    pill.className = 'status-pill status-online';
    pill.textContent = labelText || '● Conectado';
  } else {
    pill.className = 'status-pill status-offline';
    pill.textContent = labelText || '● Local / Offline';
  }
}

async function sbRequest(table, method = 'GET', body = null, query = '') {
  if (!hasSupabase()) return null;
  const baseUrl = String(appState.supabaseUrl).replace(/\/+$/, '');
  const endpoint = `${baseUrl}/rest/v1/${table}${query ? (query.startsWith('?') ? query : '?' + query) : ''}`;
  const headers = {
    'apikey': appState.supabaseKey,
    'Authorization': `Bearer ${appState.supabaseKey}`,
    'Content-Type': 'application/json',
    'Prefer': 'resolution=merge-duplicates,return=representation'
  };
  const resp = await fetch(endpoint, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Supabase ${table} (${resp.status}): ${txt || resp.statusText}`);
  }
  if (resp.status === 204) return [];
  return resp.json().catch(() => []);
}

async function sbUpsert(table, rows) {
  if (!hasSupabase() || !Array.isArray(rows) || !rows.length) return null;
  try {
    const data = await sbRequest(table, 'POST', rows);
    setConnectionStatusUI(true, '● Supabase OK');
    return data;
  } catch (e) {
    setConnectionStatusUI(false, '● Pendente Sync');
    return null;
  }
}

async function syncFromSupabase(showToast = false) {
  if (!hasSupabase()) {
    setConnectionStatusUI(false, '● Modo Local');
    if (showToast) notify('Modo local ativo. Configure URL e chave do Supabase na aba Administração.', 'info');
    return;
  }

  try {
    const remoteSchools = await sbRequest('schools', 'GET', null, 'select=*');
    setConnectionStatusUI(true, '● Sincronizado');

    if (Array.isArray(remoteSchools) && remoteSchools.length) {
      remoteSchools.forEach(rs => {
        if (!rs || !rs.id) return;
        let local = appState.schools.find(s => s.id === rs.id);
        if (!local) {
          local = {
            id: rs.id,
            name: rs.name || 'Unidade Escolar',
            cie: rs.cie || '',
            de: rs.de || '',
            logoDataUrl: rs.logo_data_url || '',
            seducLogoDataUrl: '',
            salaFuturoLogoDataUrl: '',
            users: [],
            equipments: [],
            classes: [],
            loans: [],
            logs: []
          };
          appState.schools.push(local);
        } else {
          if (rs.name) local.name = rs.name;
          if (rs.cie) local.cie = rs.cie;
          if (rs.de) local.de = rs.de;
          if (rs.logo_data_url) local.logoDataUrl = rs.logo_data_url;
        }
      });

      const activeSchool = getSchool();
      try {
        const remoteUsers = await sbRequest('users', 'GET', null, `school_id=eq.${encodeURIComponent(activeSchool.id)}&select=*`);
        if (Array.isArray(remoteUsers) && remoteUsers.length) {
          remoteUsers.forEach(ru => {
            const idx = activeSchool.users.findIndex(u => u.id === ru.id || (ru.email && u.email && u.email.toLowerCase() === ru.email.toLowerCase()));
            const mapped = {
              id: ru.id,
              name: ru.name || ru.email,
              email: ru.email,
              role: ru.role || 'professor',
              password: ru.password_hash ?? '',
              mustChangePassword: !!ru.must_change_password,
              blocked: !!ru.blocked,
              allowedClassIds: Array.isArray(ru.allowed_class_ids) ? ru.allowed_class_ids : []
            };
            if (idx >= 0) activeSchool.users[idx] = { ...activeSchool.users[idx], ...mapped };
            else activeSchool.users.push(mapped);
          });
        }
      } catch (e) {}

      try {
        const remoteEqs = await sbRequest('equipments', 'GET', null, `school_id=eq.${encodeURIComponent(activeSchool.id)}&select=*`);
        if (Array.isArray(remoteEqs) && remoteEqs.length) {
          activeSchool.equipments = remoteEqs.map(re => ({
            id: re.id,
            num: re.num ?? 1,
            category: re.category || (re.brand ? re.brand.split(' ')[0] : 'EQUIPAMENTO'),
            brand: re.brand || 'EQUIPAMENTO',
            department: re.department || 'SALA DE AULA',
            classroomOnly: re.classroom_only !== false,
            patrimonio: re.patrimonio || '-',
            serial: re.serial || '-',
            status: re.status || 'disponivel',
            note: re.note || ''
          }));
        }
      } catch (e) {}

      saveStateLocalOnly();
      if (typeof renderSchoolSelector === 'function') renderSchoolSelector();
      if (typeof applySchoolBranding === 'function' && appState.currentUser) applySchoolBranding();
    }

    if (showToast) notify('Sincronização com o banco concluída!', 'success');
  } catch (e) {
    setConnectionStatusUI(false, '● Offline / Erro');
    if (showToast) notify(`Falha ao sincronizar: ${e.message}`, 'warning');
  }
}

async function pushFullSchoolToSupabase() {
  if (!hasSupabase()) {
    notify('Configure URL e Anon Key do Supabase antes de enviar.', 'warning');
    return;
  }
  const s = getSchool();
  try {
    await sbRequest('schools', 'POST', [{
      id: s.id,
      name: s.name,
      cie: s.cie,
      de: s.de,
      logo_data_url: s.logoDataUrl || ''
    }]);

    if ((s.users || []).length) {
      await sbRequest('users', 'POST', s.users.map(u => ({
        id: u.id,
        school_id: s.id,
        name: u.name,
        email: u.email,
        role: u.role,
        password_hash: u.password || '',
        must_change_password: !!u.mustChangePassword,
        blocked: !!u.blocked
      })));
    }

    if ((s.equipments || []).length) {
      await sbRequest('equipments', 'POST', s.equipments.map(e => ({
        id: e.id,
        school_id: s.id,
        num: e.num,
        brand: e.brand,
        department: e.department,
        classroom_only: !!e.classroomOnly,
        patrimonio: e.patrimonio,
        serial: e.serial,
        status: e.status,
        note: e.note || ''
      })));
    }

    setConnectionStatusUI(true, '● Supabase OK');
    notify('Dados da unidade escolar enviados ao Supabase!', 'success');
  } catch (e) {
    setConnectionStatusUI(false, '● Erro Sync');
    notify(`Erro ao enviar dados: ${e.message}`, 'error');
  }
}

function appendAuditLog(action, equipId, studentName, classLabel, details) {
  const s = getSchool();
  if (!s.logs) s.logs = [];
  const actor = appState.currentUser?.name || appState.currentUser?.email || 'Sistema';
  s.logs.unshift({
    id: 'log_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
    timestamp: new Date().toISOString(),
    action: action || 'EVENTO',
    equipId: equipId || '-',
    studentName: studentName || '-',
    classLabel: classLabel || '-',
    actor,
    details: details || ''
  });
  pruneOldRecords(s);
  saveStateLocalOnly();
}

function notify(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) {
    console.log(`[${type}] ${message}`);
    return;
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}
