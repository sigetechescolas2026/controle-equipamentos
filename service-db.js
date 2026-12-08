const APP_VERSION = 'v20';
const DB_STORAGE_KEY = 'SIGE_TECH_DB_V20_STATE';
const TWELVE_MONTHS_MS = 365 * 24 * 60 * 60 * 1000;
const DEFAULT_SUPABASE_URL = 'https://yfnwbokqwfajlmxkmwgk.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_IkTlivlInQE6vUJw0ebXlQ_JCvusSYG';

const DEFAULT_SUPER_ADMIN_USER = 'admin';
const DEFAULT_SUPER_ADMIN_EMAIL = 'carlosresende@prof.educacao.sp.gov.br';
const DEFAULT_SUPER_ADMIN_PWD = 'Admin@2026';
const SYSTEM_ADMIN_SCHOOL_ID = '__SYSTEM_ADMIN__';
const SUPER_ADMIN_STORAGE_KEY = 'SIGE_TECH_SUPER_ADMIN_V20';

const USER_SUBJECT_META_PREFIX = '__SUBJ__:';
const EQUIP_META_MARKER = ' ||EQMETA||';
const SCHOOL_META_MARKER = ' ||SCHMETA||';


async function hashPasswordSha256(plainText) {
  const txt = String(plainText || '');
  if (!txt) return '';
  if (txt.startsWith('sha256:')) return txt;
  try {
    if (window.crypto && window.crypto.subtle) {
      const enc = new TextEncoder().encode(txt);
      const buf = await window.crypto.subtle.digest('SHA-256', enc);
      const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      return 'sha256:' + hex;
    }
  } catch (e) {}
  return txt;
}

async function verifyPasswordMatch(typedPlain, storedPwd) {
  const typed = String(typedPlain || '').trim();
  const stored = String(storedPwd || '').trim();
  if (!stored) return false;
  if (stored.startsWith('sha256:')) {
    const hashed = await hashPasswordSha256(typed);
    return hashed === stored;
  }
  return typed === stored;
}

async function sbAuthRequest(endpointPath, method = 'POST', body = null, bearerToken = '') {
  if (!hasSupabase()) throw new Error('Supabase não configurado.');
  const baseUrl = normalizeSupabaseBaseUrl(appState.supabaseUrl);
  const apiKey = String(appState.supabaseKey || '').trim();
  const url = `${baseUrl}/auth/v1/${endpointPath.replace(/^\/+/, '')}`;
  const headers = {
    'apikey': apiKey,
    'Content-Type': 'application/json'
  };
  if (bearerToken) {
    headers['Authorization'] = `Bearer ${bearerToken}`;
  } else if (apiKey.startsWith('eyJ')) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }
  const resp = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const errMsg = data.msg || data.error_description || data.message || data.error || resp.statusText;
    throw new Error(errMsg);
  }
  return data;
}

function createDefaultSuperAdmin() {
  return {
    id: 'sys_super_admin',
    name: 'Administrador Geral',
    username: DEFAULT_SUPER_ADMIN_USER,
    email: DEFAULT_SUPER_ADMIN_EMAIL,
    password: DEFAULT_SUPER_ADMIN_PWD,
    mustChangePassword: true
  };
}

