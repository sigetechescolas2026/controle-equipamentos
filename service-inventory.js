let assocSelectedClassIds = new Set();
let selectedAdminEquipIds = new Set();
let invAdminShowAllExpanded = false;
let custodySelectedEquipIds = new Set();
let directEquipFilterEan = '';
function buildBrandPrefix(brand, fallback = 'EQ') {
  const clean = String(brand || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .trim();
  if (!clean) return fallback;
  const ignore = new Set(['CHROMEBOOK', 'NOTEBOOK', 'NETBOOK', 'TABLET', 'TABLETE', 'CELULAR', 'COMPUTADOR', 'DE', 'DA', 'DO']);
  const tokens = clean.split(/\s+/).filter(Boolean);
  const chosen = tokens.find(t => !ignore.has(t) && t.length >= 2) || tokens[0];
  return chosen.slice(0, 4) || fallback;
}

function generateUniqueEquipCode(existingList, brand, num, explicitPrefix = '') {
  const prefix = (explicitPrefix || buildBrandPrefix(brand, 'EQ')).toUpperCase();
  const pad = String(num).padStart(3, '0');
  let candidate = `${prefix}-${pad}`;
  let suffix = 2;
  while (existingList.some(e => String(e.id).toLowerCase() === candidate.toLowerCase())) {
    candidate = `${prefix}-${pad}-${suffix}`;
    suffix++;
  }
  return candidate;
}

function onEanInputAutoFill(target) {
  const eanId = target === 'batch' ? 'eqEan' : 'singleEqEan';
  const ean = (document.getElementById(eanId)?.value || '').trim();
  if (ean.length < 8) return;
  const s = getSchool();
  const found = (s.equipments || []).find(e => String(e.ean || '').trim() === ean);
  if (!found) return;

  if (target === 'batch') {
    const catEl = document.getElementById('eqCategory');
    const brandEl = document.getElementById('eqBrand');
    const prefEl = document.getElementById('eqPrefix');
    if (catEl && found.category) catEl.value = found.category;
    if (brandEl && !brandEl.value.trim()) brandEl.value = found.brand || '';
    if (prefEl && !prefEl.value.trim()) prefEl.value = buildBrandPrefix(found.brand || found.category);
  } else {
    const catEl = document.getElementById('singleEqCategory');
    const brandEl = document.getElementById('singleEqBrand');
    if (catEl && found.category) {
      catEl.value = found.category;
      toggleSingleEquipImeiField();
    }
    if (brandEl && !brandEl.value.trim()) brandEl.value = found.brand || '';
  }
  notify(`EAN reconhecido! Modelo preenchido: ${found.brand}`, 'info');
}

function batchCreateEquipments() {
  const s = getSchool();
  if (!s.equipments) s.equipments = [];
  const cat = document.getElementById('eqCategory')?.value || 'CHROMEBOOK';
  const brand = (document.getElementById('eqBrand')?.value || '').trim() || cat;
  const rawPrefix = (document.getElementById('eqPrefix')?.value || '').trim().toUpperCase();
  const prefix = rawPrefix || buildBrandPrefix(brand, 'EQ');
  const patPrefix = (document.getElementById('eqPatPrefix')?.value || '').trim();
  const serPrefix = (document.getElementById('eqSerialPrefix')?.value || '').trim();
  const ean = (document.getElementById('eqEan')?.value || '').trim();
  const startNum = Math.max(1, Math.min(1000, parseInt(document.getElementById('eqStartNum')?.value, 10) || 1));
  const endNum = Math.max(startNum, Math.min(1000, parseInt(document.getElementById('eqEndNum')?.value, 10) || startNum));

  let created = 0;
  for (let n = startNum; n <= endNum; n++) {
    const pad = String(n).padStart(3, '0');
    const code = `${prefix}-${pad}`;
    if (s.equipments.some(e => String(e.id).toLowerCase() === code.toLowerCase())) continue;
    s.equipments.push({
      id: code,
      num: n,
      category: cat,
      brand,
      department: 'SALA DE AULA',
      classroomOnly: true,
      patrimonio: patPrefix ? `${patPrefix}${pad}` : '-',
      serial: serPrefix ? `${serPrefix}${pad}` : '-',
      imei: '',
      ean,
      assignedTeacherId: '',
      assignedTeacherName: '',
      status: 'disponivel',
      note: ''
    });
    created++;
  }

  saveStateLocalOnly();
  if (hasSupabase() && created) {
    sbUpsert('equipments', s.equipments.map(e => ({
      id: e.id, school_id: s.id, num: e.num, brand: e.brand, department: e.department,
      classroom_only: !!e.classroomOnly, patrimonio: e.patrimonio, serial: e.serial, status: e.status,
      note: typeof serializeEquipNote === 'function' ? serializeEquipNote(e) : (e.note || '')
    })));
  }
  renderInventoryAdmin();
  renderGeneralInventory();
  notify(`${created} equipamento(s) criado(s) em lote (prefixo ${prefix})!`, created ? 'success' : 'warning');
}

function normalizeHeader(val) {
  return cleanCsvCell(val)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function detectCsvDelimiter(lines) {
  const sample = (lines || []).filter(l => String(l || '').trim()).slice(0, 15);
  const candidates = [';', '\t', '|', ','];
  let best = ';';
  let bestScore = -1;
  candidates.forEach(sep => {
    const score = sample.reduce((acc, line) => acc + (String(line).split(sep).length - 1), 0);
    if (score > bestScore) {
      bestScore = score;
      best = sep;
    }
  });
  return bestScore > 0 ? best : ';';
}

function splitCsvLine(line, delimiter) {
  const text = String(line ?? '').replace(/^\uFEFF/, '');
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cleanCsvCell(cur));
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cleanCsvCell(cur));
  return out;
}

function parseCsvRows(lines) {
  const nonEmpty = (lines || []).filter(l => String(l || '').trim());
  const delimiter = detectCsvDelimiter(nonEmpty);
  return nonEmpty.map(l => splitCsvLine(l, delimiter));
}

function findColumnIndex(headers, patterns) {
  for (const pat of patterns) {
    const idx = headers.findIndex(h => pat.test(h));
    if (idx >= 0) return idx;
  }
  return -1;
}

function renderAdminAll() {
  refreshNewUserTempPwd();
  toggleNewUserClassPicker();
  renderTeacherAssociationPanel();
  renderUsersAdmin();
  renderInventoryAdmin();
  renderAdminClassesList();
  populateSyncFields();
}

function showAdminSub(sub) {
  const subs = ['users', 'equipments', 'classes', 'sync'];
  subs.forEach(key => {
    const cap = key.charAt(0).toUpperCase() + key.slice(1);
    const card = document.getElementById('adminSub' + cap);
    if (card) card.classList.toggle('hidden', key !== sub);
  });
  const btns = document.querySelectorAll('#tabAdmin > div:first-child button');
  btns.forEach((b, idx) => {
    const isActive = subs[idx] === sub;
    b.className = `btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}`;
  });

  if (sub === 'users') {
    refreshNewUserTempPwd();
    toggleNewUserClassPicker();
    renderTeacherAssociationPanel();
    renderUsersAdmin();
  } else if (sub === 'equipments') {
    renderInventoryAdmin();
  } else if (sub === 'classes') {
    renderAdminClassesList();
  } else if (sub === 'sync') {
    populateSyncFields();
  }
}

function getRoleBadgeHtml(role) {
  const r = String(role || 'professor').toLowerCase();
  const label = escapeHtml(formatRoleLabel(r));
  if (r === 'proati') return `<span class="badge b-purple">${label}</span>`;
  if (r === 'gestao') return `<span class="badge b-dark">${label}</span>`;
  if (r === 'administrativo') return `<span class="badge b-amber">${label}</span>`;
  return `<span class="badge b-green">${label}</span>`;
}

function renderTeacherAssociationPanel(preferredTeacherId = null) {
  const sel = document.getElementById('assocTeacherSelect');
  const subjInp = document.getElementById('assocTeacherSubject');
  const box = document.getElementById('assocClassesCheckboxes');
  if (!sel || !box) return;

  const s = getSchool();
  const professors = (s.users || []).filter(u => String(u.role || '').toLowerCase() === 'professor');
  const prevId = preferredTeacherId || sel.value;

  if (!professors.length) {
    sel.innerHTML = '<option value="">Nenhum(a) professor(a) cadastrado(a) ainda</option>';
    if (subjInp) subjInp.value = '';
    assocSelectedClassIds = new Set();
    box.innerHTML = '<span style="font-size:0.82rem; color:var(--muted);">Cadastre ou importe professores(as) primeiro para associar às turmas.</span>';
    updateAssocSelectedCount();
    return;
  }

  sel.innerHTML = professors.map(p => {
    const count = (p.allowedClassIds || []).length;
    const subjLabel = p.subject ? ` — ${p.subject}` : '';
    const countLabel = count > 0 ? `${count} turma(s)` : 'Sem turmas';
    return `<option value="${escapeHtml(p.id)}" ${p.id === prevId ? 'selected' : ''}>${escapeHtml(p.name)}${escapeHtml(subjLabel)} (${countLabel})</option>`;
  }).join('');

  if (!professors.some(p => p.id === sel.value)) {
    sel.value = professors[0].id;
  }

  onAssocTeacherChange();
}

function onAssocTeacherChange() {
  const sel = document.getElementById('assocTeacherSelect');
  const subjInp = document.getElementById('assocTeacherSubject');
  const s = getSchool();
  const prof = (s.users || []).find(u => u.id === sel?.value);

  assocSelectedClassIds = new Set(Array.isArray(prof?.allowedClassIds) ? prof.allowedClassIds : []);
  if (subjInp) {
    const subjVal = String(prof?.subject || '').trim();
    if (subjVal && subjInp.tagName === 'SELECT') {
      const hasOpt = Array.from(subjInp.options).some(o => o.value === subjVal);
      if (!hasOpt) {
        const opt = document.createElement('option');
        opt.value = subjVal;
        opt.textContent = subjVal;
        subjInp.appendChild(opt);
      }
    }
    subjInp.value = subjVal;
  }
  renderAssocClassCheckboxes();
}

function onAssocClassCheckboxToggle(classId, isChecked) {
  if (isChecked) assocSelectedClassIds.add(classId);
  else assocSelectedClassIds.delete(classId);
  updateAssocSelectedCount();
}

function updateAssocSelectedCount() {
  const badge = document.getElementById('assocSelectedCount');
  if (badge) {
    const count = assocSelectedClassIds.size;
    badge.textContent = `${count} selecionada(s)`;
    badge.className = count > 0 ? 'badge b-green' : 'badge b-red';
  }
}

