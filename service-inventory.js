let monthlyPage = 1;
const MONTHLY_GROUPS_PER_PAGE = 25;

function renderGeneralInventory() {
  const school = getSchool();
  const activeLoans = getGlobalActiveLoans(school);
  const activeMap = new Map(activeLoans.map(l => [l.eqCode, l]));
  const activeSet = new Set(activeMap.keys());
  const stFilter = document.getElementById('invStatusFilter').value;
  const usgFilter = document.getElementById('invUsageFilter').value;
  const brSel = document.getElementById('invBrandFilter');
  const curBrand = brSel.value || 'ALL';
  brSel.innerHTML = `<option value="ALL">Todas as Marcas / Equipamentos</option>` + getUniqueBrands(school, false).map(b => `<option value="${b}">${b}</option>`).join('');
  brSel.value = curBrand;
  const q = document.getElementById('invGeneralSearch').value.trim().toLowerCase();

  const counts = { disponivel: 0, em_uso: 0, manutencao: 0, danificado: 0, desaparecido: 0 };
  school.equipments.forEach(eq => {
    const eff = getEffectiveEquipStatus(eq, activeSet);
    if (counts[eff] !== undefined) counts[eff]++;
  });
  document.getElementById('cntInvAvail').textContent = counts.disponivel;
  document.getElementById('cntInvInUse').textContent = counts.em_uso;
  document.getElementById('cntInvMaint').textContent = counts.manutencao;
  document.getElementById('cntInvDamaged').textContent = counts.danificado;
  document.getElementById('cntInvMissing').textContent = counts.desaparecido;

  const list = school.equipments.filter(eq => {
    const eff = getEffectiveEquipStatus(eq, activeSet);
    if (stFilter !== 'ALL' && eff !== stFilter) return false;
    if (usgFilter === 'CLASSROOM' && eq.classroomUse === false) return false;
    if (usgFilter === 'FIXED' && eq.classroomUse !== false) return false;
    if (curBrand !== 'ALL' && eq.brand !== curBrand) return false;
    return !q || `${eq.id} ${eq.brand} ${eq.patrimonio} ${eq.serial} ${eq.department || ''}`.toLowerCase().includes(q);
  });

  document.getElementById('invGeneralTbody').innerHTML = list.map(eq => {
    const eff = getEffectiveEquipStatus(eq, activeSet);
    const meta = STATUS_META[eff];
    const activeLoan = activeMap.get(eq.id);
    const info = activeLoan ? `Com ${activeLoan.studentName} (${activeLoan.teacherName} - ${activeLoan.className})` : (eq.statusNote || '-');
    return `
      <tr>
        <td><strong>${eq.id}</strong></td><td>Nº ${String(eq.num).padStart(2, '0')}</td><td>${eq.brand}</td>
        <td><span class="badge b-gray">${eq.department || 'ACESSA'}</span></td>
        <td>Pat: ${eq.patrimonio}<br/><small style="color:var(--muted);">Série: ${eq.serial}</small></td>
        <td><span class="badge ${meta.badge}">${meta.label}</span></td><td style="font-size:0.82rem;">${info}</td>
        <td class="no-print">
          <select style="padding:4px; font-size:0.78rem; width:145px;" onchange="changeEquipStatusDirect('${eq.id}', this.value)" ${activeLoan ? 'disabled' : ''}>
            <option value="disponivel" ${eq.status === 'disponivel' ? 'selected' : ''}>Disponível</option>
            <option value="manutencao" ${eq.status === 'manutencao' ? 'selected' : ''}>Manutenção</option>
            <option value="danificado" ${eq.status === 'danificado' ? 'selected' : ''}>Danificado</option>
            <option value="desaparecido" ${eq.status === 'desaparecido' ? 'selected' : ''}>Desaparecido</option>
          </select>
        </td>
      </tr>`;
  }).join('');
}

async function changeEquipStatusDirect(eqCode, newStatus) {
  const s = getSchool();
  const eq = s.equipments.find(e => e.id === eqCode);
  if (!eq) return;
  let note = '';
  if (newStatus !== 'disponivel') {
    note = prompt(`Observação para marcar ${eq.id} como ${STATUS_META[newStatus].label}:`, eq.statusNote || '');
    if (note === null) { renderGeneralInventory(); return; }
  }
  eq.status = newStatus;
  eq.statusNote = note;
  eq.statusUpdatedAt = new Date().toLocaleString('pt-BR');
  addAuditLog(`INVENTARIO_${newStatus.toUpperCase()}`, eq.id, '-', 'Inventário Geral', note || 'Liberado para uso');
  saveStateLocalOnly();
  renderGeneralInventory();
  await sbUpsert('equipments', [{
    id: `${s.id}_${eq.id}`, school_id: s.id, code: eq.id, num: eq.num, category: eq.category,
    brand: eq.brand, patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department,
    classroom_use: eq.classroomUse !== false, status: eq.status, status_note: eq.statusNote, status_updated_at: eq.statusUpdatedAt
  }]);
}

