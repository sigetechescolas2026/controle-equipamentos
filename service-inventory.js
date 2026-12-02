let monthlyPage = 1;
const MONTHLY_GROUPS_PER_PAGE = 25;
const SYSTEM_PUBLIC_URL = 'https://sigetechescolas2026.github.io/controle-equipamentos/';

function buildCredentialsEmailPayload(school, user, tempPwd, isReset = false) {
  const subject = isReset
    ? `SIGE-Tech (${school.name}) | Nova Senha Temporária de Acesso`
    : `SIGE-Tech (${school.name}) | Credenciais de Primeiro Acesso`;

  const body =
`Olá, ${user.name}!

${isReset ? 'Sua senha no sistema de Controle de Equipamentos (SIGE-Tech) foi redefinida.' : 'Seu cadastro no sistema de Controle de Equipamentos (SIGE-Tech) foi realizado.'}

• Link de acesso: ${SYSTEM_PUBLIC_URL}
• Unidade Escolar: ${school.name} (CIE: ${school.cie})
• E-mail de login: ${user.email}
• Senha temporária: ${tempPwd}

Observação: No primeiro acesso, o sistema solicitará automaticamente a criação de uma nova senha forte (não é permitido repetir nenhuma das últimas 3 senhas utilizadas).

Atenciosamente,
Gestão / PROATI — ${school.name}`;

  const mailtoUrl = `mailto:${encodeURIComponent(user.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailtoUrl };
}

function openCredentialsDispatchModal(user, tempPwd, isReset = false, autoLaunchMailto = true) {
  const school = getSchool();
  const payload = buildCredentialsEmailPayload(school, user, tempPwd, isReset);

  let modal = document.getElementById('credentialsDispatchModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'credentialsDispatchModal';
    modal.className = 'modal-backdrop';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-box" style="max-width:560px;">
      <h3 style="margin-top:0; color:var(--primary);">
        ${isReset ? '🔑 Nova Senha Gerada' : '✅ Usuário Cadastrado'} — Envio de Credenciais
      </h3>
      <p style="font-size:0.85rem; color:var(--muted); margin-top:-4px;">
        Troca obrigatória no 1º acesso ativada para <strong>${user.name}</strong> (<code>${user.email}</code>).
      </p>
      <div style="background:#f8fafc; border:1px solid var(--border); border-radius:8px; padding:10px 12px; margin-bottom:12px;">
        <div style="font-size:0.78rem; color:var(--muted); font-weight:700;">SENHA TEMPORÁRIA GERADA:</div>
        <div style="font-size:1.25rem; font-weight:800; color:var(--primary); letter-spacing:0.5px; margin-top:2px;">${tempPwd}</div>
      </div>
      <div style="margin-bottom:12px;">
        <label>Mensagem pronta para envio (E-mail ou WhatsApp):</label>
        <textarea id="credMessagePreview" rows="9" readonly style="font-size:0.82rem; background:#f8fafc;">${payload.body}</textarea>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end;">
        <a id="credMailtoAnchor" href="${payload.mailtoUrl}" class="btn btn-primary" style="text-decoration:none;">📧 Abrir E-mail Pronto (mailto:)</a>
        <button type="button" class="btn btn-success" onclick="copyCredentialsMessage()">📋 Copiar Mensagem</button>
        <button type="button" class="btn btn-outline" onclick="closeModal('credentialsDispatchModal')">Fechar</button>
      </div>
    </div>
  `;
  modal.classList.remove('hidden');

  if (autoLaunchMailto) {
    setTimeout(() => {
      try {
        window.location.href = payload.mailtoUrl;
      } catch (e) {}
    }, 150);
  }
}

async function copyCredentialsMessage() {
  const ta = document.getElementById('credMessagePreview');
  if (!ta) return;
  try {
    await navigator.clipboard.writeText(ta.value);
    notify('Mensagem com link e senha copiada para a área de transferência!', 'success');
  } catch (e) {
    ta.select();
    document.execCommand('copy');
    notify('Mensagem copiada!', 'success');
  }
}

