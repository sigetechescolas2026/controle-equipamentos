// ==========================================================================
// service-inventory.js — SIGE-Tech v53 (Inventário Geral, Turmas & Alunos)
// ==========================================================================

window.renderInventoryView = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.equipments)) s.equipments = [];

  const tbody = document.getElementById('inventoryTableBody');
  if (!tbody) return;

  const q = (document.getElementById('invSearchInput')?.value || '').trim().toLowerCase();
  const stFilter = document.getElementById('invStatusFilter')?.value || 'todos';
  const isAdmin = isCurrentUserAdmin();

  let list = s.equipments.slice();
  if (stFilter !== 'todos') {
    list = list.filter(e => (e.status || 'disponivel') === stFilter);
  }
  if (q) {
    list = list.filter(e =>
      String(e.num || '').includes(q) ||
      String(e.patrimony || '').toLowerCase().includes(q) ||
      String(e.serial || '').toLowerCase().includes(q) ||
      String(e.brand || '').toLowerCase().includes(q) ||
      String(e.model || '').toLowerCase().includes(q) ||
      String(e.category || '').toLowerCase().includes(q)
    );
  }

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="muted-hint" style="text-align:center;padding:16px;">Nenhum equipamento encontrado no inventário.</td></tr>';
    return;
  }

  const statusMap = {
    disponivel: '<span class="badge badge-success">Disponível OK</span>',
    em_uso: '<span class="badge badge-warning">Em Uso (Sala)</span>',
    posse: '<span class="badge badge-info">Termo de Posse</span>',
    manutencao: '<span class="badge badge-danger">Manutenção</span>',
    baixado: '<span class="badge badge-secondary">Baixado</span>'
  };

  tbody.innerHTML = list.map(eq => `
    <tr>
      <td><strong>#${String(eq.num || 0).padStart(2, '0')}</strong></td>
      <td><code>${escapeHtml(eq.patrimony || '-')}</code></td>
      <td>${escapeHtml(eq.category || 'Chromebook')}</td>
      <td>${escapeHtml([eq.brand, eq.model].filter(Boolean).join(' ') || '-')}</td>
      <td><small>${escapeHtml(eq.serial || '-')}</small></td>
      <td>${statusMap[eq.status || 'disponivel'] || escapeHtml(eq.status)}</td>
      <td>
        ${isAdmin ? `
          <button type="button" class="btn btn-secondary btn-sm" onclick="openEquipModal('${eq.id}')">Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipment('${eq.id}')">Excluir</button>
        ` : '<span class="muted-hint">Somente leitura</span>'}
      </td>
    </tr>
  `).join('');
};

window.openEquipModal = function (equipId = '') {
  const s = getSchool();
  if (!s) { alert('Cadastre ou selecione uma Unidade Escolar primeiro.'); return; }
  if (!Array.isArray(s.equipments)) s.equipments = [];

  document.getElementById('editEquipIdInput').value = equipId || '';
  document.getElementById('equipModalTitle').textContent = equipId ? '✏️ Editar Equipamento' : '💻 Cadastrar Novo Equipamento';

  if (equipId) {
    const eq = s.equipments.find(e => String(e.id) === String(equipId));
    if (eq) {
      document.getElementById('eqNumInput').value = eq.num || '';
      document.getElementById('eqPatrimonyInput').value = eq.patrimony || '';
      document.getElementById('eqCategoryInput').value = eq.category || 'Chromebook';
      document.getElementById('eqBrandInput').value = eq.brand || '';
      document.getElementById('eqModelInput').value = eq.model || '';
      document.getElementById('eqSerialInput').value = eq.serial || '';
      document.getElementById('eqStatusInput').value = eq.status || 'disponivel';
      document.getElementById('eqNotesInput').value = eq.notes || '';
    }
  } else {
    const nextNum = s.equipments.reduce((max, e) => Math.max(max, Number(e.num) || 0), 0) + 1;
    document.getElementById('eqNumInput').value = nextNum;
    document.getElementById('eqPatrimonyInput').value = '';
    document.getElementById('eqCategoryInput').value = 'Chromebook';
    document.getElementById('eqBrandInput').value = '';
    document.getElementById('eqModelInput').value = '';
    document.getElementById('eqSerialInput').value = '';
    document.getElementById('eqStatusInput').value = 'disponivel';
    document.getElementById('eqNotesInput').value = '';
  }
  openModal('equipModal');
};

