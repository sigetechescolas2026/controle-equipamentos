// ==========================================================================
// service-inventory.js — SIGE-Tech v53 (Painel, Inventário, Turmas e Horários)
// ==========================================================================

function getVisibleEquipmentsForCurrentUser(school) {
  const all = Array.isArray(school?.equipments) ? school.equipments : [];
  if (isCurrentUserAdmin()) return all;
  const uid = appState.currentUser?.id || '';
  return all.filter(eq => {
    const activeCust = getActiveCustodyForEquip(school, eq.id);
    if (eq.status === 'custodia' || activeCust) {
      return activeCust?.holderUserId === uid || eq.assignedTeacherId === uid;
    }
    if (eq.assignedTeacherId && eq.assignedTeacherId !== uid) return false;
    return true;
  });
}

// ==================== PAINEL GERAL (DASHBOARD) ====================
window.renderDashboard = function () {
  const s = getSchool();
  if (!s) return;
  const eqs = getVisibleEquipmentsForCurrentUser(s);

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };

  const total = eqs.length;
  const avail = eqs.filter(e => e.status === 'disponivel' && !isEquipInActiveCustody(s, e.id)).length;
  const loaned = eqs.filter(e => e.status === 'emprestado').length;
  const custody = eqs.filter(e => e.status === 'custodia' || isEquipInActiveCustody(s, e.id)).length;
  const maint = eqs.filter(e => ['manutencao', 'danificado', 'desaparecido', 'baixado'].includes(e.status)).length;

  setTxt('kpiTotalEquip', total);
  setTxt('kpiAvailEquip', avail);
  setTxt('kpiLoanedEquip', loaned);
  setTxt('kpiCustodyEquip', custody);
  setTxt('kpiMaintEquip', maint);

  const catBox = document.getElementById('dashboardCategoryBars');
  if (catBox) {
    const byCat = {};
    eqs.forEach(e => {
      const cat = e.category || 'Equipamento';
      byCat[cat] = (byCat[cat] || 0) + 1;
    });
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    catBox.innerHTML = !entries.length
      ? '<p class="muted-hint">Nenhum equipamento cadastrado ainda.</p>'
      : entries.map(([cat, cnt]) => {
          const pct = Math.max(8, Math.round((cnt / Math.max(1, total)) * 100));
          return `
            <div style="margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:4px;">
                <span>${escapeHtml(cat)}</span><span>${cnt} un. (${pct}%)</span>
              </div>
              <div style="height:8px;background:#e2e8f0;border-radius:99px;overflow:hidden;">
                <div style="width:${pct}%;height:100%;background:#092544;"></div>
              </div>
            </div>
          `;
        }).join('');
  }

  const topClsBox = document.getElementById('dashboardTopClassesList');
  if (topClsBox) {
    const counts = {};
    (s.loans || []).forEach(l => {
      const cls = l.className || 'Uso Docente';
      counts[cls] = (counts[cls] || 0) + 1;
    });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    topClsBox.innerHTML = !top.length
      ? '<p class="muted-hint">Nenhum empréstimo registrado ainda.</p>'
      : top.map(([cls, cnt], idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px dashed #e2e8f0;font-size:13px;">
            <span><strong>#${idx + 1}</strong> ${escapeHtml(cls)}</span>
            <span class="badge badge-info">${cnt} uso(s)</span>
          </div>
        `).join('');
  }
};

// ==================== INVENTÁRIO GERAL DE EQUIPAMENTOS ====================
function getNextEquipmentNumber(school) {
  const nums = (school.equipments || []).map(e => Number(e.num) || 0);
  return nums.length ? Math.max(...nums) + 1 : 1;
}

window.renderInventory = function () {
  const s = getSchool();
  const tbody = document.getElementById('inventoryTableBody');
  const countBadge = document.getElementById('inventoryCountBadge');
  if (!s || !tbody) return;

  const q = (document.getElementById('inventorySearchInput')?.value || '').trim().toLowerCase();
  const stFilter = document.getElementById('inventoryStatusFilter')?.value || '';
  const catFilter = document.getElementById('inventoryCategoryFilter')?.value || '';

  const all = getVisibleEquipmentsForCurrentUser(s).sort((a, b) => (a.num || 0) - (b.num || 0));
  if (countBadge) countBadge.textContent = String(all.length);

  const filtered = all.filter(eq => {
    const activeCust = getActiveCustodyForEquip(s, eq.id);
    const effectiveStatus = activeCust ? 'custodia' : (eq.status || 'disponivel');
    if (stFilter && effectiveStatus !== stFilter) return false;
    if (catFilter && String(eq.category || '').toLowerCase() !== catFilter.toLowerCase()) return false;
    if (q) {
      const hay = `${eq.num || ''} ${eq.patrimony || eq.patrimonio || ''} ${eq.serial || ''} ${eq.model || ''} ${eq.brand || ''} ${eq.location || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:18px;">Nenhum equipamento encontrado.</td></tr>';
    return;
  }

  const statusBadges = {
    disponivel: '<span class="badge badge-success">Disponível</span>',
    emprestado: '<span class="badge badge-warning">Em Uso</span>',
    custodia: '<span class="badge badge-info">Sob Posse</span>',
    manutencao: '<span class="badge badge-danger">Manutenção</span>',
    danificado: '<span class="badge badge-danger">Danificado</span>',
    desaparecido: '<span class="badge badge-danger">Desaparecido</span>'
  };

  const isAdmin = isCurrentUserAdmin();

  tbody.innerHTML = filtered.map(eq => {
    const activeCust = getActiveCustodyForEquip(s, eq.id);
    const st = activeCust ? 'custodia' : (eq.status || 'disponivel');
    const pat = eq.patrimony || eq.patrimonio || '-';
    const modelStr = [eq.brand, eq.model].filter(Boolean).join(' ') || '-';

    return `
      <tr>
        <td><strong>#${String(eq.num || 0).padStart(2, '0')}</strong> • <code>${escapeHtml(pat)}</code></td>
        <td>${escapeHtml(eq.category || 'Equipamento')}</td>
        <td><strong>${escapeHtml(modelStr)}</strong></td>
        <td><code>${escapeHtml(eq.serial || '-')}</code></td>
        <td>${escapeHtml(eq.location || eq.department || 'Sala PROATI')}</td>
        <td>${statusBadges[st] || escapeHtml(st)}</td>
        <td>
          ${isAdmin ? `
            <button type="button" class="btn btn-secondary btn-sm" onclick="openEquipmentModal('${escapeHtml(eq.id)}')">✏️ Editar</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipment('${escapeHtml(eq.id)}')">🗑️</button>
          ` : '<span class="muted-hint">Somente leitura</span>'}
        </td>
      </tr>
    `;
  }).join('');
};

window.openEquipmentModal = function (equipId = '') {
  if (!isCurrentUserAdmin()) {
    notify('Apenas administradores podem cadastrar ou editar equipamentos.', 'error');
    return;
  }
  const s = getSchool();
  if (!s) {
    notify('Selecione uma Unidade Escolar primeiro.', 'error');
    return;
  }

  document.getElementById('editEquipIdInput').value = equipId || '';
  document.getElementById('equipmentModalTitle').textContent = equipId ? '✏️ Editar Equipamento' : '💻 Cadastrar Equipamento';

  if (equipId) {
    const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
    if (eq) {
      document.getElementById('equipPatrimonyInput').value = eq.patrimony || eq.patrimonio || '';
      document.getElementById('equipSerialInput').value = eq.serial || '';
      document.getElementById('equipCategoryInput').value = eq.category || 'Chromebook';
      document.getElementById('equipStatusInput').value = eq.status || 'disponivel';
      document.getElementById('equipBrandInput').value = eq.brand || '';
      document.getElementById('equipModelInput').value = eq.model || '';
      document.getElementById('equipLocationInput').value = eq.location || '';
      document.getElementById('equipNotesInput').value = eq.notes || eq.note || '';
    }
  } else {
    ['equipPatrimonyInput', 'equipSerialInput', 'equipBrandInput', 'equipModelInput', 'equipLocationInput', 'equipNotesInput'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    document.getElementById('equipCategoryInput').value = 'Chromebook';
    document.getElementById('equipStatusInput').value = 'disponivel';
  }

  openModal('equipmentModal');
};

window.saveEquipment = async function () {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.equipments)) s.equipments = [];

  const editId = document.getElementById('editEquipIdInput')?.value || '';
  const patrimony = (document.getElementById('equipPatrimonyInput')?.value || '').trim();
  const serial = (document.getElementById('equipSerialInput')?.value || '').trim();
  const category = document.getElementById('equipCategoryInput')?.value || 'Chromebook';
  const status = document.getElementById('equipStatusInput')?.value || 'disponivel';
  const brand = (document.getElementById('equipBrandInput')?.value || '').trim();
  const model = (document.getElementById('equipModelInput')?.value || '').trim();
  const location = (document.getElementById('equipLocationInput')?.value || '').trim() || 'Carrinho 01 - Sala PROATI';
  const notes = (document.getElementById('equipNotesInput')?.value || '').trim();

  if (!patrimony && !brand && !model) {
    notify('Informe ao menos o Patrimônio ou Marca/Modelo do equipamento.', 'error');
    return;
  }

  if (editId) {
    const eq = s.equipments.find(e => String(e.id) === String(editId));
    if (eq) {
      Object.assign(eq, {
        patrimony: patrimony || '-',
        patrimonio: patrimony || '-',
        serial: serial || '-',
        category,
        status,
        brand,
        model,
        location,
        notes
      });
      appendAuditLog('EDICAO_EQUIP', formatEquipBadge(eq), appState.currentUser?.name, s.name, `Status: ${status} | Local: ${location}`);
    }
  } else {
    const num = getNextEquipmentNumber(s);
    const newEq = {
      id: 'eq_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      num,
      patrimony: patrimony || `EQ-${String(num).padStart(3, '0')}`,
      patrimonio: patrimony || `EQ-${String(num).padStart(3, '0')}`,
      serial: serial || '-',
      category,
      status,
      brand,
      model,
      location,
      notes
    };
    s.equipments.push(newEq);
    appendAuditLog('CADASTRO_EQUIP', formatEquipBadge(newEq), appState.currentUser?.name, s.name, `Patrimônio: ${newEq.patrimony}`);
  }

  saveAppState();
  closeModal('equipmentModal');
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Equipamento salvo com sucesso!', 'success');
};

window.deleteEquipment = function (equipId) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;
  if (!confirm('Deseja realmente excluir este equipamento do inventário?')) return;
  s.equipments = (s.equipments || []).filter(e => String(e.id) !== String(equipId));
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Equipamento removido.', 'warning');
};

