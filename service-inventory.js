// ==========================================================================
// service-inventory.js — SIGE-Tech v68 (Inventário Geral +100 CSV/XLSX,
//                        Mapeamento Inteligente de Colunas, Turmas & Alunos)
// ==========================================================================

function normalizeHeaderKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeEquipStatus(rawStatus) {
  const key = normalizeHeaderKey(rawStatus);
  if (!key || key === 'todos' || key === 'all') return 'todos';
  if (['disponivel', 'funcionando', 'ok', 'ativo', 'operacional', 'bom', 'emfuncionamento'].includes(key)) return 'disponivel';
  if (['manutencao', 'emmanutencao', 'defeito', 'quebrado', 'reparo', 'assistencia', 'danificado'].includes(key)) return 'manutencao';
  if (['extraviado', 'perdido', 'roubado', 'furtado', 'desaparecido', 'sumido'].includes(key)) return 'extraviado';
  if (['emuso', 'uso', 'emprestado', 'sala', 'aula'].includes(key)) return 'em_uso';
  if (['posse', 'termodeposse', 'cautela', 'custodia'].includes(key)) return 'posse';
  if (['baixado', 'inativo', 'descartado', 'sucata'].includes(key)) return 'baixado';
  return 'disponivel';
}

function formatFullRa(raRaw, digitRaw) {
  let ra = String(raRaw || '').trim().replace(/^RA[:\s]*/i, '');
  let dig = String(digitRaw || '').trim().toUpperCase();
  if (!ra) return '';
  if (ra.includes('-')) return ra.toUpperCase();
  if (dig) return `${ra}-${dig}`;
  return ra;
}

function buildStudentInstitutionalEmail(fullRa, explicitEmail) {
  const cleanEmail = String(explicitEmail || '').trim().toLowerCase();
  if (cleanEmail && cleanEmail.includes('@')) return cleanEmail;
  const digitsOnly = String(fullRa || '').replace(/[^0-9xX]/g, '').toLowerCase();
  if (digitsOnly.length >= 6) {
    const padded = digitsOnly.padStart(10, '0');
    return `${padded}sp@al.educacao.sp.gov.br`;
  }
  return '';
}

