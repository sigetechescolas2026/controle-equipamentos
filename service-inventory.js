// ==========================================================================
// service-inventory.js — SIGE-Tech v68 (Versão Completa Unificada e Corrigida)
// Inventário 8 colunas (com NF), CSV/XLSX, Turmas & Alunos, Blindagem de Modais
// ==========================================================================

(function enforceModalVisibilityFix() {
  if (!document.getElementById('sigeModalForceFixStyle')) {
    const st = document.createElement('style');
    st.id = 'sigeModalForceFixStyle';
    st.textContent = `
      .modal-backdrop:not(.hidden) {
        display: flex !important;
        visibility: visible !important;
        opacity: 1 !important;
        position: fixed !important;
        inset: 0 !important;
        z-index: 99999 !important;
        background: rgba(15, 23, 42, 0.72) !important;
        align-items: center !important;
        justify-content: center !important;
        pointer-events: auto !important;
      }
      .modal-backdrop:not(.hidden) .modal-card {
        display: block !important;
        visibility: visible !important;
        opacity: 1 !important;
        position: relative !important;
        z-index: 100000 !important;
        background: #ffffff !important;
        color: #0f172a !important;
        border-radius: 12px !important;
        padding: 20px 24px !important;
        max-height: 90vh !important;
        overflow-y: auto !important;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.45) !important;
      }
    `;
    document.head.appendChild(st);
  }
})();

function guaranteeSchoolExists() {
  if (!window.appState) {
    window.appState = { schools: [], activeSchoolId: null };
  }
  if (!Array.isArray(window.appState.schools)) {
    window.appState.schools = [];
  }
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
  const activeId = window.appState.currentSession?.schoolId || window.appState.activeSchoolId || window.appState.schools[0].id;
  const sc = window.appState.schools.find(x => String(x.id) === String(activeId)) || window.appState.schools[0];
  window.appState.activeSchoolId = sc.id;
  if (!Array.isArray(sc.equipments)) sc.equipments = [];
  if (Array.isArray(sc.inventory) && sc.inventory.length > 0 && sc.equipments.length === 0) {
    sc.equipments = sc.inventory.map((it, i) => ({
      id: it.id || `eq_mig_${Date.now()}_${i}`,
      num: Number(it.num || it.number || i + 1),
      patrimony: it.patrimony || it.patrimonio || '',
      category: it.category || 'CHROMEBOOK',
      brand: it.brand || '',
      model: it.model || '',
      serial: it.serial || it.serialNumber || it.sn || '',
      invoiceNumber: it.invoiceNumber || it.notaFiscal || '',
      status: normalizeEquipStatus(it.status || 'disponivel'),
      notes: it.notes || '',
      warrantyHistory: it.warrantyHistory || []
    }));
    sc.inventory = [];
  }
  if (!Array.isArray(sc.classes)) sc.classes = [];
  return sc;
}

window.openModal = function (id) {
  const el = document.getElementById(id);
  if (!el) {
    alert('Erro interno: janela de formulário "' + id + '" não encontrada no HTML.');
    return;
  }
  el.classList.remove('hidden');
  el.style.setProperty('display', 'flex', 'important');
  el.style.setProperty('z-index', '99999', 'important');
  el.style.setProperty('opacity', '1', 'important');
  el.style.setProperty('visibility', 'visible', 'important');
  const firstInput = el.querySelector('input:not([type="hidden"]), select');
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
};

window.closeModal = function (id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('hidden');
  el.style.setProperty('display', 'none', 'important');
};

// ==========================================================================
// 2. HELPERS DE DOM (COMPATÍVEIS COM JANELAS FLUTUANTES) E NORMALIZAÇÃO
// ==========================================================================
function getActiveEl(id) {
  const all = document.querySelectorAll('#' + id);
  if (!all.length) return null;
  for (let i = all.length - 1; i >= 0; i--) {
    if (all[i].offsetParent !== null) return all[i];
  }
  return all[all.length - 1];
}