function renderGeneralInventory() {
  const school = getSchool();
  const active = getGlobalActiveLoans(school);
  const activeMap = new Map(active.map(l => [l.eqCode, l]));
  const activeSet = new Set(active.map(l => l.eqCode));
  const bSel = document.getElementById('invBrandFilter');
  const curB = bSel.value;
  bSel.innerHTML = `<option value="ALL">Todas as Marcas</option>` + getUniqueBrands(school, false).map(b => `<option value="${b}" ${b === curB ? 'selected' : ''}>${b}</option>`).join('');
  const stF = document.getElementById('invStatusFilter').value;
  const usF = document.getElementById('invUsageFilter').value;
  const q = document.getElementById('invGeneralSearch').value.trim().toLowerCase();

  let cA = 0, cU = 0, cM = 0, cD = 0, cX = 0;
  school.equipments.forEach(eq => {
    const e = getEffectiveEquipStatus(eq, activeSet);
    if (e === 'disponivel') cA++; else if (e === 'em_uso') cU++; else if (e === 'manutencao') cM++; else if (e === 'danificado') cD++; else if (e === 'desaparecido') cX++;
  });
  document.getElementById('cntInvAvail').textContent = cA;
  document.getElementById('cntInvInUse').textContent = cU;
  document.getElementById('cntInvMaint').textContent = cM;
  document.getElementById('cntInvDamaged').textContent = cD;
  document.getElementById('cntInvMissing').textContent = cX;

  const filtered = school.equipments.filter(eq => {
    const eff = getEffectiveEquipStatus(eq, activeSet);
    if (stF !== 'ALL' && eff !== stF) return false;
    if (usF === 'CLASSROOM' && eq.classroomUse === false) return false;
    if (usF === 'FIXED' && eq.classroomUse !== false) return false;
    if (bSel.value !== 'ALL' && eq.brand !== bSel.value) return false;
    if (q && !`${eq.id} ${eq.brand} ${eq.department || ''} ${eq.patrimonio} ${eq.serial} ${eq.statusNote || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  document.getElementById('invGeneralTbody').innerHTML = filtered.slice(0, 350).map(eq => {
    const eff = getEffectiveEquipStatus(eq, activeSet);
    const meta = STATUS_META[eff] || STATUS_META.disponivel;
    const loan = activeMap.get(eq.id);
    const obs = loan ? `<strong>Em posse:</strong> ${loan.teacherName} (${loan.className} • ${loan.period}) - ${loan.studentName}` : (eq.statusNote || eq.department || '-');
    return `<tr><td><strong>${eq.id}</strong></td><td>${eq.num}</td><td><strong>${eq.brand}</strong></td><td>${eq.department || 'ACESSA'} <span class="badge ${eq.classroomUse !== false ? 'b-green' : 'b-gray'}">${eq.classroomUse !== false ? 'Sala' : 'Fixo'}</span></td><td>Pat: ${eq.patrimonio}<br/><small>S/N: ${eq.serial}</small></td><td><span class="badge ${meta.badge}">${meta.label}</span></td><td>${obs}</td><td class="no-print">${eff === 'em_uso' ? 'Em sala' : `<select style="padding:4px; font-size:0.8rem;" onchange="changeEquipStatusDirect('${eq.id}', this.value)"><option value="disponivel" ${eq.status==='disponivel'?'selected':''}>Disponível</option><option value="manutencao" ${eq.status==='manutencao'?'selected':''}>Manutenção</option><option value="danificado" ${eq.status==='danificado'?'selected':''}>Danificado</option><option value="desaparecido" ${eq.status==='desaparecido'?'selected':''}>Desaparecido</option></select>`}</td></tr>`;
  }).join('');
}

function changeEquipStatusDirect(code, st) {
  if (st === 'disponivel') applyEquipStatusChange(code, 'disponivel', '');
  else openIncidentModal('equip', code, st);
}

async function applyEquipStatusChange(code, st, note) {
  const s = getSchool();
  const eq = s.equipments.find(e => e.id === code);
  if (!eq) return;
  eq.status = st;
  eq.statusNote = note;
  eq.statusUpdatedAt = new Date().toLocaleString('pt-BR');
  addAuditLog(`INVENTÁRIO: ${STATUS_META[st].label.toUpperCase()}`, eq.id, '-', '-', note);
  saveStateLocalOnly();
  renderGeneralInventory();
  if (activeTabName === 'admin') renderInventoryAdmin();
  notify('Status atualizado!', 'success');
  await sbUpsert('equipments', [{
    id: `${s.id}_${eq.id}`, school_id: s.id, code: eq.id, num: eq.num, category: eq.category, brand: eq.brand,
    patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department || 'ACESSA', classroom_use: eq.classroomUse !== false,
    status: eq.status, status_note: eq.statusNote, status_updated_at: eq.statusUpdatedAt
  }]);
}

function exportInventoryCSV() {
  const s = getSchool();
  const activeSet = new Set(getGlobalActiveLoans(s).map(l => l.eqCode));
  downloadCSV(`inventario_${s.cie}.csv`, ['Codigo', 'Numero', 'Marca_Modelo', 'Depto', 'Sala_Aula', 'Patrimonio', 'Serie', 'Status', 'Obs'], s.equipments.map(e => [e.id, e.num, e.brand, e.department || 'ACESSA', e.classroomUse !== false ? 'SIM' : 'NAO', e.patrimonio, e.serial, STATUS_META[getEffectiveEquipStatus(e, activeSet)].label, e.statusNote || '']));
}

function onMonthPickerChange() { monthlyPage = 1; renderReports(); }

function getFilteredMonthlyLoans() {
  const school = getSchool();
  const monthStr = document.getElementById('repMonthPicker').value || new Date().toISOString().slice(0, 7);
  const classF = document.getElementById('repClassFilter').value;
  const teacherF = document.getElementById('repTeacherFilter').value;
  const brandF = document.getElementById('repBrandFilter').value;
  return school.loans.filter(l =>
    (!monthStr || (l.date && l.date.startsWith(monthStr))) &&
    (classF === 'ALL' || l.className === classF) &&
    (teacherF === 'ALL' || l.teacherName === teacherF) &&
    (brandF === 'ALL' || l.brand === brandF)
  );
}

function groupLoansByClassAndSession(loans) {
  const groupsMap = new Map();
  const sorted = [...loans].sort((a, b) => a.date.localeCompare(b.date) || a.className.localeCompare(b.className) || a.period.localeCompare(b.period) || a.studentName.localeCompare(b.studentName));
  sorted.forEach(l => {
    const key = `${l.date}|${l.className}|${l.period}|${l.teacherName}`;
    if (!groupsMap.has(key)) groupsMap.set(key, { date: l.date, className: l.className, period: l.period, teacherName: l.teacherName, items: [] });
    groupsMap.get(key).items.push(l);
  });
  return Array.from(groupsMap.values());
}

function renderReports() {
  const school = getSchool();
  document.getElementById('retentionStatsBadge').textContent = `${school.loans.length} registros nos últimos 12 meses`;
  const cSel = document.getElementById('repClassFilter'); const curC = cSel.value;
  cSel.innerHTML = `<option value="ALL">Todas as Turmas</option>` + [...new Set([...school.classes.map(c => c.name), ...school.loans.map(l => l.className)])].map(c => `<option value="${c}" ${c===curC?'selected':''}>${c}</option>`).join('');
  const tSel = document.getElementById('repTeacherFilter'); const curT = tSel.value;
  tSel.innerHTML = `<option value="ALL">Todos os Professores</option>` + [...new Set(school.loans.map(l => l.teacherName))].map(t => `<option value="${t}" ${t===curT?'selected':''}>${t}</option>`).join('');
  const bSel = document.getElementById('repBrandFilter'); const curB = bSel.value;
  bSel.innerHTML = `<option value="ALL">Todas as Marcas</option>` + getUniqueBrands(school, true).map(b => `<option value="${b}" ${b===curB?'selected':''}>${b}</option>`).join('');

  const filtered = getFilteredMonthlyLoans();
  const groups = groupLoansByClassAndSession(filtered);
  document.getElementById('repTotalLoans').textContent = filtered.length;
  document.getElementById('repTotalSessions').textContent = groups.length;
  const ok = filtered.filter(l => l.status !== 'danificado' && l.status !== 'desaparecido').length;
  document.getElementById('repOkRate').textContent = filtered.length ? Math.round((ok / filtered.length) * 100) + '%' : '100%';

  const byB = {}, byT = {};
  filtered.forEach(l => { byB[l.brand] = (byB[l.brand] || 0) + 1; byT[l.teacherName] = (byT[l.teacherName] || 0) + 1; });
  const sB = Object.entries(byB).sort((a, b) => b[1] - a[1]);
  document.getElementById('repTopBrand').textContent = sB.length ? `${sB[0][0]} (${sB[0][1]})` : '-';
  renderBarChart('chartBrands', sB, '#0f3d68');
  renderBarChart('chartTeachers', Object.entries(byT).sort((a, b) => b[1] - a[1]), '#7c3aed');

  const monthStr = document.getElementById('repMonthPicker').value || new Date().toISOString().slice(0, 7);
  const [yy, mm] = monthStr.split('-');
  document.getElementById('monthlyPdfSchoolTitle').textContent = `${school.name} (CIE: ${school.cie}) — Backup Mensal de Utilização`;
  document.getElementById('monthlyPdfSubtitle').textContent = `Competência: ${mm}/${yy} | Total de Retiradas: ${filtered.length} | Aulas: ${groups.length} | Gerado em: ${new Date().toLocaleString('pt-BR')}`;
  renderMonthlyGroupsList(groups, false);
}

function renderMonthlyGroupsList(groups, renderAllForPrint = false) {
  const container = document.getElementById('monthlyGroupedContainer');
  const pagBar = document.getElementById('monthlyPaginationBar');
  if (!groups.length) { container.innerHTML = '<p style="color:var(--muted);">Nenhum registro encontrado neste mês.</p>'; pagBar.innerHTML = ''; return; }
  const totalPages = Math.ceil(groups.length / MONTHLY_GROUPS_PER_PAGE);
  if (monthlyPage > totalPages) monthlyPage = totalPages;
  const sliceGroups = renderAllForPrint ? groups : groups.slice((monthlyPage - 1) * MONTHLY_GROUPS_PER_PAGE, monthlyPage * MONTHLY_GROUPS_PER_PAGE);

  container.innerHTML = sliceGroups.map(g => {
    const rowsHtml = g.items.map((it, idx) => `<tr><td style="width:36px;">${idx + 1}</td><td><strong>${it.studentName}</strong></td><td>${it.studentRa}</td><td>${it.brand}</td><td><strong>${it.eqCode}</strong></td><td>${it.status === 'devolvido' ? 'Devolvido OK' : (STATUS_META[it.status]?.label || it.status)}</td></tr>`).join('');
    return `<div class="monthly-group-block"><div class="monthly-group-head"><span>📅 ${g.date.split('-').reverse().join('/')} • 🎓 Turma: ${g.className} • 🕒 ${g.period}</span><span>👩‍🏫 Prof.: ${g.teacherName} (${g.items.length})</span></div><div class="table-wrap"><table class="monthly-group-table"><thead><tr><th>#</th><th>Aluno</th><th>RA</th><th>Equipamento</th><th>Código</th><th>Situação</th></tr></thead><tbody>${rowsHtml}</tbody></table></div></div>`;
  }).join('');

  pagBar.innerHTML = (!renderAllForPrint && totalPages > 1)
    ? `<span style="font-size:0.82rem; color:var(--muted);">Página ${monthlyPage} de ${totalPages}</span><div style="display:flex; gap:6px;"><button type="button" class="btn btn-outline btn-sm" ${monthlyPage<=1?'disabled':''} onclick="monthlyPage--; renderReports();">◀ Anterior</button><button type="button" class="btn btn-outline btn-sm" ${monthlyPage>=totalPages?'disabled':''} onclick="monthlyPage++; renderReports();">Próxima ▶</button></div>`
    : '';
}

function generateMonthlyPdfBackup() {
  const groups = groupLoansByClassAndSession(getFilteredMonthlyLoans());
  if (!groups.length) { notify('Não há dados no mês selecionado.', 'warning'); return; }
  renderMonthlyGroupsList(groups, true);
  document.body.classList.add('print-monthly-pdf');
  setTimeout(() => { window.print(); document.body.classList.remove('print-monthly-pdf'); renderMonthlyGroupsList(groups, false); }, 250);
}

function exportMonthlyCSV() {
  const s = getSchool();
  const monthStr = document.getElementById('repMonthPicker').value || 'mes';
  const filtered = getFilteredMonthlyLoans();
  if (!filtered.length) { notify('Sem registros neste mês.', 'warning'); return; }
  downloadCSV(`backup_mensal_${monthStr}_${s.cie}.csv`, ['Data', 'Turma', 'Aula', 'Professor', 'Aluno', 'RA', 'Equipamento', 'Marca', 'Status'], filtered.map(l => [l.date, l.className, l.period, l.teacherName, l.studentName, l.studentRa, l.eqCode, l.brand, l.status]));
}

function renderBarChart(id, entries, color) {
  const el = document.getElementById(id);
  if (!entries.length) { el.innerHTML = '<p style="color:var(--muted);">Sem dados.</p>'; return; }
  const max = entries[0][1] || 1;
  el.innerHTML = entries.map(([l, v]) => `<div class="bar-row"><div class="bar-head"><span>${l}</span><span>${v}</span></div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((v/max)*100)}%; background:${color};"></div></div></div>`).join('');
}

function renderLogs() {
  const q = document.getElementById('logSearchInput').value.trim().toLowerCase();
  const list = getSchool().logs.filter(lg => !q || `${lg.actorName} ${lg.studentInfo} ${lg.eqCode} ${lg.action}`.toLowerCase().includes(q));
  document.getElementById('logsTbody').innerHTML = list.slice(0, 250).map(lg => `<tr><td>${lg.timestamp}</td><td><span class="badge b-purple">${lg.action}</span></td><td><strong>${lg.eqCode}</strong></td><td>${lg.studentInfo}</td><td>${lg.classPeriod}</td><td>${lg.actorName}</td><td>${lg.details}</td></tr>`).join('') || '<tr><td colspan="7">Sem logs nos últimos 12 meses.</td></tr>';
}

function exportLogsCSV() {
  const s = getSchool();
  downloadCSV(`logs_12meses_${s.cie}.csv`, ['Data', 'Acao', 'Equipamento', 'Aluno', 'Turma', 'Responsavel', 'Detalhes'], s.logs.map(l => [l.timestamp, l.action, l.eqCode, l.studentInfo, l.classPeriod, l.actorName, l.details]));
}

function showAdminSub(sub) {
  ['Users', 'Equipments', 'Classes', 'Sync'].forEach(s => document.getElementById('adminSub' + s).classList.toggle('hidden', s.toLowerCase() !== sub));
  if (sub === 'users') renderUsersAdmin();
  if (sub === 'equipments') renderInventoryAdmin();
  if (sub === 'classes') renderClassesAdmin();
  if (sub === 'sync') {
    document.getElementById('sbUrlInput').value = state.sbUrl || '';
    document.getElementById('sbKeyInput').value = state.sbKey || '';
  }
}

function renderAdminAll() { renderUsersAdmin(); renderInventoryAdmin(); renderClassesAdmin(); }

function toggleNewUserClassPicker() {
  const role = document.getElementById('usrRole').value;
  const wrap = document.getElementById('newUserClassesWrap');
  if (wrap) wrap.classList.toggle('hidden', role !== 'professor');
}

function renderNewUserClassCheckboxes() {
  const box = document.getElementById('newUserClassesCheckboxes');
  if (!box) return;
  const classes = getSchool().classes;
  box.innerHTML = classes.length
    ? classes.map(c => `<label class="class-chip"><input type="checkbox" name="newUsrClass" value="${c.id}" /> ${c.name}</label>`).join('')
    : '<span style="font-size:0.8rem; color:var(--muted);">Nenhuma turma importada ainda. Vá em "Turmas & Alunos (CSV SED)".</span>';
  toggleNewUserClassPicker();
}

async function addUser() {
  const s = getSchool();
  const name = document.getElementById('usrName').value.trim();
  const email = document.getElementById('usrEmail').value.trim().toLowerCase();
  const role = document.getElementById('usrRole').value;
  const typedPwd = document.getElementById('usrTempPwd').value.trim();
  const pwd = typedPwd || generateRandomPassword(10);

  if (!name || !isValidSeducDomain(email)) { notify('Preencha Nome e E-mail institucional SEDUC válido.', 'error'); return; }
  if (role === 'professor' && !email.endsWith(DOMAIN_PROF)) { notify('Professor deve usar e-mail @prof.educacao.sp.gov.br.', 'error'); return; }
  if (s.users.some(u => u.email.toLowerCase() === email)) { notify('Este e-mail já está cadastrado nesta escola.', 'warning'); return; }

  const selectedClasses = role === 'professor'
    ? Array.from(document.querySelectorAll('input[name="newUsrClass"]:checked')).map(cb => cb.value)
    : [];

  const uObj = {
    id: 'u-' + Date.now(), name, email, role, allowedClassIds: selectedClasses,
    password: pwd, passwordHistory: [], active: true, mustChangePwd: true
  };
  s.users.push(uObj);
  saveStateLocalOnly();
  renderUsersAdmin();
  document.getElementById('usrName').value = '';
  document.getElementById('usrEmail').value = '';
  document.getElementById('usrTempPwd').value = generateRandomPassword(10);

  await sbUpsert('users', [{
    id: uObj.id, school_id: s.id, name, email, role: encodeUserRoleForDb(uObj),
    password: encodeUserPasswordForDb(uObj), active: true, must_change_pwd: true
  }]);

  openCredentialsDispatchModal(uObj, pwd, false, true);
  notify(`Usuário incluído! Senha temporária: ${pwd}`, 'success');
}

async function processUsersRows(rows) {
  const s = getSchool(); const toSync = []; const generatedList = [];
  rows.forEach((cols, i) => {
    if (cols.length < 2) return;
    const name = cols[0].trim(), email = cols[1].trim().toLowerCase();
    if (i === 0 && !email.includes('@')) return;
    if (!name || !isValidSeducDomain(email)) return;
    const rRaw = (cols[2] || '').toLowerCase();
    const role = rRaw.includes('proati') ? 'proati' : rRaw.includes('gest') ? 'gestao' : (rRaw.includes('adm') || email.endsWith(DOMAIN_ADM)) ? 'administrativo' : 'professor';
    if (!s.users.some(u => u.email.toLowerCase() === email)) {
      const randPwd = generateRandomPassword(10);
      const uObj = {
        id: 'u-' + Date.now() + Math.random().toString(36).slice(2, 5), name, email, role,
        allowedClassIds: [], password: randPwd, passwordHistory: [], active: true, mustChangePwd: true
      };
      s.users.push(uObj);
      generatedList.push(`${name} (${email}) -> ${randPwd}`);
      toSync.push({
        id: uObj.id, school_id: s.id, name, email, role: encodeUserRoleForDb(uObj),
        password: encodeUserPasswordForDb(uObj), active: true, must_change_pwd: true
      });
    }
  });
  saveStateLocalOnly();
  renderUsersAdmin();
  await sbUpsert('users', toSync);
  if (generatedList.length) {
    prompt('Senhas aleatórias geradas (troca obrigatória no 1º acesso):', generatedList.join(' | '));
  }
  notify(`${toSync.length} usuário(s) importado(s) com senha aleatória!`, 'success');
}

function handleUsersCsvUpload(ev) { const f = ev.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = e => { processUsersRows(parseDelimitedText(e.target.result)); ev.target.value = ''; }; r.readAsText(f, 'UTF-8'); }
function importUsersFromPaste() { processUsersRows(parseDelimitedText(document.getElementById('bulkUsersText').value)); document.getElementById('bulkUsersText').value = ''; }
async function importUsersFromGoogleUrl() { try { const res = await fetch(document.getElementById('googleSheetUsersUrl').value.trim()); processUsersRows(parseDelimitedText(await res.text())); } catch (e) { notify('Erro ao ler link CSV.', 'error'); } }
function downloadUsersTemplateCSV() { downloadCSV('modelo_usuarios.csv', ['Nome', 'Email_SEDUC', 'Funcao'], [['Prof. Exemplo', 'exemplo@prof.educacao.sp.gov.br', 'professor']]); }

async function toggleProfessorClass(userId, classId, checked) {
  const s = getSchool();
  const u = s.users.find(x => x.id === userId);
  if (!u) return;
  const set = new Set(Array.isArray(u.allowedClassIds) ? u.allowedClassIds : []);
  if (checked) set.add(classId); else set.delete(classId);
  u.allowedClassIds = [...set];
  saveStateLocalOnly();
  await sbUpsert('users', [{
    id: u.id, school_id: s.id, name: u.name, email: u.email,
    role: encodeUserRoleForDb(u), password: encodeUserPasswordForDb(u),
    active: u.active, must_change_pwd: u.mustChangePwd
  }]);
  notify(`Turmas de ${u.name} atualizadas!`, 'success');
}

function renderUsersAdmin() {
  renderNewUserClassCheckboxes();
  const tempInp = document.getElementById('usrTempPwd');
  if (tempInp && !tempInp.value.trim()) tempInp.value = generateRandomPassword(10);

  const s = getSchool();
  document.getElementById('usersTbody').innerHTML = s.users.map(u => {
    const allowed = Array.isArray(u.allowedClassIds) ? u.allowedClassIds : [];
    const classesHtml = u.role === 'professor'
      ? `<div class="class-chip-box">${s.classes.map(c => `
          <label class="class-chip">
            <input type="checkbox" ${allowed.includes(c.id) ? 'checked' : ''} onchange="toggleProfessorClass('${u.id}', '${c.id}', this.checked)" />
            ${c.name}
          </label>`).join('')}</div>`
      : `<div style="font-size:0.76rem; color:var(--muted); margin-top:3px;">Visualiza todas as turmas da escola</div>`;

    const statusBadge = u.active
      ? `<span class="badge b-green">🟢 Ativo</span>`
      : `<span class="badge b-red">🔒 Bloqueado (Férias/Licença)</span>`;

    const blockBtnLabel = u.active ? '🔒 Bloquear (Férias/Licença)' : '🔓 Desbloquear';
    const blockBtnClass = u.active ? 'btn-warning' : 'btn-success';

    return `<tr>
      <td><strong>${u.name}</strong>${classesHtml}</td>
      <td>${u.email}</td>
      <td>${u.role}</td>
      <td>${statusBadge}</td>
      <td>${u.mustChangePwd ? 'Troca Obrigatória' : 'OK'}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn btn-outline btn-sm" onclick="resetUserPassword('${u.id}')">🔑 Resetar & Enviar E-mail</button>
        ${u.id !== state.currentUser.id ? `
          <button type="button" class="btn ${blockBtnClass} btn-sm" onclick="toggleUserActive('${u.id}')">${blockBtnLabel}</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteUser('${u.id}')">🗑️ Excluir</button>
        ` : '<span class="badge b-gray">Usuário Atual</span>'}
      </td>
    </tr>`;
  }).join('');
}

async function resetUserPassword(id) {
  const s = getSchool();
  const u = s.users.find(x => x.id === id);
  if (!u) return;
  if (!confirm(`Gerar nova senha aleatória e abrir o e-mail para ${u.name} (${u.email})?`)) return;

  const newRandPwd = generateRandomPassword(10);
  const prevHistory = Array.isArray(u.passwordHistory) ? u.passwordHistory : [];
  u.passwordHistory = [u.password, ...prevHistory].filter(p => p && p !== newRandPwd).slice(0, 2);
  u.password = newRandPwd;
  u.mustChangePwd = true;

  saveStateLocalOnly();
  renderUsersAdmin();
  addAuditLog('RESET DE SENHA', '-', u.name, '-', `Nova senha aleatória gerada para ${u.email}`);

  await sbUpsert('users', [{
    id: u.id, school_id: s.id, name: u.name, email: u.email,
    role: encodeUserRoleForDb(u), password: encodeUserPasswordForDb(u),
    active: u.active, must_change_pwd: true
  }]);

  openCredentialsDispatchModal(u, newRandPwd, true, true);
  notify(`Nova senha gerada para ${u.name}!`, 'success');
}

async function toggleUserActive(id) {
  const s = getSchool();
  const u = s.users.find(x => x.id === id);
  if (u && u.id !== state.currentUser.id) {
    u.active = !u.active;
    saveStateLocalOnly();
    renderUsersAdmin();
    addAuditLog(u.active ? 'DESBLOQUEIO USUÁRIO' : 'BLOQUEIO FÉRIAS/LICENÇA', '-', u.name, '-', u.email);
    await sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email,
      role: encodeUserRoleForDb(u), password: encodeUserPasswordForDb(u),
      active: u.active, must_change_pwd: u.mustChangePwd
    }]);
    notify(u.active ? `${u.name} desbloqueado(a)!` : `${u.name} bloqueado(a) (Férias / Licença).`, u.active ? 'success' : 'warning');
  }
}

