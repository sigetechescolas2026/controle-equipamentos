// ==========================================================================
// sige-core-sync.js — Núcleo Unificado SIGE-Tech
// - Carteirinhas (Upload de Foto 3x4, Brasão SP, Logo Verso 100% funcionais)
// - Equipamentos (Editar, Excluir, Limpar Tudo, Nota Fiscal Unitária e em Lote)
// - Troca em Garantia (Mantém Nº e Patrimônio, altera Série + NF, preserva Histórico)
// - Sincronização entre Turmas, Controle em Sala, Termo de Posse e Equipamentos
// ==========================================================================

(function () {
  if (window._sigeCoreSyncV2Loaded) return;
  window._sigeCoreSyncV2Loaded = true;

  // ------------------------------------------------------------------------
  // 1. HELPERS DE DOM SENSÍVEIS À JANELA ATIVA (EVITA CONFLITO DE IDs CLONADOS)
  // ------------------------------------------------------------------------
  function getAllById(id) {
    return Array.from(document.querySelectorAll(`[id="${id}"]`));
  }

  function getActiveRoot() {
    return (
      document.querySelector('.window.active') ||
      document.querySelector('.modal.active') ||
      document.querySelector('.view-section.active:not(.hidden)') ||
      document.body
    );
  }

  function getVisibleById(id) {
    const all = getAllById(id);
    if (!all.length) return null;
    const root = getActiveRoot();
    const inRoot = all.find(el => root.contains(el));
    if (inRoot) return inRoot;
    const vis = all.find(el => el.offsetParent !== null);
    return vis || all[all.length - 1];
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notifyUser(msg, type = 'success') {
    if (typeof window.notify === 'function') {
      window.notify(msg, type);
    } else {
      console.log(`[SIGE-Tech][${type}]`, msg);
    }
  }

  // ------------------------------------------------------------------------
  // 2. PERSISTÊNCIA CENTRALIZADA (LOCALSTORAGE + SUPABASE + RE-RENDER)
  // ------------------------------------------------------------------------
  window.commitSigeState = function (msg, type = 'success') {
    try {
      const key = window.STORAGE_KEY_SIGE || 'sigetech_state_v53';
      if (window.appState) {
        localStorage.setItem(key, JSON.stringify(window.appState));
      }
      if (typeof window.hasSupabase === 'function' && window.hasSupabase()) {
        window.pushStateToSupabase().catch(() => {});
      }
      if (msg) notifyUser(msg, type);
      window.syncAllModulesNow();
      return true;
    } catch (err) {
      console.error('[SIGE-Tech] Falha ao salvar estado:', err);
      alert('Armazenamento local cheio! Exporte um backup JSON antes de continuar.');
      return false;
    }
  };

  function appendAuditLog(school, action, details) {
    if (!school) return;
    if (!Array.isArray(school.logs)) school.logs = [];
    const sess = window.appState?.currentSession || {};
    school.logs.unshift({
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      timestamp: new Date().toISOString(),
      user: sess.userName || sess.name || 'Administrador',
      action,
      details
    });
    if (school.logs.length > 500) school.logs.length = 500;
  }

  // ------------------------------------------------------------------------
  // 3. SELETOR DE IMAGENS SÍNCRONO (FUNCIONA EM QUALQUER JANELA MODAL)
  // ------------------------------------------------------------------------
  let pendingFileHandler = null;

  function ensureMasterFileInput() {
    let input = document.getElementById('sigeMasterFileInput');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.id = 'sigeMasterFileInput';
      input.accept = 'image/png,image/jpeg,image/webp';
      input.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;';
      document.body.appendChild(input);

      input.addEventListener('change', function () {
        const file = input.files && input.files[0];
        const fn = pendingFileHandler;
        pendingFileHandler = null;
        if (file && typeof fn === 'function') {
          fn(file);
        }
        input.value = '';
      });
    }
    return input;
  }

  function triggerFileDialogSync(accept, callback) {
    const input = ensureMasterFileInput();
    input.accept = accept || 'image/png,image/jpeg';
    input.value = '';
    pendingFileHandler = callback;
    input.click();
  }

  function compressImageFile(file, maxDim = 220, forcePng = false) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(forcePng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
        img.src = ev.target.result;
      };
      reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
      reader.readAsDataURL(file);
    });
  }

  window.openStudentPhotoDialog = function (classId, studentId) {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return;
    const activeSel = getVisibleById('cardsClassSelect');
    const resolvedClassId = classId || activeSel?.value || s.classes?.[0]?.id;

    triggerFileDialogSync('image/png,image/jpeg', async function (file) {
      const cls = (s.classes || []).find(c => String(c.id) === String(resolvedClassId));
      const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
      if (!stu) {
        alert('Aluno não encontrado na turma selecionada.');
        return;
      }
      try {
        const isPng = /png$/i.test(file.type || file.name);
        stu.photoUrl = await compressImageFile(file, 220, isPng);
        window.commitSigeState(`Foto 3x4 de ${stu.name} salva!`);
        if (typeof window.renderCardsView === 'function') window.renderCardsView();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.triggerSchoolCrestPicker = function () {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return alert('Nenhuma Unidade Escolar ativa.');
    triggerFileDialogSync('image/png,image/jpeg,image/webp', async function (file) {
      try {
        const dataUrl = await compressImageFile(file, 260, true);
        s.crestLogo = dataUrl;
        if (!s.branding) s.branding = {};
        s.branding.brasaoUrl = dataUrl;
        window.commitSigeState('Brasão institucional atualizado!');
        if (typeof window.renderSchoolCrestManagerUI === 'function') window.renderSchoolCrestManagerUI();
        if (typeof window.renderCardsView === 'function') window.renderCardsView();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.triggerCardLogoPicker = function () {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return alert('Nenhuma Unidade Escolar ativa.');
    triggerFileDialogSync('image/png,image/jpeg,image/webp', async function (file) {
      try {
        const dataUrl = await compressImageFile(file, 220, true);
        s.cardLogo = dataUrl;
        s.cardLogoHidden = false;
        if (!s.branding) s.branding = {};
        s.branding.salaFuturoLogoUrl = dataUrl;
        window.commitSigeState('Logotipo do verso atualizado!');
        if (typeof window.renderCardLogoManagerUI === 'function') window.renderCardLogoManagerUI();
        if (typeof window.renderCardsView === 'function') window.renderCardsView();
      } catch (err) {
        alert(err.message);
      }
    });
  };

  // ------------------------------------------------------------------------
  // 4. MÓDULO EQUIPAMENTOS (ANTIGO INVENTÁRIO):
  //    - Renomeação global "Inventário" -> "Equipamentos"
  //    - Campo Nota Fiscal (Unitário e Lote)
  //    - Editar, Excluir Individual, Limpar Todos Equipamentos
  //    - Troca em Garantia (Mantém Nº e Patrimônio, altera Série + NF, guarda Histórico)
  // ------------------------------------------------------------------------
  function ensureInvoiceFieldsInForms() {
    // 1. Injeta campo "Nota Fiscal (NF)" no formulário unitário de equipamentos (se ainda não existir)
    document.querySelectorAll('#invSerialInput, #equipmentSerialInput, [name="serial"]').forEach(serialInput => {
      const formBox = serialInput.closest('form') || serialInput.closest('.form-grid') || serialInput.parentElement?.parentElement;
      if (!formBox || formBox.querySelector('.sige-nf-single-wrap')) return;

      const wrap = document.createElement('div');
      wrap.className = 'form-group sige-nf-single-wrap';
      wrap.innerHTML = `
        <label style="font-weight:700;font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Nota Fiscal (NF)</label>
        <input type="text" id="sigeEquipInvoiceInput" class="form-control sige-equip-invoice-input" placeholder="Ex: NF 000.123.456" />
      `;
      const refGroup = serialInput.closest('.form-group') || serialInput.parentElement;
      if (refGroup && refGroup.parentNode) {
        refGroup.parentNode.insertBefore(wrap, refGroup.nextSibling);
      } else {
        formBox.appendChild(wrap);
      }
    });

    // 2. Injeta campo "Nota Fiscal do Lote (NF)" no cadastro em lote (se ainda não existir)
    document.querySelectorAll('#batchQuantityInput, #invBatchQty, #batchStartNumber, textarea[id*="batch" i], input[id*="batch" i]').forEach(batchEl => {
      const batchBox = batchEl.closest('form') || batchEl.closest('.card-box') || batchEl.parentElement?.parentElement;
      if (!batchBox || batchBox.querySelector('.sige-nf-batch-wrap')) return;

      const wrap = document.createElement('div');
      wrap.className = 'form-group sige-nf-batch-wrap';
      wrap.style.marginTop = '8px';
      wrap.innerHTML = `
        <label style="font-weight:700;font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Nota Fiscal do Lote (NF)</label>
        <input type="text" id="sigeBatchInvoiceInput" class="form-control sige-batch-invoice-input" placeholder="Ex: NF-e 987654 (aplicada a todos do lote)" />
      `;
      const refGroup = batchEl.closest('.form-group') || batchEl.parentElement;
      if (refGroup && refGroup.parentNode) {
        refGroup.parentNode.insertBefore(wrap, refGroup.nextSibling);
      } else {
        batchBox.appendChild(wrap);
      }
    });
  }

  // Intercepta salvamento de equipamento unitário e em lote para gravar a Nota Fiscal
  function hookInventorySaveFunctions() {
    const fnNames = ['saveInventoryItem', 'addEquipmentItem', 'saveNewEquipment', 'saveBatchInventory', 'addEquipmentBatch', 'importBatchEquipments'];
    fnNames.forEach(fnName => {
      if (typeof window[fnName] === 'function' && !window[fnName]._sigeNfHooked) {
        const orig = window[fnName];
        window[fnName] = function () {
          const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
          const prevLen = s && Array.isArray(s.inventory) ? s.inventory.length : 0;
          const singleNf = (getVisibleById('sigeEquipInvoiceInput')?.value || '').trim();
          const batchNf = (getVisibleById('sigeBatchInvoiceInput')?.value || '').trim();

          const res = orig.apply(this, arguments);

          if (s && Array.isArray(s.inventory) && s.inventory.length > prevLen) {
            const addedCount = s.inventory.length - prevLen;
            const nfToApply = addedCount > 1 ? (batchNf || singleNf) : (singleNf || batchNf);
            if (nfToApply) {
              for (let i = prevLen; i < s.inventory.length; i++) {
                s.inventory[i].invoiceNumber = nfToApply;
                s.inventory[i].notaFiscal = nfToApply;
              }
              window.commitSigeState();
            }
          }
          return res;
        };
        window[fnName]._sigeNfHooked = true;
      }
    });
  }

  // Renderiza a tabela completa de Equipamentos com Editar, Troca em Garantia, Histórico e Excluir
  window.renderInventoryView = function () {
    ensureInvoiceFieldsInForms();
    hookInventorySaveFunctions();

    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return;
    if (!Array.isArray(s.inventory)) s.inventory = [];

    const searchInput = getVisibleById('inventorySearchInput') || document.querySelector('#view-inventory input[type="text"], .window.active input[placeholder*="Número" i]');
    const statusSelect = getVisibleById('inventoryStatusFilter') || document.querySelector('#view-inventory select, .window.active select');

    const term = (searchInput?.value || '').toLowerCase().trim();
    const statusFilter = (statusSelect?.value || '').trim();

    if (searchInput && !searchInput.dataset.sigeEquipBound) {
      searchInput.dataset.sigeEquipBound = '1';
      searchInput.addEventListener('input', () => window.renderInventoryView());
    }
    if (statusSelect && !statusSelect.dataset.sigeEquipBound) {
      statusSelect.dataset.sigeEquipBound = '1';
      statusSelect.addEventListener('change', () => window.renderInventoryView());
    }

    const filtered = s.inventory.filter(item => {
      if (statusFilter && statusFilter !== 'all' && statusFilter !== 'Todos os Status') {
        if (String(item.status || 'Funcionando') !== statusFilter) return false;
      }
      if (!term) return true;
      const hay = [
        item.number,
        item.patrimony,
        item.category,
        item.brand,
        item.model,
        item.serial,
        item.serialNumber,
        item.invoiceNumber,
        item.notaFiscal
      ].join(' ').toLowerCase();
      return hay.includes(term);
    });

    // Atualiza contador em todas as cópias (oculta e janela ativa)
    document.querySelectorAll('#inventoryCountLabel, .sige-equip-count').forEach(el => {
      el.innerHTML = `Exibindo <strong>${filtered.length}</strong> de <strong>${s.inventory.length}</strong> equipamento(s) cadastrado(s)`;
    });

    // Atualiza corpo da tabela em todas as cópias
    const tbodies = Array.from(document.querySelectorAll('#inventoryTableBody, #view-inventory tbody, .window.active table tbody'));
    if (!tbodies.length) return;

    const rowsHtml = !filtered.length
      ? `<tr><td colspan="8" style="text-align:center;padding:18px;color:#64748b;">Nenhum equipamento encontrado.</td></tr>`
      : filtered.map(item => {
          const numStr = item.number ? `#${String(item.number).padStart(2, '0')}` : '-';
          const patStr = esc(item.patrimony || '-');
          const catStr = esc((item.category || 'EQUIPAMENTO').toUpperCase());
          const brandModel = esc([item.brand, item.model].filter(Boolean).join(' / ') || '-');
          const serialStr = esc(item.serial || item.serialNumber || '-');
          const nfStr = esc(item.invoiceNumber || item.notaFiscal || '-');
          const curStatus = item.status || 'Funcionando';
          const historyCount = Array.isArray(item.warrantyHistory) ? item.warrantyHistory.length : 0;

          return `
            <tr data-equip-id="${esc(item.id)}">
              <td style="font-weight:800;color:#0f172a;white-space:nowrap;">${numStr}</td>
              <td style="white-space:nowrap;">${patStr}</td>
              <td style="font-weight:700;">${catStr}</td>
              <td>${brandModel}</td>
              <td style="font-family:monospace;font-weight:700;">
                ${serialStr}
                ${historyCount > 0 ? `<div style="font-size:10.5px;color:#b45309;font-family:Arial,sans-serif;">🔄 ${historyCount} troca(s) em garantia</div>` : ''}
              </td>
              <td style="font-size:12px;color:#334155;">${nfStr}</td>
              <td>
                <select data-sige-action="change-equip-status" data-equip-id="${esc(item.id)}" style="padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;font-size:12px;font-weight:600;">
                  <option value="Funcionando" ${curStatus === 'Funcionando' ? 'selected' : ''}>✅ Funcionando</option>
                  <option value="Em Manutenção" ${curStatus === 'Em Manutenção' ? 'selected' : ''}>🛠️ Em Manutenção</option>
                  <option value="Com Defeito" ${curStatus === 'Com Defeito' ? 'selected' : ''}>⚠️ Com Defeito</option>
                  <option value="Baixado" ${curStatus === 'Baixado' ? 'selected' : ''}>🚫 Baixado</option>
                </select>
              </td>
              <td style="white-space:nowrap;">
                <div style="display:flex;gap:5px;align-items:center;flex-wrap:nowrap;">
                  <button type="button" data-sige-action="edit-equip" data-equip-id="${esc(item.id)}" style="background:#e2e8f0;color:#0f172a;border:1px solid #cbd5e1;border-radius:6px;padding:4px 9px;font-size:11.5px;font-weight:700;cursor:pointer;">✏️ Editar</button>
                  <button type="button" data-sige-action="warranty-equip" data-equip-id="${esc(item.id)}" title="Troca em garantia: mantém Nº e Patrimônio, altera Série e NF mantendo histórico" style="background:#fef3c7;color:#92400e;border:1px solid #f59e0b;border-radius:6px;padding:4px 9px;font-size:11.5px;font-weight:700;cursor:pointer;">🛡️ Garantia</button>
                  ${historyCount > 0 ? `<button type="button" data-sige-action="history-equip" data-equip-id="${esc(item.id)}" title="Ver histórico de substituições em garantia" style="background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;border-radius:6px;padding:4px 8px;font-size:11.5px;font-weight:700;cursor:pointer;">📜 Histórico (${historyCount})</button>` : ''}
                  <button type="button" data-sige-action="delete-equip" data-equip-id="${esc(item.id)}" style="background:#dc2626;color:#ffffff;border:none;border-radius:6px;padding:4px 9px;font-size:11.5px;font-weight:700;cursor:pointer;">🗑️ Excluir</button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

    tbodies.forEach(tbody => {
      // Garante cabeçalho com coluna Nota Fiscal e scroll horizontal
      const table = tbody.closest('table');
      if (table) {
        if (table.parentElement) {
          table.parentElement.style.overflowX = 'auto';
          table.parentElement.style.width = '100%';
        }
        const theadRow = table.querySelector('thead tr');
        if (theadRow && theadRow.children.length === 7 && !theadRow.querySelector('.th-nf')) {
          const thNf = document.createElement('th');
          thNf.className = 'th-nf';
          thNf.textContent = 'NOTA FISCAL';
          theadRow.insertBefore(thNf, theadRow.children[5]);
        }
      }
      tbody.innerHTML = rowsHtml;
    });
  };

  // --- AÇÕES DE EQUIPAMENTOS: EDITAR, EXCLUIR, LIMPAR TUDO, TROCA EM GARANTIA ---
  window.editEquipmentItem = function (equipId) {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s || !Array.isArray(s.inventory)) return;
    const item = s.inventory.find(eq => String(eq.id) === String(equipId));
    if (!item) return;

    const newNum = prompt('Número do Equipamento:', item.number || '');
    if (newNum === null) return;
    const newPat = prompt('Patrimônio (deixe "-" se não houver):', item.patrimony || '-');
    if (newPat === null) return;
    const newCat = prompt('Categoria (ex: NOTEBOOK, TABLET, CHROMEBOOK):', item.category || 'NOTEBOOK');
    if (newCat === null) return;
    const newBrand = prompt('Marca / Modelo:', [item.brand, item.model].filter(Boolean).join(' '));
    if (newBrand === null) return;
    const newSerial = prompt('Nº de Série:', item.serial || item.serialNumber || '');
    if (newSerial === null) return;
    const newNf = prompt('Nota Fiscal (NF):', item.invoiceNumber || item.notaFiscal || '');
    if (newNf === null) return;

    item.number = newNum.trim() || item.number;
    item.patrimony = newPat.trim() || '-';
    item.category = newCat.trim().toUpperCase() || item.category;
    item.brand = newBrand.trim();
    item.model = '';
    item.serial = newSerial.trim();
    item.serialNumber = newSerial.trim();
    item.invoiceNumber = newNf.trim();
    item.notaFiscal = newNf.trim();

    appendAuditLog(s, 'Edição de Equipamento', `Equipamento #${item.number} (${item.category}) atualizado. Série: ${item.serial} | NF: ${item.invoiceNumber || '-'}`);
    window.commitSigeState(`Equipamento #${item.number} atualizado com sucesso!`);
  };

  window.replaceEquipmentInWarranty = function (equipId) {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s || !Array.isArray(s.inventory)) return;
    const item = s.inventory.find(eq => String(eq.id) === String(equipId));
    if (!item) return;

    const oldSerial = item.serial || item.serialNumber || 'Não informado';
    const oldNf = item.invoiceNumber || item.notaFiscal || 'Não informada';
    const numLabel = item.number ? `#${String(item.number).padStart(2, '0')}` : item.id;
    const patLabel = item.patrimony && item.patrimony !== '-' ? ` | Patrimônio: ${item.patrimony}` : '';

    const newSerial = prompt(
      `TROCA EM GARANTIA — Equipamento ${numLabel}${patLabel}\n` +
      `Série Atual: ${oldSerial}\n\n` +
      `O Número (${numLabel}) e o Patrimônio serão MANTIDOS.\n` +
      `Digite o NOVO Nº de Série do equipamento substituto:`
    );
    if (newSerial === null) return;
    const cleanNewSerial = newSerial.trim();
    if (!cleanNewSerial) {
      alert('Informe o novo número de série para concluir a troca em garantia.');
      return;
    }

    const newNf = prompt(
      `Nota Fiscal do novo equipamento substituto (NF atual: ${oldNf}):`,
      item.invoiceNumber || item.notaFiscal || ''
    );
    if (newNf === null) return;

    const reason = prompt(
      'Motivo / Chamado da garantia (opcional):',
      'Substituição em garantia pelo fabricante'
    );
    if (reason === null) return;

    if (!Array.isArray(item.warrantyHistory)) item.warrantyHistory = [];
    const sess = window.appState?.currentSession || {};

    item.warrantyHistory.unshift({
      date: new Date().toISOString(),
      keptNumber: item.number || '',
      keptPatrimony: item.patrimony || '-',
      previousSerial: oldSerial,
      newSerial: cleanNewSerial,
      previousInvoice: oldNf,
      newInvoice: newNf.trim() || oldNf,
      reason: reason.trim() || 'Troca em garantia',
      operator: sess.userName || sess.name || 'Administrador'
    });

    item.serial = cleanNewSerial;
    item.serialNumber = cleanNewSerial;
    if (newNf.trim()) {
      item.invoiceNumber = newNf.trim();
      item.notaFiscal = newNf.trim();
    }
    item.status = 'Funcionando';

    appendAuditLog(
      s,
      'Troca em Garantia',
      `Equipamento ${numLabel}${patLabel} substituído em garantia. Série anterior: ${oldSerial} -> Nova série: ${cleanNewSerial} | NF: ${item.invoiceNumber || '-'}`
    );

    window.commitSigeState(`Troca em garantia registrada para ${numLabel}! Série atualizada e histórico preservado.`);
  };

  window.showEquipmentWarrantyHistory = function (equipId) {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s || !Array.isArray(s.inventory)) return;
    const item = s.inventory.find(eq => String(eq.id) === String(equipId));
    if (!item) return;

    const hist = Array.isArray(item.warrantyHistory) ? item.warrantyHistory : [];
    if (!hist.length) {
      alert('Este equipamento não possui histórico de troca em garantia.');
      return;
    }

    const lines = hist.map((h, idx) => {
      const dt = h.date ? new Date(h.date).toLocaleString('pt-BR') : '-';
      return (
        `${idx + 1}. Data: ${dt}\n` +
        `   Nº Mantido: #${h.keptNumber || item.number} | Patrimônio: ${h.keptPatrimony || item.patrimony || '-'}\n` +
        `   Série Anterior: ${h.previousSerial}  --->  Nova Série: ${h.newSerial}\n` +
        `   NF Anterior: ${h.previousInvoice || '-'}  --->  Nova NF: ${h.newInvoice || '-'}\n` +
        `   Motivo: ${h.reason || '-'} (por ${h.operator || 'Sistema'})`
      );
    }).join('\n--------------------------------------------------\n');

    alert(`HISTÓRICO DE GARANTIA — EQUIPAMENTO #${item.number || ''}\n\n${lines}`);
  };

  window.deleteEquipmentItem = function (equipId) {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s || !Array.isArray(s.inventory)) return;
    const idx = s.inventory.findIndex(eq => String(eq.id) === String(equipId));
    if (idx === -1) return;

    const item = s.inventory[idx];
    const label = `#${item.number || ''} ${item.category || ''} (Série: ${item.serial || item.serialNumber || '-'})`;
    if (!confirm(`Deseja realmente excluir o equipamento ${label}?`)) return;

    s.inventory.splice(idx, 1);
    appendAuditLog(s, 'Exclusão de Equipamento', `Equipamento ${label} excluído.`);
    window.commitSigeState('Equipamento excluído com sucesso!');
  };

  window.clearAllEquipments = function () {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return;
    const total = Array.isArray(s.inventory) ? s.inventory.length : 0;
    if (!total) {
      alert('Não há equipamentos cadastrados para limpar.');
      return;
    }
    if (!confirm(`ATENÇÃO: Deseja excluir TODOS os ${total} equipamentos cadastrados desta escola? Esta ação não pode ser desfeita.`)) return;

    s.inventory = [];
    appendAuditLog(s, 'Limpeza Geral de Equipamentos', `Todos os ${total} equipamentos foram removidos.`);
    window.commitSigeState('Todos os equipamentos foram removidos!', 'info');
  };

  // ------------------------------------------------------------------------
  // 5. SINCRONIZAÇÃO: CONTROLE EM SALA & TERMO DE POSSE & RÓTULOS
  // ------------------------------------------------------------------------
  function syncClassroomAndCustody() {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return;

    // 1. Controle em Sala: Turmas -> Alunos
    const classes = Array.isArray(s.classes) ? s.classes : [];
    const classSelects = getAllById('loanClassSelect');
    const studentSelects = getAllById('loanStudentSelect');

    if (classSelects.length) {
      const visibleClassSel = getVisibleById('loanClassSelect');
      let selectedClassId = visibleClassSel ? visibleClassSel.value : '';

      const classOpts = [
        '<option value="">Selecione a turma...</option>',
        ...classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.period || 'Manhã')})</option>`)
      ].join('');

      classSelects.forEach(sel => {
        const cur = sel.value || selectedClassId;
        sel.innerHTML = classOpts;
        if (cur && classes.some(c => String(c.id) === String(cur))) {
          sel.value = cur;
          selectedClassId = cur;
        }
        if (!sel.dataset.sigeBound) {
          sel.dataset.sigeBound = '1';
          sel.addEventListener('change', function () {
            const v = this.value;
            classSelects.forEach(o => { o.value = v; });
            updateLoanStudents(s, v, studentSelects);
          });
        }
      });

      updateLoanStudents(s, selectedClassId, studentSelects);
    }

    // 2. Termo de Posse: Equipamentos disponíveis + Servidores/Docentes unificados
    const inventory = Array.isArray(s.inventory) ? s.inventory : [];
    const activeLoans = Array.isArray(s.loans) ? s.loans.filter(l => l.status === 'active' || !l.returnedAt) : [];
    const activeCustodies = Array.isArray(s.custodies) ? s.custodies.filter(c => c.status === 'active' || !c.returnedAt) : [];
    const busyIds = new Set([
      ...activeLoans.map(l => String(l.equipmentId || l.itemId)),
      ...activeCustodies.map(c => String(c.equipmentId || c.itemId))
    ]);

    const availableEquip = inventory.filter(eq => {
      const st = String(eq.status || 'Funcionando').toLowerCase();
      return !st.includes('defeito') && !st.includes('manut') && !st.includes('baixa') && !busyIds.has(String(eq.id));
    });

    const custodyEquipSelects = getAllById('custodyEquipmentSelect');
    if (custodyEquipSelects.length) {
      const eqOpts = !availableEquip.length
        ? '<option value="">Nenhum equipamento disponível</option>'
        : availableEquip.map(eq => {
            const num = eq.number ? `#${String(eq.number).padStart(2, '0')}` : '';
            const cat = eq.category ? `[${eq.category.toUpperCase()}]` : '';
            const brand = [eq.brand, eq.model].filter(Boolean).join(' ');
            const pat = eq.patrimony && eq.patrimony !== '-' ? `Pat: ${eq.patrimony}` : '';
            return `<option value="${esc(eq.id)}">${esc([num, cat, brand, pat].filter(Boolean).join(' • '))}</option>`;
          }).join('');

      custodyEquipSelects.forEach(sel => {
        const prev = sel.value;
        sel.innerHTML = eqOpts;
        if (prev && availableEquip.some(eq => String(eq.id) === String(prev))) sel.value = prev;
      });
    }

    const staffMap = new Map();
    const addPerson = (p) => {
      if (!p || !p.name) return;
      const k = String(p.id || p.cpf || p.email || p.name).toLowerCase().trim();
      if (!staffMap.has(k)) {
        staffMap.set(k, { id: p.id || k, name: p.name, role: p.role || p.cargo || 'Servidor / Docente' });
      }
    };
    (s.staff || []).forEach(addPerson);
    (s.users || []).forEach(addPerson);
    if (Array.isArray(window.appState?.users)) {
      window.appState.users.filter(u => !u.schoolId || String(u.schoolId) === String(s.id)).forEach(addPerson);
    }

    const staffList = Array.from(staffMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    const custodyStaffSelects = getAllById('custodyStaffSelect');
    if (custodyStaffSelects.length) {
      const stOpts = !staffList.length
        ? '<option value="">Nenhum servidor/docente cadastrado</option>'
        : ['<option value="">Selecione o servidor / responsável...</option>', ...staffList.map(st => `<option value="${esc(st.id)}">${esc(st.name)} (${esc(st.role)})</option>`)].join('');

      custodyStaffSelects.forEach(sel => {
        const prev = sel.value;
        sel.innerHTML = stOpts;
        if (prev && staffList.some(st => String(st.id) === String(prev))) sel.value = prev;
      });
    }
  }

  function updateLoanStudents(school, classId, studentSelects) {
    const cls = (school.classes || []).find(c => String(c.id) === String(classId));
    const students = cls && Array.isArray(cls.students) ? cls.students : [];
    const opts = !cls
      ? '<option value="">Selecione a turma primeiro...</option>'
      : !students.length
        ? '<option value="">Nenhum aluno nesta turma</option>'
        : ['<option value="">Selecione o aluno...</option>', ...students.map(st => `<option value="${esc(st.id)}">${esc((st.callNum ? 'Nº ' + st.callNum + ' • ' : '') + st.name + (st.ra ? ' (RA: ' + st.ra + ')' : ''))}</option>`)].join('');

    studentSelects.forEach(sel => {
      const prev = sel.value;
      sel.innerHTML = opts;
      if (prev && students.some(st => String(st.id) === String(prev))) sel.value = prev;
    });
  }

  // Renomeia "Inventário" para "Equipamentos" em toda a interface
  function renameInventoryLabels() {
    document.querySelectorAll('.nav-item, .window-title, h1, h2, h3, button, label, span').forEach(el => {
      if (el.children.length === 0 && el.textContent) {
        const t = el.textContent.trim();
        if (t === 'Inventário' || t === 'Inventário Geral') el.textContent = 'Equipamentos';
        else if (t === 'Limpar Todo Inventário') el.textContent = 'Limpar Todos Equipamentos';
      }
    });
  }

  // Sincroniza seletor de turmas e pré-visualização das carteirinhas entre DOM oculto e janela ativa
  function syncCardsWindow() {
    const allSelects = getAllById('cardsClassSelect');
    const allContainers = getAllById('cardsPreviewContainer');
    if (allSelects.length > 1) {
      const visibleSel = getVisibleById('cardsClassSelect');
      allSelects.forEach(sel => {
        if (sel !== visibleSel && visibleSel) {
          sel.innerHTML = visibleSel.innerHTML;
          sel.value = visibleSel.value;
        }
        if (!sel.dataset.sigeCardSelBound) {
          sel.dataset.sigeCardSelBound = '1';
          sel.addEventListener('change', function () {
            const val = this.value;
            allSelects.forEach(o => { o.value = val; });
            if (typeof window.renderCardsView === 'function') window.renderCardsView();
          });
        }
      });
    }
    if (allContainers.length > 1) {
      const base = document.getElementById('cardsPreviewContainer');
      allContainers.forEach(c => {
        if (c !== base && base && base.innerHTML.trim()) {
          c.innerHTML = base.innerHTML;
        }
      });
    }
  }

  // ------------------------------------------------------------------------
  // 6. DELEGAÇÃO GLOBAL DE EVENTOS EM FASE DE CAPTURA (100% IMUNE A BLOQUEIOS)
  // ------------------------------------------------------------------------
  document.addEventListener('change', function (e) {
    const sel = e.target;
    if (sel && sel.getAttribute && sel.getAttribute('data-sige-action') === 'change-equip-status') {
      const equipId = sel.getAttribute('data-equip-id');
      const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
      const item = s?.inventory?.find(eq => String(eq.id) === String(equipId));
      if (item) {
        item.status = sel.value;
        appendAuditLog(s, 'Status de Equipamento', `Equipamento #${item.number || ''} alterado para "${sel.value}".`);
        window.commitSigeState(`Status atualizado para ${sel.value}!`);
      }
    }
  }, true);

  document.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('button, label, [data-sige-action]') : null;
    if (!btn) return;

    const action = btn.getAttribute('data-sige-action');
    const txt = (btn.textContent || '').trim();

    // --- CARTEIRINHAS: FOTO DO ALUNO ---
    if (action === 'pick-student-photo' || /Alterar Foto|Inserir Foto/i.test(txt)) {
      let classId = btn.getAttribute('data-class-id') || getVisibleById('cardsClassSelect')?.value;
      let studentId = btn.getAttribute('data-student-id');
      if (!studentId) {
        const wrapper = btn.closest('.cr80-pair-wrapper');
        const otherBtn = wrapper?.querySelector('[data-student-id]');
        studentId = otherBtn?.getAttribute('data-student-id');
        classId = classId || otherBtn?.getAttribute('data-class-id');
      }
      if (studentId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.openStudentPhotoDialog(classId, studentId);
        return;
      }
    }

    if (action === 'remove-student-photo' || /Excluir Foto/i.test(txt)) {
      const classId = btn.getAttribute('data-class-id') || getVisibleById('cardsClassSelect')?.value;
      const studentId = btn.getAttribute('data-student-id');
      if (studentId && typeof window.removeStudentPhoto === 'function') {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.removeStudentPhoto(classId, studentId);
        return;
      }
    }

    if (action === 'print-student-card' || /Imprimir Unitário/i.test(txt)) {
      const classId = btn.getAttribute('data-class-id') || getVisibleById('cardsClassSelect')?.value;
      const studentId = btn.getAttribute('data-student-id');
      if (studentId && typeof window.printSingleStudentCard === 'function') {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.printSingleStudentCard(classId, studentId);
        return;
      }
    }

    // --- BRASÃO DA ESCOLA & LOGO DO VERSO ---
    if (action === 'pick-school-crest' || /Substituir Imagem/i.test(txt)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.triggerSchoolCrestPicker();
      return;
    }

    if (action === 'restore-school-crest' || /Restaurar Brasão/i.test(txt)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof window.restoreDefaultSchoolCrest === 'function') window.restoreDefaultSchoolCrest();
      return;
    }

    if (action === 'pick-card-logo' || /Substituir Logo|Incluir Logo/i.test(txt)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.triggerCardLogoPicker();
      return;
    }

    if (action === 'remove-card-logo' || /Excluir Logo/i.test(txt)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof window.removeStudentCardLogo === 'function') window.removeStudentCardLogo();
      return;
    }

    if (action === 'restore-card-logo' || /Restaurar Sala do Futuro/i.test(txt)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof window.restoreDefaultCardLogo === 'function') window.restoreDefaultCardLogo();
      return;
    }

    // --- EQUIPAMENTOS (EDITAR, GARANTIA, HISTÓRICO, EXCLUIR, LIMPAR TUDO) ---
    if (action === 'edit-equip' || (txt === 'Editar' && btn.closest('tr[data-equip-id]'))) {
      const equipId = btn.getAttribute('data-equip-id') || btn.closest('tr[data-equip-id]')?.getAttribute('data-equip-id');
      if (equipId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.editEquipmentItem(equipId);
        return;
      }
    }

    if (action === 'warranty-equip') {
      const equipId = btn.getAttribute('data-equip-id') || btn.closest('tr[data-equip-id]')?.getAttribute('data-equip-id');
      if (equipId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.replaceEquipmentInWarranty(equipId);
        return;
      }
    }

    if (action === 'history-equip') {
      const equipId = btn.getAttribute('data-equip-id') || btn.closest('tr[data-equip-id]')?.getAttribute('data-equip-id');
      if (equipId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.showEquipmentWarrantyHistory(equipId);
        return;
      }
    }

    if (action === 'delete-equip' || (txt === 'Excluir' && btn.closest('tr[data-equip-id]'))) {
      const equipId = btn.getAttribute('data-equip-id') || btn.closest('tr[data-equip-id]')?.getAttribute('data-equip-id');
      if (equipId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.deleteEquipmentItem(equipId);
        return;
      }
    }

    if (/Limpar Todo Inventário|Limpar Todos Equipamentos/i.test(txt)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.clearAllEquipments();
      return;
    }
  }, true);

  // ------------------------------------------------------------------------
  // 7. ORQUESTRAÇÃO E OBSERVAÇÃO DE JANELAS FLUTUANTES
  // ------------------------------------------------------------------------
  window.syncAllModulesNow = function () {
    renameInventoryLabels();
    ensureInvoiceFieldsInForms();
    hookInventorySaveFunctions();
    syncClassroomAndCustody();
    syncCardsWindow();
  };

  let syncTimer = null;
  const domObserver = new MutationObserver(() => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      window.syncAllModulesNow();
      if (typeof window.renderInventoryView === 'function') {
        try { window.renderInventoryView(); } catch (e) {}
      }
    }, 80);
  });

  document.addEventListener('DOMContentLoaded', () => {
    ensureMasterFileInput();
    window.syncAllModulesNow();
    if (typeof window.renderInventoryView === 'function') window.renderInventoryView();
    domObserver.observe(document.body, { childList: true, subtree: true });
  });

  setTimeout(() => {
    ensureMasterFileInput();
    window.syncAllModulesNow();
    if (typeof window.renderInventoryView === 'function') window.renderInventoryView();
  }, 350);
})();