function getAllEls(id) {
  return Array.from(document.querySelectorAll('#' + id));
}

function normalizeHeaderKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function normalizeEquipStatus(rawStatus) {
  const key = normalizeHeaderKey(rawStatus);
  if (!key || key === 'todos' || key === 'all') return 'todos';
  if (['disponivel', 'funcionando', 'ok', 'ativo', 'operacional', 'bom', 'emfuncionamento'].includes(key)) return 'disponivel';
  if (['comdefeito', 'defeito', 'quebrado', 'danificado'].includes(key)) return 'defeito';
  if (['manutencao', 'emmanutencao', 'reparo', 'assistencia'].includes(key)) return 'manutencao';
  if (['extraviado', 'perdido', 'roubado', 'furtado', 'desaparecido', 'sumido'].includes(key)) return 'extraviado';
  if (['emuso', 'uso', 'emprestado', 'sala', 'aula'].includes(key)) return 'em_uso';
  if (['posse', 'termodeposse', 'cautela', 'custodia'].includes(key)) return 'posse';
  if (['baixado', 'inativo', 'descartado', 'sucata'].includes(key)) return 'baixado';
  return 'disponivel';
}

function statusInternalToUiLabel(internalStatus) {
  const norm = normalizeEquipStatus(internalStatus);
  if (norm === 'manutencao') return 'Em Manutenção';
  if (norm === 'defeito') return 'Com Defeito';
  if (norm === 'baixado') return 'Baixado';
  return 'Funcionando';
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
  ['inventoryStatusFilter', 'invStatusFilter'].forEach(id => {
    getAllEls(id).forEach(statusSelect => {
      if (!statusSelect.dataset.bound) {
        statusSelect.dataset.bound = '1';
        statusSelect.addEventListener('change', () => window.renderInventoryView());
      }
    });
  });

  ['inventorySearchInput', 'invSearchInput'].forEach(id => {
    getAllEls(id).forEach(searchInput => {
      if (!searchInput.dataset.bound) {
        searchInput.dataset.bound = '1';
        searchInput.addEventListener('input', () => window.renderInventoryView());
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  ensureInventoryFilterSetup();
});

// ==========================================================================
// 3. CLASSIFICAÇÃO INTELIGENTE DE COLUNAS DE EQUIPAMENTOS (CSV / XLSX)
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
  'manutencao', 'emmanutencao', 'comdefeito', 'defeito', 'quebrado', 'reparo', 'assistencia', 'danificado',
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

  const normCells = nonEmpty.map(normalizeHeaderKey);
  if (
    normCells.includes('patrimonio') &&
    (normCells.includes('categoria') || normCells.includes('tipo') || normCells.includes('serie') || normCells.includes('marca'))
  ) {
    return null;
  }

  let numStr = findFirstMatchingKey(r, ['numero', 'num', 'item', 'ordem', 'id', 'qtd']);
  let category = findFirstMatchingKey(r, ['categoria', 'tipo', 'equipamento', 'aparelho', 'dispositivo', 'descricao']);
  let brand = findFirstMatchingKey(r, ['marca', 'fabricante']);
  let model = findFirstMatchingKey(r, ['modelo', 'versao']);
  let patrimony = findFirstMatchingKey(r, ['patrimonio', 'nopatrimonio', 'numpatrimonio', 'tombamento', 'plaqueta', 'codigo', 'cod', 'qr', 'qrcode']);
  let serial = findFirstMatchingKey(r, ['numeroserie', 'numserie', 'noserie', 'serie', 'serial', 'sn', 'imei']);
  let invoiceNumber = findFirstMatchingKey(r, ['notafiscal', 'nf', 'numeronf', 'invoice', 'invoicenumber']);
  let statusRaw = findFirstMatchingKey(r, ['status', 'situacao', 'estado', 'condicao']);
  let notes = findFirstMatchingKey(r, ['observacao', 'observacoes', 'obs', 'notas', 'local']);

  if (category && /^[0-9-]+$/.test(category)) {
    if (!patrimony) patrimony = category;
    category = '';
  }

  const usedValues = new Set(
    [numStr, category, brand, model, patrimony, serial, invoiceNumber, statusRaw, notes]
      .filter(Boolean)
      .map(v => v.toLowerCase())
  );

  const remaining = nonEmpty.filter(val => !usedValues.has(val.toLowerCase()));

  for (let i = 0; i < remaining.length; i++) {
    const val = remaining[i];
    const norm = normalizeHeaderKey(val);

    if (!numStr && i === 0 && /^\d{1,3}$/.test(val)) {
      numStr = val;
      continue;
    }
    if (!category && KNOWN_EQUIP_CATEGORIES.some(cat => norm === cat || norm.includes(cat))) {
      category = val;
      continue;
    }
    if (!brand && KNOWN_EQUIP_BRANDS.some(b => norm === b || norm.startsWith(b))) {
      brand = val;
      continue;
    }
    if (!statusRaw && KNOWN_EQUIP_STATUSES.includes(norm)) {
      statusRaw = val;
      continue;
    }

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
    if (!model && val.length >= 2 && !KNOWN_EQUIP_STATUSES.includes(norm)) {
      model = val;
    }
  }

  const emptyTokens = ['-', '--', 'na', 'n/a', 'sp', 's/p', 'sn', 's/n', 'sempatrimonio', 'semserie', 'nao', 'nenhum'];
  if (emptyTokens.includes(normalizeHeaderKey(patrimony))) patrimony = '';
  if (emptyTokens.includes(normalizeHeaderKey(serial))) serial = '';
  if (emptyTokens.includes(normalizeHeaderKey(invoiceNumber))) invoiceNumber = '';

  const parsedNum = Number(String(numStr || '').replace(/\D/g, ''));
  const finalNum = parsedNum > 0 ? parsedNum : fallbackNum;

  return {
    num: finalNum,
    patrimony,
    category: (category || 'CHROMEBOOK').toUpperCase(),
    brand,
    model,
    serial,
    invoiceNumber,
    status: normalizeEquipStatus(statusRaw || 'disponivel'),
    notes
  };
}

// ==========================================================================
// 4. INVENTÁRIO DE EQUIPAMENTOS (8 COLUNAS + CRUD + IMPORTAÇÃO CSV/XLSX)
// ==========================================================================
window.renderInventoryView = function () {
  ensureInventoryFilterSetup();

  const s = guaranteeSchoolExists();
  if (!s) return;

  const tbodies = getAllEls('inventoryTableBody');
  if (!tbodies.length) return;

  const searchEl = getActiveEl('inventorySearchInput') || getActiveEl('invSearchInput');
  const statusEl = getActiveEl('inventoryStatusFilter') || getActiveEl('invStatusFilter');

  const q = (searchEl?.value || '').trim().toLowerCase();
  const stFilter = normalizeEquipStatus(statusEl?.value || 'all');
  const isAdmin = typeof isCurrentUserAdmin === 'function' ? isCurrentUserAdmin() : true;

  let list = s.equipments.slice();
  if (stFilter !== 'todos') {
    list = list.filter(e => normalizeEquipStatus(e.status || 'disponivel') === stFilter);
  }
  if (q) {
    list = list.filter(e =>
      String(e.num || e.number || '').includes(q) ||
      String(e.patrimony || e.patrimonio || '').toLowerCase().includes(q) ||
      String(e.serial || e.serialNumber || e.sn || '').toLowerCase().includes(q) ||
      String(e.invoiceNumber || e.notaFiscal || '').toLowerCase().includes(q) ||
      String(e.brand || '').toLowerCase().includes(q) ||
      String(e.model || '').toLowerCase().includes(q) ||
      String(e.category || '').toLowerCase().includes(q)
    );
  }

  document.querySelectorAll('.inv-count-banner').forEach(el => el.remove());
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
        const normStatus = normalizeEquipStatus(eq.status || 'disponivel');
        const pat = eq.patrimony || eq.patrimonio || '';
        const ser = eq.serial || eq.serialNumber || eq.sn || '';
        const nf = eq.invoiceNumber || eq.notaFiscal || '';
        const numVal = eq.num || eq.number || 0;
        const historyCount = Array.isArray(eq.warrantyHistory) ? eq.warrantyHistory.length : 0;

        return `
        <tr data-equip-id="${escapeHtml(eq.id)}">
          <td style="white-space:nowrap;"><strong>#${String(numVal).padStart(2, '0')}</strong></td>
          <td style="white-space:nowrap;">${pat ? `<code>${escapeHtml(pat)}</code>` : '<span style="color:#94a3b8;">-</span>'}</td>
          <td><strong>${escapeHtml(String(eq.category || 'CHROMEBOOK').toUpperCase())}</strong></td>
          <td>${escapeHtml([eq.brand, eq.model].filter(Boolean).join(' / ') || '-')}</td>
          <td>
            <small>${ser ? `<code>${escapeHtml(ser)}</code>` : '-'}</small>
            ${historyCount > 0 ? `<div style="font-size:10.5px;color:#b45309;">🔄 ${historyCount} troca(s) em garantia</div>` : ''}
          </td>
          <td><small>${nf ? escapeHtml(nf) : '-'}</small></td>
          <td>
            ${isAdmin ? `
              <select style="min-width:155px;padding:4px 6px;font-size:12px;" onchange="quickChangeEquipmentStatus('${escapeHtml(eq.id)}', this.value)">
                <option value="disponivel" ${normStatus === 'disponivel' ? 'selected' : ''}>✅ Funcionando</option>
                <option value="em_uso" ${normStatus === 'em_uso' ? 'selected' : ''}>🏫 Em Uso (Sala)</option>
                <option value="posse" ${normStatus === 'posse' ? 'selected' : ''}>📋 Termo de Posse</option>
                <option value="manutencao" ${normStatus === 'manutencao' ? 'selected' : ''}>🛠️ Em Manutenção</option>
                <option value="defeito" ${normStatus === 'defeito' ? 'selected' : ''}>⚠️ Com Defeito</option>
                <option value="extraviado" ${normStatus === 'extraviado' ? 'selected' : ''}>🚨 Extraviado</option>
                <option value="baixado" ${normStatus === 'baixado' ? 'selected' : ''}>🚫 Baixado</option>
              </select>
            ` : (statusMap[normStatus] || escapeHtml(eq.status))}
          </td>
          <td style="white-space:nowrap;">
            ${isAdmin ? `
              <button type="button" class="btn btn-secondary btn-sm" onclick="openEquipModal('${escapeHtml(eq.id)}')">✏️ Editar</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipment('${escapeHtml(eq.id)}')">🗑️ Excluir</button>
            ` : '<span class="muted-hint">Somente leitura</span>'}
          </td>
        </tr>`;
      }).join('');

  tbodies.forEach(tbody => {
    tbody.innerHTML = rowsHtml;
  });
};

window.clearAllEquipmentsInventory = function () {
  const s = guaranteeSchoolExists();
  if (!s || !s.equipments.length) return;
  if (!confirm(`Tem certeza que deseja excluir TODOS os ${s.equipments.length} equipamentos do inventário desta escola?`)) return;
  s.equipments = [];
  if (typeof appendAuditLog === 'function') appendAuditLog('INVENTARIO_LIMPO', 'TODOS', '', s.name, 'Inventário limpo para reimportação');
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify('Inventário limpo com sucesso!', 'success');
};

window.quickChangeEquipmentStatus = function (equipId, newStatus) {
  const s = guaranteeSchoolExists();
  const eq = s.equipments.find(e => String(e.id) === String(equipId));
  if (!eq) return;
  eq.status = normalizeEquipStatus(newStatus);
  if (typeof appendAuditLog === 'function') appendAuditLog('EQUIPAMENTO_STATUS', eq.patrimony || eq.serial || `#${eq.num}`, '', s.name, `Status alterado para ${eq.status}`);
  if (typeof saveAppState === 'function') saveAppState();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify(`Status do equipamento #${eq.num} atualizado!`, 'success');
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
          const opt = document.createElement('option');
          opt.value = catVal;
          opt.textContent = catVal;
          catSelect.appendChild(opt);
        }
        catSelect.value = catVal;
      }
      document.getElementById('eqBrandInput').value = eq.brand || '';
      document.getElementById('eqModelInput').value = eq.model || '';
      document.getElementById('eqSerialInput').value = eq.serial || eq.serialNumber || eq.sn || '';
      if (nfInput) nfInput.value = eq.invoiceNumber || eq.notaFiscal || '';
      document.getElementById('eqStatusInput').value = statusInternalToUiLabel(eq.status || 'disponivel');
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
  const status = normalizeEquipStatus(document.getElementById('eqStatusInput')?.value || 'disponivel');
  const notes = (document.getElementById('eqNotesInput')?.value || '').trim();

  if (!patrimony && !serial) {
    alert('Informe pelo menos o Número de Patrimônio ou o Número de Série (S/N).');
    return;
  }

  if (editId) {
    const eq = s.equipments.find(e => String(e.id) === String(editId));
    if (eq) Object.assign(eq, { num, patrimony, category, brand, model, serial, invoiceNumber, status, notes });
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
      num, patrimony, category, brand, model, serial, invoiceNumber, status, notes,
      warrantyHistory: [],
      createdAt: new Date().toISOString()
    });
  }

  if (typeof saveAppState === 'function') saveAppState();
  window.closeModal('equipModal');
  window.renderInventoryView();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
  if (typeof notify === 'function') notify('Equipamento salvo no inventário!', 'success');
};

