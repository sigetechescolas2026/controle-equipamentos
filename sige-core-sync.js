// ==========================================================================
// sige-core-sync.js — Ponte Unificadora de Minisserviços SIGE-Tech v70
// ==========================================================================

(function () {
  if (window._sigeCoreSyncV70) return;
  window._sigeCoreSyncV70 = true;

  // ------------------------------------------------------------------------
  // 1. NORMALIZAÇÃO E PONTE DE DADOS (equipments <-> inventory)
  // ------------------------------------------------------------------------
  function normalizeStatusCanonical(raw) {
    const s = String(raw || '').toLowerCase().trim();
    if (s === 'em_uso' || s.includes('uso')) return 'em_uso';
    if (s === 'posse' || s.includes('termo')) return 'posse';
    if (s === 'manutencao' || s.includes('manut') || s.includes('defeito')) return 'manutencao';
    if (s === 'baixado' || s.includes('baixa') || s.includes('extraviado')) return 'baixado';
    return 'disponivel';
  }

  window.normalizeSchoolDataModel = function (school) {
    const sc = school || (typeof window.getSchool === 'function' ? window.getSchool() : null);
    if (!sc) return null;

    if (!Array.isArray(sc.equipments)) sc.equipments = [];
    if (Array.isArray(sc.inventory) && sc.inventory.length > 0 && sc.equipments.length === 0) {
      sc.equipments = sc.inventory;
    }
    // Mantém ambas as referências apontando para o mesmo array na memória
    sc.inventory = sc.equipments;

    sc.equipments.forEach((eq, idx) => {
      if (eq.num == null && eq.number != null) eq.num = Number(String(eq.number).replace(/\D/g, '')) || (idx + 1);
      if (eq.number == null && eq.num != null) eq.number = String(eq.num).padStart(2, '0');
      if (!eq.serial && eq.serialNumber) eq.serial = eq.serialNumber;
      if (!eq.serialNumber && eq.serial) eq.serialNumber = eq.serial;
      if (!eq.invoiceNumber && eq.notaFiscal) eq.invoiceNumber = eq.notaFiscal;
      if (!eq.notaFiscal && eq.invoiceNumber) eq.notaFiscal = eq.invoiceNumber;
      eq.status = normalizeStatusCanonical(eq.status);
      if (!Array.isArray(eq.warrantyHistory)) eq.warrantyHistory = [];
    });

    if (!Array.isArray(sc.classes)) sc.classes = [];
    if (!Array.isArray(sc.loans)) sc.loans = [];
    if (!Array.isArray(sc.custodies)) sc.custodies = [];
    if (!Array.isArray(sc.bookings)) sc.bookings = [];
    if (!Array.isArray(sc.users)) sc.users = [];
    if (!Array.isArray(sc.logs)) sc.logs = [];

    return sc;
  };

  function getActiveRoot() {
    return (
      document.querySelector('.window.active') ||
      document.querySelector('.view-section.active:not(.hidden)') ||
      document.body
    );
  }

  function getVisibleById(id) {
    const all = Array.from(document.querySelectorAll(`[id="${id}"]`));
    if (!all.length) return null;
    const root = getActiveRoot();
    return all.find(el => root.contains(el)) || all.find(el => el.offsetParent !== null) || all[all.length - 1];
  }

  // ------------------------------------------------------------------------
  // 2. SELETOR DE IMAGENS SÍNCRONO (FOTOS 3x4, BRASÃO SP E LOGO VERSO)
  // ------------------------------------------------------------------------
  let pendingFileCb = null;

  function ensureMasterFileInput() {
    let inp = document.getElementById('sigeMasterFileInput');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.id = 'sigeMasterFileInput';
      inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;';
      document.body.appendChild(inp);
      inp.addEventListener('change', () => {
        const file = inp.files?.[0];
        const cb = pendingFileCb;
        pendingFileCb = null;
        if (file && typeof cb === 'function') cb(file);
        inp.value = '';
      });
    }
    return inp;
  }

  function pickImageSync(cb) {
    const inp = ensureMasterFileInput();
    inp.accept = 'image/png,image/jpeg,image/webp';
    inp.value = '';
    pendingFileCb = cb;
    inp.click();
  }

  function resizeImage(file, maxSide = 220, asPng = false) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(asPng ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86));
        };
        img.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
        img.src = ev.target.result;
      };
      reader.onerror = () => reject(new Error('Erro ao ler o arquivo.'));
      reader.readAsDataURL(file);
    });
  }

  window.toggleCardBrandingPanel = function () {
    document.querySelectorAll('#cardBrandingPanel').forEach(p => p.classList.toggle('hidden'));
  };

  window.openStudentPhotoDialog = function (classId, studentId) {
    const sc = window.normalizeSchoolDataModel();
    if (!sc) return;
    const targetClassId = classId || getVisibleById('cardsClassSelect')?.value || sc.classes[0]?.id;

    pickImageSync(async file => {
      const cls = sc.classes.find(c => String(c.id) === String(targetClassId));
      const stu = cls?.students?.find(st => String(st.id) === String(studentId));
      if (!stu) return alert('Aluno não encontrado.');
      try {
        stu.photoUrl = await resizeImage(file, 220, /png$/i.test(file.type || file.name));
        if (typeof window.saveAppState === 'function') window.saveAppState();
        if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
        if (typeof window.notify === 'function') window.notify(`Foto de ${stu.name} atualizada!`, 'success');
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.triggerSchoolCrestPicker = function () {
    const sc = window.normalizeSchoolDataModel();
    if (!sc) return;
    pickImageSync(async file => {
      try {
        const url = await resizeImage(file, 240, true);
        sc.crestLogo = url;
        if (!sc.branding) sc.branding = {};
        sc.branding.brasaoUrl = url;
        if (typeof window.saveAppState === 'function') window.saveAppState();
        if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
        if (typeof window.notify === 'function') window.notify('Brasão institucional atualizado!', 'success');
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.triggerCardLogoPicker = function () {
    const sc = window.normalizeSchoolDataModel();
    if (!sc) return;
    pickImageSync(async file => {
      try {
        const url = await resizeImage(file, 200, true);
        sc.cardLogo = url;
        sc.cardLogoHidden = false;
        if (!sc.branding) sc.branding = {};
        sc.branding.salaFuturoLogoUrl = url;
        if (typeof window.saveAppState === 'function') window.saveAppState();
        if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
        if (typeof window.notify === 'function') window.notify('Logo do verso atualizado!', 'success');
      } catch (err) {
        alert(err.message);
      }
    });
  };

  // ------------------------------------------------------------------------
  // 3. CADASTRO UNITÁRIO, EM LOTE (COM NOTA FISCAL) E TROCA EM GARANTIA
  // ------------------------------------------------------------------------
  window.replaceEquipmentInWarranty = function (equipId) {
    const sc = window.normalizeSchoolDataModel();
    const item = sc?.equipments?.find(eq => String(eq.id) === String(equipId));
    if (!item) return;

    const oldSerial = item.serial || 'Não informado';
    const oldNf = item.invoiceNumber || 'Não informada';
    const numLabel = item.num != null ? `#${String(item.num).padStart(2, '0')}` : item.id;

    const newSerial = prompt(
      `TROCA EM GARANTIA — Equipamento ${numLabel} (Patrimônio: ${item.patrimony || '-'})\n` +
      `Série Anterior: ${oldSerial}\n\n` +
      `O Número (${numLabel}) e o Patrimônio serão MANTIDOS.\n` +
      `Digite o NOVO Nº de Série do aparelho substituto:`
    );
    if (newSerial === null || !newSerial.trim()) return;

    const newNf = prompt(`Nota Fiscal do novo equipamento (Atual: ${oldNf}):`, oldNf === 'Não informada' ? '' : oldNf);
    if (newNf === null) return;

    const reason = prompt('Observação / Protocolo de Garantia:', 'Substituição em garantia') || 'Troca em garantia';

    if (!Array.isArray(item.warrantyHistory)) item.warrantyHistory = [];
    item.warrantyHistory.unshift({
      date: new Date().toISOString(),
      keptNumber: numLabel,
      keptPatrimony: item.patrimony || '-',
      previousSerial: oldSerial,
      newSerial: newSerial.trim(),
      previousInvoice: oldNf,
      newInvoice: newNf.trim() || oldNf,
      reason: reason.trim(),
      operator: window.appState?.currentSession?.name || 'Administrador'
    });

    item.serial = newSerial.trim();
    item.serialNumber = newSerial.trim();
    if (newNf.trim()) {
      item.invoiceNumber = newNf.trim();
      item.notaFiscal = newNf.trim();
    }
    item.status = 'disponivel';

    if (typeof window.appendAuditLog === 'function') {
      window.appendAuditLog('TROCA_GARANTIA', item.patrimony, null, sc.name, `${numLabel}: Série ${oldSerial} -> ${item.serial} | NF: ${item.invoiceNumber || '-'}`);
    }
    if (typeof window.saveAppState === 'function') window.saveAppState();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    if (typeof window.notify === 'function') window.notify(`Troca em garantia registrada para ${numLabel}!`, 'success');
  };

  window.showEquipmentWarrantyHistory = function (equipId) {
    const sc = window.normalizeSchoolDataModel();
    const item = sc?.equipments?.find(eq => String(eq.id) === String(equipId));
    const hist = item?.warrantyHistory || [];
    if (!hist.length) return alert('Nenhum histórico de troca em garantia para este equipamento.');

    const msg = hist.map((h, i) =>
      `${i + 1}. ${new Date(h.date).toLocaleString('pt-BR')}\n` +
      `   Nº Mantido: ${h.keptNumber} | Patrimônio: ${h.keptPatrimony}\n` +
      `   Série Anterior: ${h.previousSerial} -> Nova Série: ${h.newSerial}\n` +
      `   NF Anterior: ${h.previousInvoice} -> Nova NF: ${h.newInvoice}\n` +
      `   Motivo: ${h.reason} (${h.operator})`
    ).join('\n----------------------------------------\n');

    alert(`HISTÓRICO DE GARANTIA — Equipamento #${item.num}\n\n${msg}`);
  };

  window.clearAllEquipments = function () {
    const sc = window.normalizeSchoolDataModel();
    if (!sc || !sc.equipments.length) return alert('Nenhum equipamento cadastrado.');
    const total = sc.equipments.length;
    if (!confirm(`ATENÇÃO: Deseja excluir TODOS os ${total} equipamentos desta escola?`)) return;
    sc.equipments.length = 0;
    if (typeof window.appendAuditLog === 'function') {
      window.appendAuditLog('LIMPEZA_INVENTARIO', '-', null, sc.name, `${total} equipamentos removidos.`);
    }
    if (typeof window.saveAppState === 'function') window.saveAppState();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
    if (typeof window.notify === 'function') window.notify('Todos os equipamentos foram removidos.', 'warning');
  };

  // Intercepta submissão dos modais de Equipamento Unitário e Lote com Nota Fiscal
  document.addEventListener('submit', function (e) {
    if (e.target?.id === 'sigeNewEquipForm') {
      e.preventDefault();
      const sc = window.normalizeSchoolDataModel();
      if (!sc) return;

      const rawNum = document.getElementById('sigeEqNum').value.trim();
      const num = Number(rawNum.replace(/\D/g, '')) || (sc.equipments.length + 1);
      const pat = document.getElementById('sigeEqPat').value.trim() || `PAT-${String(num).padStart(3, '0')}`;
      const cat = document.getElementById('sigeEqCat').value.trim().toUpperCase() || 'NOTEBOOK';
      const brand = document.getElementById('sigeEqBrand').value.trim();
      const serial = document.getElementById('sigeEqSerial').value.trim();
      const nf = document.getElementById('sigeEqInvoice').value.trim();

      sc.equipments.push({
        id: 'eq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        num,
        number: String(num).padStart(2, '0'),
        patrimony: pat,
        category: cat,
        brand,
        model: '',
        serial,
        serialNumber: serial,
        invoiceNumber: nf,
        notaFiscal: nf,
        status: 'disponivel',
        warrantyHistory: []
      });

      if (typeof window.appendAuditLog === 'function') {
        window.appendAuditLog('CADASTRO_EQUIPAMENTO', pat, null, sc.name, `#${num} (${cat}) • Série: ${serial} • NF: ${nf || '-'}`);
      }
      if (typeof window.saveAppState === 'function') window.saveAppState();
      document.getElementById('sigeNewEquipModal')?.classList.add('hidden');
      e.target.reset();
      if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
      if (typeof window.notify === 'function') window.notify(`Equipamento #${num} cadastrado!`, 'success');
    }

    if (e.target?.id === 'sigeBatchEquipForm') {
      e.preventDefault();
      const sc = window.normalizeSchoolDataModel();
      if (!sc) return;

      let nextNum = parseInt(document.getElementById('sigeBatchStart').value, 10) || (sc.equipments.length + 1);
      const cat = document.getElementById('sigeBatchCat').value.trim().toUpperCase() || 'NOTEBOOK';
      const brand = document.getElementById('sigeBatchBrand').value.trim();
      const batchNf = document.getElementById('sigeBatchInvoice').value.trim();
      const lines = document.getElementById('sigeBatchSerials').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (!lines.length) return alert('Informe ao menos um número de série.');

      lines.forEach(line => {
        const [serial = '', patRaw = ''] = line.split(/[;,\t]+/).map(p => p.trim());
        const num = nextNum++;
        const pat = patRaw || `PAT-${String(num).padStart(3, '0')}`;
        sc.equipments.push({
          id: 'eq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          num,
          number: String(num).padStart(2, '0'),
          patrimony: pat,
          category: cat,
          brand,
          model: '',
          serial,
          serialNumber: serial,
          invoiceNumber: batchNf,
          notaFiscal: batchNf,
          status: 'disponivel',
          warrantyHistory: []
        });
      });

      if (typeof window.appendAuditLog === 'function') {
        window.appendAuditLog('CADASTRO_LOTE', '-', null, sc.name, `${lines.length} equipamento(s) em lote • NF: ${batchNf || '-'}`);
      }
      if (typeof window.saveAppState === 'function') window.saveAppState();
      document.getElementById('sigeBatchEquipModal')?.classList.add('hidden');
      e.target.reset();
      if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
      if (typeof window.notify === 'function') window.notify(`${lines.length} equipamento(s) cadastrados em lote!`, 'success');
    }
  }, true);

  // ------------------------------------------------------------------------
  // 4. DELEGAÇÃO GLOBAL DE CLIQUES (FUNCIONA EM JANELAS FLUTUANTES E CLÁSSICO)
  // ------------------------------------------------------------------------
  document.addEventListener('click', function (e) {
    const btn = e.target?.closest ? e.target.closest('button, [data-sige-action]') : null;
    if (!btn) return;
    const action = btn.getAttribute('data-sige-action');
    if (!action) return;

    if (action === 'toggle-card-branding') {
      e.preventDefault(); e.stopImmediatePropagation();
      window.toggleCardBrandingPanel();
    } else if (action === 'pick-student-photo') {
      const classId = btn.getAttribute('data-class-id') || getVisibleById('cardsClassSelect')?.value;
      const studentId = btn.getAttribute('data-student-id');
      if (studentId) {
        e.preventDefault(); e.stopImmediatePropagation();
        window.openStudentPhotoDialog(classId, studentId);
      }
    } else if (action === 'pick-school-crest') {
      e.preventDefault(); e.stopImmediatePropagation();
      window.triggerSchoolCrestPicker();
    } else if (action === 'restore-school-crest') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (typeof window.restoreDefaultSchoolCrest === 'function') window.restoreDefaultSchoolCrest();
    } else if (action === 'pick-card-logo') {
      e.preventDefault(); e.stopImmediatePropagation();
      window.triggerCardLogoPicker();
    } else if (action === 'remove-card-logo') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (typeof window.removeStudentCardLogo === 'function') window.removeStudentCardLogo();
    } else if (action === 'restore-card-logo') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (typeof window.restoreDefaultCardLogo === 'function') window.restoreDefaultCardLogo();
    } else if (action === 'open-new-equip') {
      e.preventDefault(); e.stopImmediatePropagation();
      const sc = window.normalizeSchoolDataModel();
      const numInp = document.getElementById('sigeEqNum');
      if (numInp && sc) numInp.value = String((sc.equipments?.length || 0) + 1).padStart(2, '0');
      document.getElementById('sigeNewEquipModal')?.classList.remove('hidden');
    } else if (action === 'open-batch-equip') {
      e.preventDefault(); e.stopImmediatePropagation();
      const sc = window.normalizeSchoolDataModel();
      const startInp = document.getElementById('sigeBatchStart');
      if (startInp && sc) startInp.value = (sc.equipments?.length || 0) + 1;
      document.getElementById('sigeBatchEquipModal')?.classList.remove('hidden');
    } else if (action === 'close-modals') {
      e.preventDefault(); e.stopImmediatePropagation();
      document.getElementById('sigeNewEquipModal')?.classList.add('hidden');
      document.getElementById('sigeBatchEquipModal')?.classList.add('hidden');
    } else if (action === 'warranty-equip') {
      e.preventDefault(); e.stopImmediatePropagation();
      window.replaceEquipmentInWarranty(btn.getAttribute('data-equip-id'));
    } else if (action === 'history-equip') {
      e.preventDefault(); e.stopImmediatePropagation();
      window.showEquipmentWarrantyHistory(btn.getAttribute('data-equip-id'));
    } else if (action === 'clear-all-equip') {
      e.preventDefault(); e.stopImmediatePropagation();
      window.clearAllEquipments();
    }
  }, true);

  // ------------------------------------------------------------------------
  // 5. HOOK NO refreshAllTablesAndViews PARA GARANTIR DADOS NORMALIZADOS
  // ------------------------------------------------------------------------
  const origRefresh = window.refreshAllTablesAndViews;
  window.refreshAllTablesAndViews = function () {
    window.normalizeSchoolDataModel();
    if (typeof origRefresh === 'function') origRefresh();
  };

  document.addEventListener('DOMContentLoaded', () => {
    ensureMasterFileInput();
    window.normalizeSchoolDataModel();
    if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
  });
})();