async function deleteUser(id) {
  const s = getSchool();
  const target = s.users.find(u => u.id === id);
  if (!target || id === state.currentUser.id) return;
  if (!confirm(`Deseja realmente excluir ${target.name} (${target.email})?`)) return;
  s.users = s.users.filter(u => u.id !== id);
  saveStateLocalOnly();
  renderUsersAdmin();
  addAuditLog('EXCLUSÃO USUÁRIO', '-', target.name, '-', target.email);
  await sbDelete('users', `id=eq.${encodeURIComponent(id)}`);
  notify('Usuário excluído!', 'success');
}

function mapCsvStatusToSystem(raw) {
  const s = (raw || '').trim().toUpperCase();
  if (!s || s === 'FUNCIONANDO') return 'disponivel';
  if (s.includes('FALTA') || s.includes('EXTRAVIADO')) return 'desaparecido';
  if (s.includes('QUEBRADA') || s.includes('DANIFICAD') || s.includes('ESTUFADA') || s.includes('RISCADA') || s.includes('TELA')) return 'danificado';
  return 'manutencao';
}

function makeEquipPrefix(t, b, m) {
  t = (t||'').toUpperCase(); b = (b||'').toUpperCase(); m = (m||'').toUpperCase();
  if (t.includes('CHROMEBOOK')) return m.includes('XDA') ? 'CHR-XDA' : 'CHR-XBA';
  if (t.includes('NETBOOK')) return b.includes('MULTI') ? 'NET-MUL' : (m.includes('1210') ? 'NET-N1210' : 'NET-N1110');
  if (t.includes('NOTEBOOK')) return 'NOT-MUL'; if (t.includes('TABLET')) return 'TAB-POS';
  if (t.includes('CELULAR')) return b.includes('REALME') ? 'CEL-REA' : 'CEL-XIA';
  if (t.includes('COMPUTADOR')) return m.includes('M75S-1') ? 'PC-M75S1' : 'PC-M75S2';
  if (t.includes('IMPRESSORA')) return 'IMP-EPS'; if (t.includes('CAIXA')) return 'SOM-LEN';
  if (t.includes('ESTAÇÃO')) return 'EST-TES'; if (t.includes('PROJETOR')) return 'PRJ-EPS';
  return b.slice(0, 3) || 'EQP';
}