window.downloadEquipmentsTemplateXlsx = function () {
  if (typeof XLSX === 'undefined') {
    notify('Biblioteca Excel indisponível offline.', 'error');
    return;
  }
  const ws = XLSX.utils.aoa_to_sheet([
    ['Patrimonio', 'Categoria', 'Marca', 'Modelo', 'Serial', 'Localizacao', 'Status'],
    ['CB-001', 'Chromebook', 'Samsung', 'XE310XBA', 'SN0001', 'Carrinho 01 - Sala PROATI', 'disponivel'],
    ['NB-002', 'Notebook', 'Lenovo', 'IdeaPad 3', 'SN0002', 'Carrinho 01 - Sala PROATI', 'disponivel']
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Equipamentos');
  XLSX.writeFile(wb, 'Modelo_Inventario_SIGETech.xlsx');
};

window.handleImportEquipmentsFile = function (event) {
  const s = getSchool();
  const file = event?.target?.files?.[0];
  if (!s || !file || typeof XLSX === 'undefined') return;
  if (!Array.isArray(s.equipments)) s.equipments = [];

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      let added = 0;
      rows.forEach(r => {
        const pat = String(r.Patrimonio || r.patrimonio || r['Patrimônio'] || '').trim();
        const cat = String(r.Categoria || r.categoria || 'Chromebook').trim();
        const brand = String(r.Marca || r.marca || '').trim();
        const model = String(r.Modelo || r.modelo || '').trim();
        const serial = String(r.Serial || r.serial || '-').trim();
        const loc = String(r.Localizacao || r['Localização'] || 'Carrinho 01 - Sala PROATI').trim();
        if (!pat && !brand && !model) return;
        const num = getNextEquipmentNumber(s);
        s.equipments.push({
          id: 'eq_' + Date.now() + '_' + Math.floor(Math.random() * 10000) + '_' + added,
          num,
          patrimony: pat || `EQ-${String(num).padStart(3, '0')}`,
          patrimonio: pat || `EQ-${String(num).padStart(3, '0')}`,
          category: cat,
          brand,
          model,
          serial,
          location: loc,
          status: 'disponivel',
          notes: ''
        });
        added++;
      });
      saveAppState();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      notify(`${added} equipamento(s) importado(s) com sucesso!`, 'success');
    } catch (err) {
      notify('Erro ao ler planilha: ' + err.message, 'error');
    }
    event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};

// ==================== TURMAS E ALUNOS ====================
window.renderClasses = function () {
  const s = getSchool();
  const grid = document.getElementById('classesCardsGrid');
  if (!s || !grid) return;

  const classes = isCurrentUserAdmin() ? (s.classes || []) : getAllowedClassesForCurrentUser();
  if (!classes.length) {
    grid.innerHTML = '<div class="card"><p class="muted-hint">Nenhuma turma cadastrada ou vinculada ao seu perfil.</p></div>';
    return;
  }

  const isAdmin = isCurrentUserAdmin();
  grid.innerHTML = classes.map(c => {
    const stCount = (c.students || []).length;
    return `
      <div class="card" style="padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
          <div>
            <h3 style="margin:0;font-size:16px;color:#092544;">🎓 ${escapeHtml(c.name)}</h3>
            <small class="muted-hint">${escapeHtml(c.period || 'Manhã')} • ${escapeHtml(c.room || 'Sala')}</small>
          </div>
          <span class="badge badge-info">${stCount} aluno(s)</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;">
          <button type="button" class="btn btn-primary btn-sm" onclick="openStudentsManagerModal('${escapeHtml(c.id)}')">👨‍🎓 Gerenciar Alunos</button>
          ${isAdmin ? `
            <button type="button" class="btn btn-secondary btn-sm" onclick="openClassModal('${escapeHtml(c.id)}')">✏️</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteClass('${escapeHtml(c.id)}')">🗑️</button>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
};

window.openClassModal = function (classId = '') {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;

  document.getElementById('editClassIdInput').value = classId || '';
  document.getElementById('classModalTitle').textContent = classId ? '✏️ Editar Turma' : '🎓 Cadastrar Turma';

  if (classId) {
    const c = (s.classes || []).find(x => String(x.id) === String(classId));
    if (c) {
      document.getElementById('classNameInput').value = c.name || '';
      document.getElementById('classPeriodInput').value = c.period || 'Manhã';
      document.getElementById('classRoomInput').value = c.room || '';
    }
  } else {
    document.getElementById('classNameInput').value = '';
    document.getElementById('classPeriodInput').value = 'Manhã';
    document.getElementById('classRoomInput').value = '';
  }
  openModal('classModal');
};

window.saveClass = function () {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.classes)) s.classes = [];

  const editId = document.getElementById('editClassIdInput')?.value || '';
  const name = (document.getElementById('classNameInput')?.value || '').trim();
  const period = document.getElementById('classPeriodInput')?.value || 'Manhã';
  const room = (document.getElementById('classRoomInput')?.value || '').trim();

  if (!name) {
    notify('Informe o nome da turma.', 'error');
    return;
  }

  if (editId) {
    const c = s.classes.find(x => String(x.id) === String(editId));
    if (c) Object.assign(c, { name, period, room });
  } else {
    s.classes.push({
      id: 'cls_' + Date.now(),
      name,
      period,
      room,
      students: []
    });
  }

  saveAppState();
  closeModal('classModal');
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Turma salva com sucesso!', 'success');
};

window.deleteClass = function (classId) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;
  if (!confirm('Deseja realmente excluir esta turma e sua lista de alunos?')) return;
  s.classes = (s.classes || []).filter(c => String(c.id) !== String(classId));
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Turma excluída.', 'warning');
};

