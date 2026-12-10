// ==========================================================================
// service-inventory.js — SIGE-Tech v53 (Inventário Geral, Turmas & Alunos)
// ==========================================================================

// Helper universal para leitura de CSV, TXT, XLSX e XLS (com suporte a UTF-8, ANSI/SED e ';')
function normalizeHeaderKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function detectCsvDelimiter(text) {
  const sample = text.split(/\r?\n/).slice(0, 10).join('\n');
  const semi = (sample.match(/;/g) || []).length;
  const comma = (sample.match(/,/g) || []).length;
  const tab = (sample.match(/\t/g) || []).length;
  if (tab > semi && tab > comma) return '\t';
  return semi >= comma ? ';' : ',';
}

function parseCsvLines(text, delimiter) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(cur.trim());
      cur = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cur.trim());
      if (row.some(cell => cell !== '')) rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
    }
  }
  row.push(cur.trim());
  if (row.some(cell => cell !== '')) rows.push(row);
  return rows;
}

function decodeBufferSmart(arrayBuffer) {
  const utf8 = new TextDecoder('utf-8').decode(arrayBuffer);
  // Se houver caractere de substituição (), redecodifica como Windows-1252 (padrão Excel/SED)
  if (utf8.includes('\uFFFD')) {
    return new TextDecoder('windows-1252').decode(arrayBuffer);
  }
  return utf8;
}

function readSpreadsheetToMatrix(file, arrayBuffer) {
  const fileName = String(file?.name || '').toLowerCase();
  const isCsvOrTxt = fileName.endsWith('.csv') || fileName.endsWith('.txt');

  if (isCsvOrTxt || typeof XLSX === 'undefined') {
    const text = decodeBufferSmart(arrayBuffer).replace(/^\uFEFF/, '');
    const delimiter = detectCsvDelimiter(text);
    return parseCsvLines(text, delimiter);
  }

  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
}

function matrixToNormalizedObjects(matrix, expectedKeys) {
  if (!Array.isArray(matrix) || !matrix.length) return [];

  // Localiza automaticamente a linha do cabeçalho (mesmo que haja linhas de título da SED acima)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const normalizedRow = (matrix[i] || []).map(normalizeHeaderKey);
    if (normalizedRow.some(cell => expectedKeys.includes(cell))) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = (matrix[headerRowIdx] || []).map((h, idx) => normalizeHeaderKey(h) || `col_${idx}`);
  const result = [];

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const cells = matrix[r] || [];
    if (!cells.some(c => String(c || '').trim() !== '')) continue;
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = String(cells[idx] ?? '').trim();
    });
    result.push(obj);
  }
  return result;
}

// ==========================================================================
// INVENTÁRIO DE EQUIPAMENTOS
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
    if (typeof appendAuditLog === 'function') appendAuditLog('EQUIPAMENTO_EDITADO', patrimony, '', s.name, `${category} ${brand} ${model}`);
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
    if (typeof appendAuditLog === 'function') appendAuditLog('EQUIPAMENTO_CADASTRADO', patrimony, '', s.name, `${category} #${num}`);
  }

  saveAppState();
  closeModal('equipModal');
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify('Equipamento salvo no inventário!', 'success');
};

window.deleteEquipment = function (equipId) {
  const s = getSchool();
  if (!s) return;
  const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
  if (!eq) return;
  if (!confirm(`Excluir o equipamento #${eq.num} (${eq.patrimony}) do inventário?`)) return;
  s.equipments = s.equipments.filter(e => String(e.id) !== String(equipId));
  if (typeof appendAuditLog === 'function') appendAuditLog('EQUIPAMENTO_EXCLUIDO', eq.patrimony, '', s.name, 'Removido do inventário');
  saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify('Equipamento removido.', 'warning');
};