function handleEquipmentsCsvUpload(ev) {
  const f = ev.target.files[0]; if (!f) return;
  const onlyCls = document.getElementById('impOnlyClassroom').checked, rep = document.getElementById('impReplaceAllEquips').checked;
  const r = new FileReader();
  r.onload = async e => {
    const rows = parseDelimitedText(e.target.result);
    const hIdx = rows.findIndex(c => c.some(x => x.toUpperCase().includes('MARCA')) && c.some(x => x.toUpperCase().includes('EQUIPAMENTO')));
    if (hIdx === -1) { notify('Cabeçalho CSV não reconhecido.', 'error'); return; }
    const h = rows[hIdx].map(x => x.toUpperCase().trim());
    const iM = h.indexOf('MARCA'), iMo = h.indexOf('MODELO'), iS = h.findIndex(x => x.includes('SÉRIE') || x.includes('SERIE')), iP = h.findIndex(x => x.includes('PATRIM')), iN = h.findIndex(x => x === 'N°' || x === 'Nº'), iSt = h.indexOf('STATUS'), iEq = h.indexOf('EQUIPAMENTO'), iDp = h.indexOf('DEPARTAMENTO'), iOb = h.findIndex(x => x === 'OBS');
    const MOB = ['NETBOOK', 'CHROMEBOOK', 'TABLETE', 'TABLET', 'NOTEBOOK', 'CELULAR'], FIX = ['SECRETARIA', 'DIRETORIA', 'COORDENAÇÃO', 'VICE-DIREÇÃO', 'VICE DIRETORIA', 'SALA DOS PROFESSORES', 'BIBLIOTECA'];
    const s = getSchool();
    if (rep) { s.equipments = []; await sbDelete('equipments', `school_id=eq.${encodeURIComponent(s.id)}`); }
    const used = new Set(s.equipments.map(x => x.id)); const toSync = [];

    for (let i = hIdx + 1; i < rows.length; i++) {
      const c = rows[i]; if (!c || c.length <= iEq) continue;
      const eqT = (c[iEq]||'').trim().toUpperCase(), br = (c[iM]||'').trim().toUpperCase(), mo = (c[iMo]||'').trim();
      if (!eqT && !br) continue;
      const dept = iDp !== -1 ? (c[iDp]||'').trim().toUpperCase() : 'ACESSA';
      const isCls = MOB.some(t => eqT.includes(t)) && !FIX.includes(dept);
      if (onlyCls && !isCls) continue;
      const num = (iN !== -1 && !isNaN(parseInt(c[iN], 10))) ? parseInt(c[iN], 10) : (toSync.length + 1);
      const pad = String(num).padStart(3, '0'), pref = makeEquipPrefix(eqT, br, mo);
      let code = `${pref}-${pad}`, suf = 2; while (used.has(code)) code = `${pref}-${pad}-${suf++}`; used.add(code);
      const pat = (iP !== -1 && c[iP] && c[iP] !== '-') ? c[iP].trim() : `S/PAT-${code}`;
      const ser = (iS !== -1 && c[iS] && c[iS] !== '-') ? c[iS].trim() : `S/N-${code}`;
      const rawSt = iSt !== -1 ? (c[iSt]||'').trim() : 'FUNCIONANDO', st = mapCsvStatusToSystem(rawSt);
      const obs = iOb !== -1 ? (c[iOb]||'').trim() : '';
      const eqObj = { id: code, num, category: eqT, brand: `${eqT} ${br} ${mo}`.replace(/\s+/g, ' ').trim(), patrimonio: pat, serial: ser, department: dept, classroomUse: isCls, status: st, statusNote: `${dept}${st !== 'disponivel' ? ' | ' + rawSt : ''}${obs && obs !== 'OK' ? ' | ' + obs : ''}`, statusUpdatedAt: new Date().toLocaleString('pt-BR') };
      s.equipments.push(eqObj);
      toSync.push({ id: `${s.id}_${eqObj.id}`, school_id: s.id, code: eqObj.id, num: eqObj.num, category: eqObj.category, brand: eqObj.brand, patrimonio: eqObj.patrimonio, serial: eqObj.serial, department: dept, classroom_use: isCls, status: st, status_note: eqObj.statusNote, status_updated_at: eqObj.statusUpdatedAt });
    }
    saveStateLocalOnly(); renderInventoryAdmin(); ev.target.value = '';
    await sbUpsert('equipments', toSync);
    notify(`${toSync.length} equipamentos importados!`, 'success');
  };
  r.readAsText(f, 'UTF-8');
}