window.saveEquipment = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.equipments)) s.equipments = [];

  const editId = document.getElementById('editEquipIdInput')?.value || '';
  const num = Number(document.getElementById('eqNumInput')?.value || 0);
  const patrimony = (document.getElementById('eqPatrimonyInput')?.value || '').trim();
  const category = document.getElementById('eqCategoryInput')?.value || 'Chromebook';
  const brand = (document.getElementById('eqBrandInput')?.value || '').trim();
  const model = (document.getElementById('eqModelInput')?.value || '').trim();
  const serial = (document.getElementById('eqSerialInput')?.value || '').trim();
  const status = document.getElementById('eqStatusInput')?.value || 'disponivel';
  const notes = (document.getElementById('eqNotesInput')?.value || '').trim();

  if (!patrimony) {
    alert('Informe o número de Patrimônio ou Código QR do equipamento.');
    return;
  }

  if (editId) {
    const eq = s.equipments.find(e => String(e.id) === String(editId));
    if (eq) Object.assign(eq, { num, patrimony, category, brand, model, serial, status, notes });
    appendAuditLog('EQUIPAMENTO_EDITADO', patrimony, '', s.name, `${category} ${brand} ${model}`);
  } else {
    if (s.equipments.some(e => String(e.patrimony).toLowerCase() === patrimony.toLowerCase())) {
      alert('Já existe um equipamento cadastrado com este Patrimônio/QR.');
      return;
    }
    s.equipments.push({
      id: 'eq_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      num, patrimony, category, brand, model, serial, status, notes,
      createdAt: new Date().toISOString()
    });
    appendAuditLog('EQUIPAMENTO_CADASTRADO', patrimony, '', s.name, `${category} #${num}`);
  }

  saveAppState();
  closeModal('equipModal');
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Equipamento salvo no inventário!', 'success');
};

window.deleteEquipment = function (equipId) {
  const s = getSchool();
  if (!s) return;
  const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
  if (!eq) return;
  if (!confirm(`Excluir o equipamento #${eq.num} (${eq.patrimony}) do inventário?`)) return;
  s.equipments = s.equipments.filter(e => String(e.id) !== String(equipId));
  appendAuditLog('EQUIPAMENTO_EXCLUIDO', eq.patrimony, '', s.name, 'Removido do inventário');
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  notify('Equipamento removido.', 'warning');
};

window.importEquipmentsSpreadsheet = function (event) {
  const file = event.target?.files?.[0];
  const s = getSchool();
  if (!file || !s) return;
  if (typeof XLSX === 'undefined') {
    alert('Biblioteca de planilhas não carregada.');
    return;
  }
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      if (!Array.isArray(s.equipments)) s.equipments = [];
      let added = 0;
      let nextNum = s.equipments.reduce((m, x) => Math.max(m, Number(x.num) || 0), 0) + 1;

      rows.forEach(r => {
        const pat = String(r.Patrimonio || r.patrimonio || r.PATRIMONIO || r.Codigo || r.QR || '').trim();
        if (!pat || s.equipments.some(x => x.patrimony.toLowerCase() === pat.toLowerCase())) return;
        s.equipments.push({
          id: 'eq_' + Date.now() + '_' + added,
          num: Number(r.Numero || r.Num || nextNum++),
          patrimony: pat,
          category: String(r.Categoria || r.Tipo || 'Chromebook').trim(),
          brand: String(r.Marca || '').trim(),
          model: String(r.Modelo || '').trim(),
          serial: String(r.Serie || r.Serial || '').trim(),
          status: 'disponivel',
          notes: ''
        });
        added++;
      });
      saveAppState();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      notify(`${added} equipamento(s) importado(s) com sucesso!`, 'success');
    } catch (err) {
      alert('Erro ao ler planilha: ' + err.message);
    }
    event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};

// TURMAS & ALUNOS
window.renderClassesView = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.classes)) s.classes = [];

  const grid = document.getElementById('classesCardsGrid');
  const classSel = document.getElementById('studentsClassSelect');
  if (classSel) {
    const prev = classSel.value;
    classSel.innerHTML = '<option value="">Selecione uma turma para gerenciar alunos...</option>' +
      s.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('');
    if (prev && s.classes.some(c => String(c.id) === String(prev))) classSel.value = prev;
  }

  if (grid) {
    if (!s.classes.length) {
      grid.innerHTML = '<p class="muted-hint">Nenhuma turma cadastrada ainda. Clique em "➕ Nova Turma".</p>';
    } else {
      grid.innerHTML = s.classes.map(c => `
        <div class="kpi-card" style="cursor:pointer;" onclick="selectClassForStudents('${c.id}')">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>🎓 ${escapeHtml(c.name)}</strong>
            <span class="badge badge-info">${escapeHtml(c.period || 'Manhã')}</span>
          </div>
          <p class="muted-hint" style="margin:6px 0 0 0;">${(c.students || []).length} aluno(s) matriculado(s)</p>
        </div>
      `).join('');
    }
  }
  renderStudentsTableForSelectedClass();
};