function renderAssocClassCheckboxes() {
  const box = document.getElementById('assocClassesCheckboxes');
  if (!box) return;
  const s = getSchool();
  const classes = s.classes || [];
  const periodF = document.getElementById('assocPeriodFilter')?.value || 'ALL';
  const searchQ = (document.getElementById('assocClassSearch')?.value || '').trim().toLowerCase();

  if (!classes.length) {
    box.innerHTML = '<span style="font-size:0.82rem; color:var(--muted);">Nenhuma turma cadastrada ainda. Cadastre na aba "Turmas & Alunos".</span>';
    updateAssocSelectedCount();
    return;
  }

  const filtered = classes.filter(c => {
    if (periodF !== 'ALL' && String(c.period || 'Manhã').toLowerCase() !== periodF.toLowerCase()) return false;
    if (searchQ && !`${c.name || ''} ${c.period || ''}`.toLowerCase().includes(searchQ)) return false;
    return true;
  });

  if (!filtered.length) {
    box.innerHTML = '<span style="font-size:0.82rem; color:var(--muted);">Nenhuma turma encontrada para o filtro atual.</span>';
    updateAssocSelectedCount();
    return;
  }

  box.innerHTML = filtered.map(c => {
    const checked = assocSelectedClassIds.has(c.id) ? 'checked' : '';
    const label = `${escapeHtml(c.name)}${c.period ? ' (' + escapeHtml(c.period) + ')' : ''}`;
    return `<label class="class-chip"><input type="checkbox" class="assoc-cls-chk" value="${escapeHtml(c.id)}" ${checked} onchange="onAssocClassCheckboxToggle('${escapeHtml(c.id)}', this.checked)" /> ${label}</label>`;
  }).join('');

  updateAssocSelectedCount();
}

function toggleAllAssocClasses(checkAll) {
  const checks = document.querySelectorAll('.assoc-cls-chk');
  checks.forEach(chk => {
    chk.checked = !!checkAll;
    if (checkAll) assocSelectedClassIds.add(chk.value);
    else assocSelectedClassIds.delete(chk.value);
  });
  updateAssocSelectedCount();
}

async function saveTeacherClassAssociation() {
  const sel = document.getElementById('assocTeacherSelect');
  const subjInp = document.getElementById('assocTeacherSubject');
  const teacherId = sel?.value;
  if (!teacherId) {
    notify('Selecione um(a) professor(a) para salvar a associação.', 'warning');
    return;
  }

  const s = getSchool();
  const prof = (s.users || []).find(u => u.id === teacherId);
  if (!prof) return;

  const validClassIds = new Set((s.classes || []).map(c => c.id));
  prof.allowedClassIds = Array.from(assocSelectedClassIds).filter(id => validClassIds.has(id));
  prof.subject = (subjInp?.value || '').trim();

  if (appState.currentUser && (appState.currentUser.id === prof.id || appState.currentUser.email === prof.email)) {
    appState.currentUser.allowedClassIds = [...prof.allowedClassIds];
    appState.currentUser.subject = prof.subject;
    if (typeof saveSession === 'function') saveSession(appState.currentUser);
  }

  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: prof.id,
      school_id: s.id,
      name: prof.name,
      email: prof.email,
      role: prof.role,
      password_hash: prof.password || '',
      must_change_password: !!prof.mustChangePassword,
      blocked: !!prof.blocked,
      allowed_class_ids: serializeUserAllowedClasses(prof)
    }]);
  }

  renderTeacherAssociationPanel(prof.id);
  renderUsersAdmin();
  renderAdminClassesList();
  if (typeof initClassroomTab === 'function') initClassroomTab();
  notify(`Associação salva para ${prof.name}: ${prof.allowedClassIds.length} turma(s) vinculada(s)!`, 'success');
}

function focusTeacherAssociation(userId) {
  const panel = document.getElementById('teacherAssociationPanel');
  if (!panel) {
    notify('Atualize o arquivo index.html no GitHub Pages e recarregue com Ctrl + Shift + R para abrir o painel de associação.', 'warning');
    return;
  }
  renderTeacherAssociationPanel(userId);
  panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  panel.style.boxShadow = '0 0 0 3px rgba(2, 132, 199, 0.35)';
  setTimeout(() => { panel.style.boxShadow = ''; }, 1400);
}

function renderUsersAdmin() {
  const tbody = document.getElementById('usersTbody');
  if (!tbody) return;
  const s = getSchool();
  const users = (s && Array.isArray(s.users)) ? s.users : [];
  const classes = (s && Array.isArray(s.classes)) ? s.classes : [];

  if (!users.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted);">Nenhum usuário cadastrado nesta unidade escolar.</td></tr>';
    return;
  }

  tbody.innerHTML = users.map(u => {
    const isProf = String(u.role || '').toLowerCase() === 'professor';
    const clsNames = (u.allowedClassIds || [])
      .map(cid => classes.find(c => c.id === cid))
      .filter(Boolean)
      .map(c => `${escapeHtml(c.name)}${c.period ? ' (' + escapeHtml(c.period) + ')' : ''}`);

    const subjBadge = u.subject
      ? ` <span class="badge b-purple">${escapeHtml(u.subject)}</span>`
      : '';

    const clsLine = isProf
      ? (clsNames.length
          ? `<div style="font-size:0.75rem; color:#0f3d68; margin-top:3px;"><strong>Turmas (${clsNames.length}):</strong> ${clsNames.join(', ')}</div>`
          : `<div style="font-size:0.75rem; color:var(--danger); font-weight:600; margin-top:3px;">🔒 Sem turmas vinculadas (bloqueado em sala)</div>`)
      : '';

    const statusBadge = u.blocked
      ? '<span class="badge b-red">Bloqueado</span>'
      : '<span class="badge b-green">Ativo</span>';

    const firstAccessBadge = u.mustChangePassword
      ? `<span class="badge b-amber">Pendente (${escapeHtml(u.password || '-')})</span>`
      : '<span class="badge b-gray">Concluído</span>';

    const turmasBtn = isProf
      ? `<button type="button" class="btn btn-accent btn-sm" onclick="focusTeacherAssociation('${escapeHtml(u.id)}')">🎓 Turmas</button> `
      : '';

    return `
      <tr>
        <td><strong>${escapeHtml(u.name || '-')}</strong>${subjBadge}${clsLine}</td>
        <td>${escapeHtml(u.email || '-')}</td>
        <td>${getRoleBadgeHtml(u.role)}</td>
        <td>${statusBadge}</td>
        <td>${firstAccessBadge}</td>
        <td style="white-space:nowrap;">
          ${turmasBtn}<button type="button" class="btn btn-outline btn-sm" onclick="resetUserPassword('${escapeHtml(u.id)}')">🔑 Resetar</button>
          <button type="button" class="btn btn-warning btn-sm" onclick="toggleBlockUser('${escapeHtml(u.id)}')">${u.blocked ? '🔓 Desbloquear' : '🔒 Bloquear'}</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteUser('${escapeHtml(u.id)}')">🗑️</button>
        </td>
      </tr>`;
  }).join('');
}

async function addUser() {
  const name = (document.getElementById('usrName')?.value || '').trim();
  const email = (document.getElementById('usrEmail')?.value || '').trim().toLowerCase();
  const role = (document.getElementById('usrRole')?.value || 'professor').toLowerCase();
  const subject = role === 'professor' ? (document.getElementById('usrSubject')?.value || '').trim() : '';
  const tempPwd = generateTempPassword();
  const allowedClassIds = role === 'professor' ? getSelectedNewUserClassIds() : [];

  if (!name || !email) {
    notify('Informe Nome Completo e E-mail institucional.', 'warning');
    return;
  }

  const s = getSchool();
  if (!s.users) s.users = [];
  if (s.users.some(x => String(x.email || '').toLowerCase() === email)) {
    notify('Este e-mail já está cadastrado nesta unidade escolar.', 'warning');
    return;
  }

  const newUser = {
    id: 'usr_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    email,
    role,
    subject,
    password: tempPwd,
    mustChangePassword: true,
    blocked: false,
    allowedClassIds
  };

  s.users.push(newUser);
  saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase()) {
    try {
      await sbUpsert('users', [{
        id: newUser.id,
        school_id: s.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        password_hash: newUser.password,
        must_change_password: true,
        blocked: false,
        allowed_class_ids: serializeUserAllowedClasses(newUser)
      }]);
    } catch (e) {}
  }

  if (document.getElementById('usrName')) document.getElementById('usrName').value = '';
  if (document.getElementById('usrEmail')) document.getElementById('usrEmail').value = '';
  if (document.getElementById('usrSubject')) document.getElementById('usrSubject').value = '';
  renderNewUserClassCheckboxes([]);
  renderTeacherAssociationPanel(role === 'professor' ? newUser.id : null);
  renderUsersAdmin();
  renderAdminClassesList();
  if (typeof initClassroomTab === 'function') initClassroomTab();
  if (typeof openTempPwdPopup === 'function') {
    openTempPwdPopup(
      '🔑 Usuário Cadastrado — Senha Provisória Gerada',
      'Repasse o e-mail e a senha abaixo para o primeiro acesso:',
      [{ name: newUser.name, email: newUser.email, roleLabel: formatRoleLabel(role), password: tempPwd }]
    );
  }
  notify(`Usuário (${formatRoleLabel(role)}) incluído com sucesso!`, 'success');
}

function resetUserPassword(userId) {
  const s = getSchool();
  const u = (s.users || []).find(x => x.id === userId);
  if (!u) return;
  const pwd = generateTempPassword();
  u.password = pwd;
  u.mustChangePassword = true;
  saveStateLocalOnly();
  if (hasSupabase()) {
    sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: u.password, must_change_password: true, blocked: !!u.blocked,
      allowed_class_ids: serializeUserAllowedClasses(u)
    }]);
  }
  renderUsersAdmin();
  if (typeof openTempPwdPopup === 'function') {
    openTempPwdPopup(
      '🔑 Senha Resetada — Nova Senha Provisória',
      'Repasse a nova senha temporária abaixo para o usuário:',
      [{ name: u.name, email: u.email, roleLabel: formatRoleLabel(u.role), password: pwd }]
    );
  }
  notify(`Nova senha temporária gerada para ${u.name}.`, 'success');
}

function toggleBlockUser(userId) {
  const s = getSchool();
  const u = (s.users || []).find(x => x.id === userId);
  if (!u) return;
  u.blocked = !u.blocked;
  saveStateLocalOnly();
  if (hasSupabase()) {
    sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: u.password || '', must_change_password: !!u.mustChangePassword, blocked: !!u.blocked,
      allowed_class_ids: serializeUserAllowedClasses(u)
    }]);
  }
  renderUsersAdmin();
  notify(`${u.name} ${u.blocked ? 'bloqueado' : 'desbloqueado'}.`, 'info');
}

async function deleteUser(userId) {
  const s = getSchool();
  const u = (s.users || []).find(x => x.id === userId);
  if (!u) return;
  if (appState.currentUser && appState.currentUser.email === u.email) {
    notify('Você não pode excluir o usuário atualmente logado.', 'warning');
    return;
  }
  if (!confirm(`Excluir o usuário "${u.name}" (${u.email})?`)) return;
  s.users = (s.users || []).filter(x => x.id !== userId);
  saveStateLocalOnly();
  if (hasSupabase()) {
    try { await sbRequest('users', 'DELETE', null, `id=eq.${encodeURIComponent(userId)}`); } catch (e) {}
  }
  renderTeacherAssociationPanel();
  renderUsersAdmin();
  renderAdminClassesList();
  notify('Usuário excluído.', 'info');
}

function downloadUsersTemplateCSV() {
  const csv = 'Nome;Email;Funcao;Disciplina\nProf. João Silva;joao@prof.educacao.sp.gov.br;professor;Matemática\nCoord. Maria Souza;maria@educacao.sp.gov.br;gestao;\nApoio Carlos Lima;carlos@educacao.sp.gov.br;proati;\nSec. Ana Costa;ana@educacao.sp.gov.br;administrativo;\n';
  triggerDownload(csv, 'modelo_usuarios.csv', 'text/csv;charset=utf-8;');
}