function detectCsvDelimiter(text) {
  const sample = text.split(/?
/).slice(0, 15).join('
');
  const semi = (sample.match(/;/g) || []).length;
  const comma = (sample.match(/,/g) || []).length;
  const tab = (sample.match(/	/g) || []).length;
  if (tab > semi && tab > comma) return '	';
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
    } else if ((ch === '
' || ch === '') && !inQuotes) {
      if (ch === '' && next === '
') i++;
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
  if (utf8.includes('�')) {
    return new TextDecoder('windows-1252').decode(arrayBuffer);
  }
  return utf8;
}

function readSpreadsheetToMatrix(file, arrayBuffer) {
  const fileName = String(file?.name || '').toLowerCase();
  const isCsvOrTxt = fileName.endsWith('.csv') || fileName.endsWith('.txt');

  if (isCsvOrTxt || typeof XLSX === 'undefined') {
    const text = decodeBufferSmart(arrayBuffer).replace(/^﻿/, '');
    const delimiter = detectCsvDelimiter(text);
    return parseCsvLines(text, delimiter);
  }

  const wb = XLSX.read(arrayBuffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
}

function matrixToNormalizedObjects(matrix, expectedKeys) {
  if (!Array.isArray(matrix) || !matrix.length) return [];

  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const normalizedRow = (matrix[i] || []).map(normalizeHeaderKey);
    const matches = normalizedRow.filter(cell => expectedKeys.includes(cell)).length;
    if (matches >= 2 || (matches === 1 && normalizedRow.length <= 3)) {
      headerRowIdx = i;
      break;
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
    const obj = {
      _rawCells: cells.map(c => String(c ?? '').trim()),
      _headers: headers,
      _hasHeader: headerRowIdx >= 0
    };
    headers.forEach((h, idx) => {
      obj[h] = String(cells[idx] ?? '').trim();
    });
    result.push(obj);
  }
  return result;
}

function ensureInventoryFilterSetup() {
  const statusSelect = document.getElementById('invStatusFilter');
  if (statusSelect && !statusSelect.dataset.bound) {
    statusSelect.dataset.bound = '1';
    statusSelect.addEventListener('change', () => window.renderInventoryView());
  }

  const searchInput = document.getElementById('invSearchInput');
  if (searchInput && !searchInput.dataset.bound) {
    searchInput.dataset.bound = '1';
    searchInput.addEventListener('input', () => window.renderInventoryView());
  }
}

document.addEventListener('DOMContentLoaded', () => {
  ensureInventoryFilterSetup();
});

// ==========================================================================
// CLASSIFICAÇÃO INTELIGENTE DE COLUNAS DE EQUIPAMENTOS (CSV / XLSX)
// ==========================================================================
const KNOWN_EQUIP_CATEGORIES = [
  'chromebook', 'notebook', 'netbook', 'ultrabook', 'laptop',
  'tablet', 'ipad', 'celular', 'smartphone', 'desktop', 'computador',
  'pc', 'monitor', 'projetor', 'datashow', 'carrinho', 'roteador', 'impressora'
];

const KNOWN_EQUIP_BRANDS = [
  'positivo', 'samsung', 'lenovo', 'dell', 'hp', 'acer', 'asus',
  'apple', 'xiaomi', 'motorola', 'multilaser', 'lg', 'sony', 'vaio',
  'compaq', 'cce', 'philco', 'aoc', 'epson', 'benq', 'huawei', 'realme'
];

const KNOWN_EQUIP_STATUSES = [
  'disponivel', 'funcionando', 'ok', 'ativo', 'operacional', 'bom', 'emfuncionamento',
  'manutencao', 'emmanutencao', 'defeito', 'quebrado', 'reparo', 'assistencia', 'danificado',
  'extraviado', 'perdido', 'roubado', 'furtado', 'desaparecido', 'sumido',
  'emuso', 'uso', 'emprestado', 'posse', 'termodeposse', 'baixado', 'inativo', 'descartado', 'sucata'
];

function findFirstMatchingKey(obj, candidates) {
  const keys = Object.keys(obj);
  for (const cand of candidates) {
    if (obj[cand] !== undefined && String(obj[cand]).trim() !== '') {
      return String(obj[cand]).trim();
    }
    const partial = keys.find(k => !k.startsWith('_') && k.includes(cand) && String(obj[k]).trim() !== '');
    if (partial) return String(obj[partial]).trim();
  }
  return '';
}

function parseEquipmentRowSmart(r, fallbackNum) {
  const rawCells = (r._rawCells || []).map(c => String(c || '').trim());
  const nonEmpty = rawCells.filter(Boolean);
  if (!nonEmpty.length) return null;

  // Ignora linhas repetidas de cabeçalho no meio do arquivo
  const normCells = nonEmpty.map(normalizeHeaderKey);
  if (
    normCells.includes('patrimonio') &&
    (normCells.includes('categoria') || normCells.includes('tipo') || normCells.includes('serie') || normCells.includes('marca'))
  ) {
    return null;
  }

  // 1. Extração por cabeçalho explícito (quando o CSV/XLSX possui cabeçalho)
  let numStr = findFirstMatchingKey(r, ['numero', 'num', 'item', 'ordem', 'id', 'qtd']);
  let category = findFirstMatchingKey(r, ['categoria', 'tipo', 'equipamento', 'aparelho', 'dispositivo', 'descricao']);
  let brand = findFirstMatchingKey(r, ['marca', 'fabricante']);
  let model = findFirstMatchingKey(r, ['modelo', 'versao']);
  let patrimony = findFirstMatchingKey(r, ['patrimonio', 'nopatrimonio', 'numpatrimonio', 'tombamento', 'plaqueta', 'codigo', 'cod', 'qr', 'qrcode']);
  let serial = findFirstMatchingKey(r, ['numeroserie', 'numserie', 'noserie', 'serie', 'serial', 'sn', 'imei']);
  let statusRaw = findFirstMatchingKey(r, ['status', 'situacao', 'estado', 'condicao']);
  let notes = findFirstMatchingKey(r, ['observacao', 'observacoes', 'obs', 'notas', 'local']);

  // Evita que "categoria" tenha recebido por engano um número puro ou código
  if (category && /^[0-9-]+$/.test(category)) {
    if (!patrimony) patrimony = category;
    category = '';
  }

  // 2. Fallback inteligente por análise semântica das células (quando o CSV não tem cabeçalho ou colunas vieram sem nome)
  const usedValues = new Set(
    [numStr, category, brand, model, patrimony, serial, statusRaw, notes]
      .filter(Boolean)
      .map(v => v.toLowerCase())
  );

  const remaining = nonEmpty.filter(val => !usedValues.has(val.toLowerCase()));

  for (let i = 0; i < remaining.length; i++) {
    const val = remaining[i];
    const norm = normalizeHeaderKey(val);

    // Detecta número sequencial curto (1 a 999) na primeira coluna
    if (!numStr && i === 0 && /^\d{1,3}$/.test(val)) {
      numStr = val;
      continue;
    }

    // Detecta Categoria / Tipo de Equipamento
    if (!category && KNOWN_EQUIP_CATEGORIES.some(cat => norm === cat || norm.includes(cat))) {
      category = val;
      continue;
    }

    // Detecta Marca
    if (!brand && KNOWN_EQUIP_BRANDS.some(b => norm === b || norm.startsWith(b))) {
      brand = val;
      continue;
    }

    // Detecta Status
    if (!statusRaw && KNOWN_EQUIP_STATUSES.includes(norm)) {
      statusRaw = val;
      continue;
    }

    // Detecta Patrimônio vs Número de Série (S/N)
    const isPureDigits = /^\d{4,14}$/.test(val.replace(/[.\-\s]/g, ''));
    const isAlphaNumCode = /^[A-Za-z0-9\-_/.]{5,30}$/.test(val) && /\d/.test(val);

    if (isPureDigits && !patrimony) {
      patrimony = val;
      continue;
    }

    if (isAlphaNumCode) {
      if (!serial) {
        serial = val;
        continue;
      } else if (!patrimony) {
        patrimony = val;
        continue;
      }
    }

    // Se sobrou texto descritivo e ainda não há modelo, preenche modelo
    if (!model && val.length >= 2 && !KNOWN_EQUIP_STATUSES.includes(norm)) {
      model = val;
    }
  }

  // Limpa placeholders comuns de vazio ("-", "n/a", "sem patrimonio", "s/p", "s/n")
  const emptyTokens = ['-', '--', 'na', 'n/a', 'sp', 's/p', 'sn', 's/n', 'sempatrimonio', 'semserie', 'nao', 'nenhum'];
  if (emptyTokens.includes(normalizeHeaderKey(patrimony))) patrimony = '';
  if (emptyTokens.includes(normalizeHeaderKey(serial))) serial = '';

  const parsedNum = Number(String(numStr || '').replace(/\D/g, ''));
  const finalNum = parsedNum > 0 ? parsedNum : fallbackNum;

  return {
    num: finalNum,
    patrimony,
    category: category || 'Chromebook',
    brand,
    model,
    serial,
    status: normalizeEquipStatus(statusRaw || 'disponivel'),
    notes
  };
}

// ==========================================================================
// INVENTÁRIO DE EQUIPAMENTOS
// ==========================================================================
window.renderInventoryView = function () {
  ensureInventoryFilterSetup();

  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.equipments)) s.equipments = [];

  const tbody = document.getElementById('inventoryTableBody');
  if (!tbody) return;

  const q = (document.getElementById('invSearchInput')?.value || '').trim().toLowerCase();
  const stFilter = normalizeEquipStatus(document.getElementById('invStatusFilter')?.value || 'todos');
  const isAdmin = isCurrentUserAdmin();

  let list = s.equipments.slice();
  if (stFilter !== 'todos') {
    list = list.filter(e => normalizeEquipStatus(e.status || 'disponivel') === stFilter);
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

  // Atualiza contador visual se existir ou cria discretamente
  let countBanner = document.getElementById('invTotalCountBanner');
  if (!countBanner && tbody.closest('.card-box')) {
    countBanner = document.createElement('div');
    countBanner.id = 'invTotalCountBanner';
    countBanner.style.cssText = 'font-size:12px;color:#475569;margin-bottom:8px;font-weight:700;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;';
    tbody.closest('.table-responsive').before(countBanner);
  }
  if (countBanner) {
    countBanner.innerHTML = `
      <span>Exibindo <strong>${list.length}</strong> de <strong>${s.equipments.length}</strong> equipamento(s) cadastrado(s)</span>
      ${isAdmin && s.equipments.length > 0 ? `<button type="button" class="btn btn-outline btn-sm" style="color:#dc2626;border-color:#fca5a5;font-size:11px;padding:3px 8px;" onclick="clearAllEquipmentsInventory()">🗑️ Limpar Todo Inventário</button>` : ''}
    `;
  }

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="muted-hint" style="text-align:center;padding:16px;">Nenhum equipamento encontrado para o filtro selecionado.</td></tr>';
    return;
  }

  const statusMap = {
    disponivel: '<span class="badge badge-success">Funcionando (Disponível)</span>',
    em_uso: '<span class="badge badge-warning">Em Uso (Sala)</span>',
    posse: '<span class="badge badge-info">Termo de Posse</span>',
    manutencao: '<span class="badge badge-danger">Em Manutenção</span>',
    extraviado: '<span class="badge badge-danger" style="background:#7f1d1d;color:#fff;">Extraviado</span>',
    baixado: '<span class="badge badge-secondary">Baixado</span>'
  };

  tbody.innerHTML = list.map(eq => {
    const normStatus = normalizeEquipStatus(eq.status || 'disponivel');
    return `
    <tr>
      <td><strong>#${String(eq.num || 0).padStart(2, '0')}</strong></td>
      <td>${eq.patrimony ? `<code>${escapeHtml(eq.patrimony)}</code>` : '<span style="color:#94a3b8;">-</span>'}</td>
      <td>${escapeHtml(eq.category || 'Chromebook')}</td>
      <td>${escapeHtml([eq.brand, eq.model].filter(Boolean).join(' ') || '-')}</td>
      <td><small>${eq.serial ? `<code>${escapeHtml(eq.serial)}</code>` : '-'}</small></td>
      <td>
        ${isAdmin ? `
          <select style="min-width:165px;padding:4px 6px;font-size:12px;" onchange="quickChangeEquipmentStatus('${eq.id}', this.value)">
            <option value="disponivel" ${normStatus === 'disponivel' ? 'selected' : ''}>✅ Funcionando</option>
            <option value="em_uso" ${normStatus === 'em_uso' ? 'selected' : ''}>🏫 Em Uso (Sala)</option>
            <option value="posse" ${normStatus === 'posse' ? 'selected' : ''}>📋 Termo de Posse</option>
            <option value="manutencao" ${normStatus === 'manutencao' ? 'selected' : ''}>🛠️ Em Manutenção</option>
            <option value="extraviado" ${normStatus === 'extraviado' ? 'selected' : ''}>🚨 Extraviado</option>
            <option value="baixado" ${normStatus === 'baixado' ? 'selected' : ''}>📦 Baixado</option>
          </select>
        ` : (statusMap[normStatus] || escapeHtml(eq.status))}
      </td>
      <td style="white-space:nowrap;">
        ${isAdmin ? `
          <button type="button" class="btn btn-secondary btn-sm" onclick="openEquipModal('${eq.id}')">Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipment('${eq.id}')">Excluir</button>
        ` : '<span class="muted-hint">Somente leitura</span>'}
      </td>
    </tr>
  `;
  }).join('');
};

window.clearAllEquipmentsInventory = function () {
  const s = getSchool();
  if (!s || !Array.isArray(s.equipments) || !s.equipments.length) return;
  if (!confirm(`Tem certeza que deseja excluir TODOS os ${s.equipments.length} equipamentos do inventário desta escola para reimportar a planilha?`)) return;
  s.equipments = [];
  if (typeof appendAuditLog === 'function') appendAuditLog('INVENTARIO_LIMPO', 'TODOS', '', s.name, 'Inventário limpo para reimportação');
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify('Inventário limpo com sucesso!', 'success');
};

window.quickChangeEquipmentStatus = function (equipId, newStatus) {
  const s = getSchool();
  if (!s) return;
  const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
  if (!eq) return;
  eq.status = normalizeEquipStatus(newStatus);
  if (typeof appendAuditLog === 'function') appendAuditLog('EQUIPAMENTO_STATUS', eq.patrimony || eq.serial || `#${eq.num}`, '', s.name, `Status alterado para ${eq.status}`);
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify(`Status do equipamento #${eq.num} atualizado!`, 'success');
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
      document.getElementById('eqStatusInput').value = normalizeEquipStatus(eq.status || 'disponivel');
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
  const status = normalizeEquipStatus(document.getElementById('eqStatusInput')?.value || 'disponivel');
  const notes = (document.getElementById('eqNotesInput')?.value || '').trim();

  if (!patrimony && !serial) {
    alert('Informe pelo menos o Número de Patrimônio ou o Número de Série (S/N).');
    return;
  }

  if (editId) {
    const eq = s.equipments.find(e => String(e.id) === String(editId));
    if (eq) Object.assign(eq, { num, patrimony, category, brand, model, serial, status, notes });
  } else {
    if (patrimony && s.equipments.some(e => String(e.patrimony || '').toLowerCase() === patrimony.toLowerCase())) {
      alert('Já existe um equipamento cadastrado com este Patrimônio.');
      return;
    }
    if (!patrimony && serial && s.equipments.some(e => String(e.serial || '').toLowerCase() === serial.toLowerCase())) {
      alert('Já existe um equipamento cadastrado com este Número de Série (S/N).');
      return;
    }
    s.equipments.push({
      id: 'eq_' + Date.now() + '_' + Math.floor(Math.random() * 99999),
      num, patrimony, category, brand, model, serial, status, notes,
      createdAt: new Date().toISOString()
    });
  }

  if (typeof saveAppState === 'function') saveAppState();
  closeModal('equipModal');
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify('Equipamento salvo no inventário!', 'success');
};

window.deleteEquipment = function (equipId) {
  const s = getSchool();
  if (!s) return;
  const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
  if (!eq) return;
  if (!confirm(`Excluir o equipamento #${eq.num} (${eq.patrimony || eq.serial || eq.category}) do inventário?`)) return;
  s.equipments = s.equipments.filter(e => String(e.id) !== String(equipId));
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
};

window.importEquipmentsSpreadsheet = function (event) {
  const file = event?.target?.files?.[0];
  const s = getSchool();
  if (!file || !s) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const matrix = readSpreadsheetToMatrix(file, e.target.result);
      const equipKeys = [
        'patrimonio', 'nopatrimonio', 'numpatrimonio', 'tombamento', 'plaqueta',
        'numero', 'num', 'item', 'categoria', 'tipo', 'equipamento',
        'marca', 'fabricante', 'modelo', 'serie', 'serial', 'numeroserie', 'numserie', 'sn', 'status', 'situacao'
      ];
      const rows = matrixToNormalizedObjects(matrix, equipKeys);

      if (!Array.isArray(s.equipments)) s.equipments = [];
      let added = 0;
      let updated = 0;
      let nextNum = s.equipments.reduce((m, x) => Math.max(m, Number(x.num) || 0), 0) + 1;
      const baseTs = Date.now();

      rows.forEach((r, idx) => {
        const parsed = parseEquipmentRowSmart(r, nextNum);
        if (!parsed) return;

        // Verifica duplicidade real apenas quando há Patrimônio ou S/N específico preenchido
        const existingByPat = parsed.patrimony
          ? s.equipments.find(x => String(x.patrimony || '').toLowerCase() === parsed.patrimony.toLowerCase())
          : null;
        const existingBySerial = !existingByPat && parsed.serial
          ? s.equipments.find(x => String(x.serial || '').toLowerCase() === parsed.serial.toLowerCase())
          : null;

        const existing = existingByPat || existingBySerial;
        if (existing) {
          // Atualiza dados faltantes (ex: preenche S/N, Marca, Modelo ou Categoria)
          if (parsed.category) existing.category = parsed.category;
          if (parsed.brand) existing.brand = parsed.brand;
          if (parsed.model) existing.model = parsed.model;
          if (parsed.patrimony) existing.patrimony = parsed.patrimony;
          if (parsed.serial) existing.serial = parsed.serial;
          if (parsed.notes) existing.notes = parsed.notes;
          updated++;
          return;
        }

        if (parsed.num >= nextNum) {
          nextNum = parsed.num + 1;
        } else {
          parsed.num = nextNum++;
        }

        s.equipments.push({
          id: `eq_${baseTs}_${idx}_${added}_${Math.floor(Math.random() * 9999)}`,
          num: parsed.num,
          patrimony: parsed.patrimony,
          category: parsed.category,
          brand: parsed.brand,
          model: parsed.model,
          serial: parsed.serial,
          status: parsed.status,
          notes: parsed.notes,
          createdAt: new Date().toISOString()
        });
        added++;
      });

      if (typeof saveAppState === 'function') saveAppState();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();

      const msg = `${added} equipamento(s) importado(s)${updated > 0 ? ` e ${updated} atualizado(s)` : ''}! Total no inventário: ${s.equipments.length}.`;
      if (typeof notify === 'function') notify(msg, 'success');
      else alert(msg);
    } catch (err) {
      alert('Erro ao importar equipamentos: ' + err.message);
    } finally {
      if (event.target) event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
};

// ==========================================================================
// TURMAS & ALUNOS (RA + DÍGITO + E-MAIL INSTITUCIONAL)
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
    tbody.innerHTML = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Selecione uma turma acima para visualizar os alunos.</td></tr>';
    return;
  }
  const cls = (s.classes || []).find(c => String(c.id) === String(classId));
  const students = cls?.students || [];
  if (!students.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Nenhum aluno cadastrado nesta turma.</td></tr>';
    return;
  }
  tbody.innerHTML = students.map((st, idx) => {
    const fullRa = formatFullRa(st.ra, st.digit);
    const email = st.email || buildStudentInstitutionalEmail(fullRa, '');
    return `
      <tr>
        <td>${st.callNum || idx + 1}</td>
        <td><strong>${escapeHtml(st.name)}</strong></td>
        <td><code>${escapeHtml(fullRa || '-')}</code></td>
        <td><small>${escapeHtml(email || '-')}</small></td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="openEditStudentModal('${cls.id}', '${st.id}')">Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="removeStudentFromClass('${cls.id}', '${st.id}')">Remover</button>
        </td>
      </tr>
    `;
  }).join('');
};

