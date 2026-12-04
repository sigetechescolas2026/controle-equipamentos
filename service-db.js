const APP_VERSION = 'v19';
const DEFAULT_SUPABASE_URL = 'https://dzkosudyzwogrtfrumxh.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_CuUs3Yd-dAx11idq3ervzg_x-7UCLYy';
const DEFAULT_EDIT_LOCK_PWD = 'Sige@19';

const STORAGE_KEY = 'SIGE_TECH_SEDUC_SUPABASE_V21';
const RETENTION_DAYS = 365;
const DOMAIN_PROF = '@prof.educacao.sp.gov.br';
const DOMAIN_ADM = '@educacao.sp.gov.br';

const STATUS_META = {
  disponivel:   { label: 'Disponível',                badge: 'b-green'  },
  em_uso:       { label: 'Em Uso (Em Sala)',          badge: 'b-amber'  },
  manutencao:   { label: 'Em Manutenção',             badge: 'b-purple' },
  danificado:   { label: 'Danificado',                badge: 'b-red'    },
  desaparecido: { label: 'Desaparecido / Extraviado', badge: 'b-dark'   }
};

let memoryFallback = null;
let syncTimer = null;
let activeTabName = 'classroom';
let pendingIncident = null;

let state = {
  sbUrl: DEFAULT_SUPABASE_URL,
  sbKey: DEFAULT_SUPABASE_ANON_KEY,
  editLockPwd: DEFAULT_EDIT_LOCK_PWD,
  schools: [],
  currentSchoolId: null,
  currentUser: null,
  sessionUserId: null,
  sessionActiveTab: null,
  pendingPwdUserId: null
};

function notify(msg, type = 'info') {
  const c = document.getElementById('toastContainer');
  if (!c) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

function safeGetStorage(k) {
  try { return window.localStorage.getItem(k); } catch (e) { return memoryFallback; }
}

function safeSetStorage(k, v) {
  memoryFallback = v;
  try { window.localStorage.setItem(k, v); } catch (e) {
    pruneOldRecords12Months();
    try { window.localStorage.setItem(k, JSON.stringify(buildPersistableState())); } catch (err) {}
  }
}

function buildPersistableState() {
  return {
    ...state,
    sessionUserId: state.currentUser ? state.currentUser.id : state.sessionUserId,
    sessionActiveTab: state.currentUser ? activeTabName : state.sessionActiveTab,
    currentUser: null
  };
}

function requireEditPermission(actionLabel = 'realizar esta alteração') {
  const expected = String(state.editLockPwd || DEFAULT_EDIT_LOCK_PWD);
  const typed = prompt(`🔒 Proteção de Alteração (${APP_VERSION}): digite a senha para ${actionLabel}:`);
  if (typed === null) return false;
  if (typed !== expected) {
    notify('Senha de permissão incorreta. Alteração bloqueada.', 'error');
    return false;
  }
  return true;
}

function saveEditLockPassword() {
  const inp = document.getElementById('editLockPwdInput');
  const nextPwd = (inp?.value || '').trim();
  if (nextPwd.length < 4) {
    notify('A senha de alteração deve ter pelo menos 4 caracteres.', 'warning');
    return;
  }
  if (!requireEditPermission('alterar a senha de proteção')) return;
  state.editLockPwd = nextPwd;
  if (inp) inp.value = '';
  saveStateLocalOnly();
  notify('Senha de permissão atualizada com sucesso!', 'success');
}

function generateRandomPassword(length = 10) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const nums = '23456789';
  const specs = '@#$%&*!';
  const all = upper + lower + nums + specs;
  const arr = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    nums[Math.floor(Math.random() * nums.length)],
    specs[Math.floor(Math.random() * specs.length)]
  ];
  for (let i = arr.length; i < length; i++) {
    arr.push(all[Math.floor(Math.random() * all.length)]);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('');
}

function encodeUserRoleForDb(u) {
  if (u.role === 'professor' && Array.isArray(u.allowedClassIds) && u.allowedClassIds.length > 0) {
    return `professor|${u.allowedClassIds.join(',')}`;
  }
  return u.role;
}

function encodeUserPasswordForDb(u) {
  const currentPwd = String(u.password || '');
  const hist = Array.isArray(u.passwordHistory)
    ? u.passwordHistory.filter(p => p && p !== currentPwd).slice(0, 2)
    : [];
  return hist.length ? `${currentPwd}|${hist.join('|')}` : currentPwd;
}

