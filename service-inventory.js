// ==========================================================================
// service-inventory.js — SIGE-Tech v71 (Inventário, CSV/XLSX, Turmas & Alunos)
// Consome helpers unificados do service-db.js
// ==========================================================================

(function () {
  function guaranteeSchoolExists() {
    if (!window.appState) window.appState = { schools: [], activeSchoolId: null };
    if (!Array.isArray(window.appState.schools)) window.appState.schools = [];
    if (window.appState.schools.length === 0) {
      const defaultSchool = {
        id: 'sch_default_' + Date.now(),
        name: 'Unidade Escolar Principal',
        cie: '000000',
        de: 'Diretoria de Ensino',
        equipments: [],
        classes: [],
        loans: [],
        bookings: [],
        custodies: [],
        users: [],
        logs: []
      };
      window.appState.schools.push(defaultSchool);
      window.appState.activeSchoolId = defaultSchool.id;
      if (typeof window.saveAppState === 'function') window.saveAppState();
      if (typeof window.populateSchoolSwitcher === 'function') window.populateSchoolSwitcher();
    }
    const sc = window.getSchool();
    window.appState.activeSchoolId = sc.id;
    window.getUnifiedEquipments(sc);
    if (!Array.isArray(sc.classes)) sc.classes = [];
    return sc;
  }

  function normalizeHeaderKey(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  function formatFullRa(raRaw, digitRaw) {
    let ra = String(raRaw || '').trim().replace(/^RA[:\s]*/i, '');
    let dig = String(digitRaw || '').trim().toUpperCase();
    if (!ra) return '';
    if (ra.includes('-')) return ra.toUpperCase();
    return dig ? `${ra}-${dig}` : ra;
  }

  function buildStudentInstitutionalEmail(fullRa, explicitEmail) {
    const cleanEmail = String(explicitEmail || '').trim().toLowerCase();
    if (cleanEmail && cleanEmail.includes('@')) return cleanEmail;
    const digitsOnly = String(fullRa || '').replace(/[^0-9xX]/g, '').toLowerCase();
    if (digitsOnly.length >= 6) return `${digitsOnly.padStart(10, '0')}sp@al.educacao.sp.gov.br`;
    return '';
  }

  function detectCsvDelimiter(text) {
    const sample = text.split(/\r?\n/).slice(0, 15).join('\n');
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
        if (inQuotes && next === '"') { cur += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        row.push(cur.trim()); cur = '';
      } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
        if (ch === '\r' && next === '\n') i++;
        row.push(cur.trim());
        if (row.some(cell => cell !== '')) rows.push(row);
        row = []; cur = '';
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
    return utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(arrayBuffer) : utf8;
  }

  function readSpreadsheetToMatrix(file, arrayBuffer) {
    const fileName = String(file?.name || '').toLowerCase();
    if (fileName.endsWith('.csv') || fileName.endsWith('.txt') || typeof XLSX === 'undefined') {
      const text = decodeBufferSmart(arrayBuffer).replace(/^\uFEFF/, '');
      return parseCsvLines(text, detectCsvDelimiter(text));
    }
    const wb = XLSX.read(arrayBuffer, { type: 'array' });
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
  }

  function matrixToNormalizedObjects(matrix, expectedKeys) {
    if (!Array.isArray(matrix) || !matrix.length) return [];
    let headerRowIdx = -1;
    for (let i = 0; i < Math.min(matrix.length, 15); i++) {
      const normalizedRow = (matrix[i] || []).map(normalizeHeaderKey);
      const matches = normalizedRow.filter(cell => expectedKeys.includes(cell)).length;
      if (matches >= 2 || (matches === 1 && normalizedRow.length <= 3)) {
        headerRowIdx = i; break;
      }
    }
    const startRow = headerRowIdx >= 0 ? headerRowIdx + 1 : 0;
    const headers = headerRowIdx >= 0
      ? (matrix[headerRowIdx] || []).map((h, idx) => normalizeHeaderKey(h) || `col_${idx}`)
      : (matrix[0] || []).map((_, idx) => `col_${idx}`);

    const result = [];
    for (let r = startRow; r < matrix.length; r++) {
      const cells = matrix[r] || [];
      if (!cells.some(c => String(c || '').trim() !== '')) continue;
      const obj = { _rawCells: cells.map(c => String(c ?? '').trim()), _headers: headers, _hasHeader: headerRowIdx >= 0 };
      headers.forEach((h, idx) => { obj[h] = String(cells[idx] ?? '').trim(); });
      result.push(obj);
    }
    return result;
  }

  function ensureInventoryFilterSetup() {
    ['inventoryStatusFilter', 'invStatusFilter'].forEach(id => {
      window.getAllEls(id).forEach(el => {
        if (!el.dataset.bound) {
          el.dataset.bound = '1';
          el.addEventListener('change', () => window.renderInventoryView());
        }
      });
    });
    ['inventorySearchInput', 'invSearchInput'].forEach(id => {
      window.getAllEls(id).forEach(el => {
        if (!el.dataset.bound) {
          el.dataset.bound = '1';
          el.addEventListener('input', () => window.renderInventoryView());
        }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', ensureInventoryFilterSetup);

  const KNOWN_EQUIP_CATEGORIES = ['chromebook','notebook','netbook','ultrabook','laptop','tablet','ipad','celular','smartphone','desktop','computador','pc','monitor','projetor','datashow','carrinho','roteador','impressora'];
  const KNOWN_EQUIP_BRANDS = ['positivo','samsung','lenovo','dell','hp','acer','asus','apple','xiaomi','motorola','multilaser','lg','sony','vaio','compaq','cce','philco','aoc','epson','benq','huawei','realme'];
  const KNOWN_EQUIP_STATUSES = ['disponivel','funcionando','ok','ativo','operacional','bom','emfuncionamento','manutencao','emmanutencao','comdefeito','defeito','quebrado','reparo','assistencia','danificado','extraviado','perdido','roubado','furtado','desaparecido','sumido','emuso','uso','emprestado','posse','termodeposse','baixado','inativo','descartado','sucata'];

  function findFirstMatchingKey(obj, candidates) {
    const keys = Object.keys(obj);
    for (const cand of candidates) {
      if (obj[cand] !== undefined && String(obj[cand]).trim() !== '') return String(obj[cand]).trim();
      const partial = keys.find(k => !k.startsWith('_') && k.includes(cand) && String(obj[k]).trim() !== '');
      if (partial) return String(obj[partial]).trim();
    }
    return '';
  }

  function parseEquipmentRowSmart(r, fallbackNum) {
    const rawCells = (r._rawCells || []).map(c => String(c || '').trim());
    const nonEmpty = rawCells.filter(Boolean);
    if (!nonEmpty.length) return null;
    const normCells = nonEmpty.map(normalizeHeaderKey);
    if (normCells.includes('patrimonio') && (normCells.includes('categoria') || normCells.includes('tipo') || normCells.includes('serie') || normCells.includes('marca'))) return null;

    let numStr = findFirstMatchingKey(r, ['numero','num','item','ordem','id','qtd']);
    let category = findFirstMatchingKey(r, ['categoria','tipo','equipamento','aparelho','dispositivo','descricao']);
    let brand = findFirstMatchingKey(r, ['marca','fabricante']);
    let model = findFirstMatchingKey(r, ['modelo','versao']);
    let patrimony = findFirstMatchingKey(r, ['patrimonio','nopatrimonio','numpatrimonio','tombamento','plaqueta','codigo','cod','qr','qrcode']);
    let serial = findFirstMatchingKey(r, ['numeroserie','numserie','noserie','serie','serial','sn','imei']);
    let invoiceNumber = findFirstMatchingKey(r, ['notafiscal','nf','numeronf','invoice','invoicenumber']);
    let statusRaw = findFirstMatchingKey(r, ['status','situacao','estado','condicao']);
    let notes = findFirstMatchingKey(r, ['observacao','observacoes','obs','notas','local']);

    if (category && /^[0-9-]+$/.test(category)) { if (!patrimony) patrimony = category; category = ''; }
    const usedValues = new Set([numStr, category, brand, model, patrimony, serial, invoiceNumber, statusRaw, notes].filter(Boolean).map(v => v.toLowerCase()));
    const remaining = nonEmpty.filter(val => !usedValues.has(val.toLowerCase()));

    for (let i = 0; i < remaining.length; i++) {
      const val = remaining[i];
      const norm = normalizeHeaderKey(val);
      if (!numStr && i === 0 && /^\d{1,3}$/.test(val)) { numStr = val; continue; }
      if (!category && KNOWN_EQUIP_CATEGORIES.some(cat => norm === cat || norm.includes(cat))) { category = val; continue; }
      if (!brand && KNOWN_EQUIP_BRANDS.some(b => norm === b || norm.startsWith(b))) { brand = val; continue; }
      if (!statusRaw && KNOWN_EQUIP_STATUSES.includes(norm)) { statusRaw = val; continue; }
      const isPureDigits = /^\d{4,14}$/.test(val.replace(/[.\-\s]/g, ''));
      const isAlphaNumCode = /^[A-Za-z0-9\-_/.]{5,30}$/.test(val) && /\d/.test(val);
      if (isPureDigits && !patrimony) { patrimony = val; continue; }
      if (isAlphaNumCode) { if (!serial) { serial = val; continue; } else if (!patrimony) { patrimony = val; continue; } }
      if (!model && val.length >= 2 && !KNOWN_EQUIP_STATUSES.includes(norm)) model = val;
    }

    const emptyTokens = ['-','--','na','n/a','sp','s/p','sn','s/n','sempatrimonio','semserie','nao','nenhum'];
    if (emptyTokens.includes(normalizeHeaderKey(patrimony))) patrimony = '';
    if (emptyTokens.includes(normalizeHeaderKey(serial))) serial = '';
    if (emptyTokens.includes(normalizeHeaderKey(invoiceNumber))) invoiceNumber = '';

    const parsedNum = Number(String(numStr || '').replace(/\D/g, ''));
    return {
      num: parsedNum > 0 ? parsedNum : fallbackNum,
      patrimony,
      category: (category || 'CHROMEBOOK').toUpperCase(),
      brand, model, serial, invoiceNumber,
      status: window.normalizeEquipStatus(statusRaw || 'disponivel'),
      notes
    };
  }

  window.renderInventoryView = function () {
    ensureInventoryFilterSetup();
    const s = guaranteeSchoolExists();
    const tbodies = window.getAllEls('inventoryTableBody');
    if (!tbodies.length) return;

    const searchEl = window.getActiveEl('inventorySearchInput') || window.getActiveEl('invSearchInput');
    const statusEl = window.getActiveEl('inventoryStatusFilter') || window.getActiveEl('invStatusFilter');
    const q = (searchEl?.value || '').trim().toLowerCase();
    const stFilter = window.normalizeEquipStatus(statusEl?.value || 'all');
    const isAdmin = typeof window.isCurrentUserAdmin === 'function' ? window.isCurrentUserAdmin() : true;

    let list = s.equipments.slice();
    if (stFilter !== 'todos') list = list.filter(e => window.normalizeEquipStatus(e.status) === stFilter);
    if (q) {
      list = list.filter(e =>
        [e.num, e.number, e.patrimony, e.patrimonio, e.serial, e.serialNumber, e.sn, e.invoiceNumber, e.notaFiscal, e.brand, e.model, e.category]
          .join(' ').toLowerCase().includes(q)
      );
    }

    document.querySelectorAll('#inventoryCountLabel, .sige-equip-count').forEach(el => {
      el.innerHTML = `Exibindo <strong>${list.length}</strong> de <strong>${s.equipments.length}</strong> equipamento(s) cadastrado(s)`;
    });

    const statusMap = {
      disponivel: '<span class="badge badge-success">✅ Funcionando</span>',
      em_uso: '<span class="badge badge-warning">🏫 Em Uso (Sala)</span>',
      posse: '<span class="badge badge-info">📋 Termo de Posse</span>',
      manutencao: '<span class="badge badge-danger">🛠️ Em Manutenção</span>',
      defeito: '<span class="badge badge-danger">⚠️ Com Defeito</span>',
      extraviado: '<span class="badge badge-danger" style="background:#7f1d1d;color:#fff;">🚨 Extraviado</span>',
      baixado: '<span class="badge badge-secondary">🚫 Baixado</span>'
    };

    const rowsHtml = !list.length
      ? '<tr><td colspan="8" class="muted-hint" style="text-align:center;padding:16px;">Nenhum equipamento encontrado para o filtro selecionado.</td></tr>'
      : list.map(eq => {
          const normStatus = window.normalizeEquipStatus(eq.status);
          const pat = eq.patrimony || eq.patrimonio || '';
          const ser = eq.serial || eq.serialNumber || eq.sn || '';
          const nf = eq.invoiceNumber || eq.notaFiscal || '';
          const numVal = eq.num || eq.number || 0;
          const historyCount = Array.isArray(eq.warrantyHistory) ? eq.warrantyHistory.length : 0;
          return `
            <tr data-equip-id="${window.escapeHtml(eq.id)}">
              <td style="white-space:nowrap;"><strong>#${String(numVal).padStart(2, '0')}</strong></td>
              <td style="white-space:nowrap;">${pat ? `<code>${window.escapeHtml(pat)}</code>` : '<span style="color:#94a3b8;">-</span>'}</td>
              <td><strong>${window.escapeHtml(String(eq.category || 'CHROMEBOOK').toUpperCase())}</strong></td>
              <td>${window.escapeHtml([eq.brand, eq.model].filter(Boolean).join(' / ') || '-')}</td>
              <td><small>${ser ? `<code>${window.escapeHtml(ser)}</code>` : '-'}</small>${historyCount > 0 ? `<div style="font-size:10.5px;color:#b45309;">🔄 ${historyCount} troca(s) em garantia</div>` : ''}</td>
              <td><small>${nf ? window.escapeHtml(nf) : '-'}</small></td>
              <td>
                ${isAdmin ? `
                  <select style="min-width:155px;padding:4px 6px;font-size:12px;" onchange="quickChangeEquipmentStatus('${window.escapeHtml(eq.id)}', this.value)">
                    <option value="disponivel" ${normStatus === 'disponivel' ? 'selected' : ''}>✅ Funcionando</option>
                    <option value="em_uso" ${normStatus === 'em_uso' ? 'selected' : ''}>🏫 Em Uso (Sala)</option>
                    <option value="posse" ${normStatus === 'posse' ? 'selected' : ''}>📋 Termo de Posse</option>
                    <option value="manutencao" ${normStatus === 'manutencao' ? 'selected' : ''}>🛠️ Em Manutenção</option>
                    <option value="defeito" ${normStatus === 'defeito' ? 'selected' : ''}>⚠️ Com Defeito</option>
                    <option value="extraviado" ${normStatus === 'extraviado' ? 'selected' : ''}>🚨 Extraviado</option>
                    <option value="baixado" ${normStatus === 'baixado' ? 'selected' : ''}>🚫 Baixado</option>
                  </select>` : (statusMap[normStatus] || window.escapeHtml(eq.status))}
              </td>
              <td style="white-space:nowrap;">
                ${isAdmin ? `
                  <button type="button" class="btn btn-secondary btn-sm" onclick="openEquipModal('${window.escapeHtml(eq.id)}')">✏️ Editar</button>
                  <button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipment('${window.escapeHtml(eq.id)}')">🗑️ Excluir</button>
                ` : '<span class="muted-hint">Somente leitura</span>'}
              </td>
            </tr>`;
        }).join('');

    tbodies.forEach(tb => { tb.innerHTML = rowsHtml; });
  };

  window.clearAllEquipmentsInventory = function () {
    const s = guaranteeSchoolExists();
    if (!s.equipments.length) return;
    if (!confirm(`Tem certeza que deseja excluir TODOS os ${s.equipments.length} equipamentos do inventário desta escola?`)) return;
    s.equipments = [];
    window.appendAuditLog('INVENTARIO_LIMPO', 'TODOS', '', s.name, 'Inventário limpo para reimportação');
    window.saveAppState();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify('Inventário limpo com sucesso!', 'success');
  };

  window.quickChangeEquipmentStatus = function (equipId, newStatus) {
    const s = guaranteeSchoolExists();
    const eq = s.equipments.find(e => String(e.id) === String(equipId));
    if (!eq) return;
    eq.status = window.normalizeEquipStatus(newStatus);
    window.appendAuditLog('EQUIPAMENTO_STATUS', eq.patrimony || eq.serial || `#${eq.num}`, '', s.name, `Status alterado para ${eq.status}`);
    window.saveAppState();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify(`Status do equipamento #${eq.num} atualizado!`, 'success');
  };

  window.openEquipModal = function (equipId = '') {
    const s = guaranteeSchoolExists();
    document.getElementById('editEquipIdInput').value = equipId || '';
    document.getElementById('equipModalTitle').textContent = equipId ? '✏️ Editar Equipamento' : '💻 Cadastrar Novo Equipamento';
    const catSelect = document.getElementById('eqCategoryInput');
    const nfInput = document.getElementById('sigeEquipInvoiceInput');

    if (equipId) {
      const eq = s.equipments.find(e => String(e.id) === String(equipId));
      if (eq) {
        document.getElementById('eqNumInput').value = eq.num || eq.number || '';
        document.getElementById('eqPatrimonyInput').value = eq.patrimony || eq.patrimonio || '';
        const catVal = String(eq.category || 'CHROMEBOOK').toUpperCase();
        if (catSelect) {
          if (!Array.from(catSelect.options).some(opt => opt.value === catVal)) {
            const opt = document.createElement('option'); opt.value = catVal; opt.textContent = catVal; catSelect.appendChild(opt);
          }
          catSelect.value = catVal;
        }
        document.getElementById('eqBrandInput').value = eq.brand || '';
        document.getElementById('eqModelInput').value = eq.model || '';
        document.getElementById('eqSerialInput').value = eq.serial || eq.serialNumber || eq.sn || '';
        if (nfInput) nfInput.value = eq.invoiceNumber || eq.notaFiscal || '';
        document.getElementById('eqStatusInput').value = window.getEquipStatusLabel(eq.status);
        document.getElementById('eqNotesInput').value = eq.notes || '';
      }
    } else {
      const nextNum = s.equipments.reduce((max, e) => Math.max(max, Number(e.num || e.number) || 0), 0) + 1;
      document.getElementById('eqNumInput').value = nextNum;
      document.getElementById('eqPatrimonyInput').value = '';
      if (catSelect) catSelect.value = 'CHROMEBOOK';
      document.getElementById('eqBrandInput').value = '';
      document.getElementById('eqModelInput').value = '';
      document.getElementById('eqSerialInput').value = '';
      if (nfInput) nfInput.value = '';
      document.getElementById('eqStatusInput').value = 'Funcionando';
      document.getElementById('eqNotesInput').value = '';
    }
    window.openModal('equipModal');
  };

  window.saveEquipment = function () {
    const s = guaranteeSchoolExists();
    const editId = document.getElementById('editEquipIdInput')?.value || '';
    const num = Number(document.getElementById('eqNumInput')?.value || 0);
    const patrimony = (document.getElementById('eqPatrimonyInput')?.value || '').trim();
    const category = (document.getElementById('eqCategoryInput')?.value || 'CHROMEBOOK').toUpperCase();
    const brand = (document.getElementById('eqBrandInput')?.value || '').trim();
    const model = (document.getElementById('eqModelInput')?.value || '').trim();
    const serial = (document.getElementById('eqSerialInput')?.value || '').trim();
    const invoiceNumber = (document.getElementById('sigeEquipInvoiceInput')?.value || '').trim();
    const status = window.normalizeEquipStatus(document.getElementById('eqStatusInput')?.value || 'disponivel');
    const notes = (document.getElementById('eqNotesInput')?.value || '').trim();

    if (!patrimony && !serial) { alert('Informe pelo menos o Número de Patrimônio ou o Número de Série (S/N).'); return; }
    if (editId) {
      const eq = s.equipments.find(e => String(e.id) === String(editId));
      if (eq) Object.assign(eq, { num, patrimony, category, brand, model, serial, invoiceNumber, status, notes });
    } else {
      if (patrimony && s.equipments.some(e => String(e.patrimony || '').toLowerCase() === patrimony.toLowerCase())) { alert('Já existe um equipamento cadastrado com este Patrimônio.'); return; }
      if (!patrimony && serial && s.equipments.some(e => String(e.serial || '').toLowerCase() === serial.toLowerCase())) { alert('Já existe um equipamento cadastrado com este Número de Série (S/N).'); return; }
      s.equipments.push({ id: 'eq_' + Date.now() + '_' + Math.floor(Math.random() * 99999), num, patrimony, category, brand, model, serial, invoiceNumber, status, notes, warrantyHistory: [], createdAt: new Date().toISOString() });
    }
    window.saveAppState();
    window.closeModal('equipModal');
    window.renderInventoryView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify('Equipamento salvo no inventário!', 'success');
  };

  window.deleteEquipment = function (equipId) {
    const s = guaranteeSchoolExists();
    const eq = s.equipments.find(e => String(e.id) === String(equipId));
    if (!eq || !confirm(`Excluir o equipamento #${eq.num} (${eq.patrimony || eq.serial || eq.category}) do inventário?`)) return;
    s.equipments = s.equipments.filter(e => String(e.id) !== String(equipId));
    window.saveAppState();
    window.renderInventoryView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
  };

  window.importEquipmentsSpreadsheet = function (event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const s = guaranteeSchoolExists();
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const matrix = readSpreadsheetToMatrix(file, e.target.result);
        const rows = matrixToNormalizedObjects(matrix, ['patrimonio','nopatrimonio','numpatrimonio','tombamento','plaqueta','numero','num','item','categoria','tipo','equipamento','marca','fabricante','modelo','serie','serial','numeroserie','numserie','sn','notafiscal','nf','status','situacao']);
        if (!rows.length) { alert('O arquivo CSV/XLSX parece estar vazio ou em formato ilegível.'); return; }
        let added = 0, updated = 0;
        let nextNum = s.equipments.reduce((m, x) => Math.max(m, Number(x.num || x.number) || 0), 0) + 1;
        const baseTs = Date.now();
        rows.forEach((r, idx) => {
          const parsed = parseEquipmentRowSmart(r, nextNum);
          if (!parsed) return;
          const existing = (parsed.patrimony && s.equipments.find(x => String(x.patrimony || '').toLowerCase() === parsed.patrimony.toLowerCase()))
            || (!parsed.patrimony && parsed.serial && s.equipments.find(x => String(x.serial || '').toLowerCase() === parsed.serial.toLowerCase()));
          if (existing) {
            if (parsed.category) existing.category = parsed.category;
            if (parsed.brand) existing.brand = parsed.brand;
            if (parsed.model) existing.model = parsed.model;
            if (parsed.patrimony) existing.patrimony = parsed.patrimony;
            if (parsed.serial) existing.serial = parsed.serial;
            if (parsed.invoiceNumber) existing.invoiceNumber = parsed.invoiceNumber;
            if (parsed.notes) existing.notes = parsed.notes;
            updated++; return;
          }
          if (parsed.num >= nextNum) nextNum = parsed.num + 1; else parsed.num = nextNum++;
          s.equipments.push({ id: `eq_${baseTs}_${idx}_${added}_${Math.floor(Math.random() * 9999)}`, ...parsed, warrantyHistory: [], createdAt: new Date().toISOString() });
          added++;
        });
        window.saveAppState();
        window.renderInventoryView();
        if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
        window.notify(`${added} equipamento(s) importado(s)${updated > 0 ? ` e ${updated} atualizado(s)` : ''}! Total: ${s.equipments.length}.`, 'success');
      } catch (err) {
        alert('Erro ao ler CSV/XLSX de equipamentos: ' + err.message);
      } finally {
        if (event.target) event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  window._selectedClassIdCache = '';

  window.renderClassesView = function () {
    const s = guaranteeSchoolExists();
    const activeSel = window.getActiveEl('studentsClassSelect');
    let targetClassId = activeSel?.value || window._selectedClassIdCache || '';
    if ((!targetClassId || !s.classes.some(c => String(c.id) === String(targetClassId))) && s.classes.length > 0) targetClassId = s.classes[0].id;
    window._selectedClassIdCache = targetClassId || '';

    const optionsHtml = !s.classes.length
      ? '<option value="">Nenhuma turma cadastrada — clique em "+ Nova Turma"</option>'
      : '<option value="">Selecione uma turma para gerenciar alunos...</option>' + s.classes.map(c => `<option value="${window.escapeHtml(c.id)}">${window.escapeHtml(c.name)} (${window.escapeHtml(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('');

    window.getAllEls('studentsClassSelect').forEach(sel => {
      sel.innerHTML = optionsHtml;
      if (targetClassId) sel.value = targetClassId;
      if (!sel.dataset.syncBound) {
        sel.dataset.syncBound = '1';
        sel.addEventListener('change', ev => {
          window._selectedClassIdCache = ev.target.value;
          window.getAllEls('studentsClassSelect').forEach(other => { if (other !== ev.target) other.value = ev.target.value; });
          window.renderStudentsTableForSelectedClass();
        });
      }
    });

    const gridHtml = !s.classes.length
      ? '<p class="muted-hint">Nenhuma turma cadastrada ainda. Clique em <strong>"➕ Nova Turma"</strong> no canto superior direito.</p>'
      : s.classes.map(c => `
        <div class="kpi-card" style="cursor:pointer;${String(c.id) === String(targetClassId) ? 'border:2px solid #1d4ed8;background:#eff6ff;' : ''}" onclick="selectClassForStudents('${window.escapeHtml(c.id)}')">
          <div style="display:flex;justify-content:space-between;align-items:center;"><strong>🎓 ${window.escapeHtml(c.name)}</strong><span class="badge badge-info">${window.escapeHtml(c.period || 'Manhã')}</span></div>
          <p class="muted-hint" style="margin:6px 0 0 0;">${(c.students || []).length} aluno(s) matriculado(s)</p>
        </div>`).join('');
    window.getAllEls('classesCardsGrid').forEach(g => { g.innerHTML = gridHtml; });
    window.renderStudentsTableForSelectedClass();
  };

  window.selectClassForStudents = function (classId) {
    window._selectedClassIdCache = classId;
    window.getAllEls('studentsClassSelect').forEach(sel => { sel.value = classId; });
    window.renderClassesView();
  };

  window.renderStudentsTableForSelectedClass = function () {
    const s = guaranteeSchoolExists();
    const tbodies = window.getAllEls('studentsTableBody');
    if (!tbodies.length) return;
    const classId = window.getActiveEl('studentsClassSelect')?.value || window._selectedClassIdCache || '';
    let html = '';
    if (!classId) {
      html = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Crie ou selecione uma turma acima para visualizar e cadastrar alunos.</td></tr>';
    } else {
      const cls = s.classes.find(c => String(c.id) === String(classId));
      const students = cls?.students || [];
      html = !students.length
        ? '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Nenhum aluno cadastrado nesta turma.</td></tr>'
        : students.map((st, idx) => {
            const fullRa = formatFullRa(st.ra, st.digit);
            const email = st.email || buildStudentInstitutionalEmail(fullRa, '');
            return `<tr><td>${st.callNum || idx + 1}</td><td><strong>${window.escapeHtml(st.name)}</strong></td><td><code>${window.escapeHtml(fullRa || '-')}</code></td><td><small>${window.escapeHtml(email || '-')}</small></td><td style="white-space:nowrap;"><button type="button" class="btn btn-secondary btn-sm" onclick="openEditStudentModal('${window.escapeHtml(cls.id)}', '${window.escapeHtml(st.id)}')">Editar</button> <button type="button" class="btn btn-danger btn-sm" onclick="removeStudentFromClass('${window.escapeHtml(cls.id)}', '${window.escapeHtml(st.id)}')">Remover</button></td></tr>`;
          }).join('');
    }
    tbodies.forEach(tb => { tb.innerHTML = html; });
  };

  window.openNewClassModal = function () {
    guaranteeSchoolExists();
    const nameEl = document.getElementById('newClassNameInput');
    const perEl = document.getElementById('newClassPeriodSelect');
    if (nameEl) nameEl.value = '';
    if (perEl) perEl.value = 'Manhã';
    window.openModal('newClassModal');
  };

  window.saveNewClass = function () {
    const s = guaranteeSchoolExists();
    const name = (document.getElementById('newClassNameInput')?.value || '').trim();
    const period = document.getElementById('newClassPeriodSelect')?.value || 'Manhã';
    if (!name) { alert('Informe o nome da turma.'); return; }
    const cls = { id: 'cls_' + Date.now() + '_' + Math.floor(Math.random() * 999), name, period, students: [] };
    s.classes.push(cls);
    window._selectedClassIdCache = cls.id;
    window.saveAppState();
    window.closeModal('newClassModal');
    window.renderClassesView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify(`Turma "${name}" criada com sucesso!`, 'success');
  };

  window.addStudentToSelectedClass = function (event) {
    if (event) event.preventDefault();
    const s = guaranteeSchoolExists();
    const classId = window.getActiveEl('studentsClassSelect')?.value || window._selectedClassIdCache || '';
    const cls = s.classes.find(c => String(c.id) === String(classId));
    if (!cls) { alert('Selecione uma turma antes de adicionar alunos.'); return; }
    const form = event?.target?.closest('form');
    const nameInput = form?.querySelector('#newStudentNameInput') || window.getActiveEl('newStudentNameInput');
    const raInputEl = form?.querySelector('#newStudentRaInput') || window.getActiveEl('newStudentRaInput');
    const emailInputEl = form?.querySelector('#newStudentEmailInput') || window.getActiveEl('newStudentEmailInput');
    const name = (nameInput?.value || '').trim();
    const raInput = (raInputEl?.value || '').trim();
    if (!name || !raInput) { alert('Informe o Nome Completo e o RA com Dígito do aluno.'); return; }
    const fullRa = formatFullRa(raInput, '');
    const email = buildStudentInstitutionalEmail(fullRa, (emailInputEl?.value || '').trim());
    if (!Array.isArray(cls.students)) cls.students = [];
    cls.students.push({ id: 'stu_' + Date.now() + '_' + Math.floor(Math.random() * 999), callNum: cls.students.length + 1, name, ra: fullRa, email });
    window.saveAppState();
    window.getAllEls('newStudentNameInput').forEach(el => { el.value = ''; });
    window.getAllEls('newStudentRaInput').forEach(el => { el.value = ''; });
    window.getAllEls('newStudentEmailInput').forEach(el => { el.value = ''; });
    if (nameInput) nameInput.focus();
    window.renderClassesView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify(`Aluno "${name}" adicionado à turma ${cls.name}!`, 'success');
  };

  window.openEditStudentModal = function (classId, studentId) {
    const s = guaranteeSchoolExists();
    const cls = s.classes.find(c => String(c.id) === String(classId));
    const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
    if (!st) return;
    const fullRa = formatFullRa(st.ra, st.digit);
    document.getElementById('editStudentClassIdInput').value = cls.id;
    document.getElementById('editStudentIdInput').value = st.id;
    document.getElementById('editStudentNameInput').value = st.name || '';
    document.getElementById('editStudentRaInput').value = fullRa || '';
    document.getElementById('editStudentEmailInput').value = st.email || buildStudentInstitutionalEmail(fullRa, '');
    window.openModal('editStudentModal');
  };

  window.saveEditedStudent = function () {
    const s = guaranteeSchoolExists();
    const cls = s.classes.find(c => String(c.id) === String(document.getElementById('editStudentClassIdInput')?.value || ''));
    const st = (cls?.students || []).find(x => String(x.id) === String(document.getElementById('editStudentIdInput')?.value || ''));
    if (!st) return;
    const name = (document.getElementById('editStudentNameInput')?.value || '').trim();
    const raVal = (document.getElementById('editStudentRaInput')?.value || '').trim();
    if (!name || !raVal) { alert('Nome e RA são obrigatórios.'); return; }
    st.name = name; st.ra = formatFullRa(raVal, ''); st.digit = '';
    st.email = buildStudentInstitutionalEmail(st.ra, (document.getElementById('editStudentEmailInput')?.value || '').trim());
    window.saveAppState();
    window.closeModal('editStudentModal');
    window.renderClassesView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    window.notify('Dados do aluno atualizados!', 'success');
  };

  window.removeStudentFromClass = function (classId, studentId) {
    const s = guaranteeSchoolExists();
    const cls = s.classes.find(c => String(c.id) === String(classId));
    if (!cls) return;
    cls.students = (cls.students || []).filter(st => String(st.id) !== String(studentId));
    window.saveAppState();
    window.renderClassesView();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
  };

  window.importStudentsSpreadsheet = function (event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const s = guaranteeSchoolExists();
    const cls = s.classes.find(c => String(c.id) === String(window.getActiveEl('studentsClassSelect')?.value || window._selectedClassIdCache || s.classes?.[0]?.id || ''));
    if (!cls) { alert('Crie uma turma antes de importar o arquivo CSV de alunos.'); if (event.target) event.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const rows = matrixToNormalizedObjects(readSpreadsheetToMatrix(file, e.target.result), ['nome','aluno','nomedoaluno','estudante','ra','matricula','digito','dig','dv','email','chamada','numero','n']);
        if (!rows.length) { alert('O arquivo CSV/XLSX de alunos está vazio.'); return; }
        if (!Array.isArray(cls.students)) cls.students = [];
        let added = 0, updated = 0;
        rows.forEach((r, idx) => {
          const raw = r._rawCells || [];
          let name = (r.nome || r.nomedoaluno || r.aluno || r.estudante || '').trim() || raw.find(cell => cell && !cell.includes('@') && isNaN(Number(cell.replace(/[-.\s]/g, ''))) && cell.length >= 3) || '';
          let raBase = (r.ra || r.matricula || r.registroaluno || '').trim();
          let digito = (r.digito || r.dig || r.dv || r.digitodora || r.digra || '').trim();
          let emailRaw = (r.email || r.emailinstitucional || r.emailaluno || r.correio || '').trim() || raw.find(cell => cell && cell.includes('@')) || '';
          if (!raBase) {
            const raIdx = raw.findIndex(cell => cell && cell !== name && /^\d{6,12}(-[0-9xX])?$/.test(cell.trim()));
            if (raIdx >= 0) { raBase = raw[raIdx].trim(); if (!digito && !raBase.includes('-') && raw[raIdx + 1] && /^[0-9xX]$/.test(raw[raIdx + 1].trim())) digito = raw[raIdx + 1].trim(); }
          }
          if (!name || ['nome','aluno','nomedoaluno','estudante'].includes(normalizeHeaderKey(name))) return;
          const callNum = Number(String(r.chamada || r.numero || r.num || r.n || '').replace(/\D/g, '')) || (cls.students.length + 1);
          const fullRa = formatFullRa(raBase, digito) || `S/RA-${callNum}`;
          const finalEmail = buildStudentInstitutionalEmail(fullRa, emailRaw);
          const raRoot = fullRa.split('-')[0];
          const existing = cls.students.find(st => String(st.name).toLowerCase() === name.toLowerCase() || (raRoot && String(st.ra).split('-')[0] === raRoot));
          if (existing) { existing.ra = fullRa; existing.email = finalEmail || existing.email; if (callNum) existing.callNum = callNum; updated++; }
          else { cls.students.push({ id: 'stu_' + Date.now() + '_' + idx + '_' + added, callNum, name, ra: fullRa, email: finalEmail }); added++; }
        });
        window.saveAppState();
        window.renderClassesView();
        if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
        window.notify(`Importação concluída na turma ${cls.name}: ${added} novo(s), ${updated} atualizado(s)!`, 'success');
      } catch (err) {
        alert('Erro ao ler CSV/XLSX de alunos: ' + err.message);
      } finally {
        if (event.target) event.target.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };
})();