window.openNewClassModal = function () {
  if (!getSchool()) { alert('Cadastre uma escola primeiro.'); return; }
  const nameEl = document.getElementById('newClassNameInput');
  const perEl = document.getElementById('newClassPeriodSelect');
  if (nameEl) nameEl.value = '';
  if (perEl) perEl.value = 'Manhã';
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
  if (typeof saveAppState === 'function') saveAppState();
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
  const raInput = (document.getElementById('newStudentRaInput')?.value || '').trim();
  const emailInput = (document.getElementById('newStudentEmailInput')?.value || '').trim();
  if (!name || !raInput) { alert('Informe o Nome Completo e o RA com Dígito do aluno.'); return; }

  const fullRa = formatFullRa(raInput, '');
  const email = buildStudentInstitutionalEmail(fullRa, emailInput);

  if (!Array.isArray(cls.students)) cls.students = [];
  cls.students.push({
    id: 'stu_' + Date.now(),
    callNum: cls.students.length + 1,
    name,
    ra: fullRa,
    email
  });

  if (typeof saveAppState === 'function') saveAppState();
  document.getElementById('newStudentNameInput').value = '';
  document.getElementById('newStudentRaInput').value = '';
  if (document.getElementById('newStudentEmailInput')) document.getElementById('newStudentEmailInput').value = '';
  renderClassesView();
  if (typeof notify === 'function') notify('Aluno adicionado à turma!', 'success');
};