async function batchCreateEquipments() {
  const s = getSchool(), cat = document.getElementById('eqCategory').value, brand = document.getElementById('eqBrand').value.trim(), pref = document.getElementById('eqPrefix').value.trim().toUpperCase();
  const n1 = parseInt(document.getElementById('eqStartNum').value, 10), n2 = parseInt(document.getElementById('eqEndNum').value, 10);
  if (!brand || !pref || n1 < 1 || n2 > 1000 || n1 > n2) { notify('Verifique os campos (1 a 1000).', 'error'); return; }
  const toSync = [];
  for (let i = n1; i <= n2; i++) {
    const pad = String(i).padStart(3, '0'), code = `${pref}-${pad}`;
    if (!s.equipments.some(e => e.id === code)) {
      const eqObj = { id: code, num: i, category: cat, brand, patrimonio: `${document.getElementById('eqPatPrefix').value||'PAT-'}${pad}`, serial: `${document.getElementById('eqSerialPrefix').value||'SN-'}${pad}`, department: 'ACESSA', classroomUse: cat !== 'COMPUTADOR', status: 'disponivel', statusNote: '' };
      s.equipments.push(eqObj);
      toSync.push({ id: `${s.id}_${code}`, school_id: s.id, code, num: i, category: cat, brand, patrimonio: eqObj.patrimonio, serial: eqObj.serial, department: 'ACESSA', classroom_use: eqObj.classroomUse, status: 'disponivel', status_note: '', status_updated_at: '' });
    }
  }
  saveStateLocalOnly(); renderInventoryAdmin(); await sbUpsert('equipments', toSync); notify('Lote gerado!', 'success');
}