window.deleteEquipment = function (equipId) {
  const s = guaranteeSchoolExists();
  const eq = s.equipments.find(e => String(e.id) === String(equipId));
  if (!eq) return;
  if (!confirm(`Excluir o equipamento #${eq.num} (${eq.patrimony || eq.serial || eq.category}) do inventário?`)) return;
  s.equipments = s.equipments.filter(e => String(e.id) !== String(equipId));
  if (typeof saveAppState === 'function') saveAppState();
  window.renderInventoryView();
  if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();
};

window.importEquipmentsSpreadsheet = function (event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const s = guaranteeSchoolExists();

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const matrix = readSpreadsheetToMatrix(file, e.target.result);
      const equipKeys = [
        'patrimonio', 'nopatrimonio', 'numpatrimonio', 'tombamento', 'plaqueta',
        'numero', 'num', 'item', 'categoria', 'tipo', 'equipamento',
        'marca', 'fabricante', 'modelo', 'serie', 'serial', 'numeroserie', 'numserie', 'sn',
        'notafiscal', 'nf', 'status', 'situacao'
      ];
      const rows = matrixToNormalizedObjects(matrix, equipKeys);

      if (!rows.length) {
        alert('O arquivo CSV/XLSX parece estar vazio ou em formato ilegível.');
        return;
      }

      let added = 0;
      let updated = 0;
      let nextNum = s.equipments.reduce((m, x) => Math.max(m, Number(x.num || x.number) || 0), 0) + 1;
      const baseTs = Date.now();

      rows.forEach((r, idx) => {
        const parsed = parseEquipmentRowSmart(r, nextNum);
        if (!parsed) return;

        const existingByPat = parsed.patrimony
          ? s.equipments.find(x => String(x.patrimony || '').toLowerCase() === parsed.patrimony.toLowerCase())
          : null;
        const existingBySerial = !existingByPat && parsed.serial
          ? s.equipments.find(x => String(x.serial || '').toLowerCase() === parsed.serial.toLowerCase())
          : null;

        const existing = existingByPat || existingBySerial;
        if (existing) {
          if (parsed.category) existing.category = parsed.category;
          if (parsed.brand) existing.brand = parsed.brand;
          if (parsed.model) existing.model = parsed.model;
          if (parsed.patrimony) existing.patrimony = parsed.patrimony;
          if (parsed.serial) existing.serial = parsed.serial;
          if (parsed.invoiceNumber) existing.invoiceNumber = parsed.invoiceNumber;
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
          invoiceNumber: parsed.invoiceNumber,
          status: parsed.status,
          notes: parsed.notes,
          warrantyHistory: [],
          createdAt: new Date().toISOString()
        });
        added++;
      });

      if (typeof window.saveAppState === 'function') window.saveAppState();
      window.renderInventoryView();
      if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();

      const msg = `${added} equipamento(s) importado(s)${updated > 0 ? ` e ${updated} atualizado(s)` : ''}! Total: ${s.equipments.length}.`;
      if (typeof window.notify === 'function') window.notify(msg, 'success');
      else alert(msg);
    } catch (err) {
      alert('Erro ao ler CSV/XLSX de equipamentos: ' + err.message);
    } finally {
      if (event.target) event.target.value = '';
    }
  };
  reader.onerror = function () {
    alert('Não foi possível abrir o arquivo selecionado.');
    if (event.target) event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};