function parseRoleFromText(rawRole) {
  const val = String(rawRole || '').trim().toLowerCase();
  if (val.includes('gest')) return 'gestao';
  if (val.includes('adm') || val.includes('sec') || val.includes('escrit')) return 'administrativo';
  if (val.includes('proati') || val.includes('tech') || val.includes('coord') || val.includes('apoio') || val.includes('admin')) return 'proati';
  return 'professor';
}

function processUsersRows(lines) {
  const s = getSchool();
  if (!s.users) s.users = [];
  let added = 0;
  const importedUsers = [];

  const rows = parseCsvRows(lines);
  if (!rows.length) {
    notify('Nenhum dado encontrado para importar.', 'warning');
    return;
  }

  let headerIdx = -1;
  let colName = 0;
  let colEmail = 1;
  let colRole = 2;
  let colSubject = 3;

  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const norm = rows[i].map(normalizeHeader);
    const idxEmail = findColumnIndex(norm, [/^e-?mail/, /correio/]);
    const idxName = findColumnIndex(norm, [/^nome/, /professor/, /usuario/, /servidor/]);
    if (idxEmail >= 0) {
      headerIdx = i;
      colEmail = idxEmail;
      colName = idxName >= 0 ? idxName : (idxEmail === 0 ? 1 : 0);
      colRole = findColumnIndex(norm, [/funcao/, /cargo/, /perfil/, /role/, /tipo/]);
      colSubject = findColumnIndex(norm, [/disciplina/, /materia/, /componente/, /area/]);
      break;
    }
  }

  const dataRows = headerIdx >= 0 ? rows.slice(headerIdx + 1) : rows;

  dataRows.forEach(parts => {
    if (!parts || parts.length < 2) return;
    const name = cleanCsvCell(parts[colName]);
    const email = cleanCsvCell(parts[colEmail]).toLowerCase();
    if (!email || !email.includes('@')) return;
    if (s.users.some(u => String(u.email || '').toLowerCase() === email)) return;

    const rawRole = colRole >= 0 ? cleanCsvCell(parts[colRole]) : '';
    const role = rawRole
      ? parseRoleFromText(rawRole)
      : (email.includes('@prof.') ? 'professor' : 'gestao');
    const subject = (role === 'professor' && colSubject >= 0) ? cleanCsvCell(parts[colSubject]) : '';
    const tempPwd = generateTempPassword();
    const displayName = name || email.split('@')[0];

    s.users.push({
      id: 'usr_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
      name: displayName,
      email,
      role,
      subject,
      password: tempPwd,
      mustChangePassword: true,
      blocked: false,
      allowedClassIds: []
    });
    importedUsers.push({
      name: displayName,
      email,
      roleLabel: formatRoleLabel(role),
      password: tempPwd
    });
    added++;
  });

  saveStateLocalOnly();
  if (hasSupabase() && added) {
    sbUpsert('users', s.users.map(u => ({
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: u.password || '', must_change_password: !!u.mustChangePassword, blocked: !!u.blocked,
      allowed_class_ids: serializeUserAllowedClasses(u)
    })));
  }
  renderTeacherAssociationPanel();
  renderUsersAdmin();
  if (importedUsers.length && typeof openTempPwdPopup === 'function') {
    openTempPwdPopup(
      `🔑 ${importedUsers.length} Usuário(s) Importado(s) — Senhas Provisórias`,
      'Copie ou baixe o arquivo CSV com as senhas temporárias geradas para o 1º acesso:',
      importedUsers
    );
  }
  notify(`${added} usuário(s) importado(s)!`, added ? 'success' : 'warning');
}

function handleUsersCsvUpload(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    const rows = String(e.target.result || '').split(/\r?\n/);
    processUsersRows(rows);
  };
  r.readAsText(f, 'UTF-8');
  ev.target.value = '';
}

function importUsersFromPaste() {
  const txt = document.getElementById('bulkUsersText')?.value || '';
  if (!txt.trim()) {
    notify('Cole os dados antes de processar.', 'warning');
    return;
  }
  processUsersRows(txt.split(/\r?\n/));
  document.getElementById('bulkUsersText').value = '';
}

async function importUsersFromGoogleUrl() {
  const url = (document.getElementById('googleSheetUsersUrl')?.value || '').trim();
  if (!url) {
    notify('Informe a URL CSV da planilha.', 'warning');
    return;
  }
  try {
    const resp = await fetch(url);
    const txt = await resp.text();
    processUsersRows(txt.split(/\r?\n/));
  } catch (e) {
    notify('Não foi possível acessar a URL da planilha.', 'error');
  }
}

function batchCreateEquipments() {
  const s = getSchool();
  if (!s.equipments) s.equipments = [];
  const cat = document.getElementById('eqCategory')?.value || 'CHROMEBOOK';
  const brand = (document.getElementById('eqBrand')?.value || '').trim() || cat;
  const prefix = (document.getElementById('eqPrefix')?.value || 'EQ').trim().toUpperCase();
  const patPrefix = (document.getElementById('eqPatPrefix')?.value || '').trim();
  const serPrefix = (document.getElementById('eqSerialPrefix')?.value || '').trim();
  const startNum = Math.max(1, Math.min(1000, parseInt(document.getElementById('eqStartNum')?.value, 10) || 1));
  const endNum = Math.max(startNum, Math.min(1000, parseInt(document.getElementById('eqEndNum')?.value, 10) || startNum));

  let created = 0;
  for (let n = startNum; n <= endNum; n++) {
    const pad = String(n).padStart(3, '0');
    const code = `${prefix}-${pad}`;
    if (s.equipments.some(e => e.id === code)) continue;
    s.equipments.push({
      id: code,
      num: n,
      category: cat,
      brand,
      department: 'SALA DE AULA',
      classroomOnly: true,
      patrimonio: patPrefix ? `${patPrefix}${pad}` : '-',
      serial: serPrefix ? `${serPrefix}${pad}` : '-',
      imei: '',
      status: 'disponivel',
      note: ''
    });
    created++;
  }

  saveStateLocalOnly();
  if (hasSupabase() && created) {
    sbUpsert('equipments', s.equipments.map(e => ({
      id: e.id, school_id: s.id, num: e.num, brand: e.brand, department: e.department,
      classroom_only: !!e.classroomOnly, patrimonio: e.patrimonio, serial: e.serial, status: e.status,
      note: typeof serializeEquipNote === 'function' ? serializeEquipNote(e) : (e.note || '')
    })));
  }
  renderInventoryAdmin();
  renderGeneralInventory();
  notify(`${created} equipamento(s) criado(s) em lote!`, created ? 'success' : 'warning');
}

function toggleSingleEquipImeiField() {
  const cat = String(document.getElementById('singleEqCategory')?.value || '').toUpperCase();
  const wrap = document.getElementById('singleEqImeiWrap');
  if (!wrap) return;
  if (cat === 'CELULAR') {
    wrap.classList.remove('hidden');
  } else {
    wrap.classList.add('hidden');
    const imeiInp = document.getElementById('singleEqImei');
    if (imeiInp) imeiInp.value = '';
  }
}

async function addSingleEquipment() {
  const s = getSchool();
  if (!s.equipments) s.equipments = [];

  const category = String(document.getElementById('singleEqCategory')?.value || 'CHROMEBOOK').trim().toUpperCase();
  const brand = (document.getElementById('singleEqBrand')?.value || '').trim();
  const rawCode = (document.getElementById('singleEqCode')?.value || '').trim().toUpperCase();
  const rawNum = parseInt(document.getElementById('singleEqNum')?.value, 10);
  const serial = (document.getElementById('singleEqSerial')?.value || '').trim() || '-';
  const patrimonio = (document.getElementById('singleEqPat')?.value || '').trim() || '-';
  const ean = (document.getElementById('singleEqEan')?.value || '').trim();
  const department = (document.getElementById('singleEqDept')?.value || '').trim() || 'SALA DE AULA';
  const imei = category === 'CELULAR' ? (document.getElementById('singleEqImei')?.value || '').trim() : '';
  const classroomOnly = !!document.getElementById('singleEqClassroomOnly')?.checked;

  if (!brand) {
    notify('Informe a Marca / Modelo do equipamento.', 'warning');
    return;
  }
  if (category === 'CELULAR' && !imei) {
    notify('Para equipamentos do tipo Celular, informe o IMEI do aparelho.', 'warning');
    return;
  }

  // Numeração independente por marca/modelo quando Nº não for informado
  const sameBrandItems = s.equipments.filter(item =>
    String(item.brand || '').trim().toLowerCase() === brand.toLowerCase()
  );
  const maxBrandNum = sameBrandItems.reduce((acc, item) => Math.max(acc, parseInt(item.num, 10) || 0), 0);
  const num = !Number.isNaN(rawNum) && rawNum > 0 ? rawNum : (maxBrandNum + 1);
  const code = rawCode || generateUniqueEquipCode(s.equipments, brand, num);

  if (s.equipments.some(e => String(e.id).toLowerCase() === code.toLowerCase())) {
    notify(`Já existe um equipamento com o código "${code}". Informe outro código.`, 'warning');
    return;
  }

  const newEquip = {
    id: code,
    num,
    category,
    brand,
    department,
    classroomOnly,
    patrimonio,
    serial,
    imei,
    ean,
    assignedTeacherId: '',
    assignedTeacherName: '',
    status: 'disponivel',
    note: ''
  };

  s.equipments.push(newEquip);
  appendAuditLog('INCLUSÃO_EQUIP', newEquip.id, '-', newEquip.department, `Tipo: ${category} | Marca: ${brand}${ean ? ' | EAN: ' + ean : ''}${imei ? ' | IMEI: ' + imei : ''}`);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('equipments', [{
      id: newEquip.id,
      school_id: s.id,
      num: newEquip.num,
      brand: newEquip.brand,
      department: newEquip.department,
      classroom_only: !!newEquip.classroomOnly,
      patrimonio: newEquip.patrimonio,
      serial: newEquip.serial,
      status: newEquip.status,
      note: typeof serializeEquipNote === 'function' ? serializeEquipNote(newEquip) : ''
    }]);
  }

  ['singleEqBrand', 'singleEqCode', 'singleEqNum', 'singleEqSerial', 'singleEqPat', 'singleEqEan', 'singleEqImei'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  renderInventoryAdmin();
  renderGeneralInventory();
  if (typeof renderClassroom === 'function') renderClassroom();
  notify(`Equipamento ${newEquip.id} (Nº ${num} • ${category}) incluído com sucesso!`, 'success');
}

function downloadEquipmentsTemplateCSV() {
  const csv = [
    'Codigo;Numero;Tipo;Marca_Modelo;Departamento;Sala_Aula;Patrimonio;Numero_Serie;IMEI;EAN;Status;Observacao',
    'SAM-001;1;CHROMEBOOK;SAMSUNG XE310XBA;SALA DE AULA;SIM;PAT-1001;09X09QATC00694J;;7892509112233;disponivel;',
    'MUL-001;1;TABLETE;MULTILASER M10;SALA DE AULA;SIM;PAT-1002;1PC25A401200217;;7899838890123;disponivel;',
    'CEL-001;1;CELULAR;SAMSUNG GALAXY A15;SALA DE AULA;SIM;PAT-1003;R9XN801234A;356789012345678;7892509134455;disponivel;'
  ].join('\n') + '\n';
  triggerDownload(csv, 'modelo_equipamentos_sige.csv', 'text/csv;charset=utf-8;');
}