async function toggleEquipClassroomUse(code) {
  const s = getSchool(), eq = s.equipments.find(e => e.id === code);
  if (eq) {
    eq.classroomUse = eq.classroomUse === false; saveStateLocalOnly(); renderInventoryAdmin();
    await sbUpsert('equipments', [{ id: `${s.id}_${eq.id}`, school_id: s.id, code: eq.id, num: eq.num, category: eq.category, brand: eq.brand, patrimonio: eq.patrimonio, serial: eq.serial, department: eq.department || 'ACESSA', classroom_use: eq.classroomUse, status: eq.status, status_note: eq.statusNote || '', status_updated_at: eq.statusUpdatedAt || '' }]);
  }
}

async function deleteEquip(code) {
  const s = getSchool(); s.equipments = s.equipments.filter(e => e.id !== code); saveStateLocalOnly(); renderInventoryAdmin();
  await sbDelete('equipments', `id=eq.${encodeURIComponent(`${s.id}_${code}`)}`);
}

function renderInventoryAdmin() {
  const s = getSchool(), q = document.getElementById('invSearchInput').value.trim().toLowerCase();
  const items = s.equipments.filter(e => !q || `${e.id} ${e.brand} ${e.department||''} ${e.patrimonio} ${e.serial}`.toLowerCase().includes(q));
  document.getElementById('invTotalCount').textContent = s.equipments.length;
  document.getElementById('invAdminTbody').innerHTML = items.slice(0, 350).map(e => `<tr><td><strong>${e.id}</strong></td><td>${e.num}</td><td>${e.brand}</td><td>${e.department||'ACESSA'}</td><td><button type="button" class="btn btn-sm ${e.classroomUse!==false?'btn-success':'btn-outline'}" onclick="toggleEquipClassroomUse('${e.id}')">${e.classroomUse!==false?'Sim':'Não'}</button></td><td>${e.patrimonio} / ${e.serial}</td><td>${STATUS_META[e.status]?.label||e.status}</td><td><button type="button" class="btn btn-danger btn-sm" onclick="deleteEquip('${e.id}')">Excluir</button></td></tr>`).join('');
}