function exportInventoryCSV() {
  const s = getSchool();
  const activeSet = new Set(getGlobalActiveLoans(s).map(l => l.eqCode));
  const rows = s.equipments.map(eq => [eq.id, eq.num, eq.category, eq.brand, eq.department || 'ACESSA', eq.classroomUse !== false ? 'Sim' : 'Não', eq.patrimonio, eq.serial, STATUS_META[getEffectiveEquipStatus(eq, activeSet)].label, eq.statusNote || '']);
  downloadCSV('inventario_geral_seduc.csv', ['Codigo', 'Numero', 'Categoria', 'Marca_Modelo', 'Departamento', 'Uso_Sala', 'Patrimonio', 'Serie', 'Situacao', 'Observacao'], rows);
}

function onMonthPickerChange() {
  monthlyPage = 1;
  renderReports();
}

function getFilteredMonthlyLoans() {
  const s = getSchool();
  const monthPrefix = document.getElementById('repMonthPicker').value || new Date().toISOString().slice(0, 7);
  const clsF = document.getElementById('repClassFilter').value;
  const tchF = document.getElementById('repTeacherFilter').value;
  const brdF = document.getElementById('repBrandFilter').value;

  return s.loans.filter(l =>
    (l.date || '').startsWith(monthPrefix) &&
    (clsF === 'ALL' || l.classId === clsF) &&
    (tchF === 'ALL' || l.teacherId === tchF) &&
    (brdF === 'ALL' || l.brand === brdF)
  );
}