function handleEquipmentsCsvUpload(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const onlyClassroom = !!document.getElementById('impOnlyClassroom')?.checked;
  const replaceAll = !!document.getElementById('impReplaceAllEquips')?.checked;

  const r = new FileReader();
  r.onload = e => {
    const s = getSchool();
    const rows = parseCsvRows(String(e.target.result || '').split(/\r?\n/));
    if (!rows.length) return;

    let headerIdx = -1;
    let colCode = 0;
    let colNum = 1;
    let colType = -1;
    let colBrand = 2;
    let colModel = -1;
    let colDept = 3;
    let colPat = 4;
    let colSer = 5;
    let colImei = -1;
    let colEan = -1;
    let colStatus = 6;
    let colClassroom = -1;
    let colNote = -1;

    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const norm = rows[i].map(normalizeHeader);
      const cCode = findColumnIndex(norm, [/^cod/, /^id$/, /identific/, /etiqueta/]);
      const cNum = findColumnIndex(norm, [/^n[ºo°.]?$/, /^num(ero)?$/, /ordem/]);
      const cType = findColumnIndex(norm, [/^tipo/, /categ/, /especie/]);
      const cBrand = findColumnIndex(norm, [/marca.*modelo/, /^marca$/, /equipamento/, /descricao/]);
      const cModel = findColumnIndex(norm, [/^modelo$/]);
      const cDept = findColumnIndex(norm, [/dep/, /setor/, /local/, /ambiente/]);
      const cPat = findColumnIndex(norm, [/patrim/, /^pat$/, /tombo/]);
      const cSer = findColumnIndex(norm, [/n[ºo°.]?\s*(de\s*)?serie/, /numero.*serie/, /serie/, /serial/, /^sn$/]);
      const cImei = findColumnIndex(norm, [/imei/]);
      const cEan = findColumnIndex(norm, [/^ean/, /barras/, /gtin/]);
      const cStatus = findColumnIndex(norm, [/status/, /situacao/, /estado/]);
      const cRoom = findColumnIndex(norm, [/sala.*aula/, /uso.*sala/, /destino/, /^sala\??$/]);
      const cNote = findColumnIndex(norm, [/obs/, /nota/, /detalhe/]);

      const matches = [cCode, cNum, cType, cBrand, cDept, cPat, cSer, cImei, cEan, cStatus].filter(x => x >= 0).length;
      if (matches >= 2) {
        headerIdx = i;
        colCode = cCode;
        colNum = cNum;
        colType = cType;
        colBrand = cBrand >= 0 ? cBrand : (cModel >= 0 ? cModel : cType);
        colModel = cModel !== colBrand ? cModel : -1;
        colDept = cDept;
        colPat = cPat;
        colSer = cSer;
        colImei = cImei;
        colEan = cEan;
        colStatus = cStatus;
        colClassroom = cRoom;
        colNote = cNote;
        break;
      }
    }

    const dataRows = headerIdx >= 0 ? rows.slice(headerIdx + 1) : rows.slice(1);
    const list = replaceAll ? [] : [...(s.equipments || [])];
    let added = 0;

    dataRows.forEach((cols, idx) => {
      if (!cols.some(c => c)) return;
      const rawNum = colNum >= 0 ? parseInt(cleanCsvCell(cols[colNum]), 10) : NaN;
      const num = !Number.isNaN(rawNum) ? rawNum : (idx + 1);

      const rawType = colType >= 0 ? cleanCsvCell(cols[colType]) : '';
      const brandPart = colBrand >= 0 ? cleanCsvCell(cols[colBrand]) : '';
      const modelPart = colModel >= 0 ? cleanCsvCell(cols[colModel]) : '';
      let brand = brandPart;
      if (modelPart && !brandPart.toLowerCase().includes(modelPart.toLowerCase())) {
        brand = brandPart ? `${brandPart} ${modelPart}` : modelPart;
      }
      brand = brand || rawType || 'EQUIPAMENTO';

      const explicitCode = colCode >= 0 ? cleanCsvCell(cols[colCode]) : '';
      const code = explicitCode || generateUniqueEquipCode(list, brand, num);
        else if (hay.includes('chromeb')) category = 'CHROMEBOOK';
        else if (hay.includes('netb')) category = 'NETBOOK';
        else if (hay.includes('noteb')) category = 'NOTEBOOK';
        else if (hay.includes('tablet') || hay.includes('ipad')) category = 'TABLETE';
        else if (hay.includes('comput') || hay.includes('desktop') || hay.includes('pc')) category = 'COMPUTADOR';
        else category = brand.split(' ')[0].toUpperCase() || 'EQUIPAMENTO';
      }

      const dept = (colDept >= 0 ? cleanCsvCell(cols[colDept]) : '') || (onlyClassroom ? 'SALA DE AULA' : 'GERAL');
      const pat = (colPat >= 0 ? cleanCsvCell(cols[colPat]) : '') || '-';
      const ser = (colSer >= 0 ? cleanCsvCell(cols[colSer]) : '') || '-';
      const imei = colImei >= 0 ? cleanCsvCell(cols[colImei]) : '';
      const ean = colEan >= 0 ? cleanCsvCell(cols[colEan]) : '';
      const note = colNote >= 0 ? cleanCsvCell(cols[colNote]) : '';

      const stRaw = normalizeHeader(colStatus >= 0 ? cols[colStatus] : 'disponivel');
      let status = 'disponivel';
      if (stRaw.includes('uso')) status = 'em_uso';
      else if (stRaw.includes('manut')) status = 'manutencao';
      else if (stRaw.includes('danif') || stRaw.includes('quebr') || stRaw.includes('defeit')) status = 'danificado';
      else if (stRaw.includes('desap') || stRaw.includes('extravi') || stRaw.includes('sumi')) status = 'desaparecido';

      let isClassroom = onlyClassroom ? true : !/adm|secret|diret|coord|fixo/i.test(dept);
      if (colClassroom >= 0 && cols[colClassroom]) {
        const roomVal = normalizeHeader(cols[colClassroom]);
        if (roomVal === 'nao' || roomVal === 'false' || roomVal === '0' || roomVal.includes('fixo') || roomVal.includes('adm')) {
          isClassroom = false;
        } else if (roomVal === 'sim' || roomVal === 'true' || roomVal === '1' || roomVal.includes('sala')) {
          isClassroom = true;
        }
      }

      if (onlyClassroom && !isClassroom) return;

      const existingIdx = list.findIndex(x => x.id === code);
      const prevAssignedId = existingIdx >= 0 ? (list[existingIdx].assignedTeacherId || '') : '';
      const prevAssignedName = existingIdx >= 0 ? (list[existingIdx].assignedTeacherName || '') : '';
      const item = {
        id: code,
        num,
        category,
        brand,
        department: dept,
        classroomOnly: isClassroom,
        patrimonio: pat,
        serial: ser,
        imei,
        ean,
        assignedTeacherId: prevAssignedId,
        assignedTeacherName: prevAssignedName,
        status,
        note
      };
      if (existingIdx >= 0) list[existingIdx] = item;
      else list.push(item);
      added++;
    });

    s.equipments = list;
    selectedAdminEquipIds.clear();
    saveStateLocalOnly();
    if (hasSupabase() && s.equipments.length) {
      sbUpsert('equipments', s.equipments.map(eq => ({
        id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
        classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial, status: eq.status,
        note: typeof serializeEquipNote === 'function' ? serializeEquipNote(eq) : (eq.note || '')
      })));
    }
    renderInventoryAdmin();
    renderGeneralInventory();
    notify(`${added} equipamento(s) importado(s)!`, added ? 'success' : 'warning');
  };
  r.readAsText(f, 'UTF-8');
  ev.target.value = '';
}