window.openEditStudentModal = function (classId, studentId) {
  const s = getSchool();
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
  if (!st) return;

  const fullRa = formatFullRa(st.ra, st.digit);
  document.getElementById('editStudentClassIdInput').value = cls.id;
  document.getElementById('editStudentIdInput').value = st.id;
  document.getElementById('editStudentNameInput').value = st.name || '';
  document.getElementById('editStudentRaInput').value = fullRa || '';
  document.getElementById('editStudentEmailInput').value = st.email || buildStudentInstitutionalEmail(fullRa, '');
  openModal('editStudentModal');
};

window.saveEditedStudent = function () {
  const s = getSchool();
  const classId = document.getElementById('editStudentClassIdInput')?.value || '';
  const studentId = document.getElementById('editStudentIdInput')?.value || '';
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
  if (!st) return;

  const name = (document.getElementById('editStudentNameInput')?.value || '').trim();
  const raVal = (document.getElementById('editStudentRaInput')?.value || '').trim();
  const emailVal = (document.getElementById('editStudentEmailInput')?.value || '').trim();
  if (!name || !raVal) { alert('Nome e RA são obrigatórios.'); return; }

  st.name = name;
  st.ra = formatFullRa(raVal, '');
  st.digit = '';
  st.email = buildStudentInstitutionalEmail(st.ra, emailVal);

  if (typeof saveAppState === 'function') saveAppState();
  closeModal('editStudentModal');
  renderClassesView();
  if (typeof renderCardsView === 'function') renderCardsView();
  if (typeof notify === 'function') notify('Dados do aluno atualizados!', 'success');
};