function decodeUserFromDb(u) {
  const [baseRole, clsPart] = String(u.role || 'professor').split('|');
  const pwdParts = String(u.password || '').split('|');
  const currentPwd = pwdParts[0] || '';
  const hist = pwdParts.slice(1).filter(Boolean).slice(0, 2);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: baseRole,
    allowedClassIds: clsPart ? clsPart.split(',').filter(Boolean) : [],
    password: currentPwd,
    passwordHistory: hist,
    active: u.active !== false,
    mustChangePwd: Boolean(u.must_change_pwd)
  };
}

function getRecentPasswordsList(user) {
  const list = [];
  if (user.password) list.push(String(user.password));
  if (Array.isArray(user.passwordHistory)) {
    user.passwordHistory.forEach(p => {
      if (p && !list.includes(String(p))) list.push(String(p));
    });
  }
  return list.slice(0, 3);
}

function pruneOldRecords12Months() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - RETENTION_DAYS);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  state.schools.forEach(school => {
    if (Array.isArray(school.loans)) {
      school.loans = school.loans.filter(l => l.status === 'em_uso' || !l.date || l.date >= cutoffIso);
    }
    if (Array.isArray(school.logs)) {
      school.logs = school.logs.filter(lg => !lg.isoDate || lg.isoDate >= cutoffIso);
    }
  });
}

function saveStateLocalOnly() {
  pruneOldRecords12Months();
  safeSetStorage(STORAGE_KEY, JSON.stringify(buildPersistableState()));
}

function loadState() {
  const raw = safeGetStorage(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.schools) && parsed.schools.length > 0) {
        state = {
          ...state,
          ...parsed,
          currentUser: null
        };
        if (!state.sbUrl && DEFAULT_SUPABASE_URL) state.sbUrl = DEFAULT_SUPABASE_URL;
        if (!state.sbKey && DEFAULT_SUPABASE_ANON_KEY) state.sbKey = DEFAULT_SUPABASE_ANON_KEY;
        if (!state.editLockPwd) state.editLockPwd = DEFAULT_EDIT_LOCK_PWD;
        state.schools.forEach(sc => {
          (sc.users || []).forEach(u => {
            if (!Array.isArray(u.passwordHistory)) u.passwordHistory = [];
          });
          (sc.classes || []).forEach(c => {
            if (!c.period) c.period = 'Manhã';
          });
        });
        pruneOldRecords12Months();
        return;
      }
    } catch (e) {}
  }
  const defaultSchool = {
    id: 'esc-modelo-01',
    name: 'Unidade Escolar Modelo SEDUC-SP',
    cie: '000123',
    de: 'Diretoria Regional',
    logoDataUrl: '',
    users: [
      { id: 'u1', name: 'Gestão / PROATI Escolar', email: 'proati.escola@prof.educacao.sp.gov.br', role: 'proati', allowedClassIds: [], password: 'Admin@123', passwordHistory: [], active: true, mustChangePwd: false },
      { id: 'u2', name: 'Secretaria / Administrativo', email: 'administrativo.escola@educacao.sp.gov.br', role: 'administrativo', allowedClassIds: [], password: 'Gestao@123', passwordHistory: [], active: true, mustChangePwd: false },
      { id: 'u3', name: 'Prof. Carlos Silva', email: 'carlos.silva@prof.educacao.sp.gov.br', role: 'professor', allowedClassIds: [], password: 'Prof@123', passwordHistory: [], active: true, mustChangePwd: false }
    ],
    classes: [],
    equipments: [],
    loans: [],
    logs: []
  };
  state.schools = [defaultSchool];
  state.currentSchoolId = defaultSchool.id;
  saveStateLocalOnly();
}

function getSchool() {
  return state.schools.find(s => s.id === state.currentSchoolId) || state.schools[0];
}

function getGlobalActiveLoans(school) {
  return school.loans.filter(l => l.status === 'em_uso');
}

function getEffectiveEquipStatus(eq, activeLoansSet) {
  return activeLoansSet.has(eq.id) ? 'em_uso' : (eq.status || 'disponivel');
}

function hasSupabase() {
  return Boolean(state.sbUrl && state.sbKey && state.sbUrl.startsWith('http'));
}