// ==========================================================================
// 5. TURMAS & ALUNOS (CRUD + IMPORTAÇÃO CSV/XLSX)
// ==========================================================================
window._selectedClassIdCache = '';

window.renderClassesView = function () {
  const s = guaranteeSchoolExists();
  if (!s) return;

  const activeSel = getActiveEl('studentsClassSelect');
  const currentVal = activeSel?.value || window._selectedClassIdCache || '';

  const optionsHtml = !s.classes.length
    ? '<option value="">Nenhuma turma cadastrada — clique em "+ Nova Turma"</option>'
    : '<option value="">Selecione uma turma para gerenciar alunos...</option>' +
      s.classes.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('');

  let targetClassId = currentVal;
  if ((!targetClassId || !s.classes.some(c => String(c.id) === String(targetClassId))) && s.classes.length > 0) {
    targetClassId = s.classes[0].id;
  }
  window._selectedClassIdCache = targetClassId || '';

  getAllEls('studentsClassSelect').forEach(sel => {
    sel.innerHTML = optionsHtml;
    if (targetClassId) sel.value = targetClassId;
    if (!sel.dataset.syncBound) {
      sel.dataset.syncBound = '1';
      sel.addEventListener('change', (ev) => {
        window._selectedClassIdCache = ev.target.value;
        getAllEls('studentsClassSelect').forEach(other => {
          if (other !== ev.target) other.value = ev.target.value;
        });
        renderStudentsTableForSelectedClass();
      });
    }
  });

  const gridHtml = !s.classes.length
    ? '<p class="muted-hint">Nenhuma turma cadastrada ainda. Clique em <strong>"➕ Nova Turma"</strong> no canto superior direito.</p>'
    : s.classes.map(c => `
      <div class="kpi-card" style="cursor:pointer;${String(c.id) === String(targetClassId) ? 'border:2px solid #1d4ed8;background:#eff6ff;' : ''}" onclick="selectClassForStudents('${escapeHtml(c.id)}')">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>🎓 ${escapeHtml(c.name)}</strong>
          <span class="badge badge-info">${escapeHtml(c.period || 'Manhã')}</span>
        </div>
        <p class="muted-hint" style="margin:6px 0 0 0;">${(c.students || []).length} aluno(s) matriculado(s)</p>
      </div>
    `).join('');

  getAllEls('classesCardsGrid').forEach(grid => {
    grid.innerHTML = gridHtml;
  });

  renderStudentsTableForSelectedClass();
};