window.removeStudentFromClass = function (classId, studentId) {
  const s = getSchool();
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!cls) return;
  cls.students = (cls.students || []).filter(st => String(st.id) !== String(studentId));
  if (typeof saveAppState === 'function') saveAppState();
  renderClassesView();
};

window.importStudentsSpreadsheet = function (event) {
  const file = event?.target?.files?.[0];
  const s = getSchool();
  const classId = document.getElementById('studentsClassSelect')?.value || '';
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  if (!file) return;
  if (!cls) {
    alert('Selecione uma turma antes de importar a lista de alunos.');
    if (event.target) event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const matrix = readSpreadsheetToMatrix(file, e.target.result);
      const studentKeys = ['nome', 'aluno', 'nomedoaluno', 'estudante', 'ra', 'matricula', 'digito', 'dig', 'dv', 'email', 'chamada', 'numero', 'n'];
      const rows = matrixToNormalizedObjects(matrix, studentKeys);

      if (!Array.isArray(cls.students)) cls.students = [];
      let added = 0;
      let updated = 0;

      rows.forEach((r, idx) => {
        const raw = r._rawCells || [];
        let name = (r.nome || r.nomedoaluno || r.aluno || r.estudante || '').trim();
        let raBase = (r.ra || r.matricula || r.registroaluno || '').trim();
        let digito = (r.digito || r.dig || r.dv || r.digitodora || r.digra || '').trim();
        let emailRaw = (r.email || r.emailinstitucional || r.emailaluno || r.correio || '').trim();

        if (!name) {
          name = raw.find(cell => cell && !cell.includes('@') && isNaN(Number(cell.replace(/[-.\s]/g, ''))) && cell.length >= 3) || '';
        }

        if (!raBase) {
          const raIdx = raw.findIndex(cell => cell && cell !== name && /^\d{6,12}(-[0-9xX])?$/.test(cell.trim()));
          if (raIdx >= 0) {
            raBase = raw[raIdx].trim();
            if (!digito && !raBase.includes('-') && raw[raIdx + 1] && /^[0-9xX]$/.test(raw[raIdx + 1].trim())) {
              digito = raw[raIdx + 1].trim();
            }
          }
        } else if (!digito && !raBase.includes('-')) {
          const raPos = raw.findIndex(c => c.trim() === raBase);
          if (raPos >= 0 && raw[raPos + 1] && /^[0-9xX]$/.test(raw[raPos + 1].trim())) {
            digito = raw[raPos + 1].trim();
          }
        }

        if (!emailRaw) {
          emailRaw = raw.find(cell => cell && cell.includes('@')) || '';
        }

        if (!name || ['nome', 'aluno', 'nomedoaluno', 'estudante'].includes(normalizeHeaderKey(name))) return;

        const callNum = Number(String(r.chamada || r.numero || r.num || r.n || '').replace(/\D/g, '')) || (cls.students.length + 1);
        const fullRa = formatFullRa(raBase, digito) || `S/RA-${callNum}`;
        const finalEmail = buildStudentInstitutionalEmail(fullRa, emailRaw);

        const raRoot = fullRa.split('-')[0];
        const existing = cls.students.find(st =>
          String(st.name).toLowerCase() === name.toLowerCase() ||
          (raRoot && String(st.ra).split('-')[0] === raRoot)
        );

        if (existing) {
          existing.ra = fullRa;
          existing.email = finalEmail || existing.email;
          if (callNum) existing.callNum = callNum;
          updated++;
        } else {
          cls.students.push({
            id: 'stu_' + Date.now() + '_' + idx + '_' + added,
            callNum,
            name,
            ra: fullRa,
            email: finalEmail
          });
          added++;
        }
      });

      if (typeof saveAppState === 'function') saveAppState();
      renderClassesView();
      if (typeof renderCardsView === 'function') renderCardsView();
      const msg = `Importação concluída: ${added} novo(s), ${updated} atualizado(s) com Dígito/E-mail!`;
      if (typeof notify === 'function') notify(msg, 'success');
      else alert(msg);
    } catch (err) {
      alert('Erro ao importar alunos: ' + err.message);
    } finally {
      if (event.target) event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
};