async function processStudentsRows(rows, defCls) {
  const s = getSchool(), grouped = {}; let tot = 0, ign = 0;
  const sedIdx = rows.findIndex(c => c.some(x => x.toLowerCase().includes('nome do aluno')) && c.some(x => x.toLowerCase() === 'ra'));
  if (sedIdx !== -1) {
    const h = rows[sedIdx].map(x => x.toLowerCase()), iC = h.findIndex(x => x.includes('chamada')), iN = h.findIndex(x => x.includes('nome do aluno')), iR = h.indexOf('ra'), iD = h.findIndex(x => x.includes('dig')), iS = h.findIndex(x => x.includes('situa'));
    const list = [];
    for (let i = sedIdx + 1; i < rows.length; i++) {
      const c = rows[i]; if (!c || !c[iN]) continue;
      if (iS !== -1 && c[iS] && c[iS].trim().toLowerCase() !== 'ativo') { ign++; continue; }
      list.push({ callNum: parseInt(c[iC], 10) || (list.length + 1), name: c[iN].trim(), ra: (c[iR]||'').trim().replace(/^0+/, ''), dg: (c[iD]||'0').trim(), uf: 'SP' });
    }
    list.sort((a, b) => a.callNum - b.callNum);
    if (list.length) { grouped[defCls || 'Turma SED'] = list; tot = list.length; }
  } else {
    rows.forEach((c, idx) => {
      if (c.length < 2 || (idx === 0 && c[0].toLowerCase().includes('nome'))) return;
      const cls = c.length >= 5 ? (c[0].trim() || defCls) : defCls;
      const name = c.length >= 5 ? c[1].trim() : c[0].trim();
      const ra = (c.length >= 5 ? c[2] : c[1]).trim().replace(/^0+/, '');
      if (!name) return;
      (grouped[cls || 'Turma'] = grouped[cls || 'Turma'] || []).push({ callNum: (grouped[cls || 'Turma']?.length || 0) + 1, name, ra, dg: (c.length >= 5 ? c[3] : c[2]) || '0', uf: 'SP' });
      tot++;
    });
  }
  for (const [k, stList] of Object.entries(grouped)) {
    let clsObj = s.classes.find(c => c.name.toLowerCase() === k.toLowerCase());
    if (clsObj) {
      clsObj.students = stList;
      await sbDelete('students', `class_id=eq.${encodeURIComponent(clsObj.id)}`);
    } else {
      clsObj = { id: 'cls-' + Date.now() + Math.random().toString(36).slice(2, 5), name: k, students: stList };
      s.classes.push(clsObj);
      await sbUpsert('classes', [{ id: clsObj.id, school_id: s.id, name: k }]);
    }
    await sbUpsert('students', stList.map((st, idx) => ({
      id: `${clsObj.id}_${st.ra}`, school_id: s.id, class_id: clsObj.id, call_num: st.callNum || (idx + 1), name: st.name, ra: st.ra, dg: st.dg || '0', uf: st.uf || 'SP'
    })));
  }
  saveStateLocalOnly();
  populateClassSelect();
  renderClassesAdmin();
  renderUsersAdmin();
  notify(`${tot} alunos ativos importados! (${ign} inativos ignorados)`, 'success');
}

