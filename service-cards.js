// ==========================================================================
// SIGE-TECH v55 • NÚCLEO UNIFICADO DE JANELAS ATIVAS, CONTROLE EM SALA,
// CARTEIRINHAS CR-80 (85,6mm x 54mm) E BACKUP LOCAL SEGURO
// ==========================================================================

(function () {
  'use strict';

  // ------------------------------------------------------------------------
  // 1. BLINDAGEM DE PERSISTÊNCIA E RECUPERAÇÃO DE ESTADO
  // ------------------------------------------------------------------------
  const SAFE_STORAGE_KEY = 'sigetech_state_v53';
  const BACKUP_STORAGE_KEY = 'sigetech_state_v53_safe_mirror';

  function findBestSavedState() {
    const candidates = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.toLowerCase().includes('sige')) continue;
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.schools)) {
          candidates.push(parsed);
        }
      }
    } catch (e) {}

    if (!candidates.length) return null;

    candidates.sort((a, b) => {
      const score = (st) => {
        let pts = (st.schools?.length || 0) * 1000;
        (st.schools || []).forEach(sc => {
          pts += (sc.equipments?.length || 0) * 10;
          pts += (sc.classes?.length || 0) * 20;
          (sc.classes || []).forEach(c => { pts += (c.students?.length || 0) * 5; });
        });
        if (st.superAdmin?.passwordHash && st.superAdmin.passwordHash !== 'admin123') pts += 500;
        return pts;
      };
      return score(b) - score(a);
    });

    return candidates[0];
  }

  const recovered = findBestSavedState();
  if (recovered) {
    const currentHasData = (window.appState?.schools?.length || 0) > 0;
    const recoveredHasData = (recovered.schools?.length || 0) > 0 ||
      (recovered.superAdmin?.passwordHash && recovered.superAdmin.passwordHash !== 'admin123');

    if (!currentHasData && recoveredHasData) {
      const activeSess = window.appState?.currentSession || recovered.currentSession || null;
      window.appState = Object.assign({}, recovered, { currentSession: activeSess });
    }
  }

  const originalSaveAppState = window.saveAppState;
  window.saveAppState = function () {
    if (typeof originalSaveAppState === 'function') {
      try { originalSaveAppState.apply(this, arguments); } catch (e) {}
    }
    try {
      if (window.appState && typeof window.appState === 'object') {
        const serialized = JSON.stringify(window.appState);
        localStorage.setItem(SAFE_STORAGE_KEY, serialized);
        if ((window.appState.schools?.length || 0) > 0 || window.appState.superAdmin?.passwordHash !== 'admin123') {
          localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
        }
      }
    } catch (e) {}
  };

  function getActiveSchoolSafe() {
    if (typeof window.getSchool === 'function') {
      const sc = window.getSchool();
      if (sc) return sc;
    }
    const st = window.appState || findBestSavedState() || {};
    const id = st.currentSession?.schoolId || st.activeSchoolId || st.schools?.[0]?.id;
    return (st.schools || []).find(s => String(s.id) === String(id)) || st.schools?.[0] || null;
  }

  const esc = window.escapeHtml || function (str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  // ------------------------------------------------------------------------
  // 2. RESOLUÇÃO UNIVERSAL DE JANELA FLUTUANTE ("Janela Ativa")
  // ------------------------------------------------------------------------
  function findTopActiveFloatingWindow() {
    const badges = Array.from(document.querySelectorAll('span, div, small, badge')).filter(el => {
      if (el.offsetParent === null || el.children.length > 0) return false;
      return el.textContent.trim() === 'Janela Ativa';
    });

    if (!badges.length) return null;

    const windows = badges.map(badge => {
      let node = badge.parentElement;
      while (node && node !== document.body) {
        if (node.querySelector('select, input, table, #cardsPreviewContainer, #sigeCardsDynamicContainer')) {
          return node;
        }
        node = node.parentElement;
      }
      return badge.parentElement?.parentElement || null;
    }).filter(Boolean);

    if (!windows.length) return null;

    windows.sort((a, b) => {
      const zA = parseInt(window.getComputedStyle(a).zIndex, 10) || 1;
      const zB = parseInt(window.getComputedStyle(b).zIndex, 10) || 1;
      return zB - zA;
    });

    return windows[0];
  }

  const nativeGetElementById = Document.prototype.getElementById;
  Document.prototype.getElementById = function (id) {
    if (!id) return null;
    const activeWin = findTopActiveFloatingWindow();
    if (activeWin) {
      const safeId = String(id).replace(/([^\w-])/g, '\\$1');
      const matchInside = activeWin.querySelector('#' + safeId);
      if (matchInside) return matchInside;
    }
    return nativeGetElementById.call(this, id);
  };

  // ------------------------------------------------------------------------
  // 3. SINCRONIZAÇÃO FORÇADA DOS CAMPOS DE "CONTROLE EM SALA" (JANELA ATIVA)
  // ------------------------------------------------------------------------
  window.syncClassroomControlWindow = function (scopeEl) {
    const scope = scopeEl || findTopActiveFloatingWindow() || document;
    const school = getActiveSchoolSafe();
    if (!school) return;

    const classes = Array.isArray(school.classes) ? school.classes : [];
    const defaultSlots = [
      { id: 'slot_1', label: '1ª Aula (07h00 - 07h50)' },
      { id: 'slot_2', label: '2ª Aula (07h50 - 08h40)' },
      { id: 'slot_3', label: '3ª Aula (08h40 - 09h30)' },
      { id: 'slot_4', label: '4ª Aula (09h50 - 10h40)' },
      { id: 'slot_5', label: '5ª Aula (10h40 - 11h30)' },
      { id: 'slot_6', label: '6ª Aula (11h30 - 12h20)' }
    ];
    const slots = (Array.isArray(school.scheduleSlots) && school.scheduleSlots.length)
      ? school.scheduleSlots
      : defaultSlots;

    const selects = Array.from(scope.querySelectorAll('select')).filter(el => el.offsetParent !== null);
    let classSelect = null;
    let slotSelect = null;
    let studentSelect = null;

    selects.forEach(sel => {
      const wrapperText = (sel.parentElement?.textContent || '').toLowerCase();
      const idName = (sel.id + ' ' + sel.name).toLowerCase();
      if (wrapperText.includes('turma') || idName.includes('class') || idName.includes('turma')) {
        classSelect = sel;
      } else if (wrapperText.includes('aula') || idName.includes('slot') || idName.includes('aula')) {
        slotSelect = sel;
      } else if (wrapperText.includes('aluno') || idName.includes('student') || idName.includes('aluno')) {
        studentSelect = sel;
      }
    });

    if (classSelect) {
      const prevClass = classSelect.value;
      const optionsHtml = classes.length
        ? classes.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('')
        : '<option value="">Nenhuma turma cadastrada</option>';

      if (classSelect.innerHTML !== optionsHtml) {
        classSelect.innerHTML = optionsHtml;
      }
      if (prevClass && classes.some(c => String(c.id) === String(prevClass))) {
        classSelect.value = prevClass;
      } else if (classes.length) {
        classSelect.value = classes[0].id;
      }
    }

    if (slotSelect) {
      const prevSlot = slotSelect.value;
      const slotHtml = slots.map(sl => `<option value="${sl.id || sl.label}">${esc(sl.label || sl.name)}</option>`).join('');
      if (slotSelect.innerHTML !== slotHtml) {
        slotSelect.innerHTML = slotHtml;
      }
      if (prevSlot) slotSelect.value = prevSlot;
    }

    if (studentSelect && classSelect) {
      const selectedCls = classes.find(c => String(c.id) === String(classSelect.value)) || classes[0];
      const students = Array.isArray(selectedCls?.students) ? selectedCls.students : [];
      const prevSt = studentSelect.value;
      const stHtml = '<option value="">-- Selecione o Aluno (opcional) --</option>' +
        students.map((st, idx) => `<option value="${st.id}">${st.callNum || idx + 1} - ${esc(st.name)} (RA: ${esc(st.ra || '-')})</option>`).join('');

      if (studentSelect.innerHTML !== stHtml) {
        studentSelect.innerHTML = stHtml;
      }
      if (prevSt && students.some(st => String(st.id) === String(prevSt))) {
        studentSelect.value = prevSt;
      }

      if (!classSelect.dataset.sigeLoanClassBound) {
        classSelect.dataset.sigeLoanClassBound = '1';
        classSelect.addEventListener('change', () => window.syncClassroomControlWindow(scope));
      }
    }

    const dateInput = Array.from(scope.querySelectorAll('input[type="date"]')).find(el => el.offsetParent !== null);
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }

    const profInput = Array.from(scope.querySelectorAll('input[type="text"], input:not([type])')).find(el => {
      if (el.offsetParent === null) return false;
      return (el.parentElement?.textContent || '').toLowerCase().includes('professor');
    });
    if (profInput && !profInput.value && window.appState?.currentSession?.name) {
      profInput.value = window.appState.currentSession.name;
    }
  };

  // ------------------------------------------------------------------------
  // 4. ESTILOS E RENDERIZAÇÃO DAS CARTEIRINHAS (MODELO OFICIAL + CR-80)
  // ------------------------------------------------------------------------
  function injectStudentCardStyles() {
    const old = document.getElementById('sige-student-card-styles');
    if (old) old.remove();

    const style = document.createElement('style');
    style.id = 'sige-student-card-styles';
    style.textContent = `
      .cards-pair-list {
        display: flex !important;
        flex-direction: column !important;
        gap: 28px !important;
        margin-top: 18px !important;
        width: 100% !important;
      }
      .card-sheet-row {
        display: flex !important;
        flex-wrap: wrap !important;
        gap: 26px !important;
        align-items: flex-start !important;
        justify-content: flex-start !important;
      }
      .card-side-column {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        gap: 10px !important;
      }
      .card-side-caption {
        text-align: center !important;
        line-height: 1.25 !important;
      }
      .card-side-caption-title {
        font-size: 14px !important;
        font-weight: 800 !important;
        color: #06223b !important;
        letter-spacing: 0.4px !important;
        text-transform: uppercase !important;
      }
      .card-side-caption-sub {
        font-size: 11.5px !important;
        font-weight: 500 !important;
        color: #475569 !important;
      }

      /* Cartão padrão CR-80 Horizontal: 85,6mm x 54mm (proporção 1.585:1) */
      #sigeCardsDynamicContainer .student-id-card,
      .cards-pair-list .student-id-card {
        width: 428px !important;
        height: 270px !important;
        min-height: 270px !important;
        max-height: 270px !important;
        box-sizing: border-box !important;
        background: linear-gradient(160deg, #0d4375 0%, #115491 52%, #1665ad 100%) !important;
        color: #ffffff !important;
        border: 1.5px solid #062138 !important;
        border-radius: 13px !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
        box-shadow: 0 6px 18px rgba(6, 33, 56, 0.24) !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .cards-pair-list .student-id-header {
        background: #06223b !important;
        padding: 8px 12px !important;
        display: flex !important;
        justify-content: space-between !important;
        align-items: center !important;
        gap: 8px !important;
        border-bottom: 2px solid #facc15 !important;
        flex-shrink: 0 !important;
      }
      .cards-pair-list .student-header-left {
        display: flex !important;
        align-items: center !important;
        gap: 9px !important;
        min-width: 0 !important;
        flex: 1 !important;
      }
      .cards-pair-list .student-school-crest {
        width: 38px !important;
        height: 38px !important;
        object-fit: contain !important;
        flex-shrink: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      .cards-pair-list .student-id-school {
        color: #facc15 !important;
        font-weight: 800 !important;
        font-size: 12.5px !important;
        letter-spacing: 0.2px !important;
        text-transform: uppercase !important;
        line-height: 1.15 !important;
      }
      .cards-pair-list .student-id-sub {
        color: #e2e8f0 !important;
        font-size: 9.5px !important;
        margin-top: 2px !important;
        font-weight: 500 !important;
      }
      .cards-pair-list .student-id-actions {
        display: flex !important;
        align-items: center !important;
        gap: 4px !important;
        flex-shrink: 0 !important;
      }
      .cards-pair-list .btn-card-photo {
        background: #334155 !important;
        color: #ffffff !important;
        border: 1px solid #64748b !important;
        border-radius: 5px !important;
        padding: 3px 7px !important;
        font-size: 10px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }
      .cards-pair-list .btn-card-del-photo {
        background: #6b2128 !important;
        color: #fecaca !important;
        border: 1px solid #ef4444 !important;
        border-radius: 5px !important;
        padding: 3px 7px !important;
        font-size: 10px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }
      .cards-pair-list .btn-card-print {
        background: #16a34a !important;
        color: #ffffff !important;
        border: 1px solid #15803d !important;
        border-radius: 5px !important;
        padding: 3px 8px !important;
        font-size: 10px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }

      .cards-pair-list .student-id-body {
        padding: 10px 13px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 12px !important;
        flex: 1 !important;
        min-height: 0 !important;
      }
      .cards-pair-list .student-photo-box {
        width: 82px !important;
        height: 108px !important;
        border-radius: 7px !important;
        background: #06223b !important;
        border: 1.5px solid #7dd3fc !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        color: #bae6fd !important;
        font-size: 10.5px !important;
        text-align: center !important;
        cursor: pointer !important;
        position: relative !important;
        flex-shrink: 0 !important;
        padding: 0 !important;
      }
      .cards-pair-list .student-photo-box img {
        width: 100% !important;
        height: 100% !important;
        object-fit: cover !important;
        display: block !important;
      }
      .cards-pair-list .student-photo-cam-badge {
        position: absolute !important;
        top: 5px !important;
        right: 5px !important;
        width: 18px !important;
        height: 18px !important;
        border-radius: 50% !important;
        background: rgba(6, 34, 59, 0.85) !important;
        border: 1px solid rgba(255, 255, 255, 0.55) !important;
        color: #ffffff !important;
        font-size: 9px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        pointer-events: none !important;
      }
      .cards-pair-list .student-photo-overlay-bar {
        position: absolute !important;
        bottom: 0 !important;
        left: 0 !important;
        right: 0 !important;
        background: rgba(6, 34, 59, 0.92) !important;
        border-top: 1px solid rgba(147, 197, 253, 0.35) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 3px !important;
        padding: 2.5px 2px !important;
      }
      .cards-pair-list .student-photo-overlay-bar button {
        background: transparent !important;
        border: none !important;
        padding: 0 2px !important;
        font-size: 8.5px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
        color: #f8fafc !important;
        white-space: nowrap !important;
      }
      .cards-pair-list .student-photo-overlay-bar button.del-link {
        color: #fca5a5 !important;
      }

      .cards-pair-list .student-info-col {
        flex: 1 !important;
        min-width: 0 !important;
      }
      .cards-pair-list .student-name-title {
        color: #ffffff !important;
        font-weight: 800 !important;
        font-size: 13.5px !important;
        line-height: 1.2 !important;
        text-transform: uppercase !important;
        margin-bottom: 6px !important;
        word-break: break-word !important;
      }
      .cards-pair-list .student-meta-line {
        color: #f1f5f9 !important;
        font-size: 12px !important;
        line-height: 1.4 !important;
      }
      .cards-pair-list .student-meta-line strong {
        color: #fde047 !important;
        font-weight: 700 !important;
      }

      .cards-pair-list .student-qr-box {
        background: #ffffff !important;
        padding: 6px !important;
        border-radius: 7px !important;
        border: 1.5px solid #bae6fd !important;
        width: 90px !important;
        height: 90px !important;
        flex-shrink: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      .cards-pair-list .student-qr-box img {
        width: 78px !important;
        height: 78px !important;
        display: block !important;
      }

      .cards-pair-list .student-rules-body {
        padding: 10px 15px !important;
        flex: 1 !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: center !important;
        min-height: 0 !important;
      }
      .cards-pair-list .student-rules-list {
        margin: 0 !important;
        padding-left: 16px !important;
        color: #f8fafc !important;
        font-size: 11px !important;
        line-height: 1.4 !important;
      }
      .cards-pair-list .student-rules-list li {
        margin-bottom: 4.5px !important;
      }
      .cards-pair-list .student-rules-list strong {
        color: #fde047 !important;
      }

      .cards-pair-list .student-id-footer {
        background: #06223b !important;
        border-top: 1px solid rgba(255, 255, 255, 0.18) !important;
        padding: 4px 12px !important;
        display: flex !important;
        justify-content: space-between !important;
        align-items: center !important;
        gap: 6px !important;
        height: 32px !important;
        box-sizing: border-box !important;
        flex-shrink: 0 !important;
      }
      .cards-pair-list .footer-brand-group {
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
      }

      /* IMPRESSÃO EXATA NO PADRÃO CR-80 (85,6mm x 54mm) */
      @media print {
        @page { size: A4 portrait; margin: 8mm; }
        body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
        .no-print-card-btn, .card-side-caption { display: none !important; }
        .cards-pair-list { gap: 4mm !important; margin-top: 0 !important; }
        .card-sheet-row {
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: nowrap !important;
          gap: 3mm !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          margin-bottom: 3mm !important;
        }
        .cards-pair-list .student-id-card {
          width: 85.6mm !important;
          height: 54mm !important;
          min-width: 85.6mm !important;
          max-width: 85.6mm !important;
          min-height: 54mm !important;
          max-height: 54mm !important;
          border-radius: 3.18mm !important;
          box-shadow: none !important;
          border: 0.3mm solid #062138 !important;
        }
        .cards-pair-list .student-id-header { padding: 1.6mm 2.5mm !important; border-bottom-width: 0.4mm !important; }
        .cards-pair-list .student-school-crest { width: 7mm !important; height: 7mm !important; }
        .cards-pair-list .student-id-school { font-size: 7.5pt !important; }
        .cards-pair-list .student-id-sub { font-size: 5.8pt !important; margin-top: 0.3mm !important; }
        .cards-pair-list .student-id-body { padding: 1.8mm 2.5mm !important; gap: 2.2mm !important; }
        .cards-pair-list .student-photo-box { width: 16mm !important; height: 21mm !important; border-radius: 1.5mm !important; border-width: 0.3mm !important; font-size: 6pt !important; }
        .cards-pair-list .student-name-title { font-size: 8pt !important; margin-bottom: 1mm !important; }
        .cards-pair-list .student-meta-line { font-size: 7pt !important; line-height: 1.3 !important; }
        .cards-pair-list .student-qr-box { width: 18.5mm !important; height: 18.5mm !important; padding: 1mm !important; border-radius: 1.5mm !important; border-width: 0.3mm !important; }
        .cards-pair-list .student-qr-box img { width: 16mm !important; height: 16mm !important; }
        .cards-pair-list .student-rules-body { padding: 1.5mm 3mm !important; }
        .cards-pair-list .student-rules-list { padding-left: 3.5mm !important; font-size: 6.2pt !important; line-height: 1.28 !important; }
        .cards-pair-list .student-rules-list li { margin-bottom: 0.8mm !important; }
        .cards-pair-list .student-id-footer { height: 6.5mm !important; padding: 0.8mm 2.5mm !important; }
      }
    `;
    (document.body || document.head).appendChild(style);
  }

  // Brasão Oficial do Estado de São Paulo
  function getDefaultSpCrestSvg() {
    return `
      <div class="student-school-crest" title="Brasão Oficial do Estado de São Paulo">
        <svg width="38" height="38" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
          <!-- Estrela de 5 pontas em ouro no topo (timbre) -->
          <polygon points="60,4 63.5,14 74,14 65.5,20 68.5,30 60,24 51.5,30 54.5,20 46,14 56.5,14" fill="#facc15" stroke="#92400e" stroke-width="0.8"/>
          <!-- Ramo de louro (esquerda) -->
          <path d="M35,34 C18,46 18,74 42,92" stroke="#15803d" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <g fill="#22c55e">
            <ellipse cx="27" cy="44" rx="5" ry="2.5" transform="rotate(-35 27 44)"/>
            <ellipse cx="22" cy="56" rx="5.5" ry="2.6" transform="rotate(-15 22 56)"/>
            <ellipse cx="23" cy="69" rx="5.5" ry="2.6" transform="rotate(15 23 69)"/>
            <ellipse cx="30" cy="81" rx="5" ry="2.5" transform="rotate(35 30 81)"/>
          </g>
          <!-- Ramo de café (direita) com frutos vermelhos -->
          <path d="M85,34 C102,46 102,74 78,92" stroke="#15803d" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <g fill="#16a34a">
            <ellipse cx="93" cy="44" rx="5" ry="2.5" transform="rotate(35 93 44)"/>
            <ellipse cx="98" cy="56" rx="5.5" ry="2.6" transform="rotate(15 98 56)"/>
            <ellipse cx="97" cy="69" rx="5.5" ry="2.6" transform="rotate(-15 97 69)"/>
            <ellipse cx="90" cy="81" rx="5" ry="2.5" transform="rotate(-35 90 81)"/>
          </g>
          <circle cx="91" cy="50" r="2.2" fill="#dc2626"/>
          <circle cx="93" cy="63" r="2.2" fill="#dc2626"/>
          <circle cx="88" cy="75" r="2.2" fill="#dc2626"/>
          <!-- Escudo português em goles (vermelho) com borda ouro/branca -->
          <path d="M38,30 H82 V60 C82,78 60,90 60,90 C60,90 38,78 38,60 Z" fill="#dc2626" stroke="#facc15" stroke-width="2.4"/>
          <!-- Gládio romano em pala (prata/branco) -->
          <rect x="58.2" y="34" width="3.6" height="44" rx="1" fill="#f8fafc"/>
          <rect x="51" y="68" width="18" height="3.2" rx="1" fill="#facc15"/>
          <circle cx="60" cy="79" r="2.4" fill="#facc15"/>
          <!-- Letras S e P em prata/branco -->
          <text x="48" y="57" fill="#ffffff" font-family="Georgia, serif" font-weight="900" font-size="16" text-anchor="middle">S</text>
          <text x="72" y="57" fill="#ffffff" font-family="Georgia, serif" font-weight="900" font-size="16" text-anchor="middle">P</text>
          <!-- 4 estrelas nos cantos do escudo -->
          <circle cx="46" cy="39" r="2" fill="#ffffff"/>
          <circle cx="74" cy="39" r="2" fill="#ffffff"/>
          <circle cx="47" cy="72" r="2" fill="#ffffff"/>
          <circle cx="73" cy="72" r="2" fill="#ffffff"/>
          <!-- Listel inferior em goles com divisa -->
          <path d="M22,92 Q60,104 98,92 L95,103 Q60,115 25,103 Z" fill="#b91c1c" stroke="#facc15" stroke-width="1.2"/>
          <text x="60" y="102" fill="#ffffff" font-family="sans-serif" font-weight="800" font-size="5.6" letter-spacing="0.3" text-anchor="middle">PRO BRASILIA FIANT EXIMIA</text>
        </svg>
      </div>
    `;
  }

  // Rodapé institucional com logotipo oficial da Secretaria da Educação SP e Sala do Futuro
  function getInstitutionalFooterLogosHtml() {
    return `
      <div class="footer-brand-group" title="Secretaria da Educação - Governo do Estado de São Paulo">
        <div style="text-align:right;line-height:1.05;color:#ffffff;font-size:6.8px;font-weight:700;letter-spacing:0.15px;">
          SECRETARIA<br/>DA EDUCAÇÃO
        </div>
        <svg width="26" height="17" viewBox="0 0 36 22" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
          <path d="M1 3 H15 L21 11 L15 19 H1 L6 11 Z" fill="#ffffff"/>
          <path d="M18 3 H35 V19 H18 L24 11 Z" fill="#dc2626"/>
        </svg>
        <div style="line-height:1.02;color:#ffffff;">
          <div style="font-size:8.5px;font-weight:900;letter-spacing:0.25px;">SÃO PAULO</div>
          <div style="font-size:5.5px;color:#e2e8f0;font-weight:700;letter-spacing:0.15px;">GOVERNO DO ESTADO</div>
        </div>
      </div>
      <div class="footer-brand-group">
        <div style="display:flex;align-items:center;gap:5px;" title="Sala do Futuro - SEDUC-SP">
          <!-- Símbolo oficial Sala do Futuro (blocos geométricos em ciano, laranja e amarelo) -->
          <svg width="20" height="20" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
            <rect x="2" y="2" width="12" height="12" rx="3" fill="#00a8e8"/>
            <path d="M18 2 H27 A3 3 0 0 1 30 5 V14 H21 A3 3 0 0 1 18 11 Z" fill="#ff6b00"/>
            <path d="M2 18 H11 A3 3 0 0 1 14 21 V30 H5 A3 3 0 0 1 2 27 Z" fill="#facc15"/>
            <circle cx="24" cy="24" r="6" fill="#38bdf8"/>
          </svg>
          <div style="line-height:1.02;color:#ffffff;font-size:7px;font-weight:800;letter-spacing:0.2px;">
            SALA DO<br/><span style="color:#38bdf8;">FUTURO</span>
          </div>
        </div>
        <span style="color:rgba(255,255,255,0.35);font-size:11px;">|</span>
        <span style="color:#ffffff;font-size:7.8px;font-weight:700;letter-spacing:0.3px;">SIGE-TECH</span>
      </div>
    `;
  }

  function isCardsContext(el) {
    if (!el || el === document) {
      return Boolean(
        document.getElementById('view-cards')?.offsetParent !== null ||
        document.getElementById('view-carteirinhas')?.offsetParent !== null ||
        document.getElementById('cardsClassSelect')?.offsetParent !== null
      );
    }
    const txt = (el.textContent || '').toLowerCase();
    return txt.includes('carteirinha') || Boolean(el.querySelector('#cardsClassSelect, #cardsPreviewContainer'));
  }

  function resolveCardsElements(forcedScope) {
    const candidateScope = forcedScope || findTopActiveFloatingWindow() || document.getElementById('view-cards') || document.getElementById('view-carteirinhas');

    // Impede que a renderização de carteirinhas invada a janela "Turmas & Alunos" ou outras abas
    if (!candidateScope || !isCardsContext(candidateScope)) {
      return { scope: null, classSel: null, container: null };
    }

    const classSel = Array.from(candidateScope.querySelectorAll('select')).find(s => s.offsetParent !== null) || candidateScope.querySelector('#cardsClassSelect');

    let container = Array.from(candidateScope.querySelectorAll('#sigeCardsDynamicContainer, #cardsPreviewContainer, #cardsGrid, #cardsListContainer'))
      .find(el => el.offsetParent !== null);

    if (!container && classSel) {
      const host = classSel.closest('.card, .panel, .box, .toolbar, div') || candidateScope;
      const parent = (host.parentElement && host.parentElement !== candidateScope && host.children.length <= 3) ? host.parentElement : host;
      container = document.createElement('div');
      container.id = 'sigeCardsDynamicContainer';
      parent.appendChild(container);
    }

    const printBtn = Array.from(candidateScope.querySelectorAll('button, a')).find(b => b.offsetParent !== null && /imprimir/i.test(b.textContent || ''));
    if (printBtn && !printBtn.dataset.cardPrintBound) {
      printBtn.dataset.cardPrintBound = '1';
      printBtn.onclick = (e) => { e.preventDefault(); window.printStudentCards(); };
    }

    return { scope: candidateScope, classSel, container };
  }

  window.uploadStudentCardPhoto = function (classId, studentId) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = function (e) {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement('canvas');
          const maxSide = 220;
          const scale = Math.min(maxSide / img.width, maxSide / img.height, 1);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

          const s = getActiveSchoolSafe();
          const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
          const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
          if (st) {
            st.photoUrl = canvas.toDataURL('image/jpeg', 0.82);
            window.saveAppState();
            window.renderCardsView();
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  window.removeStudentCardPhoto = function (classId, studentId) {
    const s = getActiveSchoolSafe();
    const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
    const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
    if (!st || !st.photoUrl) return;
    if (!confirm(`Remover a foto da carteirinha de ${st.name}?`)) return;
    delete st.photoUrl;
    window.saveAppState();
    window.renderCardsView();
  };

  window.printStudentCards = function (singleStudentId = '') {
    injectStudentCardStyles();
    const { container } = resolveCardsElements();
    if (!container) { window.print(); return; }

    let htmlToPrint = '';
    if (singleStudentId) {
      const row = container.querySelector('#card-row-' + singleStudentId) || document.getElementById('card-row-' + singleStudentId);
      if (!row) return;
      htmlToPrint = row.outerHTML;
    } else {
      htmlToPrint = container.innerHTML;
    }

    const styleHtml = document.getElementById('sige-student-card-styles')?.outerHTML || '';
    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) { window.print(); return; }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Impressão CR-80 (85,6mm x 54mm) • SIGE-Tech</title>
        ${styleHtml}
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; margin: 8mm; background: #fff; }
          .no-print-card-btn, .card-side-caption { display: none !important; }
          .card-sheet-row { display: flex !important; flex-direction: row !important; gap: 3mm !important; margin-bottom: 3mm !important; page-break-inside: avoid !important; }
          .student-id-card { width: 85.6mm !important; height: 54mm !important; min-width: 85.6mm !important; max-width: 85.6mm !important; min-height: 54mm !important; max-height: 54mm !important; }
        </style>
      </head>
      <body>
        <div class="cards-pair-list">${htmlToPrint}</div>
        <script>window.onload = function () { setTimeout(function () { window.print(); window.close(); }, 450); };<\/script>
      </body>
      </html>
    `);
    win.document.close();
  };

  window.renderCardsView = function (forcedScope) {
    const { classSel, container } = resolveCardsElements(forcedScope);
    if (!classSel && !container) return;

    injectStudentCardStyles();
    const s = getActiveSchoolSafe();
    if (!s) return;
    if (!Array.isArray(s.classes)) s.classes = [];

    if (classSel) {
      const prev = classSel.value;
      classSel.innerHTML = s.classes.length
        ? s.classes.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('')
        : '<option value="">Nenhuma turma cadastrada</option>';

      if (prev && s.classes.some(c => String(c.id) === String(prev))) {
        classSel.value = prev;
      } else if (s.classes.length) {
        classSel.value = s.classes[0].id;
      }

      if (!classSel.dataset.cardChangeBound) {
        classSel.dataset.cardChangeBound = '1';
        classSel.addEventListener('change', () => window.renderCardsView());
      }
    }

    if (!container) return;

    const selectedClassId = classSel?.value || s.classes[0]?.id || '';
    const cls = s.classes.find(c => String(c.id) === String(selectedClassId));

    if (!cls || !(cls.students || []).length) {
      container.innerHTML = '<p class="muted-hint" style="padding:16px;">Selecione uma turma com alunos matriculados para gerar as carteirinhas (Padrão CR-80: 85,6mm × 54mm).</p>';
      return;
    }

    const year = new Date().getFullYear();
    const schoolName = esc(s.name || 'UNIDADE ESCOLAR');
    const cie = esc(s.cie || '-');
    const classLabel = esc(`${cls.name}${cls.period ? ' - ' + cls.period : ''}`);
    const footerLogos = getInstitutionalFooterLogosHtml();

    const schoolLogoSrc = s.logoUrl || s.crestUrl || s.brasaoUrl || s.logo || s.brasao || s.logoDataUrl || '';
    const schoolCrestHtml = schoolLogoSrc
      ? `<img src="${schoolLogoSrc}" alt="Brasão" class="student-school-crest" />`
      : getDefaultSpCrestSvg();

    container.innerHTML = `
      <div class="cards-pair-list">
        ${cls.students.map((st, idx) => {
          const callNum = st.callNum || (idx + 1);
          const stName = esc(st.name || 'ALUNO');
          const stRa = esc(st.ra || '-');
          const qrData = encodeURIComponent(JSON.stringify({ schoolId: s.id, classId: cls.id, studentId: st.id, ra: st.ra, name: st.name }));
          const hasPhoto = Boolean(st.photoUrl);

          const photoContentHtml = hasPhoto
            ? `<img src="${st.photoUrl}" alt="Foto de ${stName}" />`
            : `<span>📷<br/>Sem Foto</span>`;

          return `
            <div class="card-sheet-row" id="card-row-${st.id}">
              <div class="card-side-column">
                <div class="card-side-caption">
                  <div class="card-side-caption-title">FRENTE</div>
                  <div class="card-side-caption-sub">Frente da Carteirinha</div>
                </div>
                <div class="student-id-card">
                  <div class="student-id-header">
                    <div class="student-header-left">
                      ${schoolCrestHtml}
                      <div>
                        <div class="student-id-school">${schoolName}</div>
                        <div class="student-id-sub">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${cie} •${year}</div>
                      </div>
                    </div>
                    <div class="student-id-actions no-print-card-btn">
                      <button type="button" class="btn-card-photo" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">📷 Foto</button>
                      ${hasPhoto ? `<button type="button" class="btn-card-del-photo" onclick="removeStudentCardPhoto('${cls.id}', '${st.id}')">🗑️ Excluir</button>` : ''}
                      <button type="button" class="btn-card-print" onclick="printStudentCards('${st.id}')">🖨️ Unitário</button>
                    </div>
                  </div>
                  <div class="student-id-body">
                    <div class="student-photo-box" title="Clique para inserir ou alterar a foto" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">
                      ${photoContentHtml}
                      <span class="student-photo-cam-badge no-print-card-btn">📷</span>
                      <div class="student-photo-overlay-bar no-print-card-btn" onclick="event.stopPropagation()">
                        <button type="button" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">📷 Alterar</button>
                        ${hasPhoto ? `<span style="color:#64748b;">|</span><button type="button" class="del-link" onclick="removeStudentCardPhoto('${cls.id}', '${st.id}')">✕ Excluir</button>` : ''}
                      </div>
                    </div>
                    <div class="student-info-col">
                      <div class="student-name-title">${stName}</div>
                      <div class="student-meta-line"><strong>Turma:</strong> ${classLabel} &nbsp;•&nbsp;</div>
                      <div class="student-meta-line"><strong>Nº:</strong> ${callNum}</div>
                      <div class="student-meta-line"><strong>RA:</strong> ${stRa} / SP</div>
                    </div>
                    <div class="student-qr-box">
                      <img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${qrData}" alt="QR Code" crossorigin="anonymous" />
                    </div>
                  </div>
                  <div class="student-id-footer">${footerLogos}</div>
                </div>
              </div>

              <div class="card-side-column">
                <div class="card-side-caption">
                  <div class="card-side-caption-title">VERSO</div>
                  <div class="card-side-caption-sub">Verso da Carteirinha</div>
                </div>
                <div class="student-id-card">
                  <div class="student-id-header">
                    <div class="student-id-school" style="color:#ffffff !important;">REGRAS DE USO DO EQUIPAMENTO</div>
                    <div class="student-id-school">${year}</div>
                  </div>
                  <div class="student-rules-body">
                    <ul class="student-rules-list">
                      <li><strong>Uso pedagógico:</strong> utilizar o equipamento exclusivamente para atividades escolares orientadas pelo professor.</li>
                      <li><strong>Cuidado e conservação:</strong> não remover etiquetas patrimoniais, não apoiar objetos pesados e manter as mãos limpas.</li>
                      <li><strong>Devolução obrigatória:</strong> devolver o aparelho ao final da aula no estado em que recebeu.</li>
                      <li><strong>Avaria ou extravio:</strong> comunicar imediatamente o professor, a Gestão ou o PROATI.</li>
                    </ul>
                  </div>
                  <div class="student-id-footer">${footerLogos}</div>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  };

  // ------------------------------------------------------------------------
  // 5. OBSERVADOR AUTOMÁTICO DE ABERTURA DE JANELAS FLUTUANTES
  // ------------------------------------------------------------------------
  function syncActiveWindowContents() {
    const activeWin = findTopActiveFloatingWindow();
    if (!activeWin) return;

    const titleText = (activeWin.textContent || '').toLowerCase();

    if (titleText.includes('controle em sala')) {
      window.syncClassroomControlWindow(activeWin);
      if (typeof window.renderLoansView === 'function') {
        try { window.renderLoansView(); } catch (e) {}
      }
    } else if (titleText.includes('turmas & alunos') || titleText.includes('turmas da unidade')) {
      // Garante que nenhuma carteirinha vaze dentro da janela de Turmas & Alunos
      activeWin.querySelectorAll('#sigeCardsDynamicContainer').forEach(el => el.remove());
      if (typeof window.renderClassesView === 'function') {
        try { window.renderClassesView(); } catch (e) {}
      }
    } else if (titleText.includes('carteirinha')) {
      window.renderCardsView(activeWin);
    } else if (titleText.includes('inventário')) {
      if (typeof window.renderInventoryView === 'function') {
        try { window.renderInventoryView(); } catch (e) {}
      }
    }
  }

  let syncDebounce = null;
  const observer = new MutationObserver(() => {
    clearTimeout(syncDebounce);
    syncDebounce = setTimeout(syncActiveWindowContents, 70);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  // ------------------------------------------------------------------------
  // 6. BARRA DE BACKUP RÁPIDO (.JSON) PARA NÃO PERDER DADOS LOCAIS
  // ------------------------------------------------------------------------
  function mountBackupBar() {
    if (document.getElementById('sigeQuickBackupBar') || !document.body) return;

    window.exportSigeBackupFile = function () {
      const state = window.appState || findBestSavedState();
      if (!state || !state.schools?.length) {
        alert('Nenhuma escola cadastrada para exportar ainda.');
        return;
      }
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SIGE-Tech-Backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    };

    window.importSigeBackupFile = function () {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = function (e) {
        const file = e.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (ev) {
          try {
            const parsed = JSON.parse(ev.target.result);
            if (!parsed || !Array.isArray(parsed.schools)) {
              alert('Arquivo JSON inválido.');
              return;
            }
            window.appState = parsed;
            const serialized = JSON.stringify(parsed);
            localStorage.setItem(SAFE_STORAGE_KEY, serialized);
            localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
            alert(`Backup restaurado com sucesso! (${parsed.schools.length} escola(s)).`);
            location.reload();
          } catch (err) {
            alert('Erro ao ler backup: ' + err.message);
          }
        };
        reader.readAsText(file);
      };
      input.click();
    };

    const bar = document.createElement('div');
    bar.id = 'sigeQuickBackupBar';
    bar.className = 'no-print-card-btn';
    bar.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:99999;display:flex;gap:6px;background:#06223b;padding:6px 10px;border-radius:8px;border:1px solid #3b82f6;box-shadow:0 4px 12px rgba(0,0,0,0.28);';
    bar.innerHTML = `
      <button type="button" onclick="exportSigeBackupFile()" style="background:#16a34a;color:#fff;border:none;border-radius:5px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">💾 Salvar Backup</button>
      <button type="button" onclick="importSigeBackupFile()" style="background:#2563eb;color:#fff;border:none;border-radius:5px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">📂 Restaurar Backup</button>
    `;
    document.body.appendChild(bar);
  }

  if (document.body) mountBackupBar();
  else document.addEventListener('DOMContentLoaded', mountBackupBar);
})();
// ==========================================================================
// IMPORTADOR INTELIGENTE DE ALUNOS (CSV / XLSX • SED-SP: RA + DÍGITO + UF)
// ==========================================================================

(function enhanceStudentCsvXlsxImporter() {
  if (window.__sigeStudentImporterPatched) return;
  window.__sigeStudentImporterPatched = true;

  function normalizeHeader(h) {
    return String(h || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function extractStudentRowsFromMatrix(rows) {
    if (!Array.isArray(rows) || !rows.length) return [];