let appState = {
  version: APP_VERSION,
  supabaseUrl: DEFAULT_SUPABASE_URL,
  supabaseKey: DEFAULT_SUPABASE_KEY,
  editLockPassword: '',
  activeSchoolId: '',
  currentUser: null,
  superAdmin: createDefaultSuperAdmin(),
  schools: []
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isFictitiousSchool(school) {
  if (!school) return true;
  const id = String(school.id || '').trim().toLowerCase();
  const cie = String(school.cie || '').trim();
  const name = String(school.name || '').trim().toLowerCase();
  return id === 'sch_default_01' || cie === '000000' || name === 'e.e. modelo rede estadual';
}

function normalizeSchoolCompareKey(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeCieCompareKey(cie) {
  const digits = String(cie || '').replace(/\D/g, '').replace(/^0+/, '');
  return digits || String(cie || '').trim().toLowerCase();
}

function serializeSchoolDe(school) {
  const cleanDe = String(school?.de || '').split(SCHOOL_META_MARKER)[0].trim();
  const parts = [];
  if (school?.city) parts.push(`CITY=${encodeURIComponent(String(school.city).trim())}`);
  if (school?.address) parts.push(`ADDR=${encodeURIComponent(String(school.address).trim())}`);
  if (school?.phone) parts.push(`PHONE=${encodeURIComponent(String(school.phone).trim())}`);
  if (school?.schoolEmail) parts.push(`EMAIL=${encodeURIComponent(String(school.schoolEmail).trim())}`);
  if (!parts.length) return cleanDe;
  return `${cleanDe}${SCHOOL_META_MARKER}${parts.join('&')}`;
}

function parseSchoolDe(rawDe, existing = {}) {
  const raw = String(rawDe || '');
  let de = raw;
  let city = String(existing.city || '').trim();
  let address = String(existing.address || '').trim();
  let phone = String(existing.phone || '').trim();
  let schoolEmail = String(existing.schoolEmail || '').trim();

  const idx = raw.indexOf(SCHOOL_META_MARKER);
  if (idx >= 0) {
    de = raw.slice(0, idx).trim();
    const metaStr = raw.slice(idx + SCHOOL_META_MARKER.length);
    metaStr.split('&').forEach(pair => {
      const [k, v] = pair.split('=');
      if (k === 'CITY' && v) city = decodeURIComponent(v);
      if (k === 'ADDR' && v) address = decodeURIComponent(v);
      if (k === 'PHONE' && v) phone = decodeURIComponent(v);
      if (k === 'EMAIL' && v) schoolEmail = decodeURIComponent(v);
    });
  }
  return { de, city, address, phone, schoolEmail };
}

function serializeUserAllowedClasses(user) {
  const ids = Array.isArray(user?.allowedClassIds)
    ? [...new Set(user.allowedClassIds.filter(x => x && !String(x).startsWith(USER_SUBJECT_META_PREFIX)))]
    : [];
  const subj = String(user?.subject || '').trim();
  if (subj) {
    ids.push(`${USER_SUBJECT_META_PREFIX}${subj}`);
  }
  return ids;
}

function parseUserAllowedClasses(rawList, fallbackSubject = '') {
  const arr = Array.isArray(rawList) ? rawList : [];
  let subject = String(fallbackSubject || '').trim();
  const allowedClassIds = [];
  arr.forEach(item => {
    const str = String(item || '');
    if (str.startsWith(USER_SUBJECT_META_PREFIX)) {
      const extracted = str.slice(USER_SUBJECT_META_PREFIX.length).trim();
      if (extracted) subject = extracted;
    } else if (str) {
      allowedClassIds.push(str);
    }
  });
  return {
    allowedClassIds: [...new Set(allowedClassIds)],
    subject
  };
}

function serializeEquipNote(eq) {
  const cleanNote = String(eq?.note || '').split(EQUIP_META_MARKER)[0].trim();
  const metaParts = [];
  const cat = String(eq?.category || '').trim();
  const imei = String(eq?.imei || '').trim();
  const ean = String(eq?.ean || '').trim();
  const pid = String(eq?.assignedTeacherId || '').trim();
  const pname = String(eq?.assignedTeacherName || '').trim();
  if (cat) metaParts.push(`TIPO=${encodeURIComponent(cat)}`);
  if (imei && imei !== '-') metaParts.push(`IMEI=${encodeURIComponent(imei)}`);
  if (ean && ean !== '-') metaParts.push(`EAN=${encodeURIComponent(ean)}`);
  if (pid) metaParts.push(`PID=${encodeURIComponent(pid)}`);
  if (pname) metaParts.push(`PNAME=${encodeURIComponent(pname)}`);
  if (!metaParts.length) return cleanNote;
  return `${cleanNote}${EQUIP_META_MARKER}${metaParts.join('&')}`;
}

function parseEquipNote(rawNote, fallbackCategory = '', fallbackImei = '', fallbackEan = '', fallbackTeacherId = '', fallbackTeacherName = '') {
  const raw = String(rawNote || '');
  let note = raw;
  let category = String(fallbackCategory || '').trim();
  let imei = String(fallbackImei || '').trim();
  let ean = String(fallbackEan || '').trim();
  let assignedTeacherId = String(fallbackTeacherId || '').trim();
  let assignedTeacherName = String(fallbackTeacherName || '').trim();
  const idx = raw.indexOf(EQUIP_META_MARKER);
  if (idx >= 0) {
    note = raw.slice(0, idx).trim();
    const metaStr = raw.slice(idx + EQUIP_META_MARKER.length);
    metaStr.split('&').forEach(pair => {
      const [k, v] = pair.split('=');
      if (k === 'TIPO' && v) category = decodeURIComponent(v);
      if (k === 'IMEI' && v) imei = decodeURIComponent(v);
      if (k === 'EAN' && v) ean = decodeURIComponent(v);
      if (k === 'PID' && v) assignedTeacherId = decodeURIComponent(v);
      if (k === 'PNAME' && v) assignedTeacherName = decodeURIComponent(v);
    });
  }
  return { note, category, imei, ean, assignedTeacherId, assignedTeacherName };
}

function createEmptySchoolPlaceholder() {
  return {
    id: '',
    name: 'Nenhuma Unidade Escolar Cadastrada',
    cie: '-',
    de: '-',
    city: '',
    address: '',
    phone: '',
    schoolEmail: '',
    logoDataUrl: '',
    seducLogoDataUrl: '',
    salaFuturoLogoDataUrl: '',
    users: [],
    equipments: [],
    classes: [],
    studentPhotos: {},
    custodies: [],
    loans: [],
    logs: []
  };
}

function getSchool() {
  appState.schools = (Array.isArray(appState.schools) ? appState.schools : []).filter(s => s && !isFictitiousSchool(s));
  if (!appState.schools.length) {
    appState.activeSchoolId = '';
    return createEmptySchoolPlaceholder();
  }
  let school = appState.schools.find(s => s.id === appState.activeSchoolId);
  if (!school) {
    school = appState.schools[0];
    appState.activeSchoolId = school.id;
  }
  school.users = Array.isArray(school.users) ? school.users : [];
  school.equipments = Array.isArray(school.equipments) ? school.equipments : [];
  school.classes = Array.isArray(school.classes) ? school.classes : [];
  school.studentPhotos = (school.studentPhotos && typeof school.studentPhotos === 'object') ? school.studentPhotos : {};
  school.custodies = Array.isArray(school.custodies) ? school.custodies : [];
  school.loans = Array.isArray(school.loans) ? school.loans : [];
  school.logs = Array.isArray(school.logs) ? school.logs : [];
  return school;
}

function pruneOldRecords(school) {
  if (!school || !school.id) return;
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
    appState.schools = (appState.schools || []).filter(s => s && !isFictitiousSchool(s));
    appState.schools.forEach(pruneOldRecords);
    localStorage.setItem(SUPER_ADMIN_STORAGE_KEY, JSON.stringify(appState.superAdmin || createDefaultSuperAdmin()));
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify({
      version: APP_VERSION,
      supabaseUrl: appState.supabaseUrl || '',
      supabaseKey: appState.supabaseKey || '',
      editLockPassword: appState.editLockPassword || '',
      activeSchoolId: appState.activeSchoolId || '',
      superAdmin: appState.superAdmin || createDefaultSuperAdmin(),
      schools: appState.schools || []
    }));
  } catch (e) {
    if (typeof notify === 'function') {
      notify('Aviso: armazenamento local cheio; utilize Backup JSON.', 'warning');
    }
  }
}