window.selectClassForStudents = function (classId) {
  const sel = document.getElementById('studentsClassSelect');
  if (sel) {
    sel.value = classId;
    renderStudentsTableForSelectedClass();
  }
};

window.renderStudentsTableForSelectedClass = function () {
  const s = getSchool();
  const tbody = document.getElementById('studentsTableBody');
  const classId = document.getElementById('studentsClassSelect')?.value || '';
  if (!tbody) return;
  if (!s || !classId) {
    tbody.innerHTML = '<tr><td colspan="4" class="muted-hint" style="text-align:center;padding:14px;">Selecione uma turma acima para visualizar os alunos.</td></tr>';
    return;
  }
  const cls = (s.classes || []).find(c => String(c.id) === String(classId));
  const students = cls?.students || [];
  if (!students.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="muted-hint" style="text-align:center;padding:14px;">Nenhum aluno cadastrado nesta turma.</td></tr>';
    return;
  }
  tbody.innerHTML = students.map((st, idx) => `
    <tr>
      <td>${st.callNum || idx + 1}</td>
      <td><strong>${escapeHtml(st.name)}</strong></td>
      <td><code>${escapeHtml(st.ra || '-')}</code></td>
      <td>
        <button type="button" class="btn btn-danger btn-sm" onclick="removeStudentFromClass('${cls.id}', '${st.id}')">Remover</button>
      </td>
    </tr>
  `).join('');
};

window.openNewClassModal = function () {
  if (!getSchool()) { alert('Cadastre uma escola primeiro.'); return; }
  document.getElementById('newClassNameInput').value = '';
  document.getElementById('newClassPeriodSelect').value = 'Manhã';
  openModal('newClassModal');
};

window.saveNewClass = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.classes)) s.classes = [];
  const name = (document.getElementById('newClassNameInput')?.value || '').trim();
  const period = document.getElementById('newClassPeriodSelect')?.value || 'Manhã';
  if (!name) { alert('Informe o nome da turma (ex: 1ª Série A - EM).'); return; }

  const cls = { id: 'cls_' + Date.now(), name, period, students: [] };
  s.classes.push(cls);
  saveAppState();
  closeModal('newClassModal');
  renderClassesView();
  const sel = document.getElementById('studentsClassSelect');
  if (sel) { sel.value = cls.id; renderStudentsTableForSelectedClass(); }
  notify('Turma criada com sucesso!', 'success');
};

window.addStudentToSelectedClass = function (event) {
  if (event) event.preventDefault();
  const s = getSchool();
  const classId = document.getElementById('studentsClassSelect')?.value || '';
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!cls) { alert('Selecione uma turma antes de adicionar alunos.'); return; }

  const name = (document.getElementById('newStudentNameInput')?.value || '').trim();
  const ra = (document.getElementById('newStudentRaInput')?.value || '').trim();
  if (!name || !ra) { alert('Informe o Nome Completo e o RA do aluno.'); return; }

  if (!Array.isArray(cls.students)) cls.students = [];
  cls.students.push({
    id: 'stu_' + Date.now(),
    callNum: cls.students.length + 1,
    name,
    ra
  });

  saveAppState();
  document.getElementById('newStudentNameInput').value = '';
  document.getElementById('newStudentRaInput').value = '';
  renderClassesView();
  notify('Aluno adicionado à turma!', 'success');
};

window.removeStudentFromClass = function (classId, studentId) {
  const s = getSchool();
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!cls) return;
  cls.students = (cls.students || []).filter(st => String(st.id) !== String(studentId));
  saveAppState();
  renderClassesView();
};

window.importStudentsSpreadsheet = function (event) {
  const file = event.target?.files?.[0];
  const s = getSchool();
  const classId = document.getElementById('studentsClassSelect')?.value || '';
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!file || !cls) {
    alert('Selecione uma turma antes de importar a lista de alunos.');
    event.target.value = '';
    return;
  }
  if (typeof XLSX === 'undefined') return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const wb = XLSX.read(e.target.result, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      if (!Array.isArray(cls.students)) cls.students = [];
      let added = 0;
      rows.forEach(r => {
        const name = String(r.Nome || r.Aluno || r.NOME || '').trim();
        const ra = String(r.RA || r.ra || r.Matricula || '').trim();
        if (!name || !ra) return;
        cls.students.push({ id: 'stu_' + Date.now() + '_' + added, callNum: cls.students.length + 1, name, ra });
        added++;
      });
      saveAppState();
      renderClassesView();
      notify(`${added} aluno(s) importado(s)!`, 'success');
    } catch (err) {
      alert('Erro ao importar alunos: ' + err.message);
    }
    event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};
