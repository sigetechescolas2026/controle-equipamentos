// ==========================================================================
// sige-core-sync.js — Núcleo de Sincronização, Blindagem de Janelas & Uploads
// ==========================================================================

(function () {
  if (window._sigeCoreSyncLoaded) return;
  window._sigeCoreSyncLoaded = true;

  // ------------------------------------------------------------------------
  // 1. UTILITÁRIOS DE DOM SENSÍVEIS À JANELA ATIVA (RESOLVE IDs DUPLICADOS)
  // ------------------------------------------------------------------------
  function getAllElementsById(id) {
    return Array.from(document.querySelectorAll(`[id="${id}"]`));
  }

  function getActiveWindowRoot() {
    return (
      document.querySelector('.window.active') ||
      document.querySelector('.modal.active') ||
      document.querySelector('.view-section.active:not(.hidden)') ||
      document.body
    );
  }

  function getVisibleElementById(id) {
    const all = getAllElementsById(id);
    if (!all.length) return null;
    const activeRoot = getActiveWindowRoot();
    const inActive = all.find(el => activeRoot.contains(el));
    if (inActive) return inActive;
    const visible = all.find(el => el.offsetParent !== null);
    return visible || all[all.length - 1];
  }

  function escapeStr(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ------------------------------------------------------------------------
  // 2. FONTE ÚNICA DE VERDADE E PERSISTÊNCIA SINCRONIZADA
  // ------------------------------------------------------------------------
  window.commitSigeState = function (notifyMessage, notifyType = 'success') {
    try {
      const key = window.STORAGE_KEY_SIGE || 'sigetech_state_v53';
      if (window.appState) {
        localStorage.setItem(key, JSON.stringify(window.appState));
      }
      if (typeof window.hasSupabase === 'function' && window.hasSupabase()) {
        window.pushStateToSupabase().catch(() => {});
      }
      if (notifyMessage && typeof window.notify === 'function') {
        window.notify(notifyMessage, notifyType);
      }
      window.syncAllModulesNow();
      return true;
    } catch (err) {
      console.error('[SIGE-Sync] Erro ao persistir estado:', err);
      alert('Atenção: armazenamento local do navegador cheio. Exporte um backup JSON.');
      return false;
    }
  };

  // ------------------------------------------------------------------------
  // 3. RENOMEAÇÃO GLOBAL: "INVENTÁRIO" -> "EQUIPAMENTOS"
  // ------------------------------------------------------------------------
  function renameInventoryToEquipamentos() {
    // Atualiza itens de menu / navegação
    document.querySelectorAll('[data-view="inventory"], .nav-item, .window-title, h1, h2, h3, button').forEach(el => {
      if (el.children.length === 0 && el.textContent) {
        const txt = el.textContent.trim();
        if (txt === 'Inventário' || txt === 'Inventário Geral') {
          el.textContent = 'Equipamentos';
        } else if (txt === 'Limpar Todo Inventário') {
          el.textContent = 'Limpar Todos Equipamentos';
        }
      } else {
        el.childNodes.forEach(node => {
          if (node.nodeType === Node.TEXT_NODE && /Inventário(\s+Geral)?/i.test(node.nodeValue)) {
            node.nodeValue = node.nodeValue.replace(/Inventário(\s+Geral)?/gi, 'Equipamentos');
          }
        });
      }
    });

    // Corrige corte horizontal na tabela de Equipamentos (Iventpario-erro.png)
    document.querySelectorAll('#view-inventory table, .window table').forEach(tbl => {
      const parent = tbl.parentElement;
      if (parent && !parent.classList.contains('sige-table-scroll-wrap')) {
        parent.style.overflowX = 'auto';
        parent.style.width = '100%';
      }
    });
  }

  // ------------------------------------------------------------------------
  // 4. SELETOR DE ARQUIVOS SÍNCRONO (100% IMUNE A BLOQUEIO DE JANELA MODAL)
  // ------------------------------------------------------------------------
  let pendingFileCallback = null;

  function getMasterFileInput() {
    let inp = document.getElementById('sigeMasterFileInput');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file';
      inp.id = 'sigeMasterFileInput';
      inp.accept = 'image/png,image/jpeg,image/webp';
      inp.style.cssText = 'position:fixed;top:-200px;left:-200px;width:1px;height:1px;opacity:0;';
      document.body.appendChild(inp);

      inp.addEventListener('change', function () {
        const file = inp.files && inp.files[0];
        const cb = pendingFileCallback;
        pendingFileCallback = null;
        if (file && typeof cb === 'function') {
          cb(file);
        }
        inp.value = '';
      });
    }
    return inp;
  }

  function openSyncImagePicker(accept, callback) {
    const inp = getMasterFileInput();
    inp.accept = accept || 'image/png,image/jpeg';
    inp.value = '';
    pendingFileCallback = callback;
    // Disparo síncrono direto dentro do gesto do usuário
    inp.click();
  }

  function compressImageToDataUrl(file, maxSide = 220, asPng = false) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = function (e) {
        const img = new Image();
        img.onload = function () {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(asPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85));
        };
        img.onerror = () => reject(new Error('Imagem inválida.'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Erro ao ler arquivo.'));
      reader.readAsDataURL(file);
    });
  }

  // Sobrescreve os disparadores globais para usar o seletor síncrono
  window.openStudentPhotoDialog = function (classId, studentId) {
    openSyncImagePicker('image/png,image/jpeg', async function (file) {
      const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
      if (!s) return;
      const cls = (s.classes || []).find(c => String(c.id) === String(classId));
      const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
      if (!stu) return;

      try {
        const isPng = /png$/i.test(file.type || file.name);
        stu.photoUrl = await compressImageToDataUrl(file, 220, isPng);
        window.commitSigeState(`Foto 3x4 de ${stu.name} atualizada!`);
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.triggerSchoolCrestPicker = function () {
    openSyncImagePicker('image/png,image/jpeg,image/webp', async function (file) {
      const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
      if (!s) return alert('Nenhuma escola ativa selecionada.');
      try {
        const dataUrl = await compressImageToDataUrl(file, 260, true);
        s.crestLogo = dataUrl;
        if (!s.branding) s.branding = {};
        s.branding.brasaoUrl = dataUrl;
        window.commitSigeState('Brasão institucional atualizado!');
      } catch (err) {
        alert(err.message);
      }
    });
  };

  window.triggerCardLogoPicker = function () {
    openSyncImagePicker('image/png,image/jpeg,image/webp', async function (file) {
      const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
      if (!s) return alert('Nenhuma escola ativa selecionada.');
      try {
        const dataUrl = await compressImageToDataUrl(file, 220, true);
        s.cardLogo = dataUrl;
        s.cardLogoHidden = false;
        if (!s.branding) s.branding = {};
        s.branding.salaFuturoLogoUrl = dataUrl;
        window.commitSigeState('Logotipo do verso atualizado!');
      } catch (err) {
        alert(err.message);
      }
    });
  };

  // Intercepta qualquer clique em botões de foto/brasão/logo dentro ou fora de janelas ativas
  document.addEventListener('click', function (e) {
    const target = e.target && e.target.closest ? e.target.closest('button, label, [data-sige-action]') : null;
    if (!target) return;

    const action = target.getAttribute('data-sige-action');
    const text = (target.textContent || '').trim();

    if (action === 'pick-student-photo' || /Alterar Foto|Inserir Foto/i.test(text)) {
      const classId = target.getAttribute('data-class-id') || getVisibleElementById('cardsClassSelect')?.value;
      const studentId = target.getAttribute('data-student-id');
      if (classId && studentId) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.openStudentPhotoDialog(classId, studentId);
        return;
      }
    }

    if (action === 'pick-school-crest' || /Substituir Imagem/i.test(text)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.triggerSchoolCrestPicker();
      return;
    }

    if (action === 'pick-card-logo' || /Substituir Logo|Incluir Logo/i.test(text)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.triggerCardLogoPicker();
      return;
    }
  }, true);

  // ------------------------------------------------------------------------
  // 5. SINCRONIZAÇÃO: CONTROLE EM SALA (TURMAS -> ALUNOS + RESPONSÁVEIS)
  // ------------------------------------------------------------------------
  function syncClassroomModule() {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return;

    const classes = Array.isArray(s.classes) ? s.classes : [];
    const classSelects = getAllElementsById('loanClassSelect');
    const studentSelects = getAllElementsById('loanStudentSelect');

    if (!classSelects.length) return;

    // Descobre a turma selecionada na janela visível
    const activeClassSel = getVisibleElementById('loanClassSelect');
    let selectedClassId = activeClassSel ? activeClassSel.value : '';

    const classOptionsHtml = [
      '<option value="">Selecione a turma...</option>',
      ...classes.map(c => `<option value="${escapeStr(c.id)}">${escapeStr(c.name)} (${escapeStr(c.period || 'Manhã')})</option>`)
    ].join('');

    classSelects.forEach(sel => {
      const current = sel.value || selectedClassId;
      sel.innerHTML = classOptionsHtml;
      if (current && classes.some(c => String(c.id) === String(current))) {
        sel.value = current;
        selectedClassId = current;
      }
      if (!sel.dataset.sigeSyncBound) {
        sel.dataset.sigeSyncBound = '1';
        sel.addEventListener('change', function () {
          const chosen = this.value;
          classSelects.forEach(other => { other.value = chosen; });
          populateStudentsForClass(s, chosen, studentSelects);
        });
      }
    });

    populateStudentsForClass(s, selectedClassId, studentSelects);
  }

  function populateStudentsForClass(school, classId, studentSelects) {
    const cls = (school.classes || []).find(c => String(c.id) === String(classId));
    const students = cls && Array.isArray(cls.students) ? cls.students : [];

    const optionsHtml = !cls
      ? '<option value="">Selecione uma turma primeiro...</option>'
      : !students.length
        ? '<option value="">Nenhum aluno cadastrado nesta turma</option>'
        : [
            '<option value="">Selecione o aluno...</option>',
            ...students.map(st => {
              const num = st.callNum ? `Nº ${st.callNum} • ` : '';
              const ra = st.ra ? ` (RA: ${st.ra})` : '';
              return `<option value="${escapeStr(st.id)}">${escapeStr(num + st.name + ra)}</option>`;
            })
          ].join('');

    studentSelects.forEach(sel => {
      const prev = sel.value;
      sel.innerHTML = optionsHtml;
      if (prev && students.some(st => String(st.id) === String(prev))) {
        sel.value = prev;
      }
    });
  }

  // ------------------------------------------------------------------------
  // 6. SINCRONIZAÇÃO: TERMO DE POSSE <-> EQUIPAMENTOS & SERVIDORES
  // ------------------------------------------------------------------------
  function syncCustodyAndEquipmentModule() {
    const s = typeof window.getSchool === 'function' ? window.getSchool() : null;
    if (!s) return;

    const inventory = Array.isArray(s.inventory) ? s.inventory : [];
    const activeLoans = Array.isArray(s.loans) ? s.loans.filter(l => l.status === 'active' || !l.returnedAt) : [];
    const activeCustodies = Array.isArray(s.custodies) ? s.custodies.filter(c => c.status === 'active' || !c.returnedAt) : [];

    const busyEquipIds = new Set([
      ...activeLoans.map(l => String(l.equipmentId || l.itemId)),
      ...activeCustodies.map(c => String(c.equipmentId || c.itemId))
    ]);

    // Equipamentos disponíveis sincronizados com o cadastro de Equipamentos
    const availableItems = inventory.filter(item => {
      const st = String(item.status || 'Funcionando').toLowerCase();
      const isWorking = !st.includes('defeito') && !st.includes('manut') && !st.includes('baixa') && !st.includes('extrav');
      return isWorking && !busyEquipIds.has(String(item.id));
    });

    const equipSelects = getAllElementsById('custodyEquipmentSelect');
    if (equipSelects.length) {
      const equipHtml = !availableItems.length
        ? '<option value="">Nenhum equipamento disponível</option>'
        : availableItems.map(eq => {
            const num = eq.number ? `#${String(eq.number).padStart(2, '0')}` : '';
            const cat = eq.category ? `[${eq.category.toUpperCase()}]` : '';
            const brand = [eq.brand, eq.model].filter(Boolean).join(' ');
            const pat = eq.patrimony && eq.patrimony !== '-' ? `• Pat: ${eq.patrimony}` : '';
            return `<option value="${escapeStr(eq.id)}">${escapeStr([num, cat, brand, pat].filter(Boolean).join(' • '))}</option>`;
          }).join('');

      equipSelects.forEach(sel => {
        const prev = sel.value;
        sel.innerHTML = equipHtml;
        if (prev && availableItems.some(eq => String(eq.id) === String(prev))) {
          sel.value = prev;
        }
      });
    }

    // Unifica Servidores / Professores (s.staff + s.users + appState.users da escola)
    const staffMap = new Map();
    const addPerson = (p) => {
      if (!p || !p.name) return;
      const key = String(p.id || p.cpf || p.email || p.name).toLowerCase().trim();
      if (!staffMap.has(key)) {
        staffMap.set(key, {
          id: p.id || key,
          name: p.name,
          role: p.role || p.cargo || 'Servidor / Docente'
        });
      }
    };

    (s.staff || []).forEach(addPerson);
    (s.users || []).forEach(addPerson);
    if (Array.isArray(window.appState?.users)) {
      window.appState.users
        .filter(u => !u.schoolId || String(u.schoolId) === String(s.id))
        .forEach(addPerson);
    }

    const unifiedStaff = Array.from(staffMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    const staffSelects = getAllElementsById('custodyStaffSelect');
    if (staffSelects.length) {
      const staffHtml = !unifiedStaff.length
        ? '<option value="">Nenhum servidor/docente cadastrado</option>'
        : [
            '<option value="">Selecione o servidor / responsável...</option>',
            ...unifiedStaff.map(st => `<option value="${escapeStr(st.id)}">${escapeStr(st.name)} (${escapeStr(st.role)})</option>`)
          ].join('');

      staffSelects.forEach(sel => {
        const prev = sel.value;
        sel.innerHTML = staffHtml;
        if (prev && unifiedStaff.some(st => String(st.id) === String(prev))) {
          sel.value = prev;
        }
      });
    }
  }

  // ------------------------------------------------------------------------
  // 7. SINCRONIZAÇÃO DE CARTEIRINHAS NA JANELA ATIVA
  // ------------------------------------------------------------------------
  function syncCardsModalMirror() {
    const baseContainer = document.getElementById('cardsPreviewContainer');
    const allContainers = getAllElementsById('cardsPreviewContainer');
    if (baseContainer && allContainers.length > 1) {
      allContainers.forEach(c => {
        if (c !== baseContainer) {
          c.innerHTML = baseContainer.innerHTML;
        }
      });
    }
  }

  // ------------------------------------------------------------------------
  // 8. ORQUESTRADOR GLOBAL DE SINCRONIZAÇÃO
  // ------------------------------------------------------------------------
  window.syncAllModulesNow = function () {
    renameInventoryToEquipamentos();
    syncClassroomModule();
    syncCustodyAndEquipmentModule();
    syncCardsModalMirror();
  };

  // Observa abertura de novas janelas flutuantes ("Janela Ativa") e sincroniza na hora
  const observer = new MutationObserver(() => {
    window.syncAllModulesNow();
  });

  document.addEventListener('DOMContentLoaded', () => {
    getMasterFileInput();
    window.syncAllModulesNow();
    observer.observe(document.body, { childList: true, subtree: true });
  });

  setTimeout(() => {
    getMasterFileInput();
    window.syncAllModulesNow();
  }, 400);
})();