function loadState() {
  try {
    const rawSa = localStorage.getItem(SUPER_ADMIN_STORAGE_KEY);
    if (rawSa) {
      appState.superAdmin = { ...createDefaultSuperAdmin(), ...JSON.parse(rawSa) };
    }
  } catch (e) {}

  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY) || localStorage.getItem('SIGE_TECH_DB_V19_STATE');
    if (raw) {
      const parsed = JSON.parse(raw);
      appState.supabaseUrl = parsed.supabaseUrl || DEFAULT_SUPABASE_URL;
      appState.supabaseKey = parsed.supabaseKey || DEFAULT_SUPABASE_KEY;
      appState.editLockPassword = parsed.editLockPassword || '';
      appState.activeSchoolId = parsed.activeSchoolId || '';
      if (parsed.superAdmin) {
        appState.superAdmin = { ...createDefaultSuperAdmin(), ...parsed.superAdmin };
      }
      appState.schools = Array.isArray(parsed.schools)
        ? parsed.schools.filter(s => s && !isFictitiousSchool(s))
        : [];
    } else {
      appState.supabaseUrl = DEFAULT_SUPABASE_URL;
      appState.supabaseKey = DEFAULT_SUPABASE_KEY;
      appState.schools = [];
      appState.activeSchoolId = '';
    }
  } catch (e) {
    appState.supabaseUrl = DEFAULT_SUPABASE_URL;
    appState.supabaseKey = DEFAULT_SUPABASE_KEY;
    appState.schools = [];
    appState.activeSchoolId = '';
  }

  appState.schools.forEach(s => {
    const parsedDe = parseSchoolDe(s.de, s);
    s.de = parsedDe.de;
    s.city = parsedDe.city;
    s.address = parsedDe.address;
    s.phone = parsedDe.phone;
    s.schoolEmail = parsedDe.schoolEmail;

    pruneOldRecords(s);
    (s.users || []).forEach(u => {
      const parsed = parseUserAllowedClasses(u.allowedClassIds, u.subject);
      u.allowedClassIds = parsed.allowedClassIds;
      u.subject = parsed.subject;
    });
    (s.equipments || []).forEach(eq => {
      const parsedEq = parseEquipNote(eq.note, eq.category, eq.imei, eq.ean, eq.assignedTeacherId, eq.assignedTeacherName);
      eq.note = parsedEq.note;
      eq.category = parsedEq.category || (eq.brand ? String(eq.brand).split(' ')[0].toUpperCase() : 'EQUIPAMENTO');
      eq.imei = parsedEq.imei || '';
      eq.ean = parsedEq.ean || '';
      eq.assignedTeacherId = parsedEq.assignedTeacherId || '';
      eq.assignedTeacherName = parsedEq.assignedTeacherName || '';
    });
  });

  if (appState.schools.length && !appState.schools.some(s => s.id === appState.activeSchoolId)) {
    appState.activeSchoolId = appState.schools[0].id;
  }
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
    pill.textContent = labelText || '● Modo Local';
  }
}