window.selectClassForStudents = function (classId) {
  window._selectedClassIdCache = classId;
  getAllEls('studentsClassSelect').forEach(sel => {
    sel.value = classId;
  });
  window.renderClassesView();
};

window.renderStudentsTableForSelectedClass = function () {
  const s = guaranteeSchoolExists();
  const tbodies = getAllEls('studentsTableBody');
  if (!tbodies.length) return;

  const activeSel = getActiveEl('studentsClassSelect');
  const classId = activeSel?.value || window._selectedClassIdCache || '';

  let html = '';
  if (!s || !classId) {
    html = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Crie ou selecione uma turma acima para visualizar e cadastrar alunos.</td></tr>';
  } else {
    const cls = s.classes.find(c => String(c.id) === String(classId));
    const students = cls?.students || [];
    if (!students.length) {
      html = '<tr><td colspan="5" class="muted-hint" style="text-align:center;padding:14px;">Nenhum aluno cadastrado nesta turma. Use o formulário acima ou importe uma planilha XLSX/CSV.</td></tr>';
    } else {
      html = students.map((st, idx) => {
        const fullRa = formatFullRa(st.ra, st.digit);
        const email = st.email || buildStudentInstitutionalEmail(fullRa, '');
        return `
          <tr>
            <td>${st.callNum || idx + 1}</td>
            <td><strong>${escapeHtml(st.name)}</strong></td>
            <td><code>${escapeHtml(fullRa || '-')}</code></td>
            <td><small>${escapeHtml(email || '-')}</small></td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="openEditStudentModal('${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')">Editar</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="removeStudentFromClass('${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')">Remover</button>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  tbodies.forEach(tbody => {
    tbody.innerHTML = html;
  });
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
  if (!name) {
    alert('Informe o nome da turma (ex: 1ª Série A - EM).');
    return;
  }

  const cls = { id: 'cls_' + Date.now() + '_' + Math.floor(Math.random() * 999), name, period, students: [] };
  s.classes.push(cls);
  window._selectedClassIdCache = cls.id;

  if (typeof window.saveAppState === 'function') window.saveAppState();
  window.closeModal('newClassModal');
  window.renderClassesView();
  if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
  if (typeof window.notify === 'function') window.notify(`Turma "${name}" criada com sucesso!`, 'success');
};

window.addStudentToSelectedClass = function (event) {
  if (event) event.preventDefault();
  const s = guaranteeSchoolExists();

  const activeSel = getActiveEl('studentsClassSelect');
  const classId = activeSel?.value || window._selectedClassIdCache || '';
  const cls = s.classes.find(c => String(c.id) === String(classId));
  if (!cls) {
    alert('Clique em "+ Nova Turma" e selecione uma turma antes de adicionar alunos.');
    return;
  }

  const form = event?.target?.closest('form');
  const nameInput = form?.querySelector('#newStudentNameInput') || getActiveEl('newStudentNameInput');
  const raInputEl = form?.querySelector('#newStudentRaInput') || getActiveEl('newStudentRaInput');
  const emailInputEl = form?.querySelector('#newStudentEmailInput') || getActiveEl('newStudentEmailInput');

  const name = (nameInput?.value || '').trim();
  const raInput = (raInputEl?.value || '').trim();
  const emailInput = (emailInputEl?.value || '').trim();
  if (!name || !raInput) {
    alert('Informe o Nome Completo e o RA com Dígito do aluno.');
    return;
  }

  const fullRa = formatFullRa(raInput, '');
  const email = buildStudentInstitutionalEmail(fullRa, emailInput);

  if (!Array.isArray(cls.students)) cls.students = [];
  cls.students.push({
    id: 'stu_' + Date.now() + '_' + Math.floor(Math.random() * 999),
    callNum: cls.students.length + 1,
    name,
    ra: fullRa,
    email
  });

  if (typeof window.saveAppState === 'function') window.saveAppState();
  getAllEls('newStudentNameInput').forEach(el => { el.value = ''; });
  getAllEls('newStudentRaInput').forEach(el => { el.value = ''; });
  getAllEls('newStudentEmailInput').forEach(el => { el.value = ''; });
  if (nameInput) nameInput.focus();

  window.renderClassesView();
  if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
  if (typeof window.notify === 'function') window.notify(`Aluno "${name}" adicionado à turma ${cls.name}!`, 'success');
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
  const classId = document.getElementById('editStudentClassIdInput')?.value || '';
  const studentId = document.getElementById('editStudentIdInput')?.value || '';
  const cls = s.classes.find(c => String(c.id) === String(classId));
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

  if (typeof window.saveAppState === 'function') window.saveAppState();
  window.closeModal('editStudentModal');
  window.renderClassesView();
  if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
  if (typeof window.notify === 'function') window.notify('Dados do aluno atualizados!', 'success');
};

window.removeStudentFromClass = function (classId, studentId) {
  const s = guaranteeSchoolExists();
  const cls = s.classes.find(c => String(c.id) === String(classId));
  if (!cls) return;
  cls.students = (cls.students || []).filter(st => String(st.id) !== String(studentId));
  if (typeof window.saveAppState === 'function') window.saveAppState();
  window.renderClassesView();
  if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
};

window.importStudentsSpreadsheet = function (event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const s = guaranteeSchoolExists();

  const activeSel = getActiveEl('studentsClassSelect');
  const classId = activeSel?.value || window._selectedClassIdCache || s.classes?.[0]?.id || '';
  const cls = s.classes.find(c => String(c.id) === String(classId));

  if (!cls) {
    alert('Crie uma turma em "+ Nova Turma" antes de importar o arquivo CSV de alunos.');
    if (event.target) event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const matrix = readSpreadsheetToMatrix(file, e.target.result);
      const studentKeys = ['nome', 'aluno', 'nomedoaluno', 'estudante', 'ra', 'matricula', 'digito', 'dig', 'dv', 'email', 'chamada', 'numero', 'n'];
      const rows = matrixToNormalizedObjects(matrix, studentKeys);

      if (!rows.length) {
        alert('O arquivo CSV/XLSX de alunos está vazio ou em formato inválido.');
        return;
      }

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

      if (typeof window.saveAppState === 'function') window.saveAppState();
      window.renderClassesView();
      if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();

      const msg = `Importação concluída na turma ${cls.name}: ${added} novo(s), ${updated} atualizado(s)!`;
      if (typeof window.notify === 'function') window.notify(msg, 'success');
      else alert(msg);
    } catch (err) {
      alert('Erro ao ler CSV/XLSX de alunos: ' + err.message);
    } finally {
      if (event.target) event.target.value = '';
    }
  };
  reader.onerror = function () {
    alert('Não foi possível abrir o arquivo selecionado.');
    if (event.target) event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};

// ==========================================================================
// 6. INTERCEPTADOR GLOBAL DE UPLOAD CSV/XLSX (GARANTE DISPARO EM JANELAS)
// ==========================================================================
document.addEventListener('change', function (ev) {
  const input = ev.target;
  if (!input || input.tagName !== 'INPUT' || input.type !== 'file') return;
  const onchangeAttr = input.getAttribute('onchange') || '';
  if (onchangeAttr.includes('importEquipmentsSpreadsheet')) {
    ev.stopImmediatePropagation();
    window.importEquipmentsSpreadsheet(ev);
  } else if (onchangeAttr.includes('importStudentsSpreadsheet')) {
    ev.stopImmediatePropagation();
    window.importStudentsSpreadsheet(ev);
  }
}, true);
