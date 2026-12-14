// ==========================================================================
// service-cards.js — SIGE-Tech (Azul-Marinho + Dourado + Brasão SP + SEDUC-SP + Sala do Futuro no Verso)
// ==========================================================================

(function () {
  // Validação estrita: aceita SOMENTE PNG ou JPEG
  function isValidPngOrJpeg(file) {
    if (!file) return false;
    const mime = String(file.type || '').toLowerCase().trim();
    const name = String(file.name || '').toLowerCase().trim();
    const validMime = (mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/jpg');
    const validExt = /\.(png|jpe?g)$/i.test(name);
    if (mime) return validMime;
    return validExt;
  }

  function alertInvalidImageFormat() {
    const msg = 'Formato inválido! Selecione apenas uma imagem PNG (.png) ou JPEG (.jpg / .jpeg).';
    if (typeof window.notify === 'function') {
      window.notify(msg, 'error');
    } else {
      alert(msg);
    }
  }

  function getSchoolBranding(school) {
    // 1. Brasão Oficial do Estado de São Paulo (ou personalizado da escola)
    const brasaoUrl = typeof window.getSchoolCrestDataUrl === 'function'
      ? window.getSchoolCrestDataUrl(school)
      : (school?.crestLogo || school?.branding?.brasaoUrl || school?.brasaoUrl || window.DEFAULT_SP_CREST_SVG || '');

    // 2. Logotipo Secretaria da Educação - Governo do Estado de São Paulo
    const seducLogoUrl = school?.branding?.seducLogoUrl || window.DEFAULT_SEDUC_SP_SVG || '';

    // 3. Logotipo Sala do Futuro (exclusivo para o verso, rodapé direito)
    let salaFuturoLogoUrl = '';
    if (school?.cardLogoHidden) {
      salaFuturoLogoUrl = '';
    } else if (typeof window.getStudentCardLogoDataUrl === 'function') {
      salaFuturoLogoUrl = window.getStudentCardLogoDataUrl(school);
    } else {
      salaFuturoLogoUrl = school?.cardLogo || school?.branding?.salaFuturoLogoUrl || window.DEFAULT_SALA_FUTURO_SVG || '';
    }

    return { brasaoUrl, seducLogoUrl, salaFuturoLogoUrl };
  }

  function safePersistState(onSuccessMsg) {
    try {
      const serialized = JSON.stringify(window.appState);
      localStorage.setItem(window.STORAGE_KEY_SIGE || 'sigetech_state_v53', serialized);
      if (typeof window.hasSupabase === 'function' && window.hasSupabase()) {
        window.pushStateToSupabase().catch(() => {});
      }
      if (onSuccessMsg && typeof window.notify === 'function') {
        window.notify(onSuccessMsg, 'success');
      }
      return true;
    } catch (err) {
      console.error('[SIGE-Tech] Erro ao salvar no localStorage:', err);
      if (typeof window.notify === 'function') {
        window.notify('Aviso: armazenamento local cheio! Exporte um backup ou reduza o número de fotos.', 'error');
      } else {
        alert('Aviso: armazenamento local do navegador cheio! Faça backup dos dados.');
      }
      return false;
    }
  }

  window.syncSchoolBrasaoPreview = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const preview = document.getElementById('schoolIdentityBrasaoPreview');
    if (preview && s) {
      preview.src = getSchoolBranding(s).brasaoUrl;
    }
  };

  let pendingModalSchoolBrasao = null;
  window.handleModalSchoolBrasaoSelect = function (event) {
    const file = event?.target?.files?.[0];
    if (!file) return;
    if (!isValidPngOrJpeg(file)) {
      event.target.value = '';
      alertInvalidImageFormat();
      return;
    }
    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        const maxDim = 220;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        pendingModalSchoolBrasao = canvas.toDataURL('image/png');

        const statusEl = document.getElementById('newSchoolBrasaoStatus');
        if (statusEl) statusEl.textContent = '✅ Brasão anexado!';

        const editId = document.getElementById('editSchoolIdInput')?.value;
        if (editId && typeof appState !== 'undefined' && Array.isArray(appState.schools)) {
          const targetSchool = appState.schools.find(sc => String(sc.id) === String(editId));
          if (targetSchool) {
            if (!targetSchool.branding) targetSchool.branding = {};
            targetSchool.branding.brasaoUrl = pendingModalSchoolBrasao;
            targetSchool.crestLogo = pendingModalSchoolBrasao;
            safePersistState('Brasão da escola atualizado!');
            window.syncSchoolBrasaoPreview();
            if (typeof window.renderSchoolCrestManagerUI === 'function') window.renderSchoolCrestManagerUI();
            window.renderCardsView();
          }
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  function bindSaveNewSchoolHook() {
    if (typeof window.saveNewSchool === 'function' && !window.saveNewSchool._sigeBrasaoHooked) {
      const origSaveNewSchool = window.saveNewSchool;
      window.saveNewSchool = function () {
        const prevCount = (typeof appState !== 'undefined' && Array.isArray(appState.schools)) ? appState.schools.length : 0;
        const res = origSaveNewSchool.apply(this, arguments);
        if (pendingModalSchoolBrasao && typeof appState !== 'undefined' && Array.isArray(appState.schools)) {
          const editId = document.getElementById('editSchoolIdInput')?.value;
          const target = editId
            ? appState.schools.find(sc => String(sc.id) === String(editId))
            : (appState.schools.length > prevCount ? appState.schools[appState.schools.length - 1] : null);
          if (target) {
            if (!target.branding) target.branding = {};
            target.branding.brasaoUrl = pendingModalSchoolBrasao;
            target.crestLogo = pendingModalSchoolBrasao;
            safePersistState();
          }
          pendingModalSchoolBrasao = null;
        }
        window.syncSchoolBrasaoPreview();
        return res;
      };
      window.saveNewSchool._sigeBrasaoHooked = true;
    }
  }

  // ==========================================================================
  // UPLOAD DE FOTO 3x4 DO ALUNO — INPUT GLOBAL ÚNICO FORA DO MODAL (100% IMUNE A BLOQUEIOS)
  // ==========================================================================
  let activePhotoTarget = null;

  function ensureGlobalStudentPhotoInput() {
    let input = document.getElementById('sigeGlobalStudentPhotoInput');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.id = 'sigeGlobalStudentPhotoInput';
      input.accept = 'image/png,image/jpeg';
      input.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;';
      document.body.appendChild(input);

      input.addEventListener('change', function () {
        const file = input.files && input.files[0];
        if (!file || !activePhotoTarget) return;
        const { classId, studentId } = activePhotoTarget;
        activePhotoTarget = null;
        processAndSaveStudentPhoto(file, classId, studentId, input);
      });
    }
    return input;
  }

  window.openStudentPhotoDialog = function (classId, studentId) {
    activePhotoTarget = { classId: String(classId), studentId: String(studentId) };
    const input = ensureGlobalStudentPhotoInput();
    input.value = '';
    input.click();
  };

  function processAndSaveStudentPhoto(file, classId, studentId, inputEl) {
    if (!file) return;
    if (!isValidPngOrJpeg(file)) {
      if (inputEl) inputEl.value = '';
      alertInvalidImageFormat();
      return;
    }

    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;

    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
    if (!stu) return;

    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        const maxW = 200;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const prevPhoto = stu.photoUrl;
        const isPng = String(file.type || '').toLowerCase() === 'image/png' || /\.png$/i.test(file.name || '');
        stu.photoUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);

        if (!safePersistState(`Foto de ${stu.name} salva na carteirinha!`)) {
          stu.photoUrl = prevPhoto;
          return;
        }
        window.renderCardsView();
      };
      img.onerror = function () {
        alertInvalidImageFormat();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  window.removeStudentPhoto = function (classId, studentId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
    if (!stu) return;
    delete stu.photoUrl;
    stu.photoUrl = '';
    safePersistState(`Foto de ${stu.name} removida.`);
    window.renderCardsView();
  };

  function cleanRaOnly(rawRa) {
    let v = String(rawRa || '').trim();
    v = v.replace(/^RA[:\s]*/i, '');
    v = v.replace(/\s*\/\s*SP$/i, '');
    return v.trim();
  }

  function buildInstitutionalEmails(student, raClean) {
    const rawEmail = String(student?.email || '').trim();
    const digitsOnly = raClean.replace(/[^0-9]/g, '');
    const paddedRa = digitsOnly ? digitsOnly.padStart(14, '0') : '';

    let googleEmail = student?.googleEmail || '';
    let msEmail = student?.msEmail || '';

    if (rawEmail) {
      if (rawEmail.includes('@al.educacao.sp.gov.br')) {
        googleEmail = rawEmail;
        if (!msEmail) msEmail = rawEmail.replace('@al.educacao.sp.gov.br', '@aluno.educacao.sp.gov.br');
      } else if (rawEmail.includes('@aluno.educacao.sp.gov.br')) {
        msEmail = rawEmail;
        if (!googleEmail) googleEmail = rawEmail.replace('@aluno.educacao.sp.gov.br', '@al.educacao.sp.gov.br');
      } else {
        googleEmail = rawEmail;
      }
    }

    if (!googleEmail && paddedRa) googleEmail = `${paddedRa}sp@al.educacao.sp.gov.br`;
    if (!msEmail && paddedRa) msEmail = `${paddedRa}sp@aluno.educacao.sp.gov.br`;

    return { googleEmail, msEmail };
  }

  function buildQrUrl(raOnly) {
    const clean = cleanRaOnly(raOnly) || '000000000-0';
    return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&ecc=M&qzone=2&color=000000&bgcolor=ffffff&data=${encodeURIComponent(clean)}`;
  }

  /**
   * FRENTE CR-80 (856x540) — Paleta Original Azul-Marinho (#1e3a8a -> #0f172a) + Dourado (#facc15)
   * - Brasão Oficial de SP no canto superior esquerdo
   * - Logotipo Oficial Secretaria da Educação de SP no topo direito
   * - Nome da Escola e CIE na faixa institucional
   * - Moldura dourada na foto 3x4 e rótulos dourados (#facc15)
   * - SEM logo Sala do Futuro na frente
   */
  window.buildStudentCardFrontSvg = function (student, cls, school) {
    const uid = String(student?.id || Math.random().toString(36).slice(2, 9)).replace(/[^a-zA-Z0-9_-]/g, '');
    const branding = getSchoolBranding(school);
    const schoolName = escapeHtml((school?.name || 'UNIDADE ESCOLAR ESTADUAL').toUpperCase());
    const schoolCie = escapeHtml(school?.cie || '000000');
    const className = escapeHtml(cls?.name || 'TURMA');
    const period = escapeHtml(cls?.period || 'Manhã');
    const callNum = escapeHtml(String(student?.callNum || '-'));
    const stuName = escapeHtml((student?.name || 'ESTUDANTE').toUpperCase());
    const raClean = cleanRaOnly(student?.ra);
    const raDisplay = escapeHtml(raClean || '000000000-0');
    const emails = buildInstitutionalEmails(student, raClean);
    const qrSrc = buildQrUrl(raClean);
    const currentYear = new Date().getFullYear();
    const hasPhoto = !!(student?.photoUrl && String(student.photoUrl).trim());

    const defaultPhotoSvg = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="224">
        <rect width="176" height="224" fill="#1e293b"/>
        <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="28" fill="#facc15">📷</text>
        <text x="50%" y="60%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#facc15">FOTO 3X4</text>
      </svg>`
    );
    const photoHref = hasPhoto ? student.photoUrl : defaultPhotoSvg;

    return `
<svg class="sige-carteirinha-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 856 540" style="width:100%;height:100%;display:block;">
  <defs>
    <clipPath id="clip-cartao-${uid}">
      <rect width="856" height="540" rx="20" ry="20" />
    </clipPath>
    <clipPath id="clip-foto-${uid}">
      <rect x="48" y="182" width="176" height="224" rx="12" ry="12" />
    </clipPath>
    <linearGradient id="bg-grad-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e3a8a" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <pattern id="grid-pattern-${uid}" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.04"/>
    </pattern>
  </defs>

  <g clip-path="url(#clip-cartao-${uid})">
    <!-- Fundo Base Azul-Marinho -->
    <rect width="856" height="540" fill="url(#bg-grad-${uid})" />
    <rect width="856" height="540" fill="url(#grid-pattern-${uid})" />
    <circle cx="810" cy="60" r="240" fill="#3b82f6" fill-opacity="0.14" />

    <!-- Cabeçalho Institucional (Brasão SP + Secretaria da Educação de SP) -->
    <g>
      <rect x="0" y="0" width="856" height="106" fill="#071930" fill-opacity="0.82" />
      <rect x="46" y="14" width="66" height="78" rx="10" fill="#ffffff" stroke="#facc15" stroke-width="2" />
      <image x="50" y="18" width="58" height="70" preserveAspectRatio="xMidYMid meet" href="${branding.brasaoUrl}" />

      <rect x="128" y="22" width="2" height="62" fill="#facc15" fill-opacity="0.55" />

      <image x="144" y="12" width="420" height="82" preserveAspectRatio="xMinYMid meet" href="${branding.seducLogoUrl}" />

      <text x="808" y="48" fill="#facc15" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="bold" text-anchor="end" letter-spacing="1.2">IDENTIFICAÇÃO</text>
      <text x="808" y="72" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="bold" text-anchor="end" letter-spacing="1.2">ESTUDANTIL</text>
    </g>

    <!-- Filete Dourado Divisório -->
    <rect x="0" y="106" width="856" height="3.5" fill="#facc15" />

    <!-- Faixa com o Nome da Escola Cadastrada -->
    <g>
      <rect x="0" y="109.5" width="856" height="44" fill="#ffffff" fill-opacity="0.06" />
      <text x="48" y="137" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="bold" letter-spacing="0.6">${schoolName.slice(0, 44)}</text>
      <text x="808" y="137" fill="#facc15" font-family="Arial, Helvetica, sans-serif" font-size="13.5" font-weight="bold" text-anchor="end">CIE: ${schoolCie}</text>
    </g>

    <!-- Moldura Dourada e Foto 3x4 do Aluno -->
    <g>
      <rect x="44" y="178" width="184" height="232" rx="14" ry="14" fill="#facc15" fill-opacity="0.85" />
      <image x="48" y="182" width="176" height="224" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-foto-${uid})" href="${photoHref}" />
    </g>

    <!-- Campos Dinâmicos de Texto com Rótulos Dourados (#facc15) -->
    <g font-family="Arial, Helvetica, sans-serif">
      <text x="256" y="198" fill="#facc15" font-size="12.5" font-weight="bold" letter-spacing="1">NOME COMPLETO</text>
      <text x="256" y="224" fill="#ffffff" font-size="21.5" font-weight="bold">${stuName.slice(0, 35)}</text>

      <text x="256" y="266" fill="#facc15" font-size="12.5" font-weight="bold" letter-spacing="1">TURMA / PERÍODO</text>
      <text x="256" y="290" fill="#f8fafc" font-size="18" font-weight="bold">${className} • ${period} (Nº ${callNum})</text>

      <text x="256" y="332" fill="#facc15" font-size="12.5" font-weight="bold" letter-spacing="1">MATRÍCULA (RA)</text>
      <text x="256" y="356" fill="#ffffff" font-size="18.5" font-weight="bold">${raDisplay} / SP</text>

      <text x="480" y="332" fill="#facc15" font-size="12.5" font-weight="bold" letter-spacing="1">VALIDADE</text>
      <text x="480" y="356" fill="#ffffff" font-size="18.5" font-weight="bold">12/${currentYear}</text>

      <text x="256" y="392" fill="#facc15" font-size="11.5" font-weight="bold" letter-spacing="0.8">E-MAIL GOOGLE / MICROSOFT</text>
      <text x="256" y="412" fill="#e2e8f0" font-size="13">${escapeHtml(emails.googleEmail).slice(0, 46)}</text>
      <text x="256" y="430" fill="#cbd5e1" font-size="13">${escapeHtml(emails.msEmail).slice(0, 46)}</text>
    </g>

    <!-- Área Reservada para QR Code (116x116) com borda dourada -->
    <g transform="translate(692, 290)">
      <rect x="-2" y="-2" width="120" height="120" rx="11" ry="11" fill="#facc15" />
      <rect x="0" y="0" width="116" height="116" rx="10" ry="10" fill="#ffffff" />
      <image x="8" y="8" width="100" height="100" preserveAspectRatio="xMidYMid meet" href="${qrSrc}" />
    </g>

    <!-- Faixa de Rodapé com Filete Dourado -->
    <g>
      <rect x="0" y="464" width="856" height="3" fill="#facc15" />
      <rect x="0" y="467" width="856" height="73" fill="#071930" fill-opacity="0.88" />
      <text x="48" y="508" fill="#fde047" font-family="Arial, Helvetica, sans-serif" font-size="13.5" font-weight="bold">Documento pessoal e intransferível • Sistema SIGE-Tech • Secretaria da Educação SP</text>
    </g>
  </g>
</svg>`;
  };

  /**
   * VERSO CR-80 (856x540) — Paleta Original Azul-Marinho + Dourado (#facc15)
   * - Logo "Sala do Futuro" aparece EXCLUSIVAMENTE no verso, no rodapé do lado direito
   */
  window.buildStudentCardBackSvg = function (cls, school) {
    const uid = String(cls?.id || Math.random().toString(36).slice(2, 9)).replace(/[^a-zA-Z0-9_-]/g, '');
    const branding = getSchoolBranding(school);
    const currentYear = new Date().getFullYear();

    return `
<svg class="sige-carteirinha-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 856 540" style="width:100%;height:100%;display:block;">
  <defs>
    <clipPath id="clip-back-${uid}">
      <rect width="856" height="540" rx="20" ry="20" />
    </clipPath>
    <linearGradient id="bg-back-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e3a8a" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <pattern id="grid-back-${uid}" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.04"/>
    </pattern>
  </defs>

  <g clip-path="url(#clip-back-${uid})">
    <rect width="856" height="540" fill="url(#bg-back-${uid})" />
    <rect width="856" height="540" fill="url(#grid-back-${uid})" />
    <circle cx="810" cy="60" r="240" fill="#3b82f6" fill-opacity="0.14" />

    <!-- Cabeçalho do Verso com Filete Dourado -->
    <rect x="0" y="0" width="856" height="94" fill="#071930" fill-opacity="0.82" />
    <rect x="0" y="94" width="856" height="3.5" fill="#facc15" />
    <text x="48" y="58" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" letter-spacing="0.8">REGRAS DE USO DO EQUIPAMENTO ESCOLAR</text>
    <text x="808" y="58" fill="#facc15" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" text-anchor="end">${currentYear}</text>

    <!-- Lista de Regras com Destaques Dourados (#facc15) -->
    <g font-family="Arial, Helvetica, sans-serif" font-size="16.5" fill="#f1f5f9">
      <circle cx="58" cy="148" r="5" fill="#facc15" />
      <text x="76" y="154"><tspan font-weight="bold" fill="#facc15">Uso pedagógico:</tspan> utilizar o equipamento exclusivamente para atividades escolares orientadas.</text>

      <circle cx="58" cy="210" r="5" fill="#facc15" />
      <text x="76" y="216"><tspan font-weight="bold" fill="#facc15">Cuidado e conservação:</tspan> não remover etiquetas patrimoniais e manter o aparelho limpo.</text>

      <circle cx="58" cy="272" r="5" fill="#facc15" />
      <text x="76" y="278"><tspan font-weight="bold" fill="#facc15">Devolução obrigatória:</tspan> devolver o equipamento ao término da aula no mesmo estado.</text>

      <circle cx="58" cy="334" r="5" fill="#facc15" />
      <text x="76" y="340"><tspan font-weight="bold" fill="#facc15">Avaria ou extravio:</tspan> comunicar imediatamente o professor, a Gestão Escolar ou o PROATI.</text>

      <circle cx="58" cy="396" r="5" fill="#facc15" />
      <text x="76" y="402"><tspan font-weight="bold" fill="#facc15">Identificação pessoal:</tspan> esta carteirinha é individual e intransferível.</text>
    </g>

    <!-- Rodapé do Verso + Logo Sala do Futuro EXCLUSIVO no canto direito -->
    <g>
      <rect x="0" y="454" width="856" height="3" fill="#facc15" />
      <rect x="0" y="457" width="856" height="83" fill="#071930" fill-opacity="0.88" />
      <text x="48" y="494" fill="#fde047" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="bold">Governo do Estado de São Paulo • Secretaria da Educação</text>
      <text x="48" y="516" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="12.5">Sistema SIGE-Tech • Controle Patrimonial e Identificação Estudantil</text>
      ${branding.salaFuturoLogoUrl
        ? `<rect x="740" y="463" width="68" height="68" rx="10" fill="#ffffff" stroke="#facc15" stroke-width="2" />
           <image x="745" y="468" width="58" height="58" preserveAspectRatio="xMidYMid meet" href="${branding.salaFuturoLogoUrl}" />`
        : ''
      }
    </g>
  </g>
</svg>`;
  };

  function buildSingleCardHtml(student, cls, school, isPrintMode) {
    const stuName = escapeHtml(student?.name || 'ESTUDANTE');
    const hasPhoto = !!(student?.photoUrl && String(student.photoUrl).trim());
    const frontSvg = window.buildStudentCardFrontSvg(student, cls, school);
    const backSvg = window.buildStudentCardBackSvg(cls, school);

    const screenToolbarHtml = isPrintMode ? '' : `
      <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;max-width:182mm;margin:0 auto 6px auto;padding:6px 10px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;flex-wrap:wrap;gap:8px;">
        <div style="font-size:12px;font-weight:800;color:#0f172a;">
          🎓 ${stuName}
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <button type="button" onclick="window.openStudentPhotoDialog('${cls.id}', '${student.id}')" title="Inserir ou alterar foto 3x4 (PNG ou JPEG)" style="background:#1e3a8a;color:#facc15;border:1px solid #facc15;border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">
            📷 ${hasPhoto ? 'Alterar Foto' : 'Inserir Foto 3x4'}
          </button>
          ${hasPhoto ? `<button type="button" onclick="window.removeStudentPhoto('${cls.id}', '${student.id}')" title="Excluir foto do aluno" style="background:#dc2626;color:#ffffff;border:none;border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">🗑️ Excluir Foto</button>` : ''}
          <button type="button" onclick="window.printSingleStudentCard('${cls.id}', '${student.id}')" style="background:#16a34a;color:#ffffff;border:none;border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">🖨️ Imprimir Unitário</button>
        </div>
      </div>
    `;

    return `
      <div class="cr80-pair-wrapper" style="margin-bottom:20px;page-break-inside:avoid;">
        ${screenToolbarHtml}
        <div class="cr80-pair" style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center;">
          <!-- FRENTE CR-80 (85.6mm x 54mm) -->
          <div class="cr80-card cr80-front" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;box-shadow:0 6px 16px rgba(15,23,42,0.22);">
            ${frontSvg}
          </div>
          <!-- VERSO CR-80 (85.6mm x 54mm) -->
          <div class="cr80-card cr80-back" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;box-shadow:0 6px 16px rgba(15,23,42,0.22);">
            ${backSvg}
          </div>
        </div>
      </div>
    `;
  }

  window.renderCardsView = function () {
    ensureGlobalStudentPhotoInput();
    bindSaveNewSchoolHook();
    window.syncSchoolBrasaoPreview();
    if (typeof window.renderCardLogoManagerUI === 'function') {
      window.renderCardLogoManagerUI();
    }

    const s = typeof getSchool === 'function' ? getSchool() : null;
    const sel = document.getElementById('cardsClassSelect');
    const container = document.getElementById('cardsPreviewContainer');
    if (!sel || !container) return;

    if (!s || !Array.isArray(s.classes) || !s.classes.length) {
      sel.innerHTML = '<option value="">Nenhuma turma cadastrada</option>';
      container.innerHTML = '<p class="muted-hint" style="margin-top:12px;">Cadastre uma turma e importe os alunos no módulo <strong>Turmas &amp; Alunos</strong> para gerar as carteirinhas.</p>';
      return;
    }

    const prev = sel.value;
    sel.innerHTML = s.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('');
    if (prev && s.classes.some(c => String(c.id) === String(prev))) {
      sel.value = prev;
    }

    if (!sel.dataset.bound) {
      sel.dataset.bound = '1';
      sel.addEventListener('change', () => window.renderCardsView());
    }

    const cls = s.classes.find(c => String(c.id) === String(sel.value)) || s.classes[0];
    const students = cls?.students || [];

    if (!students.length) {
      container.innerHTML = `<p class="muted-hint" style="margin-top:12px;">A turma <strong>${escapeHtml(cls.name)}</strong> ainda não possui alunos cadastrados.</p>`;
      return;
    }

    container.innerHTML = `
      <div style="margin-top:14px;">
        ${students.map(st => buildSingleCardHtml(st, cls, s, false)).join('')}
      </div>
    `;
  };

  function openPrintWindow(title, cardsHtml) {
    const win = window.open('', '_blank', 'width=980,height=780');
    if (!win) {
      alert('Permita pop-ups no navegador para abrir a folha A4 de impressão das carteirinhas.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4 portrait; margin: 10mm; }
          body {
            font-family: Arial, Helvetica, sans-serif;
            margin: 0;
            padding: 0;
            background: #ffffff;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .toolbar {
            padding: 12px 16px;
            background: #0f172a;
            color: #facc15;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 14px;
            border-bottom: 3px solid #facc15;
          }
          @media print {
            .toolbar, .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <strong>${escapeHtml(title)}</strong>
          <button onclick="window.print()" style="padding:8px 18px;background:#facc15;color:#0f172a;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir Folha A4</button>
        </div>
        ${cardsHtml}
      </body>
      </html>
    `);
    win.document.close();
  }

  window.printSingleStudentCard = function (classId, studentId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
    if (!cls || !stu) return;

    openPrintWindow(
      `Carteirinha CR-80 - ${stu.name} (${cls.name})`,
      buildSingleCardHtml(stu, cls, s, true)
    );
  };

  window.printStudentCards = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const sel = document.getElementById('cardsClassSelect');
    if (!s || !sel) return;

    const cls = (s.classes || []).find(c => String(c.id) === String(sel.value));
    const students = cls?.students || [];
    if (!students.length) {
      alert('Selecione uma turma com alunos cadastrados antes de imprimir.');
      return;
    }

    openPrintWindow(
      `Carteirinhas CR-80 • ${s.name} • ${cls.name} (${students.length} alunos)`,
      students.map(st => buildSingleCardHtml(st, cls, s, true)).join('')
    );
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      ensureGlobalStudentPhotoInput();
      bindSaveNewSchoolHook();
      window.syncSchoolBrasaoPreview();
    });
  } else {
    setTimeout(() => {
      ensureGlobalStudentPhotoInput();
      bindSaveNewSchoolHook();
      window.syncSchoolBrasaoPreview();
    }, 300);
  }
})();
