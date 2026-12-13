// ==========================================================================
// SIGE-TECH v53 • MÓDULO BLINDADO DE CARTEIRINHAS CR-80, BRASÃO OFICIAL SP,
// LOGOS SEDUC/SALA DO FUTURO, E-MAILS GOOGLE + MICROSOFT E IMPRESSÃO 10/A4
// ==========================================================================

(function () {
  'use strict';

  // ------------------------------------------------------------------------
  // 1. PERSISTÊNCIA E RECUPERAÇÃO DE ESTADO (COMPATÍVEL COM INDEX v53)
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

  function formatStudentRaWithDash(st) {
    if (!st) return '-';
    let raw = String(st.ra || '').trim().replace(/\./g, '').replace(/\s+/g, '');
    const explicitDigit = String(st.digit || st.digito || st.dv || '').trim().toUpperCase();
    const explicitUf = String(st.uf || '').trim().toUpperCase();

    if (!raw) return '-';

    let ufSuffix = '';
    if (raw.includes('/')) {
      const parts = raw.split('/');
      raw = parts[0].trim();
      const ufPart = parts[1].trim().toUpperCase();
      if (ufPart && ufPart !== 'SP') ufSuffix = `/${ufPart}`;
    } else if (explicitUf && explicitUf !== 'SP') {
      ufSuffix = `/${explicitUf}`;
    }

    if (raw.includes('-')) return `${raw}${ufSuffix}`;
    if (explicitDigit) return `${raw}-${explicitDigit}${ufSuffix}`;
    if (/^\d{8,12}[0-9X]$/i.test(raw)) {
      return `${raw.slice(0, -1)}-${raw.slice(-1).toUpperCase()}${ufSuffix}`;
    }
    return `${raw}${ufSuffix}`;
  }

  function getStudentClassifiedEmails(st) {
    if (!st) return { google: '', microsoft: '', others: [] };
    const all = [];
    const pushClean = (val) => {
      if (!val) return;
      String(val)
        .split(/[;,\s|/]+/)
        .map(x => x.trim().toLowerCase())
        .filter(x => x.includes('@') && x.includes('.'))
        .forEach(mail => {
          if (!all.includes(mail)) all.push(mail);
        });
    };

    if (st.emailGoogle) pushClean(st.emailGoogle);
    if (st.emailMicrosoft) pushClean(st.emailMicrosoft);
    if (Array.isArray(st.emails)) st.emails.forEach(pushClean);
    pushClean(st.email);
    pushClean(st.officialEmail);

    let google = String(st.emailGoogle || '').trim().toLowerCase();
    let microsoft = String(st.emailMicrosoft || '').trim().toLowerCase();
    const others = [];

    all.forEach(mail => {
      if (!google && (mail.includes('@al.educacao') || mail.includes('gmail') || mail.includes('google'))) {
        google = mail;
      } else if (!microsoft && (mail.includes('@aluno.educacao') || mail.includes('outlook') || mail.includes('hotmail') || mail.includes('microsoft'))) {
        microsoft = mail;
      } else if (mail !== google && mail !== microsoft) {
        others.push(mail);
      }
    });

    if (!google && others.length) google = others.shift();
    if (!microsoft && others.length) microsoft = others.shift();

    return { google, microsoft, others };
  }

  // ------------------------------------------------------------------------
  // 2. RESOLUÇÃO DE JANELA FLUTUANTE ("Janela Ativa") E CLASSIFICAÇÃO
  // ------------------------------------------------------------------------
  function classifyWindowElement(winEl) {
    if (!winEl) return 'unknown';
    const headerEl = winEl.firstElementChild || winEl;
    const headerTxt = (headerEl.textContent || '').toLowerCase();
    const fullTxt = (winEl.textContent || '').toLowerCase();

    if (headerTxt.includes('turmas & alunos') || fullTxt.includes('turmas da unidade escolar')) {
      return 'turmas';
    }
    if (headerTxt.includes('controle em sala')) {
      return 'controle';
    }
    if (headerTxt.includes('inventário') || headerTxt.includes('inventario')) {
      return 'inventario';
    }
    if (headerTxt.includes('carteirinha') || fullTxt.includes('imprimir todas') || winEl.querySelector('#cardsClassSelect, #cardsPreviewContainer')) {
      return 'carteirinhas';
    }
    return 'unknown';
  }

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

    const topWin = windows[0];
    topWin.dataset.sigeWinType = classifyWindowElement(topWin);
    return topWin;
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
  // 3. SINCRONIZAÇÃO DE "CONTROLE EM SALA"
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

      if (classSelect.innerHTML !== optionsHtml) classSelect.innerHTML = optionsHtml;
      if (prevClass && classes.some(c => String(c.id) === String(prevClass))) {
        classSelect.value = prevClass;
      } else if (classes.length) {
        classSelect.value = classes[0].id;
      }
    }

    if (slotSelect) {
      const prevSlot = slotSelect.value;
      const slotHtml = slots.map(sl => `<option value="${sl.id || sl.label}">${esc(sl.label || sl.name)}</option>`).join('');
      if (slotSelect.innerHTML !== slotHtml) slotSelect.innerHTML = slotHtml;
      if (prevSlot) slotSelect.value = prevSlot;
    }

    if (studentSelect && classSelect) {
      const selectedCls = classes.find(c => String(c.id) === String(classSelect.value)) || classes[0];
      const students = Array.isArray(selectedCls?.students) ? selectedCls.students : [];
      const prevSt = studentSelect.value;
      const stHtml = '<option value="">-- Selecione o Aluno (opcional) --</option>' +
        students.map((st, idx) => `<option value="${st.id}">${st.callNum || idx + 1} - ${esc(st.name)} (RA: ${esc(formatStudentRaWithDash(st))})</option>`).join('');

      if (studentSelect.innerHTML !== stHtml) studentSelect.innerHTML = stHtml;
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
  // 4. ESTILOS, CORES ATUALIZADAS E LOGOS OFICIAIS EMBUTIDOS
  // ------------------------------------------------------------------------
  function injectStudentCardStyles() {
    const old = document.getElementById('sige-student-card-styles');
    if (old) old.remove();

    const style = document.createElement('style');
    style.id = 'sige-student-card-styles';
    style.textContent = `
      [data-sige-win-type="turmas"] #sigeCardsDynamicContainer,
      [data-sige-win-type="turmas"] #cardsPreviewContainer,
      [data-sige-win-type="turmas"] .cards-pair-list,
      [data-sige-win-type="turmas"] .student-id-card {
        display: none !important;
      }

      #sigeCardsDynamicContainer {
        width: 100% !important;
        overflow-x: auto !important;
      }
      .cards-pair-list {
        display: flex !important;
        flex-direction: column !important;
        gap: 24px !important;
        margin-top: 16px !important;
        width: 100% !important;
      }
      .card-sheet-row {
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap !important;
        gap: 18px !important;
        align-items: stretch !important;
        justify-content: flex-start !important;
        width: 100% !important;
      }
      .card-side-column {
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        gap: 8px !important;
        flex: 1 1 380px !important;
        max-width: 432px !important;
        min-width: 350px !important;
      }
      .card-side-caption {
        text-align: center !important;
        line-height: 1.25 !important;
      }
      .card-side-caption-title {
        font-size: 13px !important;
        font-weight: 800 !important;
        color: #091e3a !important;
        letter-spacing: 0.4px !important;
        text-transform: uppercase !important;
      }
      .card-side-caption-sub {
        font-size: 11px !important;
        font-weight: 500 !important;
        color: #475569 !important;
      }

      /* PALETA OFICIAL DA CARTEIRINHA CR-80 (85,6mm x 54mm) */
      #sigeCardsDynamicContainer .student-id-card,
      .cards-pair-list .student-id-card {
        width: 100% !important;
        max-width: 428px !important;
        height: 270px !important;
        min-height: 270px !important;
        max-height: 270px !important;
        box-sizing: border-box !important;
        background: linear-gradient(135deg, #0b3b69 0%, #135899 50%, #1d70b8 100%) !important;
        background-color: #135899 !important;
        color: #ffffff !important;
        border: 1.5px solid #071d36 !important;
        border-radius: 13px !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
        box-shadow: 0 6px 18px rgba(7, 29, 54, 0.25) !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .cards-pair-list .student-id-header {
        background: #071d36 !important;
        padding: 7px 11px !important;
        display: flex !important;
        justify-content: space-between !important;
        align-items: center !important;
        gap: 8px !important;
        border-bottom: 2.5px solid #fbbf24 !important;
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
        width: 40px !important;
        height: 40px !important;
        object-fit: contain !important;
        flex-shrink: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      .cards-pair-list .student-id-school {
        color: #fbbf24 !important;
        font-weight: 800 !important;
        font-size: 11.8px !important;
        letter-spacing: 0.2px !important;
        text-transform: uppercase !important;
        line-height: 1.15 !important;
      }
      .cards-pair-list .student-id-sub {
        color: #e2e8f0 !important;
        font-size: 9px !important;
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
        padding: 3px 6px !important;
        font-size: 9.5px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }
      .cards-pair-list .btn-card-del-photo {
        background: #7f1d1d !important;
        color: #fecaca !important;
        border: 1px solid #ef4444 !important;
        border-radius: 5px !important;
        padding: 3px 6px !important;
        font-size: 9.5px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }
      .cards-pair-list .btn-card-print {
        background: #15803d !important;
        color: #ffffff !important;
        border: 1px solid #166534 !important;
        border-radius: 5px !important;
        padding: 3px 7px !important;
        font-size: 9.5px !important;
        font-weight: 600 !important;
        cursor: pointer !important;
      }

      .cards-pair-list .student-id-body {
        padding: 7px 12px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 10px !important;
        flex: 1 !important;
        min-height: 0 !important;
      }
      .cards-pair-list .student-photo-box {
        width: 76px !important;
        height: 102px !important;
        border-radius: 7px !important;
        background: #071d36 !important;
        border: 1.5px solid #93c5fd !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        color: #dbeafe !important;
        font-size: 10px !important;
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
        background: rgba(7, 29, 54, 0.85) !important;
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
        background: rgba(7, 29, 54, 0.92) !important;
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
        font-size: 12.4px !important;
        line-height: 1.15 !important;
        text-transform: uppercase !important;
        margin-bottom: 3px !important;
        word-break: break-word !important;
      }
      .cards-pair-list .student-meta-line {
        color: #f8fafc !important;
        font-size: 10.8px !important;
        line-height: 1.28 !important;
      }
      .cards-pair-list .student-meta-line strong {
        color: #fde047 !important;
        font-weight: 700 !important;
      }
      .cards-pair-list .student-email-line {
        color: #e0f2fe !important;
        font-size: 9px !important;
        line-height: 1.22 !important;
        margin-top: 1.5px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      .cards-pair-list .student-email-line strong {
        color: #fde047 !important;
        font-weight: 700 !important;
      }

      .cards-pair-list .student-qr-box {
        background: #ffffff !important;
        padding: 5px !important;
        border-radius: 7px !important;
        border: 1.5px solid #93c5fd !important;
        width: 82px !important;
        height: 82px !important;
        flex-shrink: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      .cards-pair-list .student-qr-box img {
        width: 72px !important;
        height: 72px !important;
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
        line-height: 1.38 !important;
      }
      .cards-pair-list .student-rules-list li {
        margin-bottom: 4px !important;
      }
      .cards-pair-list .student-rules-list strong {
        color: #fde047 !important;
      }

      .cards-pair-list .student-id-footer {
        background: #071d36 !important;
        border-top: 1px solid rgba(255, 255, 255, 0.2) !important;
        padding: 4px 11px !important;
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

      @media print {
        @page {
          size: A4 portrait;
          margin: 5mm 8mm;
        }
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
        }
        .no-print-card-btn, .card-side-caption {
          display: none !important;
        }
        #sigeCardsDynamicContainer {
          overflow: visible !important;
        }
        .cards-pair-list {
          display: flex !important;
          flex-direction: column !important;
          gap: 2.8mm !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .card-sheet-row {
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: nowrap !important;
          justify-content: center !important;
          gap: 3.5mm !important;
          margin: 0 !important;
          padding: 0 !important;
          height: 54mm !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
        }
        .card-side-column {
          flex: 0 0 85.6mm !important;
          width: 85.6mm !important;
          min-width: 85.6mm !important;
          max-width: 85.6mm !important;
          gap: 0 !important;
        }
        .card-sheet-row:nth-child(5n) {
          page-break-after: always !important;
          break-after: page !important;
        }
        .card-sheet-row:last-child {
          page-break-after: auto !important;
          break-after: auto !important;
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
          border: 0.3mm solid #071d36 !important;
        }
        .cards-pair-list .student-id-header { padding: 1.5mm 2.4mm !important; border-bottom-width: 0.4mm !important; }
        .cards-pair-list .student-school-crest { width: 7.4mm !important; height: 7.4mm !important; }
        .cards-pair-list .student-school-crest svg,
        .cards-pair-list .student-school-crest img { width: 7.4mm !important; height: 7.4mm !important; }
        .cards-pair-list .student-id-school { font-size: 7.3pt !important; }
        .cards-pair-list .student-id-sub { font-size: 5.6pt !important; margin-top: 0.2mm !important; }
        .cards-pair-list .student-id-body { padding: 1.4mm 2.3mm !important; gap: 2mm !important; }
        .cards-pair-list .student-photo-box { width: 15mm !important; height: 20mm !important; border-radius: 1.5mm !important; border-width: 0.3mm !important; font-size: 5.8pt !important; }
        .cards-pair-list .student-name-title { font-size: 7.3pt !important; margin-bottom: 0.5mm !important; }
        .cards-pair-list .student-meta-line { font-size: 6.3pt !important; line-height: 1.2 !important; }
        .cards-pair-list .student-email-line { font-size: 5pt !important; line-height: 1.15 !important; margin-top: 0.2mm !important; }
        .cards-pair-list .student-qr-box { width: 17.2mm !important; height: 17.2mm !important; padding: 0.8mm !important; border-radius: 1.5mm !important; border-width: 0.3mm !important; }
        .cards-pair-list .student-qr-box img { width: 15.2mm !important; height: 15.2mm !important; }
        .cards-pair-list .student-rules-body { padding: 1.4mm 2.8mm !important; }
        .cards-pair-list .student-rules-list { padding-left: 3.4mm !important; font-size: 6pt !important; line-height: 1.25 !important; }
        .cards-pair-list .student-rules-list li { margin-bottom: 0.7mm !important; }
        .cards-pair-list .student-id-footer { height: 6.4mm !important; padding: 0.7mm 2.4mm !important; }
        .cards-pair-list .footer-sp-arrow { width: 5.2mm !important; height: 3.4mm !important; }
        .cards-pair-list .footer-sala-icon { width: 3.6mm !important; height: 3.2mm !important; }
      }
    `;
    (document.body || document.head).appendChild(style);
  }

  // Brasão Oficial do Estado de São Paulo (Manual de Identidade Visual, Módulo V, p. 149-153)
  function getDefaultSpCrestHtml() {
    return `
      <div class="student-school-crest" title="Brasão Oficial do Estado de São Paulo">
        <svg width="40" height="40" viewBox="0 0 120 124" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:100%;">
          <!-- Estrela prateada superior -->
          <polygon points="60,2 63.6,12.5 74.8,12.5 65.8,18.8 69.2,29.2 60,22.8 50.8,29.2 54.2,18.8 45.2,12.5 56.4,12.5" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.9"/>
          <!-- Ramo de louro (esquerda) -->
          <path d="M35,34 C17,46 17,75 41,94" stroke="#15803d" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <g fill="#22c55e">
            <ellipse cx="26" cy="44" rx="5.2" ry="2.5" transform="rotate(-35 26 44)"/>
            <ellipse cx="21" cy="56" rx="5.6" ry="2.6" transform="rotate(-15 21 56)"/>
            <ellipse cx="22" cy="69" rx="5.6" ry="2.6" transform="rotate(15 22 69)"/>
            <ellipse cx="29" cy="82" rx="5.2" ry="2.5" transform="rotate(35 29 82)"/>
          </g>
          <!-- Ramo de café com frutos vermelhos (direita) -->
          <path d="M85,34 C103,46 103,75 79,94" stroke="#15803d" stroke-width="3.2" fill="none" stroke-linecap="round"/>
          <g fill="#16a34a">
            <ellipse cx="94" cy="44" rx="5.2" ry="2.5" transform="rotate(35 94 44)"/>
            <ellipse cx="99" cy="56" rx="5.6" ry="2.6" transform="rotate(15 99 56)"/>
            <ellipse cx="98" cy="69" rx="5.6" ry="2.6" transform="rotate(-15 98 69)"/>
            <ellipse cx="91" cy="82" rx="5.2" ry="2.5" transform="rotate(-35 91 82)"/>
          </g>
          <circle cx="92" cy="50" r="2.3" fill="#dc2626"/>
          <circle cx="94" cy="63" r="2.3" fill="#dc2626"/>
          <circle cx="89" cy="76" r="2.3" fill="#dc2626"/>
          <!-- Escudo vermelho bordado de branco -->
          <path d="M37,30 H83 V61 C83,80 60,92 60,92 C60,92 37,80 37,61 Z" fill="#dc2626" stroke="#ffffff" stroke-width="2.4"/>
          <!-- Espada branca vertical central -->
          <rect x="58.4" y="34" width="3.2" height="46" rx="1" fill="#ffffff"/>
          <rect x="52" y="69" width="16" height="2.8" rx="1" fill="#ffffff"/>
          <circle cx="60" cy="80.5" r="2.2" fill="#ffffff"/>
          <!-- Letras S e P -->
          <text x="48" y="59" fill="#ffffff" font-family="Georgia, serif" font-weight="900" font-size="16" text-anchor="middle">S</text>
          <text x="72" y="59" fill="#ffffff" font-family="Georgia, serif" font-weight="900" font-size="16" text-anchor="middle">P</text>
          <!-- Faixa vermelha inferior com divisa oficial -->
          <path d="M18,94 Q60,106 102,94 L99,106 Q60,118 21,106 Z" fill="#b91c1c" stroke="#f8fafc" stroke-width="1"/>
          <text x="60" y="104.5" fill="#ffffff" font-family="Arial, sans-serif" font-weight="800" font-size="5.5" letter-spacing="0.25" text-anchor="middle">PRO BRASILIA FIANT EXIMIA</text>
        </svg>
      </div>
    `;
  }

  // Rodapé institucional oficial: Secretaria da Educação SP + Sala do Futuro
  function getInstitutionalFooterLogosHtml() {
    return `
      <div class="footer-brand-group" title="Secretaria da Educação - Governo do Estado de São Paulo">
        <div style="text-align:right;line-height:1.05;color:#ffffff;font-size:6.5px;font-weight:700;letter-spacing:0.15px;">
          SECRETARIA<br/>DA EDUCAÇÃO
        </div>
        <svg class="footer-sp-arrow" width="26" height="17" viewBox="0 0 36 22" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;display:block;">
          <path d="M1 3 H15 L21 11 L15 19 H1 L6 11 Z" fill="#ffffff"/>
          <path d="M18 3 H35 V19 H18 L24 11 Z" fill="#dc2626"/>
        </svg>
        <div style="line-height:1.02;color:#ffffff;">
          <div style="font-size:8.3px;font-weight:900;letter-spacing:0.25px;">SÃO PAULO</div>
          <div style="font-size:5.3px;color:#e2e8f0;font-weight:700;letter-spacing:0.15px;">GOVERNO DO ESTADO</div>
        </div>
      </div>

      <div class="footer-brand-group">
        <div style="display:flex;align-items:center;gap:4px;" title="Sala do Futuro - SEDUC-SP">
          <svg class="footer-sala-icon" width="18" height="16" viewBox="0 0 24 22" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;display:block;">
            <circle cx="7" cy="4" r="2.2" fill="#f97316"/>
            <path d="M3 9 L7 7 L11 9 M7 7 V14 L4 20 M7 14 L10 20" stroke="#f97316" stroke-width="2.1" fill="none" stroke-linecap="round"/>
            <circle cx="17" cy="4" r="2.2" fill="#ef4444"/>
            <path d="M13 9 L17 7 L21 9 M17 7 V14 L14 20 M17 14 L20 20" stroke="#ef4444" stroke-width="2.1" fill="none" stroke-linecap="round"/>
          </svg>
          <div style="line-height:1.02;color:#ffffff;font-size:6.8px;font-weight:800;">
            SALA DO<br/>FUTURO
          </div>
        </div>
        <span style="color:rgba(255,255,255,0.35);font-size:10px;">|</span>
        <span style="color:#ffffff;font-size:7.4px;font-weight:700;letter-spacing:0.3px;">SIGE-TECH</span>
      </div>
    `;
  }

  function resolveCardsElements(forcedScope) {
    const candidateScope = forcedScope || findTopActiveFloatingWindow() || document.getElementById('view-cards') || document.getElementById('view-carteirinhas');
    if (!candidateScope) return { scope: null, classSel: null, container: null };

    const winType = classifyWindowElement(candidateScope);
    if (winType !== 'carteirinhas') {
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
        <title>Impressão CR-80 • 10 Carteirinhas por Folha A4 • SIGE-Tech</title>
        ${styleHtml}
        <style>
          @page { size: A4 portrait; margin: 5mm 8mm; }
          html, body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 0; background: #fff; }
          .no-print-card-btn, .card-side-caption { display: none !important; }
          .cards-pair-list { display: flex !important; flex-direction: column !important; gap: 2.8mm !important; margin: 0 !important; }
          .card-sheet-row { display: flex !important; flex-direction: row !important; flex-wrap: nowrap !important; justify-content: center !important; gap: 3.5mm !important; height: 54mm !important; margin: 0 !important; page-break-inside: avoid !important; break-inside: avoid !important; }
          .card-side-column { flex: 0 0 85.6mm !important; width: 85.6mm !important; min-width: 85.6mm !important; max-width: 85.6mm !important; gap: 0 !important; }
          .card-sheet-row:nth-child(5n) { page-break-after: always !important; break-after: page !important; }
          .card-sheet-row:last-child { page-break-after: auto !important; break-after: auto !important; }
          .student-id-card { width: 85.6mm !important; height: 54mm !important; min-width: 85.6mm !important; max-width: 85.6mm !important; min-height: 54mm !important; max-height: 54mm !important; }
        </style>
      </head>
      <body>
        <div class="cards-pair-list">${htmlToPrint}</div>
        <script>window.onload = function () { setTimeout(function () { window.print(); window.close(); }, 600); };<\/script>
      </body>
      </html>
    `);
    win.document.close();
  };

  function renderCardsViewLocked(forcedScope) {
    document.querySelectorAll('[data-sige-win-type="turmas"] #sigeCardsDynamicContainer, [data-sige-win-type="turmas"] .cards-pair-list').forEach(el => el.remove());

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
      container.innerHTML = '<p class="muted-hint" style="padding:16px;">Selecione uma turma com alunos matriculados para gerar as carteirinhas (Padrão CR-80: 85,6mm × 54mm • 10 por folha A4).</p>';
      return;
    }

    const year = new Date().getFullYear();
    const schoolName = esc(s.name || 'UNIDADE ESCOLAR');
    const cie = esc(s.cie || '-');
    const classLabel = esc(`${cls.name}${cls.period ? ' - ' + cls.period : ''}`);
    const footerLogos = getInstitutionalFooterLogosHtml();

    const rawLogo = String(s.logoUrl || s.crestUrl || s.brasaoUrl || s.logo || s.brasao || s.logoDataUrl || '').trim();
    const hasValidCustomLogo = rawLogo.startsWith('data:image/') || rawLogo.startsWith('http');
    const schoolCrestHtml = hasValidCustomLogo
      ? `<img src="${rawLogo}" alt="Brasão" class="student-school-crest" onerror="this.outerHTML=decodeURIComponent('${encodeURIComponent(getDefaultSpCrestHtml())}')" />`
      : getDefaultSpCrestHtml();

    const anyEmailSaved = cls.students.some(st => {
      const m = getStudentClassifiedEmails(st);
      return Boolean(m.google || m.microsoft);
    });

    const missingEmailBanner = !anyEmailSaved
      ? `<div class="no-print-card-btn" style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:9px 14px;border-radius:8px;font-size:12px;margin-top:10px;">
          ⚠️ <strong>E-mails institucionais ainda não carregados para esta turma:</strong> vá em <em>Turmas &amp; Alunos</em> e clique em <strong>Importar Alunos (CSV / XLSX)</strong> novamente para puxar os e-mails Google e Microsoft da planilha.
         </div>`
      : '';

    container.innerHTML = `
      ${missingEmailBanner}
      <div class="cards-pair-list">
        ${cls.students.map((st, idx) => {
          const callNum = st.callNum || (idx + 1);
          const stName = esc(st.name || 'ALUNO');
          const formattedRa = formatStudentRaWithDash(st);
          const stRa = esc(formattedRa);
          const classified = getStudentClassifiedEmails(st);

          const qrData = encodeURIComponent(JSON.stringify({
            schoolId: s.id,
            classId: cls.id,
            studentId: st.id,
            ra: formattedRa,
            name: st.name,
            emailGoogle: classified.google || '',
            emailMicrosoft: classified.microsoft || ''
          }));
          const hasPhoto = Boolean(st.photoUrl);

          const photoContentHtml = hasPhoto
            ? `<img src="${st.photoUrl}" alt="Foto de ${stName}" />`
            : `<span>📷<br/>Sem Foto</span>`;

          const emailLines = [];
          if (classified.google) {
            emailLines.push(`<div class="student-email-line" title="${esc(classified.google)}"><strong>Google:</strong> ${esc(classified.google)}</div>`);
          }
          if (classified.microsoft) {
            emailLines.push(`<div class="student-email-line" title="${esc(classified.microsoft)}"><strong>Microsoft:</strong> ${esc(classified.microsoft)}</div>`);
          }
          classified.others.forEach(extra => {
            emailLines.push(`<div class="student-email-line" title="${esc(extra)}"><strong>E-mail:</strong> ${esc(extra)}</div>`);
          });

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
                        <div class="student-id-sub">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${cie} • ${year}</div>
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
                      <div class="student-meta-line"><strong>Turma:</strong> ${classLabel} • <strong>Nº:</strong> ${callNum}</div>
                      <div class="student-meta-line"><strong>RA:</strong> ${stRa} / SP</div>
                      ${emailLines.join('')}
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
  }

  try {
    Object.defineProperty(window, 'renderCardsView', {
      value: renderCardsViewLocked,
      writable: false,
      configurable: false
    });
  } catch (e) {
    window.renderCardsView = renderCardsViewLocked;
  }

  // ------------------------------------------------------------------------
  // 5. OBSERVADOR AUTOMÁTICO DE ABERTURA DE JANELAS FLUTUANTES
  // ------------------------------------------------------------------------
  function syncActiveWindowContents() {
    const activeWin = findTopActiveFloatingWindow();
    if (!activeWin) return;

    const winType = classifyWindowElement(activeWin);
    activeWin.dataset.sigeWinType = winType;

    if (winType === 'controle') {
      window.syncClassroomControlWindow(activeWin);
      if (typeof window.renderLoansView === 'function') {
        try { window.renderLoansView(); } catch (e) {}
      }
    } else if (winType === 'turmas') {
      activeWin.querySelectorAll('#sigeCardsDynamicContainer, .cards-pair-list').forEach(el => el.remove());
      if (typeof window.renderClassesView === 'function') {
        try { window.renderClassesView(); } catch (e) {}
      }
    } else if (winType === 'carteirinhas') {
      window.renderCardsView(activeWin);
    } else if (winType === 'inventario') {
      if (typeof window.renderInventoryView === 'function') {
        try { window.renderInventoryView(); } catch (e) {}
      }
    }
  }

  let syncDebounce = null;
  const observer = new MutationObserver(() => {
    clearTimeout(syncDebounce);
    syncDebounce = setTimeout(syncActiveWindowContents, 60);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener('DOMContentLoaded', () => {
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  // ------------------------------------------------------------------------
  // 6. BARRA DE BACKUP RÁPIDO (.JSON)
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
    bar.style.cssText = 'position:fixed;bottom:12px;right:12px;z-index:99999;display:flex;gap:6px;background:#071d36;padding:6px 10px;border-radius:8px;border:1px solid #3b82f6;box-shadow:0 4px 12px rgba(0,0,0,0.28);';
    bar.innerHTML = `
      <button type="button" onclick="exportSigeBackupFile()" style="background:#15803d;color:#fff;border:none;border-radius:5px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">💾 Salvar Backup</button>
      <button type="button" onclick="importSigeBackupFile()" style="background:#2563eb;color:#fff;border:none;border-radius:5px;padding:5px 9px;font-size:11px;font-weight:700;cursor:pointer;">📂 Restaurar Backup</button>
    `;
    document.body.appendChild(bar);
  }

  if (document.body) mountBackupBar();
  else document.addEventListener('DOMContentLoaded', mountBackupBar);
})();

// ==========================================================================
// IMPORTADOR INTELIGENTE DE ALUNOS (CSV / XLSX • SED-SP: GOOGLE + MICROSOFT)
// ==========================================================================

(function enhanceStudentCsvXlsxImporter() {
  if (window.__sigeStudentImporterPatched) return;
  window.__sigeStudentImporterPatched = true;

  function normalizeHeader(h) {
    return String(h || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9@._\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractStudentRowsFromMatrix(rows) {
    if (!Array.isArray(rows) || !rows.length) return [];

    let headerIdx = -1;
    let colCall = -1;
    let colName = -1;
    let colRa = -1;
    let colDigit = -1;
    let colUf = -1;

    for (let r = 0; r < Math.min(rows.length, 20); r++) {
      const row = rows[r] || [];
      const normRow = row.map(normalizeHeader);
      const foundName = normRow.findIndex(c => c === 'nome' || c.includes('nome do aluno') || c.includes('estudante'));
      const foundRa = normRow.findIndex(c => c === 'ra' || c === 'registro do aluno' || (c.includes('ra') && !c.includes('dig') && !c.includes('data') && !c.includes('hora') && !c.includes('mail')));

      if (foundName !== -1 && foundRa !== -1) {
        headerIdx = r;
        colName = foundName;
        colRa = foundRa;
        colCall = normRow.findIndex(c => c === 'n' || c === 'no' || c === 'numero' || c.includes('chamada'));
        colDigit = normRow.findIndex((c, idx) => idx !== colRa && (c.includes('dig') || c === 'dv' || c === 'd'));
        colUf = normRow.findIndex(c => c === 'uf' || c === 'estado');

        if (colDigit === -1 && colRa + 1 < row.length) {
          const nextHeader = normRow[colRa + 1];
          const sampleNext = String(rows[r + 1]?.[colRa + 1] || '').trim();
          if ((!nextHeader || nextHeader.length <= 4) && /^[0-9xX]{1,2}$/.test(sampleNext)) {
            colDigit = colRa + 1;
          }
        }
        break;
      }
    }

    const startRow = headerIdx !== -1 ? headerIdx + 1 : 0;
    if (headerIdx === -1) {
      const sample = rows[0] || [];
      if (sample.length >= 3 && /^\d+$/.test(String(sample[0]).trim())) {
        colCall = 0;
        colName = 1;
        colRa = 2;
        if (sample.length >= 4 && /^[0-9xX]{1,2}$/.test(String(sample[3]).trim())) {
          colDigit = 3;
        }
      } else {
        colName = 0;
        colRa = 1;
        if (sample.length >= 3 && /^[0-9xX]{1,2}$/.test(String(sample[2]).trim())) {
          colDigit = 2;
        }
      }
    }

    const extracted = [];
    for (let i = startRow; i < rows.length; i++) {
      const row = rows[i] || [];
      const rawName = String(row[colName] ?? '').trim();
      let rawRa = String(row[colRa] ?? '').trim();
      if (!rawName || !rawRa) continue;

      rawRa = rawRa.replace(/\./g, '').replace(/\s+/g, '');

      let digit = '';
      if (colDigit !== -1 && row[colDigit] != null) {
        digit = String(row[colDigit]).trim().toUpperCase().replace(/[^0-9X]/g, '');
      }

      let fullRa = rawRa;
      if (digit && !rawRa.includes('-')) {
        fullRa = `${rawRa}-${digit}`;
      }

      const uf = (colUf !== -1 && row[colUf]) ? String(row[colUf]).trim().toUpperCase() : '';
      if (uf && uf !== 'SP' && !fullRa.includes('/')) {
        fullRa = `${fullRa}/${uf}`;
      }

      let emailGoogle = '';
      let emailMicrosoft = '';
      const emails = [];

      row.forEach((cell, cIdx) => {
        const cellVal = String(cell ?? '').trim();
        if (!cellVal.includes('@')) return;
        const headerLabel = headerIdx !== -1 ? normalizeHeader(rows[headerIdx]?.[cIdx]) : '';

        cellVal
          .split(/[;,\s|/]+/)
          .map(e => e.trim().toLowerCase())
          .filter(e => e.includes('@') && e.includes('.'))
          .forEach(mail => {
            if (!emails.includes(mail)) emails.push(mail);
            if (!emailGoogle && (headerLabel.includes('google') || mail.includes('@al.educacao') || mail.includes('gmail'))) {
              emailGoogle = mail;
            } else if (!emailMicrosoft && (headerLabel.includes('microsoft') || mail.includes('@aluno.educacao') || mail.includes('outlook') || mail.includes('hotmail'))) {
              emailMicrosoft = mail;
            }
          });
      });

      emails.forEach(m => {
        if (!emailGoogle && m !== emailMicrosoft) emailGoogle = m;
        else if (!emailMicrosoft && m !== emailGoogle) emailMicrosoft = m;
      });

      const callNum = (colCall !== -1 && row[colCall]) ? parseInt(String(row[colCall]).replace(/\D/g, ''), 10) : (extracted.length + 1);

      extracted.push({
        callNum: Number.isFinite(callNum) ? callNum : (extracted.length + 1),
        name: rawName.toUpperCase(),
        ra: fullRa,
        emailGoogle,
        emailMicrosoft,
        email: emailGoogle || emailMicrosoft || '',
        emails: [emailGoogle, emailMicrosoft].filter(Boolean)
      });
    }

    return extracted;
  }

  function parseCsvTextToMatrix(text) {
    const cleanText = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = cleanText.split(/\r?\n/)[0] || '';
    const sep = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';

    return cleanText
      .split(/\r?\n/)
      .filter(line => line.trim().length > 0)
      .map(line => {
        const result = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            inQuotes = !inQuotes;
          } else if (ch === sep && !inQuotes) {
            result.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        result.push(cur.trim());
        return result;
      });
  }

  document.addEventListener('click', function (e) {
    const btn = e.target?.closest('button, label, a');
    if (!btn) return;
    const txt = (btn.textContent || '').toLowerCase();
    if (!txt.includes('importar alunos')) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    const school = typeof getSchool === 'function' ? getSchool() : (window.appState?.schools?.[0] || null);
    if (!school || !Array.isArray(school.classes) || !school.classes.length) {
      alert('Cadastre e selecione uma turma antes de importar alunos.');
      return;
    }

    const scope = btn.closest('div[style], section, .floating-window') || document;
    const classSel = Array.from(scope.querySelectorAll('select')).find(s => s.offsetParent !== null) || document.getElementById('studentsClassSelect');
    const selectedClassId = classSel?.value || school.classes[0].id;
    const cls = school.classes.find(c => String(c.id) === String(selectedClassId)) || school.classes[0];

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.xlsx,.xls';
    input.onchange = function (ev) {
      const file = ev.target?.files?.[0];
      if (!file) return;

      const processMatrix = (matrix) => {
        const imported = extractStudentRowsFromMatrix(matrix);
        if (!imported.length) {
          alert('Nenhum aluno encontrado na planilha. Verifique se há colunas "Nome" e "RA".');
          return;
        }

        if (!Array.isArray(cls.students)) cls.students = [];

        let replaceExisting = false;
        if (cls.students.length > 0) {
          replaceExisting = confirm(
            `Foram encontrados ${imported.length} aluno(s).\n` +
            `Exemplo: ${imported[0].name} • RA: ${imported[0].ra}\n` +
            `Google: ${imported[0].emailGoogle || 'não encontrado'} | Microsoft: ${imported[0].emailMicrosoft || 'não encontrado'}\n\n` +
            `Clique em OK para SUBSTITUIR a lista atual da turma "${cls.name}" (preservando fotos já salvas)\n` +
            `ou em CANCELAR para apenas atualizar os dados existentes.`
          );
        }

        if (replaceExisting) {
          const oldStudents = cls.students.slice();
          cls.students = imported.map((item, idx) => {
            const baseRa = item.ra.split('-')[0];
            const prev = oldStudents.find(o => String(o.ra || '').startsWith(baseRa) || (o.name || '').toUpperCase() === item.name);
            return {
              id: prev?.id || ('stu_' + Date.now() + '_' + idx),
              callNum: item.callNum || (idx + 1),
              name: item.name,
              ra: item.ra,
              emailGoogle: item.emailGoogle || prev?.emailGoogle || '',
              emailMicrosoft: item.emailMicrosoft || prev?.emailMicrosoft || '',
              email: item.email || prev?.email || '',
              emails: item.emails.length ? item.emails : (prev?.emails || []),
              photoUrl: prev?.photoUrl || ''
            };
          });
        } else {
          imported.forEach((item, idx) => {
            const baseRa = item.ra.split('-')[0];
            const existing = cls.students.find(o => String(o.ra || '').startsWith(baseRa) || (o.name || '').toUpperCase() === item.name);
            if (existing) {
              existing.ra = item.ra;
              existing.name = item.name;
              if (item.emailGoogle) existing.emailGoogle = item.emailGoogle;
              if (item.emailMicrosoft) existing.emailMicrosoft = item.emailMicrosoft;
              if (item.email) existing.email = item.email;
              if (item.emails.length) existing.emails = item.emails;
            } else {
              cls.students.push({
                id: 'stu_' + Date.now() + '_' + idx,
                callNum: item.callNum || (cls.students.length + 1),
                name: item.name,
                ra: item.ra,
                emailGoogle: item.emailGoogle || '',
                emailMicrosoft: item.emailMicrosoft || '',
                email: item.email || '',
                emails: item.emails || []
              });
            }
          });
        }

        if (typeof window.saveAppState === 'function') window.saveAppState();
        if (typeof window.renderClassesView === 'function') window.renderClassesView();
        if (typeof window.renderCardsView === 'function') window.renderCardsView();
        if (typeof window.syncHomeDashboardCards === 'function') window.syncHomeDashboardCards();

        alert(`Importação concluída! ${imported.length} aluno(s) atualizados com RA, dígito e e-mails Google/Microsoft.`);
      };

      const isCsv = file.name.toLowerCase().endsWith('.csv');
      if (isCsv) {
        const reader = new FileReader();
        reader.onload = (rEv) => processMatrix(parseCsvTextToMatrix(rEv.target.result));
        reader.readAsText(file, 'UTF-8');
      } else if (typeof XLSX !== 'undefined') {
        const reader = new FileReader();
        reader.onload = (rEv) => {
          const wb = XLSX.read(new Uint8Array(rEv.target.result), { type: 'array' });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
          processMatrix(matrix);
        };
        reader.readAsArrayBuffer(file);
      } else {
        alert('Biblioteca XLSX não carregada. Salve a planilha como CSV (separado por ponto e vírgula) e importe novamente.');
      }
    };
    input.click();
  }, true);
})();