function handleStudentsCsvUpload(ev) { const f = ev.target.files[0]; if (!f) return; const def = document.getElementById('csvDefaultClassName').value.trim() || f.name.replace(/\.[^/.]+$/, ''); const r = new FileReader(); r.onload = e => { processStudentsRows(parseDelimitedText(e.target.result), def); ev.target.value = ''; }; r.readAsText(f, 'UTF-8'); }
async function importStudentsFromGoogleUrl() { try { const res = await fetch(document.getElementById('googleSheetStudentsUrl').value.trim()); processStudentsRows(parseDelimitedText(await res.text()), document.getElementById('csvDefaultClassName').value.trim() || 'Turma Google'); } catch (e) { notify('Erro ao ler CSV.', 'error'); } }
function downloadStudentsTemplateCSV() { downloadCSV('modelo_alunos.csv', ['Turma', 'Nome', 'RA', 'DG', 'UF'], [['6ºA Manhã', 'ALUNO EXEMPLO', '114468441', '9', 'SP']]); }
function importClassStudents() { const n = document.getElementById('newClassName').value.trim(), r = document.getElementById('bulkStudentsText').value.trim(); if (n && r) { processStudentsRows(parseDelimitedText(r), n); document.getElementById('newClassName').value = ''; document.getElementById('bulkStudentsText').value = ''; } }
function renderClassesAdmin() { document.getElementById('adminClassesList').innerHTML = getSchool().classes.map(c => `<div style="display:flex; justify-content:space-between; padding:6px; border-bottom:1px solid #e2e8f0;"><span><strong>${c.name}</strong> (${c.students.length})</span><button type="button" class="btn btn-danger btn-sm" onclick="deleteClass('${c.id}')">Excluir</button></div>`).join(''); }

async function deleteClass(id) {
  const s = getSchool();
  s.classes = s.classes.filter(c => c.id !== id);
  saveStateLocalOnly();
  populateClassSelect();
  renderClassesAdmin();
  renderUsersAdmin();
  await sbDelete('students', `class_id=eq.${encodeURIComponent(id)}`);
  await sbDelete('classes', `id=eq.${encodeURIComponent(id)}`);
  notify('Turma excluída!', 'success');
}