function normalizeSupabaseBaseUrl(rawUrl) {
  return String(rawUrl || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

async function sbRequest(table, method = 'GET', body = null, query = '') {
  if (!hasSupabase()) return null;
  const baseUrl = normalizeSupabaseBaseUrl(appState.supabaseUrl);
  const apiKey = String(appState.supabaseKey || '').trim();
  const endpoint = `${baseUrl}/rest/v1/${table}${query ? (query.startsWith('?') ? query : '?' + query) : ''}`;
  const preferHeader = method === 'POST'
    ? 'resolution=merge-duplicates,return=representation'
    : 'return=representation';
  const headers = {
    'apikey': apiKey,
    'Content-Type': 'application/json',
    'Prefer': preferHeader
  };
  if (apiKey.startsWith('eyJ')) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }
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
    console.error(`[SIGE-Tech] Falha no upsert em ${table}:`, e);
    setConnectionStatusUI(false, '● Pendente Sync');
    return null;
  }
}

async function syncSuperAdminToSupabase() {
  if (!hasSupabase()) return;
  const sa = appState.superAdmin || createDefaultSuperAdmin();
  try {
    await sbRequest('users', 'POST', [{
      id: sa.id || 'sys_super_admin',
      school_id: SYSTEM_ADMIN_SCHOOL_ID,
      name: sa.name || 'Administrador Geral',
      email: sa.email || DEFAULT_SUPER_ADMIN_EMAIL,
      role: 'super_admin',
      password_hash: sa.password || DEFAULT_SUPER_ADMIN_PWD,
      must_change_password: !!sa.mustChangePassword,
      blocked: false,
      allowed_class_ids: []
    }]);
  } catch (e) {}
}

async function syncSuperAdminFromSupabase() {
  if (!hasSupabase()) return;
  try {
    const rows = await sbRequest('users', 'GET', null, `id=eq.sys_super_admin&select=*`);
    if (Array.isArray(rows) && rows.length) {
      const r = rows[0];
      const sa = appState.superAdmin || createDefaultSuperAdmin();
      if (r.password_hash) {
        sa.password = r.password_hash;
        sa.mustChangePassword = !!r.must_change_password;
        if (r.name) sa.name = r.name;
        if (r.email && r.email.includes('@')) sa.email = r.email;
        appState.superAdmin = sa;
        saveStateLocalOnly();
      }
    }
  } catch (e) {}
}

async function deleteSchoolFromAllSupabaseTables(schoolId) {
  if (!hasSupabase() || !schoolId) return;
  const qChild = `school_id=eq.${encodeURIComponent(schoolId)}`;
  await sbRequest('logs', 'DELETE', null, qChild).catch(() => {});
  await sbRequest('loans', 'DELETE', null, qChild).catch(() => {});
  await sbRequest('equipments', 'DELETE', null, qChild).catch(() => {});
  await sbRequest('classes', 'DELETE', null, qChild).catch(() => {});
  await sbRequest('users', 'DELETE', null, qChild).catch(() => {});
  await sbRequest('schools', 'DELETE', null, `id=eq.${encodeURIComponent(schoolId)}`);
}