function renderReports() {
  const s = getSchool();
  document.getElementById('retentionStatsBadge').textContent = `${s.loans.length} movimentações / ${s.logs.length} logs (12m)`;

  const cSel = document.getElementById('repClassFilter'), curC = cSel.value || 'ALL';
  cSel.innerHTML = `<option value="ALL">Todas as Turmas</option>` + s.classes.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  cSel.value = curC;

  const tSel = document.getElementById('repTeacherFilter'), curT = tSel.value || 'ALL';
  tSel.innerHTML = `<option value="ALL">Todos os Professores</option>` + s.users.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
  tSel.value = curT;

  const bSel = document.getElementById('repBrandFilter'), curB = bSel.value || 'ALL';
  bSel.innerHTML = `<option value="ALL">Todas as Marcas</option>` + getUniqueBrands(s, false).map(b => `<option value="${b}">${b}</option>`).join('');
  bSel.value = curB;

  const loans = getFilteredMonthlyLoans();
  const monthVal = document.getElementById('repMonthPicker').value || new Date().toISOString().slice(0, 7);
  const [yr, mo] = monthVal.split('-');

  document.getElementById('repTotalLoans').textContent = loans.length;
  const okCount = loans.filter(l => l.status === 'devolvido').length;
  document.getElementById('repOkRate').textContent = loans.length ? Math.round((okCount / loans.length) * 100) + '%' : '100%';

  const byBrand = {}, byTeacher = {}, sessionKeys = new Set();
  loans.forEach(l => {
    byBrand[l.brand] = (byBrand[l.brand] || 0) + 1;
    byTeacher[l.teacherName] = (byTeacher[l.teacherName] || 0) + 1;
    sessionKeys.add(`${l.date}|${l.classId}|${l.period}|${l.teacherId}`);
  });
  document.getElementById('repTotalSessions').textContent = sessionKeys.size;
  const topBrand = Object.entries(byBrand).sort((a, b) => b[1] - a[1])[0];
  document.getElementById('repTopBrand').textContent = topBrand ? `${topBrand[0]} (${topBrand[1]}x)` : '-';

  renderBarChart('chartBrands', byBrand, loans.length);
  renderBarChart('chartTeachers', byTeacher, loans.length);

  document.getElementById('monthlyPdfSchoolTitle').textContent = `${s.name} • CIE: ${s.cie} • Diretoria: ${s.de}`;
  document.getElementById('monthlyPdfSubtitle').textContent = `Backup Mensal de Utilização • Competência: ${mo}/${yr} • Total: ${loans.length} retirada(s) em ${sessionKeys.size} aula(s)`;

  const groupsMap = new Map();
  loans.slice().sort((a, b) => `${a.date}_${a.className}_${a.period}`.localeCompare(`${b.date}_${b.className}_${b.period}`)).forEach(l => {
    const key = `${l.date}|${l.className}|${l.period}|${l.teacherName}`;
    if (!groupsMap.has(key)) {
      groupsMap.set(key, { date: l.date, className: l.className, period: l.period, teacherName: l.teacherName, items: [] });
    }
    groupsMap.get(key).items.push(l);
  });

  const allGroups = Array.from(groupsMap.values());
  const totalPages = Math.max(1, Math.ceil(allGroups.length / MONTHLY_GROUPS_PER_PAGE));
  if (monthlyPage > totalPages) monthlyPage = totalPages;

  const isPrintAll = document.body.classList.contains('print-monthly-pdf');
  const visibleGroups = isPrintAll ? allGroups : allGroups.slice((monthlyPage - 1) * MONTHLY_GROUPS_PER_PAGE, monthlyPage * MONTHLY_GROUPS_PER_PAGE);

  const container = document.getElementById('monthlyGroupedContainer');
  if (!visibleGroups.length) {
    container.innerHTML = `<p style="color:var(--muted); text-align:center; padding:16px;">Nenhuma movimentação registrada na competência ${mo}/${yr}.</p>`;
  } else {
    container.innerHTML = visibleGroups.map(g => {
      const dateBr = (g.date || '').split('-').reverse().join('/');
      return `
        <div class="monthly-group-block">
          <div class="monthly-group-head">
            <span>📅 Data: ${dateBr} • 🎓 Turma: ${g.className} • 🕒 ${g.period}</span>
            <span>👨‍🏫 Professor: ${g.teacherName} (${g.items.length} aparelho(s))</span>
          </div>
          <div class="table-wrap">
            <table class="monthly-group-table">
              <thead><tr><th>Aluno</th><th>RA</th><th>Equipamento / Marca</th><th>Nº</th><th>Código</th><th>Situação Final</th><th>Observação</th></tr></thead>
              <tbody>
                ${g.items.map(item => `
                  <tr>
                    <td><strong>${item.studentName}</strong></td>
                    <td>${item.studentRa}</td>
                    <td>${item.brand}</td>
                    <td>Nº ${String(item.eqNum).padStart(2, '0')}</td>
                    <td>${item.eqCode}</td>
                    <td><span class="badge ${STATUS_META[item.status]?.badge || 'b-gray'}">${STATUS_META[item.status]?.label || item.status}</span></td>
                    <td>${item.obs || '-'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }).join('');
  }

  document.getElementById('monthlyPaginationBar').innerHTML = allGroups.length > MONTHLY_GROUPS_PER_PAGE
    ? `<span style="font-size:0.82rem; color:var(--muted);">Página <b>${monthlyPage}</b> de <b>${totalPages}</b> (${allGroups.length} aulas no mês)</span>
       <div style="display:flex; gap:6px;">
         <button type="button" class="btn btn-outline btn-sm" ${monthlyPage <= 1 ? 'disabled' : ''} onclick="monthlyPage--; renderReports();">◀ Anterior</button>
         <button type="button" class="btn btn-outline btn-sm" ${monthlyPage >= totalPages ? 'disabled' : ''} onclick="monthlyPage++; renderReports();">Próxima ▶</button>
       </div>`
    : `<span style="font-size:0.82rem; color:var(--muted);">Exibindo todas as ${allGroups.length} aula(s) da competência ${mo}/${yr}.</span>`;
}

function generateMonthlyPdfBackup() {
  document.body.classList.add('print-monthly-pdf');
  renderReports();
  setTimeout(() => {
    window.print();
    document.body.classList.remove('print-monthly-pdf');
    renderReports();
  }, 150);
}

function exportMonthlyCSV() {
  const monthVal = document.getElementById('repMonthPicker').value || new Date().toISOString().slice(0, 7);
  const rows = getFilteredMonthlyLoans().map(l => [l.date, l.className, l.period, l.teacherName, l.studentName, l.studentRa, l.brand, l.eqNum, l.eqCode, STATUS_META[l.status]?.label || l.status, l.obs || '']);
  downloadCSV(`backup_mensal_${monthVal}.csv`, ['Data', 'Turma', 'Aula', 'Professor', 'Aluno', 'RA', 'Equipamento', 'Numero', 'Codigo', 'Status', 'Observacao'], rows);
}

function renderBarChart(id, data, total) {
  const el = document.getElementById(id), entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  el.innerHTML = entries.length
    ? entries.map(([k, v]) => `<div class="bar-row"><div class="bar-head"><span>${k}</span><span>${v}</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((v / (total || 1)) * 100)}%"></div></div></div>`).join('')
    : '<p style="color:var(--muted); font-size:0.84rem;">Sem registros no mês selecionado.</p>';
}

function renderLogs() {
  const s = getSchool(), q = document.getElementById('logSearchInput').value.trim().toLowerCase();
  const list = s.logs.filter(l => !q || `${l.action} ${l.eqCode} ${l.studentInfo} ${l.actorName} ${l.details}`.toLowerCase().includes(q));
  document.getElementById('logsTbody').innerHTML = list.map(l => `<tr><td>${l.timestamp}</td><td><span class="badge b-gray">${l.action}</span></td><td><strong>${l.eqCode}</strong></td><td>${l.studentInfo}</td><td>${l.classPeriod}</td><td>${l.actorName}</td><td>${l.details}</td></tr>`).join('');
}

function exportLogsCSV() {
  downloadCSV('log_auditoria_12m.csv', ['Data_Hora', 'Acao', 'Equipamento', 'Aluno', 'Turma_Aula', 'Responsavel', 'Detalhes'], getSchool().logs.map(l => [l.timestamp, l.action, l.eqCode, l.studentInfo, l.classPeriod, l.actorName, l.details]));
}

function showAdminSub(sub) {
  ['Users', 'Equipments', 'Classes', 'Sync'].forEach(x => document.getElementById('adminSub' + x).classList.toggle('hidden', x.toLowerCase() !== sub));
  if (sub === 'users') renderUsersAdmin();
  if (sub === 'equipments') renderInventoryAdmin();
  if (sub === 'classes') renderClassesAdmin();
  if (sub === 'sync') {
    document.getElementById('sbUrlInput').value = state.sbUrl || '';
    document.getElementById('sbKeyInput').value = state.sbKey || '';
  }
}

function renderAdminAll() {
  renderUsersAdmin();
  renderInventoryAdmin();
  renderClassesAdmin();
  document.getElementById('sbUrlInput').value = state.sbUrl || '';
  document.getElementById('sbKeyInput').value = state.sbKey || '';
}

function toggleNewUserClassPicker() {
  const role = document.getElementById('usrRole').value;
  document.getElementById('newUserClassesWrap').classList.toggle('hidden', role !== 'professor');
}

function renderUsersAdmin() {
  const s = getSchool();
  const pwdField = document.getElementById('usrTempPwd');
  if (pwdField && !pwdField.value) pwdField.value = generateRandomPassword(10);

  const box = document.getElementById('newUserClassesCheckboxes');
  if (box) {
    box.innerHTML = s.classes.length
      ? s.classes.map(c => `<label class="class-chip"><input type="checkbox" class="new-usr-cls-chk" value="${c.id}" /> ${c.name}</label>`).join('')
      : `<span style="font-size:0.8rem; color:var(--muted);">Cadastre as turmas na aba "Turmas & Alunos" para vincular aqui.</span>`;
  }
  toggleNewUserClassPicker();

  const roleNames = { proati: 'PROATI (Admin)', gestao: 'Gestão Escolar', administrativo: 'Administrativo', professor: 'Professor' };
  document.getElementById('usersTbody').innerHTML = s.users.map(u => {
    const isSelf = state.currentUser && u.id === state.currentUser.id;
    let classesHtml = '';
    if (u.role === 'professor') {
      const assigned = Array.isArray(u.allowedClassIds) ? u.allowedClassIds : [];
      classesHtml = `
        <div class="class-chip-box" style="margin-top:5px;">
          ${s.classes.map(c => `
            <label class="class-chip" style="padding:2px 7px; font-size:0.74rem;">
              <input type="checkbox" ${assigned.includes(c.id) ? 'checked' : ''} onchange="toggleUserClassAssignment('${u.id}', '${c.id}', this.checked)" />
              ${c.name}
            </label>
          `).join('')}
        </div>
        ${assigned.length === 0 ? `<small style="color:var(--warning); display:block; margin-top:3px;">⚠️ Nenhuma turma marcada (exibindo todas até selecionar).</small>` : ''}
      `;
    }

    return `
      <tr>
        <td><strong>${u.name}</strong>${classesHtml}</td>
        <td>${u.email}</td>
        <td>${roleNames[u.role] || u.role}</td>
        <td>${u.active ? '<span class="badge b-green">🟢 Ativo</span>' : '<span class="badge b-red">🔒 Bloqueado (Férias/Licença)</span>'}</td>
        <td>${u.mustChangePwd ? '<span class="badge b-amber">Trocar no 1º Acesso</span>' : '<span class="badge b-gray">Senha Definida</span>'}</td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-warning btn-sm" title="Gerar nova senha aleatória" onclick="resetUserPassword('${u.id}')">🔑 Resetar Senha</button>
          <button type="button" class="btn ${u.active ? 'btn-dark' : 'btn-success'} btn-sm" ${isSelf ? 'disabled' : ''} onclick="toggleUserActive('${u.id}')">
            ${u.active ? '🚫 Bloquear' : '✅ Reativar'}
          </button>
          <button type="button" class="btn btn-danger btn-sm" ${isSelf ? 'disabled' : ''} onclick="deleteUser('${u.id}')">🗑️</button>
        </td>
      </tr>`;
  }).join('');
}

async function toggleUserClassAssignment(userId, classId, isChecked) {
  const s = getSchool();
  const u = s.users.find(x => x.id === userId);
  if (!u) return;
  if (!Array.isArray(u.allowedClassIds)) u.allowedClassIds = [];
  if (isChecked && !u.allowedClassIds.includes(classId)) u.allowedClassIds.push(classId);
  if (!isChecked) u.allowedClassIds = u.allowedClassIds.filter(id => id !== classId);

  saveStateLocalOnly();
  populateClassSelect();
  populateTeacherSelectForClass();
  await sbUpsert('users', [{
    id: u.id, school_id: s.id, name: u.name, email: u.email,
    role: encodeUserRoleForDb(u), password: encodeUserPasswordForDb(u),
    active: u.active, must_change_pwd: u.mustChangePwd
  }]);
  notify(`Turmas de ${u.name} atualizadas!`, 'success');
}

async function addUser() {
  const name = document.getElementById('usrName').value.trim();
  const email = document.getElementById('usrEmail').value.trim().toLowerCase();
  const role = document.getElementById('usrRole').value;
  const tempPwd = document.getElementById('usrTempPwd').value.trim() || generateRandomPassword(10);

  if (!name || !isValidSeducDomain(email)) { notify('Informe nome e e-mail institucional SEDUC.', 'warning'); return; }
  if (role === 'professor' && !email.endsWith(DOMAIN_PROF)) { notify('Professor deve usar @prof.educacao.sp.gov.br.', 'error'); return; }
  const s = getSchool();
  if (s.users.some(u => u.email.toLowerCase() === email)) { notify('Este e-mail já está cadastrado.', 'warning'); return; }

  const selectedClassIds = role === 'professor'
    ? Array.from(document.querySelectorAll('.new-usr-cls-chk:checked')).map(el => el.value)
    : [];

  const newUser = {
    id: 'u-' + Date.now(), name, email, role,
    allowedClassIds: selectedClassIds, password: tempPwd, passwordHistory: [], active: true, mustChangePwd: true
  };
  s.users.push(newUser);
  addAuditLog('CADASTRO_USUARIO', '-', name, '-', `Perfil: ${role}`);
  saveStateLocalOnly();
  document.getElementById('usrName').value = '';
  document.getElementById('usrEmail').value = '';
  document.getElementById('usrTempPwd').value = generateRandomPassword(10);
  renderUsersAdmin();

  await sbUpsert('users', [{
    id: newUser.id, school_id: s.id, name, email,
    role: encodeUserRoleForDb(newUser), password: encodeUserPasswordForDb(newUser),
    active: true, must_change_pwd: true
  }]);
  prompt(`Usuário cadastrado! Copie a senha temporária de ${email} (troca obrigatória no 1º acesso):`, tempPwd);
  notify(`Usuário cadastrado! Senha gerada: ${tempPwd}`, 'success');
}

async function resetUserPassword(uid) {
  const s = getSchool();
  const u = s.users.find(x => x.id === uid);
  if (!u) return;
  if (!confirm(`Gerar nova senha aleatória temporária para ${u.name} (${u.email})?`)) return;

  const recent = getRecentPasswordsList(u);
  let newTempPwd = generateRandomPassword(10);
  while (recent.includes(newTempPwd)) {
    newTempPwd = generateRandomPassword(10);
  }

  const prevHistory = Array.isArray(u.passwordHistory) ? u.passwordHistory : [];
  u.passwordHistory = [u.password, ...prevHistory].filter(p => p && p !== newTempPwd).slice(0, 2);
  u.password = newTempPwd;
  u.mustChangePwd = true;
  addAuditLog('RESET_SENHA', '-', u.name, '-', `Senha redefinida por ${state.currentUser.name}`);
  saveStateLocalOnly();
  renderUsersAdmin();

  await sbUpsert('users', [{
    id: u.id, school_id: s.id, name: u.name, email: u.email,
    role: encodeUserRoleForDb(u), password: encodeUserPasswordForDb(u),
    active: u.active, must_change_pwd: true
  }]);
  prompt(`Nova senha aleatória de ${u.email} (troca obrigatória no próximo acesso):`, newTempPwd);
  notify(`Senha redefinida: ${newTempPwd}`, 'success');
}

async function toggleUserActive(uid) {
  const s = getSchool();
  const u = s.users.find(x => x.id === uid);
  if (!u) return;
  const actionLabel = u.active ? 'bloquear (Férias / Licença / Afastamento)' : 'reativar';
  if (!confirm(`Deseja ${actionLabel} o acesso de ${u.name}?`)) return;

  u.active = !u.active;
  addAuditLog(u.active ? 'USUARIO_REATIVADO' : 'USUARIO_BLOQUEADO', '-', u.name, '-', u.email);
  saveStateLocalOnly();
  renderUsersAdmin();
  await sbUpsert('users', [{
    id: u.id, school_id: s.id, name: u.name, email: u.email,
    role: encodeUserRoleForDb(u), password: encodeUserPasswordForDb(u),
    active: u.active, must_change_pwd: u.mustChangePwd
  }]);
  notify(u.active ? 'Acesso reativado!' : 'Acesso bloqueado com sucesso!', 'success');
}

async function deleteUser(uid) {
  const s = getSchool();
  const u = s.users.find(x => x.id === uid);
  if (!u) return;
  if (!confirm(`Excluir permanentemente ${u.name} (${u.email})?`)) return;
  s.users = s.users.filter(x => x.id !== uid);
  addAuditLog('USUARIO_EXCLUIDO', '-', u.name, '-', u.email);
  saveStateLocalOnly();
  renderUsersAdmin();
  await sbDelete('users', `id=eq.${encodeURIComponent(uid)}`);
}

function downloadUsersTemplateCSV() {
  downloadCSV('modelo_usuarios_seduc.csv', ['Nome_Completo', 'Email_SEDUC', 'Funcao'], [['Prof. Ana Beatriz', 'ana.beatriz@prof.educacao.sp.gov.br', 'professor'], ['Secretaria Joao', 'joao.secretaria@educacao.sp.gov.br', 'administrativo']]);
}

function handleUsersCsvUpload(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = e => processImportedUsers(e.target.result); r.readAsText(f, 'UTF-8');
}

async function importUsersFromGoogleUrl() {
  const url = document.getElementById('googleSheetUsersUrl').value.trim();
  if (!url) return;
  try {
    const res = await fetch(url);
    await processImportedUsers(await res.text());
  } catch (e) { notify('Erro ao ler Planilha Google.', 'error'); }
}

function importUsersFromPaste() {
  processImportedUsers(document.getElementById('bulkUsersText').value);
}

async function processImportedUsers(rawText) {
  const rows = parseDelimitedText(rawText);
  const s = getSchool();
  let added = 0;
  const upserts = [];
  const generatedReport = [];

  rows.forEach((cols, i) => {
    if (cols.length < 2) return;
    const name = cols[0];
    const email = (cols[1] || '').toLowerCase().trim();
    if (i === 0 && (name.toLowerCase().includes('nome') || email.includes('mail'))) return;
    if (!isValidSeducDomain(email) || s.users.some(u => u.email.toLowerCase() === email)) return;
    let role = (cols[2] || '').toLowerCase().trim();
    if (!['professor', 'administrativo', 'gestao', 'proati'].includes(role)) role = email.endsWith(DOMAIN_PROF) ? 'professor' : 'administrativo';
    const tempPwd = generateRandomPassword(10);
    const uObj = { id: 'u-' + Date.now() + Math.random().toString(36).slice(2, 5), name, email, role, allowedClassIds: [], password: tempPwd, passwordHistory: [], active: true, mustChangePwd: true };
    s.users.push(uObj);
    upserts.push({ id: uObj.id, school_id: s.id, name, email, role, password: tempPwd, active: true, must_change_pwd: true });
    generatedReport.push(`${email} -> ${tempPwd}`);
    added++;
  });

  saveStateLocalOnly();
  renderUsersAdmin();
  if (upserts.length) await sbUpsert('users', upserts);
  if (generatedReport.length) {
    alert(`Senhas aleatórias geradas (1º acesso obrigatório):\n\n${generatedReport.join('\n')}`);
  }
  notify(`${added} usuário(s) importado(s)!`, 'success');
}

function handleEquipmentsCsvUpload(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async e => {
    const rows = parseDelimitedText(e.target.result);
    if (!rows.length) return;
    const school = getSchool();
    const onlyClassroom = document.getElementById('impOnlyClassroom').checked;
    const replaceAll = document.getElementById('impReplaceAllEquips').checked;
    const hIdx = rows.findIndex(r => r.some(c => c.toUpperCase().includes('EQUIPAMENTO')) && r.some(c => c.toUpperCase().includes('PATRIM')));
    if (hIdx < 0) { notify('Cabeçalho EQUIPAMENTO / PATRIMÔNIO não encontrado.', 'error'); return; }

    const headers = rows[hIdx].map(h => h.toUpperCase());
    const colEq = headers.findIndex(h => h.includes('EQUIPAMENTO'));
    const colPat = headers.findIndex(h => h.includes('PATRIM'));
    const colSer = headers.findIndex(h => h.includes('SÉRIE') || h.includes('SERIE'));
    const colDept = headers.findIndex(h => h.includes('DEPARTAMENTO') || h.includes('SETOR'));
    const colNum = headers.findIndex(h => h === 'N°' || h === 'Nº' || h.includes('NUM'));

    if (replaceAll) {
      school.equipments = [];
      await sbDelete('equipments', `school_id=eq.${encodeURIComponent(school.id)}`);
    }

    const brandCounters = {};
    school.equipments.forEach(eq => { brandCounters[eq.brand] = Math.max(brandCounters[eq.brand] || 0, eq.num); });
    const fixedDepts = ['DIRETORIA', 'VICE-DIRETORIA', 'SECRETARIA', 'COORDENAÇÃO', 'COORDENACAO', 'SALA DOS PROFESSORES', 'ADMINISTRATIVO'];
    let imported = 0;
    const upserts = [];

    for (let i = hIdx + 1; i < rows.length; i++) {
      const cols = rows[i];
      const brand = (cols[colEq] || '').trim().toUpperCase();
      if (!brand || brand.startsWith('TOTAL')) continue;
      const dept = (cols[colDept] || 'ACESSA').trim().toUpperCase();
      const isClassroom = !fixedDepts.some(fd => dept.includes(fd));
      if (onlyClassroom && !isClassroom) continue;

      let num = colNum >= 0 ? parseInt(cols[colNum], 10) : NaN;
      if (isNaN(num)) num = (brandCounters[brand] || 0) + 1;
      brandCounters[brand] = Math.max(brandCounters[brand] || 0, num);

      const category = brand.includes('CHROME') ? 'CHROMEBOOK' : (brand.includes('NETBOOK') ? 'NETBOOK' : (brand.includes('NOTEBOOK') ? 'NOTEBOOK' : (brand.includes('TABLET') ? 'TABLETE' : 'COMPUTADOR')));
      const pfx = brand.split(/\s+/).slice(0, 2).map(w => w.replace(/[^A-Z0-9]/g, '').slice(0, 4)).join('-') || 'EQ';
      let code = `${pfx}-${String(num).padStart(2, '0')}`;
      if (school.equipments.some(e => e.id === code)) code = `${pfx}-${String(num).padStart(2, '0')}-${Math.floor(100 + Math.random() * 899)}`;

      const eqObj = {
        id: code, num, category, brand,
        patrimonio: (cols[colPat] || 'S/P').trim(),
        serial: (cols[colSer] || 'S/N').trim(),
        department: dept, classroomUse: isClassroom,
        status: 'disponivel', statusNote: '', statusUpdatedAt: ''
      };
      school.equipments.push(eqObj);
      upserts.push({
        id: `${school.id}_${eqObj.id}`, school_id: school.id, code: eqObj.id, num: eqObj.num,
        category: eqObj.category, brand: eqObj.brand, patrimonio: eqObj.patrimonio,
        serial: eqObj.serial, department: eqObj.department, classroom_use: eqObj.classroomUse,
        status: 'disponivel', status_note: '', status_updated_at: ''
      });
      imported++;
    }
    addAuditLog('IMPORTACAO_EQUIPAMENTOS', '-', '-', 'Administração', `${imported} aparelhos importados`);
    saveStateLocalOnly();
    renderInventoryAdmin();
    if (upserts.length) await sbUpsert('equipments', upserts);
    notify(`${imported} equipamento(s) importado(s)!`, 'success');
  };
  r.readAsText(f, 'UTF-8');
}

async function batchCreateEquipments() {
  const s = getSchool();
  const cat = document.getElementById('eqCategory').value;
  const brand = document.getElementById('eqBrand').value.trim().toUpperCase();
  const pfx = document.getElementById('eqPrefix').value.trim().toUpperCase();
  const patPfx = document.getElementById('eqPatPrefix').value.trim();
  const serPfx = document.getElementById('eqSerialPrefix').value.trim();
  const nS = parseInt(document.getElementById('eqStartNum').value, 10);
  const nE = parseInt(document.getElementById('eqEndNum').value, 10);
  if (!brand || !pfx || isNaN(nS) || isNaN(nE) || nS < 1 || nE > 1000 || nS > nE) return;

  const upserts = [];
  for (let n = nS; n <= nE; n++) {
    const pad = String(n).padStart(2, '0'), code = `${pfx}-${pad}`;
    if (!s.equipments.some(e => e.id === code)) {
      const eqObj = { id: code, num: n, category: cat, brand, patrimonio: `${patPfx}${pad}`, serial: `${serPfx}${pad}`, department: 'ACESSA', classroomUse: true, status: 'disponivel', statusNote: '', statusUpdatedAt: '' };
      s.equipments.push(eqObj);
      upserts.push({ id: `${s.id}_${code}`, school_id: s.id, code, num: n, category: cat, brand, patrimonio: eqObj.patrimonio, serial: eqObj.serial, department: 'ACESSA', classroom_use: true, status: 'disponivel', status_note: '', status_updated_at: '' });
    }
  }
  saveStateLocalOnly();
  renderInventoryAdmin();
  if (upserts.length) await sbUpsert('equipments', upserts);
  notify(`${upserts.length} equipamentos gerados!`, 'success');
}

function renderInventoryAdmin() {
  const s = getSchool(), q = document.getElementById('invSearchInput').value.trim().toLowerCase();
  document.getElementById('invTotalCount').textContent = s.equipments.length;
  document.getElementById('invAdminTbody').innerHTML = s.equipments.filter(e => !q || `${e.id} ${e.brand} ${e.serial}`.toLowerCase().includes(q)).slice(0, 200).map(e => `
    <tr><td><strong>${e.id}</strong></td><td>Nº ${String(e.num).padStart(2, '0')}</td><td>${e.brand}</td><td>${e.department || 'ACESSA'}</td>
    <td><input type="checkbox" ${e.classroomUse !== false ? 'checked' : ''} onchange="toggleClassroomUse('${e.id}', this.checked)" style="width:auto;" /></td>
    <td>${e.patrimonio} / ${e.serial}</td><td><span class="badge ${STATUS_META[e.status || 'disponivel'].badge}">${STATUS_META[e.status || 'disponivel'].label}</span></td>
    <td><button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipment('${e.id}')">X</button></td></tr>`).join('');
}

async function toggleClassroomUse(code, val) {
  const s = getSchool();
  const eq = s.equipments.find(e => e.id === code);
  if (eq) {
    eq.classroomUse = val;
    saveStateLocalOnly();
    await sbUpsert('equipments', [{ id: `${s.id}_${eq.id}`, school_id: s.id, code: eq.id, num: eq.num, category: eq.category, brand: eq.brand, patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department, classroom_use: val, status: eq.status, status_note: eq.statusNote || '', status_updated_at: eq.statusUpdatedAt || '' }]);
  }
}

async function deleteEquipment(code) {
  const s = getSchool();
  s.equipments = s.equipments.filter(e => e.id !== code);
  saveStateLocalOnly();
  renderInventoryAdmin();
  await sbDelete('equipments', `school_id=eq.${encodeURIComponent(s.id)}&code=eq.${encodeURIComponent(code)}`);
}

function downloadStudentsTemplateCSV() {
  downloadCSV('modelo_turma_alunos_sed.csv', ['Turma', 'Nome_Aluno', 'RA', 'Digito_RA', 'UF'], [['6º Ano A - Manhã', 'ALICE FERREIRA', '114892011', '3', 'SP']]);
}

function handleStudentsCsvUpload(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = e => processImportedStudents(e.target.result); r.readAsText(f, 'UTF-8');
}

async function importStudentsFromGoogleUrl() {
  const url = document.getElementById('googleSheetStudentsUrl').value.trim();
  if (!url) return;
  try {
    const res = await fetch(url);
    await processImportedStudents(await res.text());
  } catch (e) { notify('Erro ao ler Planilha Google.', 'error'); }
}

async function processImportedStudents(rawText) {
  const rows = parseDelimitedText(rawText);
  if (!rows.length) return;
  const s = getSchool();
  const defaultClass = document.getElementById('csvDefaultClassName').value.trim();

  const sedHeaderIdx = rows.findIndex(r => r.some(c => c.toUpperCase().includes('NOME DO ALUNO')) && r.some(c => c.toUpperCase() === 'RA'));
  if (sedHeaderIdx >= 0) {
    let className = defaultClass;
    if (!className) {
      for (let i = 0; i < sedHeaderIdx; i++) {
        const line = rows[i].join(' ');
        const m = line.match(/Turma:\s*([^;]+)/i);
        if (m) { className = m[1].trim(); break; }
      }
    }
    if (!className) className = 'Turma SED Importada';

    const headers = rows[sedHeaderIdx].map(h => h.toUpperCase());
    const colNum = headers.findIndex(h => h.includes('CHAMADA'));
    const colName = headers.findIndex(h => h.includes('NOME'));
    const colRa = headers.findIndex(h => h === 'RA');
    const colDg = headers.findIndex(h => h.includes('DÍG') || h.includes('DIG'));
    const colUf = headers.findIndex(h => h === 'UF');
    const colSit = headers.findIndex(h => h.includes('SITUA'));

    let cls = s.classes.find(c => c.name.toLowerCase() === className.toLowerCase());
    if (!cls) {
      cls = { id: 'c-' + Date.now(), name: className, students: [] };
      s.classes.push(cls);
      await sbUpsert('classes', [{ id: cls.id, school_id: s.id, name: cls.name }]);
    }

    let added = 0;
    const studentUpserts = [];
    for (let i = sedHeaderIdx + 1; i < rows.length; i++) {
      const cols = rows[i];
      const name = (cols[colName] || '').trim();
      const ra = (cols[colRa] || '').trim();
      const sit = colSit >= 0 ? (cols[colSit] || '').trim().toUpperCase() : 'ATIVO';
      if (!name || !ra || (sit && sit !== 'ATIVO')) continue;
      if (!cls.students.some(st => st.ra === ra)) {
        const callNum = colNum >= 0 ? (parseInt(cols[colNum], 10) || (cls.students.length + 1)) : (cls.students.length + 1);
        const dg = (cols[colDg] || '0').trim();
        const uf = (cols[colUf] || 'SP').trim();
        cls.students.push({ callNum, name, ra, dg, uf });
        studentUpserts.push({ id: `${cls.id}_${ra}`, school_id: s.id, class_id: cls.id, call_num: callNum, name, ra, dg, uf });
        added++;
      }
    }
    saveStateLocalOnly();
    renderClassesAdmin();
    populateClassSelect();
    if (studentUpserts.length) await sbUpsert('students', studentUpserts);
    notify(`Turma "${className}": ${added} aluno(s) ativo(s) importado(s)!`, 'success');
    return;
  }

  let added = 0;
  const studentUpserts = [];
  for (let i = 0; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.length < 3) continue;
    const cName = cols[0] || defaultClass;
    const stName = cols[1];
    const ra = cols[2];
    if (i === 0 && (stName.toLowerCase().includes('aluno') || ra.toLowerCase() === 'ra')) continue;
    let cls = s.classes.find(c => c.name.toLowerCase() === cName.toLowerCase());
    if (!cls) {
      cls = { id: 'c-' + Date.now() + Math.random().toString(36).slice(2, 5), name: cName, students: [] };
      s.classes.push(cls);
      await sbUpsert('classes', [{ id: cls.id, school_id: s.id, name: cls.name }]);
    }
    if (!cls.students.some(st => st.ra === ra)) {
      const callNum = cls.students.length + 1;
      const dg = cols[3] || '0', uf = cols[4] || 'SP';
      cls.students.push({ callNum, name: stName, ra, dg, uf });
      studentUpserts.push({ id: `${cls.id}_${ra}`, school_id: s.id, class_id: cls.id, call_num: callNum, name: stName, ra, dg, uf });
      added++;
    }
  }
  saveStateLocalOnly();
  renderClassesAdmin();
  populateClassSelect();
  if (studentUpserts.length) await sbUpsert('students', studentUpserts);
  notify(`${added} aluno(s) importado(s)!`, 'success');
}