async function sbFetch(path, options = {}) {
  if (!hasSupabase()) return null;
  const base = state.sbUrl.replace(/\/+$/, '');
  const headers = {
    'apikey': state.sbKey,
    'Authorization': `Bearer ${state.sbKey}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const res = await fetch(`${base}/rest/v1/${path}`, { ...options, headers });
  if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

async function sbUpsert(table, rows, onConflict = 'id') {
  if (!hasSupabase() || !rows || !rows.length) return;
  try {
    await sbFetch(`${table}?on_conflict=${encodeURIComponent(onConflict)}`, {
      method: 'POST',
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows)
    });
  } catch (e) { console.warn('Erro upsert Supabase:', table, e); }
}

async function sbDelete(table, filterQuery) {
  if (!hasSupabase()) return;
  try {
    await sbFetch(`${table}?${filterQuery}`, { method: 'DELETE' });
  } catch (e) { console.warn('Erro delete Supabase:', table, e); }
}

function addAuditLog(action, eqCode, studentInfo, classPeriod, details) {
  const s = getSchool();
  const logObj = {
    id: 'log-' + Date.now() + Math.random().toString(36).slice(2, 6),
    timestamp: new Date().toLocaleString('pt-BR'),
    isoDate: new Date().toISOString().slice(0, 10),
    action, eqCode: eqCode || '-', studentInfo: studentInfo || '-', classPeriod: classPeriod || '-',
    actorName: state.currentUser ? state.currentUser.name : 'Sistema',
    actorEmail: state.currentUser ? state.currentUser.email : '-', details: details || ''
  };
  s.logs.unshift(logObj);
  sbUpsert('audit_logs', [{
    id: logObj.id, school_id: s.id, timestamp_br: logObj.timestamp, iso_date: logObj.isoDate,
    action: logObj.action, eq_code: logObj.eqCode, student_info: logObj.studentInfo,
    class_period: logObj.classPeriod, actor_name: logObj.actorName, actor_email: logObj.actorEmail, details: logObj.details
  }]);
}

function updateConnectivityUI(extraMsg = '') {
  const el = document.getElementById('connStatus');
  if (!el) return;
  if (navigator.onLine) {
    el.className = 'status-pill status-online';
    el.textContent = hasSupabase() ? `● Supabase Tempo Real ${extraMsg}` : '● Online (Modo Local)';
  } else {
    el.className = 'status-pill status-offline';
    el.textContent = '● Offline (Cache Local)';
  }
}

window.addEventListener('online', () => { updateConnectivityUI(); syncFromSupabase(false); });
window.addEventListener('offline', () => updateConnectivityUI());

async function syncFromSupabase(manual = false) {
  if (!navigator.onLine || !hasSupabase()) {
    if (manual) notify('Configure a URL e a Chave Anon do Supabase em Administração.', 'warning');
    return;
  }
  try {
    updateConnectivityUI('(Sincronizando...)');
    const schoolsRows = await sbFetch('schools?select=*&order=name.asc');
    if (schoolsRows && schoolsRows.length > 0) {
      if (!state.currentSchoolId || !schoolsRows.some(s => s.id === state.currentSchoolId)) {
        state.currentSchoolId = schoolsRows[0].id;
      }
      const sid = encodeURIComponent(state.currentSchoolId);
      const [usersRows, classesRows, studentsRows, equipsRows, loansRows, logsRows] = await Promise.all([
        sbFetch(`users?school_id=eq.${sid}&select=*`),
        sbFetch(`classes?school_id=eq.${sid}&select=*&order=name.asc`),
        sbFetch(`students?school_id=eq.${sid}&select=*&order=call_num.asc`),
        sbFetch(`equipments?school_id=eq.${sid}&select=*&order=num.asc`),
        sbFetch(`loans?school_id=eq.${sid}&select=*&order=loan_date.desc&limit=5000`),
        sbFetch(`audit_logs?school_id=eq.${sid}&select=*&order=iso_date.desc&limit=500`)
      ]);

      const localClassesPrev = (state.schools.find(x => x.id === state.currentSchoolId)?.classes) || [];
      const mappedClasses = (classesRows || []).map(c => {
        const localMatch = localClassesPrev.find(lc => lc.id === c.id);
        let period = c.period || localMatch?.period || '';
        let cleanName = c.name || '';
        const matchSuffix = cleanName.match(/\s*\((Manhã|Tarde|Noite)\)\s*$/i);
        if (!period && matchSuffix) {
          period = matchSuffix[1].charAt(0).toUpperCase() + matchSuffix[1].slice(1).toLowerCase();
          cleanName = cleanName.replace(/\s*\((Manhã|Tarde|Noite)\)\s*$/i, '').trim();
        }
        if (!period) {
          if (/noturno|noite/i.test(cleanName)) period = 'Noite';
          else if (/vespertino|tarde/i.test(cleanName)) period = 'Tarde';
          else period = 'Manhã';
        }
        return {
          id: c.id,
          name: cleanName,
          period,
          students: (studentsRows || [])
            .filter(st => st.class_id === c.id)
            .map(st => ({ callNum: st.call_num, name: st.name, ra: st.ra, dg: st.dg, uf: st.uf }))
        };
      });

      const targetSchoolMeta = schoolsRows.find(s => s.id === state.currentSchoolId) || schoolsRows[0];
      const existingLocalSchool = state.schools.find(x => x.id === targetSchoolMeta.id);

      const hydratedSchool = {
        id: targetSchoolMeta.id,
        name: targetSchoolMeta.name,
        cie: targetSchoolMeta.cie,
        de: targetSchoolMeta.de,
        logoDataUrl: targetSchoolMeta.logo_data_url || '',
        seducLogoDataUrl: existingLocalSchool?.seducLogoDataUrl || localStorage.getItem(`sige_seduc_logo_${targetSchoolMeta.id}`) || '',
        salaFuturoLogoDataUrl: existingLocalSchool?.salaFuturoLogoDataUrl || localStorage.getItem(`sige_sf_logo_${targetSchoolMeta.id}`) || '',
        users: (usersRows || []).map(decodeUserFromDb),
        classes: mappedClasses,
        equipments: (equipsRows || []).map(e => ({
          id: e.code, num: e.num, category: e.category, brand: e.brand, patrimonio: e.patrimonio,
          serial: e.serial, department: e.department, classroomUse: e.classroom_use,
          status: e.status, statusNote: e.status_note, statusUpdatedAt: e.status_updated_at
        })),
        loans: (loansRows || []).map(l => ({
          id: l.id, date: l.loan_date, period: l.period, classId: l.class_id, className: l.class_name,
          teacherId: l.teacher_id, teacherName: l.teacher_name, studentRa: l.student_ra, studentName: l.student_name,
          eqCode: l.eq_code, eqNum: l.eq_num, brand: l.brand, category: l.category, patrimonio: l.patrimonio,
          status: l.status, obs: l.obs
        })),
        logs: (logsRows || []).map(lg => ({
          id: lg.id, timestamp: lg.timestamp_br, isoDate: lg.iso_date, action: lg.action, eqCode: lg.eq_code,
          studentInfo: lg.student_info, classPeriod: lg.class_period, actorName: lg.actor_name, actorEmail: lg.actor_email, details: lg.details
        }))
      };

      state.schools = schoolsRows.map(sr => {
        if (sr.id === hydratedSchool.id) return hydratedSchool;
        const existing = state.schools.find(x => x.id === sr.id);
        return existing || { id: sr.id, name: sr.name, cie: sr.cie, de: sr.de, logoDataUrl: sr.logo_data_url || '', users: [], classes: [], equipments: [], loans: [], logs: [] };
      });

      if (!state.currentUser && state.sessionUserId && typeof restoreSavedSessionIfValid === 'function') {
        restoreSavedSessionIfValid();
      }

      if (state.currentUser) {
        const freshUser = hydratedSchool.users.find(u => u.id === state.currentUser.id);
        if (!freshUser || !freshUser.active) {
          logout();
          notify('Seu acesso foi suspenso (Férias / Licença / Afastamento).', 'warning');
          return;
        }
        state.currentUser = freshUser;
        applySchoolBranding();
        const prevCls = document.getElementById('clsSelect')?.value;
        populateClassSelect();
        if (prevCls && Array.from(document.getElementById('clsSelect').options).some(o => o.value === prevCls)) {
          document.getElementById('clsSelect').value = prevCls;
        }
        populateTeacherSelectForClass();
      }

      saveStateLocalOnly();
      renderSchoolSelector();
      if (state.currentUser) refreshCurrentView();
    }
    updateConnectivityUI(`(${new Date().toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit', second:'2-digit'})})`);
    if (manual) notify('Sincronizado com o PostgreSQL (Supabase)!', 'success');
  } catch (e) {
    updateConnectivityUI('(Cache Local)');
    if (manual) notify('Não foi possível conectar ao Supabase.', 'error');
  }
}

async function pushFullSchoolToSupabase() {
  if (!requireEditPermission('enviar dados completos para o Supabase')) return;
  if (!hasSupabase()) { notify('Salve a URL e a Chave Anon do Supabase primeiro.', 'warning'); return; }
  const s = getSchool();
  notify('Enviando dados da escola para o Supabase...', 'info');
  try {
    await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: s.de, logo_data_url: s.logoDataUrl || '' }]);
    await sbUpsert('users', s.users.map(u => ({
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: encodeUserRoleForDb(u),
      password: encodeUserPasswordForDb(u), active: u.active, must_change_pwd: u.mustChangePwd
    })));
    await sbUpsert('classes', s.classes.map(c => ({ id: c.id, school_id: s.id, name: `${c.name} (${c.period || 'Manhã'})` })));
    const allStudents = [];
    s.classes.forEach(c => c.students.forEach((st, idx) => {
      allStudents.push({ id: `${c.id}_${st.ra}`, school_id: s.id, class_id: c.id, call_num: st.callNum || (idx + 1), name: st.name, ra: st.ra, dg: st.dg || '0', uf: st.uf || 'SP' });
    }));
    await sbUpsert('students', allStudents);
    await sbUpsert('equipments', s.equipments.map(e => ({
      id: `${s.id}_${e.id}`, school_id: s.id, code: e.id, num: e.num, category: e.category, brand: e.brand,
      patrimonio: e.patrimonio, serial: e.serial, department: e.department || 'ACESSA', classroom_use: e.classroomUse !== false,
      status: e.status || 'disponivel', status_note: e.statusNote || '', status_updated_at: e.statusUpdatedAt || ''
    })));
    await sbUpsert('loans', s.loans.map(l => ({
      id: l.id, school_id: s.id, loan_date: l.date, period: l.period, class_id: l.classId, class_name: l.className,
      teacher_id: l.teacherId, teacher_name: l.teacherName, student_ra: l.studentRa, student_name: l.studentName,
      eq_code: l.eqCode, eq_num: l.eqNum || 1, brand: l.brand, category: l.category || '', patrimonio: l.patrimonio || '',
      status: l.status, obs: l.obs || ''
    })));
    notify('Todos os registros locais foram sincronizados com o Supabase!', 'success');
  } catch (e) {
    notify('Erro ao enviar dados para o Supabase.', 'error');
  }
}