async function syncSchoolEntitiesToSupabase(school) {
  if (!hasSupabase() || !school || !school.id) {
    throw new Error('URL/chave do Supabase não configurada ou nenhuma escola ativa.');
  }

  const summary = { schools: 0, users: 0, equipments: 0, classes: 0, loans: 0, logs: 0 };
  const warnings = [];

  await sbRequest('schools', 'POST', [{
    id: school.id,
    name: school.name,
    cie: school.cie || '',
    de: serializeSchoolDe(school),
    logo_data_url: school.logoDataUrl || ''
  }]);
  summary.schools = 1;

  if ((school.users || []).length) {
    try {
      await sbRequest('users', 'POST', school.users.map(u => ({
        id: u.id,
        school_id: school.id,
        name: u.name,
        email: u.email,
        role: u.role,
        password_hash: u.password || '',
        must_change_password: !!u.mustChangePassword,
        blocked: !!u.blocked,
        allowed_class_ids: serializeUserAllowedClasses(u)
      })));
      summary.users = school.users.length;
    } catch (e) {
      warnings.push(e.message);
    }
  }

  if ((school.equipments || []).length) {
    try {
      await sbRequest('equipments', 'POST', school.equipments.map(e => ({
        id: e.id,
        school_id: school.id,
        num: e.num,
        brand: e.brand,
        department: e.department,
        classroom_only: !!e.classroomOnly,
        patrimonio: e.patrimonio,
        serial: e.serial,
        status: e.status,
        note: serializeEquipNote(e)
      })));
      summary.equipments = school.equipments.length;
    } catch (e) {
      warnings.push(e.message);
    }
  }

  if ((school.classes || []).length) {
    try {
      await sbRequest('classes', 'POST', school.classes.map(c => ({
        id: c.id,
        school_id: school.id,
        name: c.name,
        period: c.period || 'Manhã',
        students: c.students || []
      })));
      summary.classes = school.classes.length;
    } catch (e) {
      warnings.push(e.message);
    }
  }

  if ((school.loans || []).length) {
    try {
      const slice = school.loans.slice(0, 500);
      await sbRequest('loans', 'POST', slice.map(l => ({
        id: l.id,
        school_id: school.id,
        loan_date: l.date,
        period: l.period,
        class_id: l.classId,
        class_name: l.className,
        teacher_name: l.teacherName,
        student_name: l.studentName,
        student_ra: l.studentRa || '',
        equip_id: l.equipId,
        equip_num: l.equipNum ?? null,
        equip_brand: l.equipBrand || '',
        status: l.status,
        returned_at: l.returnedAt || null,
        incident_note: l.incidentNote || '',
        created_at: l.timestamp || new Date().toISOString()
      })));
      summary.loans = slice.length;
    } catch (e) {
      warnings.push(e.message);
    }
  }

  if ((school.custodies || []).length) {
    for (const cItem of school.custodies) {
      await syncCustodyToSupabase(school.id, cItem);
    }
  }

  if ((school.logs || []).length) {
    try {
      const slice = school.logs.slice(0, 500);
      await sbRequest('logs', 'POST', slice.map(lg => ({
        id: lg.id,
        school_id: school.id,
        action: lg.action,
        equip_id: lg.equipId,
        student_name: lg.studentName,
        class_label: lg.classLabel,
        actor: lg.actor,
        details: lg.details || '',
        created_at: lg.timestamp || new Date().toISOString()
      })));
      summary.logs = slice.length;
    } catch (e) {
      warnings.push(e.message);
    }
  }

  return { summary, warnings };
}

async function syncSchoolUsersFromSupabase(schoolId) {
  if (!hasSupabase() || !schoolId) return [];
  const targetSchool = (appState.schools || []).find(s => s.id === schoolId);
  if (!targetSchool) return [];
  try {
    const remoteUsers = await sbRequest('users', 'GET', null, `school_id=eq.${encodeURIComponent(targetSchool.id)}&select=*`);
    if (Array.isArray(remoteUsers) && remoteUsers.length) {
      targetSchool.users = remoteUsers.map(ru => {
        const parsedMeta = parseUserAllowedClasses(ru.allowed_class_ids, ru.subject || '');
        return {
          id: ru.id,
          name: ru.name || ru.email,
          email: ru.email,
          role: ru.role || 'professor',
          subject: parsedMeta.subject,
          password: ru.password_hash ?? '',
          mustChangePassword: !!ru.must_change_password,
          blocked: !!ru.blocked,
          allowedClassIds: parsedMeta.allowedClassIds
        };
      });

      if (appState.currentUser && appState.currentUser.schoolId === targetSchool.id) {
        const updatedMe = targetSchool.users.find(u =>
          u.id === appState.currentUser.id ||
          String(u.email || '').toLowerCase() === String(appState.currentUser.email || '').toLowerCase()
        );
        if (updatedMe) {
          appState.currentUser.role = updatedMe.role;
          appState.currentUser.allowedClassIds = updatedMe.allowedClassIds || [];
          appState.currentUser.subject = updatedMe.subject || '';
          if (typeof saveSession === 'function') saveSession(appState.currentUser);
        }
      }
      saveStateLocalOnly();
    }
    return targetSchool.users || [];
  } catch (e) {
    return targetSchool.users || [];
  }
}