window.openStudentsManagerModal = function (classId) {
  const s = getSchool();
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!cls) return;

  document.getElementById('studentsManagerClassId').value = cls.id;
  document.getElementById('studentsManagerTitle').textContent = `👨‍🎓 Alunos — ${cls.name}`;
  document.getElementById('newStudentNameInput').value = '';
  document.getElementById('newStudentRaInput').value = '';
  renderClassStudentsTable(cls);
  openModal('studentsManagerModal');
};

function renderClassStudentsTable(cls) {
  const tbody = document.getElementById('classStudentsTableBody');
  if (!tbody) return;
  const students = cls.students || [];
  if (!students.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#64748b;padding:12px;">Nenhum aluno cadastrado nesta turma.</td></tr>';
    return;
  }
  tbody.innerHTML = students.map((st, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td><strong>${escapeHtml(st.name)}</strong></td>
      <td><code>${escapeHtml(st.ra || '-')}</code></td>
      <td><button type="button" class="btn btn-danger btn-xs" onclick="removeStudentFromClass('${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')">🗑️</button></td>
    </tr>
  `).join('');
}

window.addSingleStudentToClass = function () {
  const s = getSchool();
  const classId = document.getElementById('studentsManagerClassId')?.value || '';
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!cls) return;

  const name = (document.getElementById('newStudentNameInput')?.value || '').trim();
  const ra = (document.getElementById('newStudentRaInput')?.value || '').trim();
  if (!name) {
    notify('Informe o nome do aluno.', 'error');
    return;
  }
  if (!Array.isArray(cls.students)) cls.students = [];
  cls.students.push({
    id: 'std_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    ra: ra || `RA-${cls.students.length + 1}`
  });
  saveAppState();
  document.getElementById('newStudentNameInput').value = '';
  document.getElementById('newStudentRaInput').value = '';
  renderClassStudentsTable(cls);
  renderClasses();
  notify('Aluno adicionado!', 'success');
};

window.removeStudentFromClass = function (classId, studentId) {
  const s = getSchool();
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!cls) return;
  cls.students = (cls.students || []).filter(st => String(st.id) !== String(studentId));
  saveAppState();
  renderClassStudentsTable(cls);
  renderClasses();
};

window.downloadStudentsTemplateXlsx = function () {
  if (typeof XLSX === 'undefined') {
    notify('Biblioteca Excel indisponível offline.', 'error');
    return;
  }
  const ws = XLSX.utils.aoa_to_sheet([
    ['Nome', 'RA'],
    ['Ana Clara Souza', '000112233445-SP'],
    ['Bruno Henrique Lima', '000112233446-SP']
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Alunos');
  XLSX.writeFile(wb, 'Modelo_Alunos_SED_SIGETech.xlsx');
};

window.openImportStudentsModal = function () {
  const s = getSchool();
  const sel = document.getElementById('importStudentsTargetClassSelect');
  if (!s || !sel) return;
  if (!(s.classes || []).length) {
    notify('Cadastre ao menos uma turma antes de importar alunos.', 'warning');
    return;
  }
  sel.innerHTML = (s.classes || []).map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('');
  document.getElementById('importStudentsFileInput').value = '';
  openModal('importStudentsModal');
};

window.processImportStudentsFile = function () {
  const s = getSchool();
  const classId = document.getElementById('importStudentsTargetClassSelect')?.value || '';
  const file = document.getElementById('importStudentsFileInput')?.files?.[0];
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!cls || !file || typeof XLSX === 'undefined') {
    notify('Selecione a turma e uma planilha válida (.xlsx, .xls ou .csv).', 'error');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      if (!Array.isArray(cls.students)) cls.students = [];
      let added = 0;
      rows.forEach(r => {
        const name = String(r.Nome || r.nome || r['Nome do Aluno'] || r.Aluno || '').trim();
        const ra = String(r.RA || r.ra || r['Registro do Aluno'] || '').trim();
        if (!name) return;
        cls.students.push({
          id: 'std_' + Date.now() + '_' + Math.floor(Math.random() * 10000) + '_' + added,
          name,
          ra: ra || `RA-${cls.students.length + 1}`
        });
        added++;
      });
      saveAppState();
      closeModal('importStudentsModal');
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      notify(`${added} aluno(s) importado(s) para ${cls.name}!`, 'success');
    } catch (err) {
      notify('Erro ao importar alunos: ' + err.message, 'error');
    }
  };
  reader.readAsArrayBuffer(file);
};

// ==================== DISCIPLINAS E GRADE HORÁRIA ====================
window.renderSubjectsAndSlotsAdmin = function () {
  const s = getSchool();
  if (!s) return;

  const subBox = document.getElementById('subjectsTagsList');
  if (subBox) {
    const subs = s.subjects || [];
    subBox.innerHTML = subs.map(sub => `
      <span class="badge badge-info" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;">
        ${escapeHtml(sub)}
        <button type="button" onclick="removeSchoolSubject('${escapeHtml(sub)}')" style="border:none;background:none;color:inherit;font-weight:900;cursor:pointer;">×</button>
      </span>
    `).join('');
  }

  const slotBox = document.getElementById('scheduleSlotsList');
  if (slotBox) {
    const slots = s.scheduleSlots || [];
    slotBox.innerHTML = slots.map(sl => `
      <span class="badge badge-secondary" style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;">
        ${escapeHtml(sl.label)} (${escapeHtml(sl.period || '')})
        <button type="button" onclick="removeScheduleSlot('${escapeHtml(sl.id)}')" style="border:none;background:none;color:inherit;font-weight:900;cursor:pointer;">×</button>
      </span>
    `).join('');
  }
};

window.addSchoolSubject = function () {
  const s = getSchool();
  const inp = document.getElementById('newSubjectInput');
  const val = (inp?.value || '').trim();
  if (!s || !val) return;
  if (!Array.isArray(s.subjects)) s.subjects = [];
  if (!s.subjects.includes(val)) s.subjects.push(val);
  inp.value = '';
  saveAppState();
  renderSubjectsAndSlotsAdmin();
  notify('Disciplina adicionada!', 'success');
};

window.removeSchoolSubject = function (name) {
  const s = getSchool();
  if (!s) return;
  s.subjects = (s.subjects || []).filter(x => x !== name);
  saveAppState();
  renderSubjectsAndSlotsAdmin();
};

window.addScheduleSlot = function () {
  const s = getSchool();
  const label = (document.getElementById('newSlotLabelInput')?.value || '').trim();
  const period = document.getElementById('newSlotPeriodSelect')?.value || 'Manhã';
  if (!s || !label) return;
  if (!Array.isArray(s.scheduleSlots)) s.scheduleSlots = [];
  s.scheduleSlots.push({ id: 'slot_' + Date.now(), label, period });
  document.getElementById('newSlotLabelInput').value = '';
  saveAppState();
  renderSubjectsAndSlotsAdmin();
  notify('Horário adicionado à grade!', 'success');
};

window.removeScheduleSlot = function (slotId) {
  const s = getSchool();
  if (!s) return;
  s.scheduleSlots = (s.scheduleSlots || []).filter(x => String(x.id) !== String(slotId));
  saveAppState();
  renderSubjectsAndSlotsAdmin();
};