window.importEquipmentsSpreadsheet = function (event) {
  const file = event.target?.files?.[0];
  const s = getSchool();
  if (!file || !s) {
    if (!s) alert('Selecione ou cadastre uma Unidade Escolar antes de importar.');
    if (event.target) event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const matrix = readSpreadsheetToMatrix(file, e.target.result);
      const equipKeys = ['patrimonio', 'codigo', 'qr', 'qrcode', 'numero', 'num', 'categoria', 'tipo', 'marca', 'modelo', 'serie', 'serial'];
      const rows = matrixToNormalizedObjects(matrix, equipKeys);

      if (!Array.isArray(s.equipments)) s.equipments = [];
      let added = 0;
      let skipped = 0;
      let nextNum = s.equipments.reduce((m, x) => Math.max(m, Number(x.num) || 0), 0) + 1;

      rows.forEach((r, idx) => {
        const pat = (
          r.patrimonio || r.nopatrimonio || r.numpatrimonio ||
          r.codigo || r.qr || r.qrcode || r.tombamento || r.col_0 || ''
        ).trim();

        if (!pat) {
          skipped++;
          return;
        }
        if (s.equipments.some(x => String(x.patrimony).toLowerCase() === pat.toLowerCase())) {
          skipped++;
          return;
        }

        const parsedNum = Number(String(r.numero || r.num || r.n || '').replace(/\D/g, ''));
        s.equipments.push({
          id: 'eq_' + Date.now() + '_' + idx + '_' + added,
          num: parsedNum > 0 ? parsedNum : nextNum++,
          patrimony: pat,
          category: (r.categoria || r.tipo || r.equipamento || 'Chromebook').trim(),
          brand: (r.marca || r.fabricante || '').trim(),
          model: (r.modelo || '').trim(),
          serial: (r.serie || r.serial || r.numeroserie || r.sn || '').trim(),
          status: 'disponivel',
          notes: (r.observacao || r.obs || '').trim(),
          createdAt: new Date().toISOString()
        });
        added++;
      });

      saveAppState();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
      const msg = `${added} equipamento(s) importado(s)${skipped ? ` (${skipped} ignorado(s) por duplicidade ou linha vazia)` : ''}!`;
      if (typeof notify === 'function') notify(msg, added > 0 ? 'success' : 'warning');
      else alert(msg);
    } catch (err) {
      console.error('Erro na importação de equipamentos:', err);
      alert('Erro ao ler planilha de equipamentos: ' + err.message);
    }
    event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};

// ==========================================================================
// TURMAS & ALUNOS
// ==========================================================================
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
  if (typeof notify === 'function') notify('Turma criada com sucesso!', 'success');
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
  if (typeof notify === 'function') notify('Aluno adicionado à turma!', 'success');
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
    if (event.target) event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const matrix = readSpreadsheetToMatrix(file, e.target.result);
      const studentKeys = ['nome', 'aluno', 'nomedoaluno', 'estudante', 'ra', 'matricula', 'chamada', 'numero', 'n'];
      const rows = matrixToNormalizedObjects(matrix, studentKeys);

      if (!Array.isArray(cls.students)) cls.students = [];
      let added = 0;

      rows.forEach((r, idx) => {
        // Suporta cabeçalhos variados (Nome, Nome do Aluno, Estudante) ou fallback para coluna 0/1
        let name = (r.nome || r.nomedoaluno || r.aluno || r.estudante || '').trim();
        let ra = (r.ra || r.matricula || r.registroaluno || '').trim();

        // Caso o CSV não tenha cabeçalho padrão e venha como [Nº, Nome, RA] ou [Nome, RA]
        if (!name) {
          if (r.col_1 && isNaN(Number(r.col_1))) name = r.col_1;
          else if (r.col_0 && isNaN(Number(r.col_0))) name = r.col_0;
        }
        if (!ra) {
          if (r.col_2) ra = r.col_2;
          else if (r.col_1 && name === r.col_0) ra = r.col_1;
        }

        // Ignora linhas que sejam repetição de cabeçalho ou vazias
        if (!name || ['nome', 'aluno', 'nomedoaluno'].includes(normalizeHeaderKey(name))) return;

        // Concatena dígito do RA caso exista coluna separada (padrão SED-SP)
        const digito = (r.digito || r.dig || r.digitodora || '').trim();
        if (ra && digito && !ra.includes('-')) {
          ra = `${ra}-${digito}`;
        }

        const callNum = Number(String(r.chamada || r.numero || r.num || r.n || '').replace(/\D/g, '')) || (cls.students.length + 1);
        const finalRa = ra || `S/RA-${callNum}`;

        // Evita duplicar aluno com mesmo RA ou mesmo nome na turma
        const alreadyExists = cls.students.some(st =>
          (ra && String(st.ra).toLowerCase() === finalRa.toLowerCase()) ||
          String(st.name).toLowerCase() === name.toLowerCase()
        );
        if (alreadyExists) return;

        cls.students.push({
          id: 'stu_' + Date.now() + '_' + idx + '_' + added,
          callNum,
          name,
          ra: finalRa
        });
        added++;
      });

      saveAppState();
      renderClassesView();
      const msg = `${added} aluno(s) importado(s) com sucesso!`;
      if (typeof notify === 'function') notify(msg, added > 0 ? 'success' : 'warning');
      else alert(msg);
    } catch (err) {
      console.error('Erro na importação de alunos:', err);
      alert('Erro ao importar alunos: ' + err.message);
    }
    event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};