async function syncCustodyToSupabase(schoolId, custodyItem) {
  if (!hasSupabase() || !schoolId || !custodyItem) return;
  try {
    await sbUpsert('logs', [{
      id: 'custsync_' + custodyItem.id,
      school_id: schoolId,
      action: 'CUSTODY_RECORD',
      equip_id: custodyItem.equipId || '-',
      student_name: custodyItem.holderName || '-',
      class_label: custodyItem.status || 'ativa',
      actor: custodyItem.issuedBy || 'Gestão',
      details: JSON.stringify(custodyItem),
      created_at: custodyItem.updatedAt || custodyItem.createdAt || new Date().toISOString()
    }]);
  } catch (e) {}
}

async function loadCustodiesFromSupabase(school) {
  if (!hasSupabase() || !school || !school.id) return;
  try {
    const rows = await sbRequest('logs', 'GET', null, `school_id=eq.${encodeURIComponent(school.id)}&action=eq.CUSTODY_RECORD&select=*&order=created_at.desc&limit=500`);
    if (Array.isArray(rows) && rows.length) {
      const map = new Map((school.custodies || []).map(c => [c.id, c]));
      rows.forEach(r => {
        try {
          if (r.details) {
            const parsed = JSON.parse(r.details);
            if (parsed && parsed.id) {
              const existing = map.get(parsed.id);
              if (!existing || new Date(parsed.updatedAt || parsed.createdAt || 0) >= new Date(existing.updatedAt || existing.createdAt || 0)) {
                map.set(parsed.id, parsed);
              }
            }
          }
        } catch (e) {}
      });
      school.custodies = Array.from(map.values());
    }
  } catch (e) {}
}