function getFilteredAdminEquipments() {
  const s = getSchool();
  const typeF = document.getElementById('invAdminTypeFilter')?.value || 'ALL';
  const q = (document.getElementById('invSearchInput')?.value || '').trim().toLowerCase();
  return (s.equipments || []).filter(e => {
    const cat = String(e.category || 'EQUIPAMENTO').toUpperCase();
    if (typeF !== 'ALL' && cat !== typeF) return false;
    if (q) {
      const hay = `${e.id} ${e.num} ${cat} ${e.brand} ${e.department} ${e.patrimonio} ${e.serial} ${e.imei || ''} ${e.ean || ''} ${e.assignedTeacherName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateAdminEquipSelectionUI(visibleItems = null) {
  const s = getSchool();
  const validIds = new Set((s.equipments || []).map(e => e.id));
  Array.from(selectedAdminEquipIds).forEach(id => {
    if (!validIds.has(id)) selectedAdminEquipIds.delete(id);
  });

  const count = selectedAdminEquipIds.size;
  const badge = document.getElementById('invSelectedCount');
  const btnDel = document.getElementById('btnBatchDeleteEquips');
  const selectAllChk = document.getElementById('invSelectAllChk');

  if (badge) {
    badge.textContent = `${count} selecionado(s)`;
    badge.className = count > 0 ? 'badge b-red' : 'badge b-gray';
  }
  if (btnDel) {
    btnDel.disabled = count === 0;
    btnDel.textContent = count > 0 ? `🗑️ Excluir Selecionados (${count})` : '🗑️ Excluir Selecionados';
  }
  if (selectAllChk) {
    const list = visibleItems || getFilteredAdminEquipments();
    selectAllChk.checked = list.length > 0 && list.every(e => selectedAdminEquipIds.has(e.id));
  }
}

function toggleAdminEquipRow(eqId, isChecked) {
  if (isChecked) selectedAdminEquipIds.add(eqId);
  else selectedAdminEquipIds.delete(eqId);
  updateAdminEquipSelectionUI();
}

function toggleSelectAllAdminEquips(checkAll) {
  const items = getFilteredAdminEquipments();
  items.forEach(e => {
    if (checkAll) selectedAdminEquipIds.add(e.id);
    else selectedAdminEquipIds.delete(e.id);
  });
  document.querySelectorAll('.inv-admin-row-chk').forEach(chk => {
    chk.checked = !!checkAll;
  });
  updateAdminEquipSelectionUI(items);
}

function toggleExpandAllAdminEquips() {
  const searchInp = document.getElementById('invSearchInput');
  const typeSel = document.getElementById('invAdminTypeFilter');
  const hasFilter = Boolean((searchInp && searchInp.value.trim()) || (typeSel && typeSel.value !== 'ALL'));

  if (hasFilter) {
    if (searchInp) searchInp.value = '';
    if (typeSel) typeSel.value = 'ALL';
    invAdminShowAllExpanded = true;
  } else {
    invAdminShowAllExpanded = !invAdminShowAllExpanded;
  }

  const wrap = document.getElementById('invAdminTableWrap');
  const btn = document.getElementById('btnToggleExpandEquips');
  if (wrap) {
    wrap.style.maxHeight = invAdminShowAllExpanded ? 'none' : '400px';
  }
  if (btn) {
    btn.textContent = invAdminShowAllExpanded ? '🔼 Recolher Lista' : '📋 Exibir Todos os Equipamentos';
  }
  renderInventoryAdmin();
}

function openBatchDeleteEquipsModal() {
  const count = selectedAdminEquipIds.size;
  if (!count) {
    notify('Selecione ao menos um equipamento para excluir.', 'warning');
    return;
  }
  const desc = document.getElementById('batchDeleteEquipDesc');
  const modal = document.getElementById('batchDeleteEquipModal');
  if (desc) {
    desc.innerHTML = `Deseja excluir permanentemente <strong>${count} equipamento(s)</strong> selecionado(s) do inventário local e do <strong>Supabase</strong>? Esta ação não pode ser desfeita.`;
  }
  if (modal) modal.classList.remove('hidden');
}

async function confirmBatchDeleteEquips() {
  const ids = Array.from(selectedAdminEquipIds);
  if (!ids.length) return;

  const btn = document.getElementById('confirmBatchDeleteEquipBtn');
  if (btn) btn.disabled = true;

  const s = getSchool();
  const idSet = new Set(ids);
  s.equipments = (s.equipments || []).filter(e => !idSet.has(e.id));
  selectedAdminEquipIds.clear();
  appendAuditLog('EXCLUSÃO_LOTE_EQUIP', `${ids.length} item(ns)`, '-', 'Inventário', `Removidos: ${ids.slice(0, 10).join(', ')}${ids.length > 10 ? '...' : ''}`);
  saveStateLocalOnly();

  try {
    if (hasSupabase()) {
      const chunkSize = 40;
      for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize).map(id => `"${String(id).replace(/"/g, '\\"')}"`).join(',');
        await sbRequest('equipments', 'DELETE', null, `school_id=eq.${encodeURIComponent(s.id)}&id=in.(${encodeURIComponent(chunk)})`);
      }
    }
    if (typeof closeModal === 'function') closeModal('batchDeleteEquipModal');
    renderInventoryAdmin();
    renderGeneralInventory();
    if (typeof renderClassroom === 'function') renderClassroom();
    notify(`${ids.length} equipamento(s) excluído(s) em lote!`, 'success');
  } catch (e) {
    console.error('[SIGE-Tech] Erro ao excluir equipamentos em lote no Supabase:', e);
    if (typeof closeModal === 'function') closeModal('batchDeleteEquipModal');
    renderInventoryAdmin();
    renderGeneralInventory();
    notify(`Excluídos localmente, mas houve aviso no Supabase: ${e.message}`, 'warning');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderInventoryAdmin() {
  const tbody = document.getElementById('invAdminTbody');
  const cntEl = document.getElementById('invTotalCount');
  if (!tbody) return;
  const s = getSchool();
  const all = s.equipments || [];

  const typeSel = document.getElementById('invAdminTypeFilter');
  if (typeSel) {
    const curType = typeSel.value || 'ALL';
    const types = [...new Set(all.map(e => String(e.category || 'EQUIPAMENTO').toUpperCase()))].sort();
    typeSel.innerHTML = '<option value="ALL">Todos os Tipos</option>' + types.map(t => `<option value="${escapeHtml(t)}" ${t === curType ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('');
  }

  const items = getFilteredAdminEquipments();
  if (cntEl) cntEl.textContent = `${items.length}${items.length !== all.length ? ' / ' + all.length : ''}`;

  tbody.innerHTML = items.map(e => {
    const cat = String(e.category || 'EQUIPAMENTO').toUpperCase();
    const checked = selectedAdminEquipIds.has(e.id) ? 'checked' : '';
    const imeiLine = e.imei ? `<br/><small style="color:var(--primary); font-weight:600;">IMEI: ${escapeHtml(e.imei)}</small>` : '';
    const eanLine = e.ean ? `<br/><small style="color:#475569;">EAN: ${escapeHtml(e.ean)}</small>` : '';
    const custodyLine = e.assignedTeacherName ? `<br/><span class="badge b-purple" style="margin-top:2px;">🔑 ${escapeHtml(e.assignedTeacherName)}</span>` : '';
    return `
      <tr>
        <td><input type="checkbox" class="inv-admin-row-chk" style="width:auto;" ${checked} onchange="toggleAdminEquipRow('${escapeHtml(e.id)}', this.checked)" /></td>
        <td><strong>${escapeHtml(e.id)}</strong></td>
        <td>${escapeHtml(e.num)}</td>
        <td><span class="badge b-gray">${escapeHtml(cat)}</span></td>
        <td>${escapeHtml(e.brand || '-')}${custodyLine}</td>
        <td>${escapeHtml(e.department || '-')}</td>
        <td>${e.classroomOnly ? '<span class="badge b-green">Sim</span>' : '<span class="badge b-gray">Não</span>'}</td>
        <td>Pat: ${escapeHtml(e.patrimonio || '-')}<br/><small>Série: ${escapeHtml(e.serial || '-')}</small>${imeiLine}${eanLine}</td>
        <td>${renderEquipStatusBadge(e.status)}</td>
        <td><button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipmentItem('${escapeHtml(e.id)}')">🗑️</button></td>
      </tr>`;
  }).join('') || '<tr><td colspan="10" style="text-align:center; color:var(--muted);">Nenhum equipamento encontrado.</td></tr>';

  updateAdminEquipSelectionUI(items);
}

async function deleteEquipmentItem(eqId) {
  const s = getSchool();
  s.equipments = (s.equipments || []).filter(e => e.id !== eqId);
  selectedAdminEquipIds.delete(eqId);
  appendAuditLog('EXCLUSÃO_EQUIP', eqId, '-', 'Inventário', 'Exclusão individual');
  saveStateLocalOnly();
  if (hasSupabase()) {
    try { await sbRequest('equipments', 'DELETE', null, `school_id=eq.${encodeURIComponent(s.id)}&id=eq.${encodeURIComponent(eqId)}`); } catch (e) {}
  }
  renderInventoryAdmin();
  renderGeneralInventory();
  if (typeof renderClassroom === 'function') renderClassroom();
  notify(`Equipamento ${eqId} removido.`, 'info');
}

function renderEquipStatusBadge(status) {
  const map = {
    disponivel: '<span class="badge b-green">🟢 Disponível</span>',
    em_uso: '<span class="badge b-amber">🟡 Em Uso</span>',
    manutencao: '<span class="badge b-purple">🟣 Manutenção</span>',
    danificado: '<span class="badge b-red">🔴 Danificado</span>',
    desaparecido: '<span class="badge b-dark">⚫ Desaparecido</span>'
  };
  return map[status] || `<span class="badge b-gray">${escapeHtml(status || '-')}</span>`;
}

function renderGeneralInventory() {
  const tbody = document.getElementById('invGeneralTbody');
  if (!tbody) return;
  const s = getSchool();
  const all = s.equipments || [];

  const setText = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v);
  };
  setText('cntInvAvail', all.filter(e => e.status === 'disponivel').length);
  setText('cntInvInUse', all.filter(e => e.status === 'em_uso').length);
  setText('cntInvMaint', all.filter(e => e.status === 'manutencao').length);
  setText('cntInvDamaged', all.filter(e => e.status === 'danificado').length);
  setText('cntInvMissing', all.filter(e => e.status === 'desaparecido').length);

  const brandSel = document.getElementById('invBrandFilter');
  if (brandSel) {
    const cur = brandSel.value || 'ALL';
    const brands = [...new Set(all.map(e => e.brand).filter(Boolean))];
    brandSel.innerHTML = '<option value="ALL">Todas</option>' + brands.map(b => `<option value="${escapeHtml(b)}" ${b === cur ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('');
  }

  const stF = document.getElementById('invStatusFilter')?.value || 'ALL';
  const usF = document.getElementById('invUsageFilter')?.value || 'ALL';
  const brF = document.getElementById('invBrandFilter')?.value || 'ALL';
  const q = (document.getElementById('invGeneralSearch')?.value || '').trim().toLowerCase();

  const filtered = all.filter(e => {
    if (stF !== 'ALL' && e.status !== stF) return false;
    if (usF === 'CLASSROOM' && !e.classroomOnly) return false;
    if (usF === 'FIXED' && e.classroomOnly) return false;
    if (q && !`${e.id} ${e.category || ''} ${e.brand} ${e.department} ${e.patrimonio} ${e.serial} ${e.imei || ''} ${e.ean || ''} ${e.assignedTeacherName || ''} ${e.note || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  tbody.innerHTML = filtered.map(e => {
    const activeLoan = (s.loans || []).find(l => l.equipId === e.id && l.status === 'em_uso');
    const obs = activeLoan
      ? `Em uso por ${escapeHtml(activeLoan.studentName)} (${escapeHtml(activeLoan.className)})`
      : (e.assignedTeacherName ? `🔑 Sob custódia: ${escapeHtml(e.assignedTeacherName)}${e.note ? ' • ' + escapeHtml(e.note) : ''}` : escapeHtml(e.note || '-'));
    const imeiTxt = e.imei ? ` • IMEI: ${escapeHtml(e.imei)}` : '';
    const eanTxt = e.ean ? ` • EAN: ${escapeHtml(e.ean)}` : '';
    const catBadge = e.category ? `<span class="badge b-gray" style="margin-right:4px;">${escapeHtml(String(e.category).toUpperCase())}</span>` : '';
    return `
      <tr>
        <td><strong>${escapeHtml(e.id)}</strong></td>
        <td>${escapeHtml(e.num)}</td>
        <td>${catBadge}${escapeHtml(e.brand || '-')}</td>
        <td>${escapeHtml(e.department || '-')}</td>
        <td>Pat: ${escapeHtml(e.patrimonio || '-')} • Série: ${escapeHtml(e.serial || '-')}${imeiTxt}${eanTxt}</td>
        <td>${renderEquipStatusBadge(e.status)}</td>
        <td>${obs}</td>
        <td class="no-print">
          <select onchange="changeEquipmentStatus('${escapeHtml(e.id)}', this.value)" style="width:auto; padding:4px 8px; font-size:0.8rem;">
            <option value="">-- Situação --</option>
            <option value="disponivel">🟢 Disponível</option>
            <option value="manutencao">🟣 Manutenção</option>
            <option value="danificado">🔴 Danificado</option>
            <option value="desaparecido">⚫ Desaparecido</option>
          </select>
        </td>
      </tr>`;
  }).join('') || '<tr><td colspan="8" style="text-align:center; color:var(--muted);">Nenhum item encontrado para os filtros.</td></tr>';
}

function changeEquipmentStatus(eqId, newStatus) {
  if (!newStatus) return;
  const s = getSchool();
  const eq = (s.equipments || []).find(e => e.id === eqId);
  if (!eq) return;

  if (eq.status === 'em_uso' && newStatus !== 'em_uso') {
    (s.loans || []).forEach(l => {
      if (l.equipId === eqId && l.status === 'em_uso') {
        l.status = 'devolvido';
        l.returnedAt = new Date().toISOString();
        l.incidentNote = l.incidentNote || `Encerrado via inventário (${newStatus})`;
        if (typeof syncLoanAndEquipToSb === 'function') syncLoanAndEquipToSb(s, l, null);
      }
    });
  }

  eq.status = newStatus;
  if (newStatus === 'disponivel') eq.note = '';
  appendAuditLog('STATUS_INVENTÁRIO', eq.id, '-', eq.department || '-', `Alterado para: ${newStatus}`);
  saveStateLocalOnly();
  if (hasSupabase()) {
    sbUpsert('equipments', [{
      id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
      classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial, status: eq.status,
      note: typeof serializeEquipNote === 'function' ? serializeEquipNote(eq) : (eq.note || '')
    }]);
  }
  renderGeneralInventory();
  renderInventoryAdmin();
  if (typeof renderClassroom === 'function') renderClassroom();
  notify(`Situação de ${eq.id} alterada para ${newStatus}.`, 'success');
}

function exportInventoryCSV() {
  const s = getSchool();
  const header = 'Codigo;Numero;Tipo;Marca_Modelo;Departamento;Sala_Aula;Patrimonio;Numero_Serie;IMEI;EAN;Custodia_Professor;Status;Observacao\n';
  const rows = (s.equipments || []).map(e =>
    [e.id, e.num, e.category || '', e.brand, e.department, e.classroomOnly ? 'SIM' : 'NAO', e.patrimonio, e.serial, e.imei || '', e.ean || '', e.assignedTeacherName || '', e.status, (e.note || '').replace(/;/g, ',')]
      .map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')
  ).join('\n');
  triggerDownload(header + rows, `inventario_${s.cie || 'escola'}.csv`, 'text/csv;charset=utf-8;');
}

/* ==================== CUSTÓDIA DOCENTE & RETIRADA DIRETA PELA GESTÃO ==================== */

function initCustodyTab() {
  const s = getSchool();
  const teachSel = document.getElementById('custodyTeacherSelect');
  const typeSel = document.getElementById('custodyTypeFilter');
  const brandSel = document.getElementById('custodyBrandFilter');
  const classEqs = (s.equipments || []).filter(e => e.classroomOnly !== false);

  if (teachSel) {
    const prev = teachSel.value;
    const professors = (s.users || []).filter(u => !u.blocked && String(u.role || '').toLowerCase() === 'professor');
    if (!professors.length) {
      teachSel.innerHTML = '<option value="">Nenhum(a) professor(a) ativo(a) cadastrado(a)</option>';
    } else {
      teachSel.innerHTML = professors.map(p => {
        const subj = p.subject ? ` — ${p.subject}` : '';
        return `<option value="${escapeHtml(p.id)}" ${p.id === prev ? 'selected' : ''}>${escapeHtml(p.name)}${escapeHtml(subj)}</option>`;
      }).join('');
      if (!professors.some(p => p.id === teachSel.value)) teachSel.value = professors[0].id;
    }
  }

  if (typeSel) {
    const cur = typeSel.value || 'ALL';
    const types = [...new Set(classEqs.map(e => String(e.category || 'EQUIPAMENTO').toUpperCase()))].sort();
    typeSel.innerHTML = '<option value="ALL">Todos os Tipos</option>' + types.map(t => `<option value="${escapeHtml(t)}" ${t === cur ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('');
  }

  if (brandSel) {
    const cur = brandSel.value || 'ALL';
    const brands = [...new Set(classEqs.map(e => e.brand).filter(Boolean))].sort();
    brandSel.innerHTML = '<option value="ALL">Todas as Marcas</option>' + brands.map(b => `<option value="${escapeHtml(b)}" ${b === cur ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('');
  }

  renderCustodyTeacherPanel();
  initDirectWithdrawalPanel();
}

function getCustodyAvailableEquips() {
  const s = getSchool();
  const typeF = document.getElementById('custodyTypeFilter')?.value || 'ALL';
  const brandF = document.getElementById('custodyBrandFilter')?.value || 'ALL';
  const inUseIds = new Set((s.loans || []).filter(l => l.status === 'em_uso').map(l => l.equipId));

  return (s.equipments || []).filter(e => {
    if (e.classroomOnly === false) return false;
    if (e.status !== 'disponivel' || inUseIds.has(e.id)) return false;
    if (e.assignedTeacherId) return false;
    const cat = String(e.category || 'EQUIPAMENTO').toUpperCase();
    if (typeF !== 'ALL' && cat !== typeF) return false;
    if (brandF !== 'ALL' && e.brand !== brandF) return false;
    return true;
  });
}

function updateCustodySelectedBadge() {
  const badge = document.getElementById('custodySelectedBadge');
  if (!badge) return;
  const n = custodySelectedEquipIds.size;
  badge.textContent = `${n} selecionado(s)`;
  badge.className = n > 0 ? 'badge b-green' : 'badge b-gray';
}

function toggleCustodyEquipSelection(eqId, isChecked) {
  if (isChecked) custodySelectedEquipIds.add(eqId);
  else custodySelectedEquipIds.delete(eqId);
  updateCustodySelectedBadge();
}

function toggleAllCustodyEquips(checkAll) {
  const list = getCustodyAvailableEquips();
  list.forEach(e => {
    if (checkAll) custodySelectedEquipIds.add(e.id);
    else custodySelectedEquipIds.delete(e.id);
  });
  document.querySelectorAll('.custody-eq-chk').forEach(chk => { chk.checked = !!checkAll; });
  updateCustodySelectedBadge();
}

function renderCustodyTeacherPanel() {
  const availBox = document.getElementById('custodyAvailEqList');
  const activeBox = document.getElementById('custodyActiveTeachersBox');
  const s = getSchool();
  const avail = getCustodyAvailableEquips();
  const availIdSet = new Set(avail.map(e => e.id));
  Array.from(custodySelectedEquipIds).forEach(id => {
    if (!availIdSet.has(id)) custodySelectedEquipIds.delete(id);
  });

  if (availBox) {
    if (!avail.length) {
      availBox.innerHTML = '<span style="font-size:0.82rem; color:var(--muted);">Nenhum equipamento livre disponível para os filtros selecionados.</span>';
    } else {
      availBox.innerHTML = avail.map(e => {
        const checked = custodySelectedEquipIds.has(e.id) ? 'checked' : '';
        return `<label class="class-chip"><input type="checkbox" class="custody-eq-chk" value="${escapeHtml(e.id)}" ${checked} onchange="toggleCustodyEquipSelection('${escapeHtml(e.id)}', this.checked)" /> <strong>${escapeHtml(e.id)}</strong> • Nº ${escapeHtml(e.num)} <small style="color:var(--muted);">(${escapeHtml(e.brand)})</small></label>`;
      }).join('');
    }
  }
  updateCustodySelectedBadge();

  if (activeBox) {
    const assigned = (s.equipments || []).filter(e => e.assignedTeacherId);
    if (!assigned.length) {
      activeBox.innerHTML = '<p style="font-size:0.83rem; color:var(--muted); margin:0;">Nenhum equipamento sob custódia de professores(as) no momento.</p>';
      return;
    }
    const byTeacher = {};
    assigned.forEach(e => {
      const tid = e.assignedTeacherId;
      if (!byTeacher[tid]) {
        byTeacher[tid] = { teacherId: tid, teacherName: e.assignedTeacherName || 'Professor(a)', items: [] };
      }
      byTeacher[tid].items.push(e);
    });

    activeBox.innerHTML = Object.values(byTeacher).map(grp => `
      <div style="background:#fff; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
          <div><strong>👨‍🏫 ${escapeHtml(grp.teacherName)}</strong> <span class="badge b-purple">${grp.items.length} aparelho(s)</span></div>
          <button type="button" class="btn btn-outline btn-sm" onclick="unassignAllEquipsFromTeacher('${escapeHtml(grp.teacherId)}')">↩️ Devolver Kit ao Estoque</button>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:6px;">
          ${grp.items.map(eq => {
            const inUseTag = eq.status === 'em_uso' ? ' 🟡' : '';
            return `<span class="badge b-gray" style="display:inline-flex; align-items:center; gap:5px; padding:4px 8px;">
              <strong>${escapeHtml(eq.id)}</strong> (Nº ${escapeHtml(eq.num)} • ${escapeHtml(eq.brand)})${inUseTag}
              <button type="button" style="border:none; background:none; color:#dc2626; cursor:pointer; font-weight:800; padding:0 2px;" title="Desvincular este item" onclick="unassignSingleEquipFromTeacher('${escapeHtml(eq.id)}')">✖</button>
            </span>`;
          }).join('')}
        </div>
      </div>`).join('');
  }
}

function handleCustodyQuickScan() {
  const inp = document.getElementById('custodyEqScanInput');
  const raw = typeof parseScannedCode === 'function' ? parseScannedCode(inp?.value || '') : String(inp?.value || '').trim();
  if (!raw) return;

  const avail = getCustodyAvailableEquips();
  // 1. Tenta código exato ou nº de série
  let match = avail.find(e =>
    String(e.id).toLowerCase() === raw.toLowerCase() ||
    (e.serial && e.serial !== '-' && String(e.serial).toLowerCase() === raw.toLowerCase())
  );

  // 2. Se for EAN (comum ao modelo), auto-seleciona o próximo aparelho livre ainda não marcado daquele modelo
  if (!match) {
    match = avail.find(e =>
      e.ean && String(e.ean).trim().toLowerCase() === raw.toLowerCase() && !custodySelectedEquipIds.has(e.id)
    );
  }

  if (!match) {
    notify(`Nenhum equipamento livre encontrado para "${raw}".`, 'warning');
    return;
  }

  custodySelectedEquipIds.add(match.id);
  if (inp) inp.value = '';
  renderCustodyTeacherPanel();
  notify(`Selecionado para o kit: ${match.id} (Nº ${match.num} • ${match.brand})`, 'success');
}

async function assignSelectedEquipsToTeacher() {
  const teachId = document.getElementById('custodyTeacherSelect')?.value || '';
  if (!teachId) {
    notify('Selecione um(a) professor(a) responsável.', 'warning');
    return;
  }
  const ids = Array.from(custodySelectedEquipIds);
  if (!ids.length) {
    notify('Selecione ao menos um equipamento livre para vincular.', 'warning');
    return;
  }

  const s = getSchool();
  const prof = (s.users || []).find(u => u.id === teachId);
  if (!prof) return;

  const updatedRows = [];
  ids.forEach(id => {
    const eq = (s.equipments || []).find(e => e.id === id);
    if (!eq || eq.status !== 'disponivel') return;
    eq.assignedTeacherId = prof.id;
    eq.assignedTeacherName = prof.name;
    updatedRows.push({
      id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
      classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial, status: eq.status,
      note: serializeEquipNote(eq)
    });
  });

  custodySelectedEquipIds.clear();
  appendAuditLog('CUSTÓDIA_ENTREGA', `${updatedRows.length} item(ns)`, prof.name, 'Gestão → Docente', `Equipamentos: ${updatedRows.map(r => r.id).join(', ')}`);
  saveStateLocalOnly();
  if (hasSupabase() && updatedRows.length) await sbUpsert('equipments', updatedRows);

  renderCustodyTeacherPanel();
  renderInventoryAdmin();
  renderGeneralInventory();
  if (typeof renderClassroom === 'function') renderClassroom();
  notify(`${updatedRows.length} equipamento(s) vinculado(s) a ${prof.name}!`, 'success');
}

async function unassignSingleEquipFromTeacher(eqId) {
  const s = getSchool();
  const eq = (s.equipments || []).find(e => e.id === eqId);
  if (!eq) return;
  const oldName = eq.assignedTeacherName || 'Docente';
  eq.assignedTeacherId = '';
  eq.assignedTeacherName = '';
  appendAuditLog('CUSTÓDIA_DEVOLUÇÃO', eq.id, oldName, 'Docente → Estoque', 'Item devolvido ao estoque geral');
  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('equipments', [{
      id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
      classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial, status: eq.status,
      note: serializeEquipNote(eq)
    }]);
  }
  renderCustodyTeacherPanel();
  renderInventoryAdmin();
  renderGeneralInventory();
  if (typeof renderClassroom === 'function') renderClassroom();
  notify(`${eq.id} devolvido ao estoque geral.`, 'info');
}

async function unassignAllEquipsFromTeacher(teacherId) {
  const s = getSchool();
  const items = (s.equipments || []).filter(e => e.assignedTeacherId === teacherId);
  if (!items.length) return;
  const profName = items[0].assignedTeacherName || 'Docente';
  const updatedRows = [];
  items.forEach(eq => {
    eq.assignedTeacherId = '';
    eq.assignedTeacherName = '';
    updatedRows.push({
      id: eq.id, school_id: s.id, num: eq.num, brand: eq.brand, department: eq.department,
      classroom_only: !!eq.classroomOnly, patrimonio: eq.patrimonio, serial: eq.serial, status: eq.status,
      note: serializeEquipNote(eq)
    });
  });
  appendAuditLog('CUSTÓDIA_DEVOLUÇÃO_KIT', `${updatedRows.length} item(ns)`, profName, 'Docente → Estoque', `Kit devolvido: ${updatedRows.map(r => r.id).join(', ')}`);
  saveStateLocalOnly();
  if (hasSupabase() && updatedRows.length) await sbUpsert('equipments', updatedRows);
  renderCustodyTeacherPanel();
  renderInventoryAdmin();
  renderGeneralInventory();
  if (typeof renderClassroom === 'function') renderClassroom();
  notify(`Kit de ${profName} (${updatedRows.length} item(ns)) devolvido ao estoque geral!`, 'success');
}

function initDirectWithdrawalPanel() {
  const s = getSchool();
  const clsSel = document.getElementById('directClassSelect');
  const classes = s.classes || [];
  if (clsSel) {
    const prev = clsSel.value;
    clsSel.innerHTML = classes.length
      ? classes.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === prev ? 'selected' : ''}>${escapeHtml(c.name)}${c.period ? ' (' + escapeHtml(c.period) + ')' : ''}</option>`).join('')
      : '<option value="">Nenhuma turma cadastrada</option>';
    if (classes.length && !classes.some(c => c.id === clsSel.value)) clsSel.value = classes[0].id;
  }
  onDirectClassChange();
  renderDirectEquipSelect();
  renderDirectActiveLoansTable();
}

function onDirectClassChange() {
  const s = getSchool();
  const clsId = document.getElementById('directClassSelect')?.value || '';
  const stSel = document.getElementById('directStudentSelect');
  if (!stSel) return;
  const cls = (s.classes || []).find(c => c.id === clsId);
  const students = cls?.students || [];
  stSel.innerHTML = students.length
    ? '<option value="">-- Selecionar Aluno --</option>' + students.map((st, idx) => {
        const callNum = st.callNum || (idx + 1);
        return `<option value="${escapeHtml(st.ra || st.name)}" data-name="${escapeHtml(st.name)}" data-ra="${escapeHtml(st.ra || '')}" data-call="${escapeHtml(callNum)}">${escapeHtml(callNum)}. ${escapeHtml(st.name)}${st.ra ? ' (RA: ' + escapeHtml(st.ra) + ')' : ''}</option>`;
      }).join('')
    : '<option value="">Nenhum aluno nesta turma</option>';
}

function renderDirectEquipSelect(selectedEqId = '') {
  const s = getSchool();
  const eqSel = document.getElementById('directEquipSelect');
  if (!eqSel) return;
  const inUseIds = new Set((s.loans || []).filter(l => l.status === 'em_uso').map(l => l.equipId));
  let avail = (s.equipments || []).filter(e => e.classroomOnly !== false && e.status === 'disponivel' && !inUseIds.has(e.id));
  if (directEquipFilterEan) {
    avail = avail.filter(e => String(e.ean || '').trim().toLowerCase() === directEquipFilterEan.toLowerCase());
  }
  eqSel.innerHTML = avail.length
    ? '<option value="">-- Selecionar Equipamento Livre --</option>' + avail.map(e => {
        const cust = e.assignedTeacherName ? ` [Kit ${e.assignedTeacherName}]` : '';
        return `<option value="${escapeHtml(e.id)}" ${e.id === selectedEqId ? 'selected' : ''}>${escapeHtml(e.brand)} — ${escapeHtml(e.id)} (Nº ${escapeHtml(e.num)})${escapeHtml(cust)}</option>`;
      }).join('')
    : '<option value="">Sem equipamentos livres</option>';
}

function handleDirectEquipScan() {
  const inp = document.getElementById('directEqScanInput');
  const raw = typeof parseScannedCode === 'function' ? parseScannedCode(inp?.value || '') : String(inp?.value || '').trim();
  if (!raw) {
    directEquipFilterEan = '';
    renderDirectEquipSelect();
    return;
  }
  const s = getSchool();
  const inUseIds = new Set((s.loans || []).filter(l => l.status === 'em_uso').map(l => l.equipId));
  const avail = (s.equipments || []).filter(e => e.classroomOnly !== false && e.status === 'disponivel' && !inUseIds.has(e.id));

  const exact = avail.find(e =>
    String(e.id).toLowerCase() === raw.toLowerCase() ||
    (e.serial && e.serial !== '-' && String(e.serial).toLowerCase() === raw.toLowerCase())
  );
  if (exact) {
    directEquipFilterEan = '';
    renderDirectEquipSelect(exact.id);
    if (inp) inp.value = '';
    notify(`Equipamento ${exact.id} selecionado!`, 'success');
    return;
  }

  const eanMatches = avail.filter(e => e.ean && String(e.ean).trim().toLowerCase() === raw.toLowerCase());
  if (eanMatches.length) {
    directEquipFilterEan = raw;
    renderDirectEquipSelect();
    if (inp) inp.value = '';
    notify(`EAN reconhecido (${eanMatches[0].brand})! Lista filtrada — selecione o Nº exato.`, 'info');
    return;
  }

  notify(`Nenhum equipamento disponível encontrado para "${raw}".`, 'warning');
}

function registerDirectStudentWithdrawal() {
  const s = getSchool();
  const clsId = document.getElementById('directClassSelect')?.value || '';
  const stSel = document.getElementById('directStudentSelect');
  const eqId = document.getElementById('directEquipSelect')?.value || '';
  const periodVal = document.getElementById('directPeriodSelect')?.value || '1ª Aula';
  const obsVal = (document.getElementById('directObsInput')?.value || '').trim() || 'Falta do(a) Professor(a)';

  const clsObj = (s.classes || []).find(c => c.id === clsId);
  const opt = stSel?.options[stSel.selectedIndex];
  const stName = opt?.dataset?.name || '';
  const stRa = opt?.dataset?.ra || '';
  const stCall = opt?.dataset?.call || '';

  if (!clsObj || !stName) {
    notify('Selecione a turma e o aluno para registrar a retirada direta.', 'warning');
    return;
  }
  if (!eqId) {
    notify('Selecione um equipamento disponível.', 'warning');
    return;
  }

  const eq = (s.equipments || []).find(e => e.id === eqId);
  const inUse = (s.loans || []).some(l => l.equipId === eqId && l.status === 'em_uso');
  if (!eq || eq.status !== 'disponivel' || inUse) {
    notify('Este equipamento não está mais disponível.', 'error');
    return;
  }

  const stKey = String(stRa || stName).trim().toLowerCase();
  const alreadyHas = (s.loans || []).find(l =>
    l.status === 'em_uso' &&
    (String(l.studentKey || l.studentRa || l.studentName || '').trim().toLowerCase() === stKey ||
      String(l.studentName || '').trim().toLowerCase() === stName.toLowerCase())
  );
  if (alreadyHas) {
    notify(`${stName} já possui o equipamento ${alreadyHas.equipId} em uso!`, 'error');
    return;
  }

  const mgrName = appState.currentUser?.name || 'Gestão';
  const teacherLabel = `Gestão (${mgrName}) — Falta de Professor`;
  const todayIso = typeof getTodayIsoDate === 'function' ? getTodayIsoDate() : new Date().toISOString().slice(0, 10);

  eq.status = 'em_uso';
  const loan = {
    id: 'loan_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
    timestamp: new Date().toISOString(),
    date: todayIso,
    period: periodVal,
    classId: clsObj.id,
    className: `${clsObj.name}${clsObj.period ? ' (' + clsObj.period + ')' : ''}`,
    teacherName: teacherLabel,
    studentKey: String(stRa || stName),
    studentName: stName,
    studentRa: stRa,
    callNum: stCall,
    equipId: eq.id,
    equipNum: eq.num,
    equipBrand: eq.brand,
    status: 'em_uso',
    returnedAt: null,
    incidentNote: obsVal
  };

  s.loans.unshift(loan);
  appendAuditLog('RETIRADA_DIRETA_GESTÃO', eq.id, stName, `${loan.className} • ${periodVal}`, `${teacherLabel} | ${obsVal}`);
  saveStateLocalOnly();
  if (typeof syncLoanAndEquipToSb === 'function') syncLoanAndEquipToSb(s, loan, eq);

  directEquipFilterEan = '';
  renderCustodyTeacherPanel();
  renderDirectEquipSelect();
  renderDirectActiveLoansTable();
  if (typeof renderLivePosse === 'function') renderLivePosse();
  notify(`Retirada direta registrada: ${eq.id} para ${stName}!`, 'success');
}

function renderDirectActiveLoansTable() {
  const tbody = document.getElementById('directActiveLoansTbody');
  if (!tbody) return;
  const s = getSchool();
  const active = (s.loans || []).filter(l => l.status === 'em_uso');
  tbody.innerHTML = active.map(l => `
    <tr>
      <td>${escapeHtml(l.date || '-')}<br/><small>${escapeHtml(l.period || '-')}</small></td>
      <td>${escapeHtml(l.className || '-')}</td>
      <td><strong>${escapeHtml(l.studentName || '-')}</strong>${l.studentRa ? '<br/><small>RA: ' + escapeHtml(l.studentRa) + '</small>' : ''}</td>
      <td><strong>${escapeHtml(l.equipId)}</strong><br/><small>Nº ${escapeHtml(l.equipNum || '-')} • ${escapeHtml(l.equipBrand || '-')}</small></td>
      <td>${escapeHtml(l.teacherName || '-')}</td>
      <td>${escapeHtml(l.incidentNote || '-')}</td>
      <td><button type="button" class="btn btn-success btn-sm" onclick="returnDirectLoan('${escapeHtml(l.id)}')">✔ Devolver</button></td>
    </tr>`).join('') || '<tr><td colspan="7" style="text-align:center; color:var(--muted);">Nenhum equipamento em posse de alunos no momento.</td></tr>';
}

function returnDirectLoan(loanId) {
  if (typeof returnLoanById === 'function') returnLoanById(loanId);
  renderCustodyTeacherPanel();
  renderDirectEquipSelect();
  renderDirectActiveLoansTable();
  if (typeof renderLivePosse === 'function') renderLivePosse();
}

function downloadStudentsTemplateCSV() {
  const csv = 'Numero;Nome;RA;DG;UF\n1;ALUNO EXEMPLO UM;100200300;4;SP\n2;ALUNA EXEMPLO DOIS;100200301;5;SP\n';
  triggerDownload(csv, 'modelo_alunos_sed.csv', 'text/csv;charset=utf-8;');
}

function parseStudentsLines(lines, className, period) {
  const rows = parseCsvRows(lines);
  if (!rows.length) {
    notify('Nenhum dado encontrado na planilha.', 'warning');
    return;
  }

  let headerIdx = -1;
  let colNum = -1;
  let colName = -1;
  let colRa = -1;
  let colDg = -1;
  let colUf = -1;
  let colStatus = -1;

  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const norm = rows[i].map(normalizeHeader);
    const cName = findColumnIndex(norm, [/^nome/, /nome.*aluno/, /estudante/, /^aluno$/]);
    const cRa = findColumnIndex(norm, [/^ra$/, /registro.*aluno/, /^n[ºo°.]?\s*ra$/, /^ra\b/]);
    const cNum = findColumnIndex(norm, [/^n[ºo°.]?$/, /^n[ºo°.]?\s*(de\s*)?chamada/, /chamada/, /^num/]);
    const cDg = findColumnIndex(norm, [/^dg$/, /digito/, /^dig/]);
    const cUf = findColumnIndex(norm, [/^uf$/, /uf\s*ra/, /estado/]);
    const cStatus = findColumnIndex(norm, [/situacao/, /status/]);

    if (cName >= 0 && (cRa >= 0 || cNum >= 0 || cDg >= 0 || norm.length >= 2)) {
      headerIdx = i;
      colName = cName;
      colRa = cRa;
      colNum = cNum;
      colDg = cDg;
      colUf = cUf;
      colStatus = cStatus;
      break;
    }
  }

  const dataRows = headerIdx >= 0 ? rows.slice(headerIdx + 1) : rows;
  const students = [];

  dataRows.forEach((parts, idx) => {
    if (!parts || !parts.some(p => p)) return;

    let callNum = students.length + 1;
    let name = '';
    let ra = '';
    let dg = '';
    let uf = 'SP';

    if (headerIdx >= 0) {
      if (colStatus >= 0) {
        const st = normalizeHeader(parts[colStatus]);
        if (st && /(transf|remanej|desist|abandon|baixa|falec|nao\s*comp|excluid)/.test(st)) {
          return;
        }
      }
      name = colName >= 0 ? cleanCsvCell(parts[colName]) : '';
      ra = colRa >= 0 ? cleanCsvCell(parts[colRa]) : '';
      dg = colDg >= 0 ? cleanCsvCell(parts[colDg]) : '';
      uf = (colUf >= 0 ? cleanCsvCell(parts[colUf]) : '') || 'SP';
      if (colNum >= 0) {
        const parsedNum = parseInt(cleanCsvCell(parts[colNum]), 10);
        if (!Number.isNaN(parsedNum)) callNum = parsedNum;
      }
    } else {
      const col0 = cleanCsvCell(parts[0]);
      if (/^\d+$/.test(col0) && parts.length >= 2) {
        callNum = parseInt(col0, 10) || (idx + 1);
        name = cleanCsvCell(parts[1]);
        ra = cleanCsvCell(parts[2]);
        dg = cleanCsvCell(parts[3]);
        uf = cleanCsvCell(parts[4]) || 'SP';
      } else {
        name = col0;
        ra = cleanCsvCell(parts[1]);
        dg = cleanCsvCell(parts[2]);
        uf = cleanCsvCell(parts[3]) || 'SP';
      }
    }

    const normName = normalizeHeader(name);
    if (!normName || /^(nome|nome do aluno|aluno|alunos|estudante|total)$/.test(normName)) return;
    if (/^\d{2}\/\d{2}\/\d{4}/.test(ra)) return;

    students.push({ callNum, name: name.toUpperCase(), ra, dg, uf });
  });

  const s = getSchool();
  if (!s.classes) s.classes = [];
  const existingIdx = s.classes.findIndex(c => String(c.name || '').toLowerCase() === String(className).toLowerCase() && String(c.period || '').toLowerCase() === String(period || '').toLowerCase());
  const clsObj = {
    id: existingIdx >= 0 ? s.classes[existingIdx].id : ('cls_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
    name: className,
    period: period || 'Manhã',
    students
  };
  if (existingIdx >= 0) s.classes[existingIdx] = clsObj;
  else s.classes.push(clsObj);

  saveStateLocalOnly();
  if (hasSupabase()) {
    sbUpsert('classes', [{
      id: clsObj.id,
      school_id: s.id,
      name: clsObj.name,
      period: clsObj.period,
      students: clsObj.students
    }]);
  }
  renderAdminClassesList();
  renderNewUserClassCheckboxes();
  renderTeacherAssociationPanel();
  if (typeof initClassroomTab === 'function') initClassroomTab();
  notify(`Turma "${className}" (${clsObj.period}) salva com ${students.length} aluno(s)!`, students.length ? 'success' : 'warning');
}

function handleStudentsCsvUpload(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const explicitName = (document.getElementById('csvDefaultClassName')?.value || '').trim();
  const explicitPeriod = (document.getElementById('csvDefaultClassPeriod')?.value || '').trim();
  const fallbackName = explicitName || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Turma Importada';

  const r = new FileReader();
  r.onload = e => {
    const lines = String(e.target.result || '').split(/\r?\n/);
    parseStudentsLines(lines, fallbackName, explicitPeriod || 'Manhã');
  };
  r.readAsText(f, 'UTF-8');
  ev.target.value = '';
}

async function importStudentsFromGoogleUrl() {
  const url = (document.getElementById('googleSheetStudentsUrl')?.value || '').trim();
  if (!url) {
    notify('Informe a URL CSV da planilha de alunos.', 'warning');
    return;
  }
  const clsName = (document.getElementById('csvDefaultClassName')?.value || '').trim() || 'Turma Planilha';
  const period = (document.getElementById('csvDefaultClassPeriod')?.value || '').trim() || 'Manhã';
  try {
    const resp = await fetch(url);
    const txt = await resp.text();
    parseStudentsLines(txt.split(/\r?\n/), clsName, period);
  } catch (e) {
    notify('Falha ao importar planilha do Google.', 'error');
  }
}

function importClassStudents() {
  const name = (document.getElementById('newClassName')?.value || '').trim();
  const period = document.getElementById('newClassPeriod')?.value || 'Manhã';
  const rawList = document.getElementById('bulkStudentsText')?.value || '';
  if (!name) {
    notify('Informe o nome da turma.', 'warning');
    return;
  }
  parseStudentsLines(rawList.split(/\r?\n/), name, period);
  if (document.getElementById('newClassName')) document.getElementById('newClassName').value = '';
  if (document.getElementById('bulkStudentsText')) document.getElementById('bulkStudentsText').value = '';
}

function renderAdminClassesList() {
  const box = document.getElementById('adminClassesList');
  if (!box) return;
  const s = getSchool();
  const classes = s.classes || [];
  const professors = (s.users || []).filter(u => String(u.role || '').toLowerCase() === 'professor');
  if (!classes.length) {
    box.innerHTML = '<p style="color:var(--muted); font-size:0.85rem;">Nenhuma turma cadastrada.</p>';
    return;
  }
  box.innerHTML = classes.map(c => {
    const linkedProfs = professors
      .filter(p => Array.isArray(p.allowedClassIds) && p.allowedClassIds.includes(c.id))
      .map(p => `${escapeHtml(p.name)}${p.subject ? ' (' + escapeHtml(p.subject) + ')' : ''}`);
    const profsLine = linkedProfs.length
      ? `<div style="font-size:0.75rem; color:#0f3d68; margin-top:3px;">👨‍🏫 Professores(as) (${linkedProfs.length}): ${linkedProfs.join(' • ')}</div>`
      : `<div style="font-size:0.75rem; color:var(--muted); margin-top:3px;">👨‍🏫 Nenhum(a) professor(a) vinculado(a) ainda</div>`;
    return `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; padding:9px 11px; border:1px solid #e2e8f0; border-radius:8px; margin-bottom:8px; background:#f8fafc;">
        <div>
          <strong>${escapeHtml(c.name)}</strong> <span class="badge b-gray">${escapeHtml(c.period || 'Manhã')}</span>
          <div style="font-size:0.78rem; color:var(--muted);">${(c.students || []).length} aluno(s)</div>
          ${profsLine}
        </div>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteClassById('${escapeHtml(c.id)}')">🗑️</button>
      </div>`;
  }).join('');
}

async function deleteClassById(classId) {
  const s = getSchool();
  if (!confirm('Deseja excluir esta turma?')) return;
  s.classes = (s.classes || []).filter(c => c.id !== classId);
  (s.users || []).forEach(u => {
    if (Array.isArray(u.allowedClassIds)) {
      u.allowedClassIds = u.allowedClassIds.filter(id => id !== classId);
    }
  });
  saveStateLocalOnly();
  if (hasSupabase()) {
    try { await sbRequest('classes', 'DELETE', null, `id=eq.${encodeURIComponent(classId)}`); } catch (e) {}
  }
  renderAdminClassesList();
  renderNewUserClassCheckboxes();
  renderTeacherAssociationPanel();
  renderUsersAdmin();
  if (typeof initClassroomTab === 'function') initClassroomTab();
  notify('Turma removida.', 'info');
}

function populateSyncFields() {
  const urlInp = document.getElementById('sbUrlInput');
  const keyInp = document.getElementById('sbKeyInput');
  const badge = document.getElementById('editLockStatusBadge');
  if (urlInp && appState.supabaseUrl) urlInp.value = appState.supabaseUrl;
  if (keyInp && appState.supabaseKey) keyInp.value = appState.supabaseKey;
  if (badge) {
    if (appState.editLockPassword) {
      badge.className = 'badge b-green';
      badge.textContent = 'Proteção Ativa';
    } else {
      badge.className = 'badge b-gray';
      badge.textContent = 'Sem senha definida';
    }
  }
}

function saveSupabaseConfig() {
  const url = (document.getElementById('sbUrlInput')?.value || '').trim();
  const key = (document.getElementById('sbKeyInput')?.value || '').trim();
  appState.supabaseUrl = url;
  appState.supabaseKey = key;
  saveStateLocalOnly();
  notify('Configuração do Supabase salva!', 'success');
  if (hasSupabase()) syncFromSupabase(false);
}

function saveEditLockPassword() {
  const pwd = (document.getElementById('editLockPwdInput')?.value || '').trim();
  if (!pwd) {
    notify('Digite uma senha de alteração.', 'warning');
    return;
  }
  appState.editLockPassword = pwd;
  saveStateLocalOnly();
  populateSyncFields();
  notify('Senha de permissão de alteração salva!', 'success');
}

function exportBackupJSON() {
  const s = getSchool();
  const payload = JSON.stringify(s, null, 2);
  triggerDownload(payload, `backup_${s.cie || 'sige'}_${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
}

function importBackupJSON(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || !parsed.id) throw new Error('JSON inválido');
      const idx = (appState.schools || []).findIndex(x => x.id === parsed.id);
      if (idx >= 0) appState.schools[idx] = parsed;
      else appState.schools.push(parsed);
      appState.activeSchoolId = parsed.id;
      saveStateLocalOnly();
      renderAdminAll();
      applySchoolBranding();
      notify('Backup restaurado com sucesso!', 'success');
    } catch (err) {
      notify('Arquivo de backup JSON inválido.', 'error');
    }
  };
  r.readAsText(f, 'UTF-8');
  ev.target.value = '';
}

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