async function importClassStudents() {
  const name = document.getElementById('newClassName').value.trim(), lines = document.getElementById('bulkStudentsText').value.trim().split('\n').filter(l => l.trim());
  if (!name || !lines.length) return;
  const s = getSchool();
  const students = lines.map((l, idx) => {
    const p = l.split('|').map(x => x.trim());
    return { callNum: idx + 1, name: p[0], ra: p[1] || String(100000 + idx), dg: p[2] || '0', uf: p[3] || 'SP' };
  });
  const cls = { id: 'c-' + Date.now(), name, students };
  s.classes.push(cls);
  saveStateLocalOnly();
  renderClassesAdmin();
  populateClassSelect();
  await sbUpsert('classes', [{ id: cls.id, school_id: s.id, name: cls.name }]);
  await sbUpsert('students', students.map(st => ({ id: `${cls.id}_${st.ra}`, school_id: s.id, class_id: cls.id, call_num: st.callNum, name: st.name, ra: st.ra, dg: st.dg, uf: st.uf })));
  notify(`Turma "${name}" salva!`, 'success');
}

function renderClassesAdmin() {
  document.getElementById('adminClassesList').innerHTML = getSchool().classes.map(c => `<div style="display:flex; justify-content:space-between; align-items:center; padding:8px; border:1px solid var(--border); border-radius:8px; margin-bottom:6px;"><div><strong>${c.name}</strong> (${c.students.length} alunos)</div><button type="button" class="btn btn-danger btn-sm" onclick="deleteClass('${c.id}')">Excluir</button></div>`).join('');
}

async function deleteClass(cid) {
  const s = getSchool();
  s.classes = s.classes.filter(c => c.id !== cid);
  saveStateLocalOnly();
  renderClassesAdmin();
  populateClassSelect();
  await sbDelete('students', `class_id=eq.${encodeURIComponent(cid)}`);
  await sbDelete('classes', `id=eq.${encodeURIComponent(cid)}`);
}