async function syncFromSupabase(showToast = false) {
  if (!hasSupabase()) {
    setConnectionStatusUI(false, '● Modo Local');
    if (showToast) notify('Modo local ativo. Configure URL e chave do Supabase na aba Administração.', 'info');
    return;
  }

  try {
    await syncSuperAdminFromSupabase();
    const remoteSchools = await sbRequest('schools', 'GET', null, 'select=*');
    setConnectionStatusUI(true, '● Sincronizado');

    if (Array.isArray(remoteSchools)) {
      const validRemote = remoteSchools.filter(rs => rs && rs.id && !isFictitiousSchool(rs));
      validRemote.forEach(rs => {
        const parsedDe = parseSchoolDe(rs.de, {});
        let local = appState.schools.find(s => s.id === rs.id);
        if (!local) {
          local = {
            id: rs.id,
            name: rs.name || 'Unidade Escolar',
            cie: rs.cie || '',
            de: parsedDe.de,
            city: parsedDe.city,
            address: parsedDe.address,
            phone: parsedDe.phone,
            schoolEmail: parsedDe.schoolEmail,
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
          if (parsedDe.de) local.de = parsedDe.de;
          if (parsedDe.city) local.city = parsedDe.city;
          if (parsedDe.address) local.address = parsedDe.address;
          if (parsedDe.phone) local.phone = parsedDe.phone;
          if (parsedDe.schoolEmail) local.schoolEmail = parsedDe.schoolEmail;
          if (rs.logo_data_url) local.logoDataUrl = rs.logo_data_url;
        }
      });

      const activeSchool = getSchool();

      if (activeSchool && activeSchool.id) {
        await syncSchoolUsersFromSupabase(activeSchool.id);

        try {
          const remoteEqs = await sbRequest('equipments', 'GET', null, `school_id=eq.${encodeURIComponent(activeSchool.id)}&select=*`);
          if (Array.isArray(remoteEqs)) {
            activeSchool.equipments = remoteEqs.map(re => {
              const parsedEq = parseEquipNote(re.note, re.category, re.imei, re.ean, re.assigned_teacher_id, re.assigned_teacher_name);
              return {
                id: re.id,
                num: re.num ?? 1,
                category: parsedEq.category || (re.brand ? String(re.brand).split(' ')[0].toUpperCase() : 'EQUIPAMENTO'),
                brand: re.brand || 'EQUIPAMENTO',
                department: re.department || 'SALA DE AULA',
                classroomOnly: re.classroom_only !== false,
                patrimonio: re.patrimonio || '-',
                serial: re.serial || '-',
                imei: parsedEq.imei || '',
                ean: parsedEq.ean || '',
                assignedTeacherId: parsedEq.assignedTeacherId || '',
                assignedTeacherName: parsedEq.assignedTeacherName || '',
                status: re.status || 'disponivel',
                note: parsedEq.note || ''
              };
            });
          }
        } catch (e) {}

        try {
          const remoteClasses = await sbRequest('classes', 'GET', null, `school_id=eq.${encodeURIComponent(activeSchool.id)}&select=*`);
          if (Array.isArray(remoteClasses)) {
            activeSchool.classes = remoteClasses.map(rc => ({
              id: rc.id,
              name: rc.name,
              period: rc.period || 'Manhã',
              students: Array.isArray(rc.students) ? rc.students : []
            }));
          }
        } catch (e) {}

        try {
          const remoteLoans = await sbRequest('loans', 'GET', null, `school_id=eq.${encodeURIComponent(activeSchool.id)}&select=*&order=created_at.desc&limit=500`);
          if (Array.isArray(remoteLoans)) {
            activeSchool.loans = remoteLoans.map(rl => ({
              id: rl.id,
              timestamp: rl.created_at || new Date().toISOString(),
              date: rl.loan_date || '',
              period: rl.period || '1ª Aula',
              classId: rl.class_id || '',
              className: rl.class_name || '',
              teacherName: rl.teacher_name || '',
              studentKey: String(rl.student_ra || rl.student_name || ''),
              studentName: rl.student_name || '',
              studentRa: rl.student_ra || '',
              callNum: '',
              equipId: rl.equip_id || '',
              equipNum: rl.equip_num ?? '',
              equipBrand: rl.equip_brand || '',
              status: rl.status || 'devolvido',
              returnedAt: rl.returned_at || null,
              incidentNote: rl.incident_note || ''
            }));
          }
        } catch (e) {}

        await loadCustodiesFromSupabase(activeSchool);

        try {
          const remoteLogs = await sbRequest('logs', 'GET', null, `school_id=eq.${encodeURIComponent(activeSchool.id)}&action=neq.CUSTODY_RECORD&select=*&order=created_at.desc&limit=500`);
          if (Array.isArray(remoteLogs)) {
            activeSchool.logs = remoteLogs.map(lg => ({
              id: lg.id,
              timestamp: lg.created_at || new Date().toISOString(),
              action: lg.action || 'EVENTO',
              equipId: lg.equip_id || '-',
              studentName: lg.student_name || '-',
              classLabel: lg.class_label || '-',
              actor: lg.actor || 'Sistema',
              details: lg.details || ''
            }));
          }
        } catch (e) {}
      }

      saveStateLocalOnly();
      if (typeof refreshAllTablesAndViews === 'function') {
        refreshAllTablesAndViews();
      } else if (typeof renderSchoolSelector === 'function') {
        renderSchoolSelector();
      }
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
  if (!s || !s.id) {
    notify('Cadastre ou selecione uma Unidade Escolar antes de enviar ao Supabase.', 'warning');
    return;
  }
  try {
    const { summary, warnings } = await syncSchoolEntitiesToSupabase(s);
    if (warnings.length) {
      setConnectionStatusUI(false, '● Sync Parcial');
      notify(`Escola salva, mas houve erro em tabela(s): ${warnings[0]}`, 'warning');
    } else {
      setConnectionStatusUI(true, '● Supabase OK');
      notify(`Enviado ao Supabase! Escola: ${summary.schools} | Usuários: ${summary.users} | Turmas: ${summary.classes} | Equipamentos: ${summary.equipments}`, 'success');
    }
  } catch (e) {
    setConnectionStatusUI(false, '● Erro Sync');
    notify(`Erro ao enviar dados: ${e.message}`, 'error');
  }
}

function openCleanupOldRecordsModal() {
  if (typeof isCurrentUserAdmin === 'function' && !isCurrentUserAdmin()) {
    notify('Apenas administradores autenticados podem executar a limpeza do banco.', 'error');
    return;
  }
  const s = getSchool();
  if (!s || !s.id) {
    notify('Nenhuma Unidade Escolar selecionada.', 'warning');
    return;
  }
  const cutoffDate = new Date(Date.now() - TWELVE_MONTHS_MS);
  const cutoffBr = cutoffDate.toLocaleDateString('pt-BR');
  const descEl = document.getElementById('cleanupModalDesc');
  const pwdWrap = document.getElementById('cleanupPwdWrap');
  const pwdInp = document.getElementById('cleanupPwdInput');
  const modal = document.getElementById('cleanupOldRecordsModal');

  if (descEl) {
    descEl.innerHTML = `Esta ação removerá definitivamente os registros de <strong>empréstimos (loans)</strong> e <strong>auditoria (logs)</strong> da escola <strong>${escapeHtml(s.name)}</strong> anteriores a <strong>${escapeHtml(cutoffBr)}</strong> (mais de 12 meses), tanto no navegador quanto no <strong>Supabase</strong>.`;
  }
  if (pwdInp) pwdInp.value = '';
  if (pwdWrap) {
    pwdWrap.classList.toggle('hidden', !appState.editLockPassword);
  }
  if (modal) modal.classList.remove('hidden');
}

async function confirmCleanupOldRecordsSupabase() {
  if (typeof isCurrentUserAdmin === 'function' && !isCurrentUserAdmin()) {
    notify('Acesso negado para limpeza do banco.', 'error');
    return;
  }
  if (appState.editLockPassword) {
    const typed = (document.getElementById('cleanupPwdInput')?.value || '').trim();
    if (typed !== appState.editLockPassword) {
      notify('Senha de permissão de alteração incorreta.', 'error');
      return;
    }
  }

  const btn = document.getElementById('confirmCleanupBtn');
  if (btn) btn.disabled = true;

  const s = getSchool();
  const cutoffIso = new Date(Date.now() - TWELVE_MONTHS_MS).toISOString();
  const beforeLocalLoans = (s.loans || []).length;
  const beforeLocalLogs = (s.logs || []).length;

  pruneOldRecords(s);
  const removedLocalLoans = beforeLocalLoans - (s.loans || []).length;
  const removedLocalLogs = beforeLocalLogs - (s.logs || []).length;
  saveStateLocalOnly();

  let removedRemoteLoans = 0;
  let removedRemoteLogs = 0;

  try {
    if (hasSupabase() && s.id) {
      const q = `school_id=eq.${encodeURIComponent(s.id)}&created_at=lt.${encodeURIComponent(cutoffIso)}`;
      const delLoans = await sbRequest('loans', 'DELETE', null, q);
      const delLogs = await sbRequest('logs', 'DELETE', null, q);
      removedRemoteLoans = Array.isArray(delLoans) ? delLoans.length : 0;
      removedRemoteLogs = Array.isArray(delLogs) ? delLogs.length : 0;
      setConnectionStatusUI(true, '● Supabase OK');
    }

    appendAuditLog(
      'LIMPEZA_12M',
      '-',
      '-',
      'Banco Supabase',
      `Removidos (+12m) — Supabase: ${removedRemoteLoans} empréstimo(s), ${removedRemoteLogs} log(s) | Local: ${removedLocalLoans} empréstimo(s), ${removedLocalLogs} log(s)`
    );

    if (typeof closeModal === 'function') closeModal('cleanupOldRecordsModal');
    if (typeof renderReports === 'function') renderReports();
    if (typeof renderLogs === 'function') renderLogs();

    const totalRemote = removedRemoteLoans + removedRemoteLogs;
    const totalLocal = removedLocalLoans + removedLocalLogs;
    if (totalRemote > 0 || totalLocal > 0) {
      notify(`Limpeza concluída! Supabase: ${removedRemoteLoans} empréstimo(s) e ${removedRemoteLogs} log(s) removidos.`, 'success');
    } else {
      notify('Nenhum registro com mais de 12 meses encontrado para remoção.', 'info');
    }
  } catch (e) {
    setConnectionStatusUI(false, '● Erro Sync');
    notify(`Erro ao limpar no Supabase: ${e.message}`, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function appendAuditLog(action, equipId, studentName, classLabel, details) {
  const s = getSchool();
  if (!s || !s.id) return;
  if (!s.logs) s.logs = [];
  const actor = appState.currentUser?.name || appState.currentUser?.email || 'Sistema';
  const entry = {
    id: 'log_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
    timestamp: new Date().toISOString(),
    action: action || 'EVENTO',
    equipId: equipId || '-',
    studentName: studentName || '-',
    classLabel: classLabel || '-',
    actor,
    details: details || ''
  };
  s.logs.unshift(entry);
  pruneOldRecords(s);
  saveStateLocalOnly();
  if (hasSupabase()) {
    sbUpsert('logs', [{
      id: entry.id,
      school_id: s.id,
      action: entry.action,
      equip_id: entry.equipId,
      student_name: entry.studentName,
      class_label: entry.classLabel,
      actor: entry.actor,
      details: entry.details,
      created_at: entry.timestamp
    }]);
  }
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