async function saveSupabaseConfig() {
  if (!requireEditPermission('alterar as chaves do Supabase')) return;
  state.sbUrl = document.getElementById('sbUrlInput').value.trim();
  state.sbKey = document.getElementById('sbKeyInput').value.trim();
  saveStateLocalOnly();
  updateConnectivityUI();
  await syncFromSupabase(true);
}

function exportBackupJSON() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(buildPersistableState(), null, 2)], { type: 'application/json' }));
  a.download = `backup_sige_tech_${APP_VERSION}.json`;
  a.click();
}

function importBackupJSON(ev) {
  if (!requireEditPermission('restaurar backup JSON')) { ev.target.value = ''; return; }
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    try {
      const p = JSON.parse(e.target.result);
      if (p.schools) { state = { ...state, ...p, currentUser: null }; pruneOldRecords12Months(); saveStateLocalOnly(); renderSchoolSelector(); notify('Backup restaurado!', 'success'); }
    } catch (err) {}
  };
  r.readAsText(f);
}

function parseDelimitedText(text) {
  const clean = text.replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
  const lines = clean.split(/\r?\n/).filter(l => l.trim());
  const firstLine = lines.find(l => l.includes(';') || l.includes('\t') || l.includes(',')) || lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : (firstLine.includes(';') ? ';' : ',');
  return lines.map(line => {
    const cols = []; let cur = '', inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; } else inQuotes = !inQuotes; }
      else if (ch === delimiter && !inQuotes) { cols.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    cols.push(cur.trim()); return cols;
  });
}

function downloadCSV(fn, h, rows) {
  const esc = v => `"${String(v).replace(/"/g, '""')}"`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + [h.map(esc).join(';'), ...rows.map(r => r.map(esc).join(';'))].join('\n')], { type: 'text/csv;charset=utf-8;' }));
  a.download = fn;
  a.click();
}
