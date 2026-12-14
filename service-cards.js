// ==========================================================================
// service-cards.js — SIGE-Tech v68 (Identidade SP Grafite/Vermelho + Sala do Futuro no Verso)
// ==========================================================================

(function () {
  let cachedDefaultAssets = null;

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

  function generateDefaultFallbackAssets() {
    if (cachedDefaultAssets) return cachedDefaultAssets;

    const brasaoFallback = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 180">
        <path d="M30,30 H130 V95 C130,135 80,160 80,160 C80,160 30,135 30,95 Z" fill="#dc2626" stroke="#18181b" stroke-width="5"/>
        <text x="60" y="95" font-family="Georgia,serif" font-size="42" font-weight="bold" fill="#fff" text-anchor="middle">S</text>
        <text x="100" y="95" font-family="Georgia,serif" font-size="42" font-weight="bold" fill="#fff" text-anchor="middle">P</text>
      </svg>
    `);

    const seducFallback = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 84">
        <text x="4" y="34" font-family="Arial,sans-serif" font-size="21" font-weight="800" fill="#18181b">SECRETARIA</text>
        <text x="4" y="61" font-family="Arial,sans-serif" font-size="21" font-weight="800" fill="#18181b">DA EDUCAÇÃO</text>
        <polygon points="154,14 176,14 191,42 176,70 154,70 169,42" fill="#dc2626"/>
        <text x="216" y="38" font-family="Arial,sans-serif" font-size="24" font-weight="900" fill="#18181b">SÃO PAULO</text>
        <text x="216" y="60" font-family="Arial,sans-serif" font-size="13.5" font-weight="700" fill="#52525b">GOVERNO DO ESTADO</text>
      </svg>
    `);

    const salaFuturoFallback = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <circle cx="80" cy="45" r="18" fill="#e11d1d"/>
        <circle cx="160" cy="45" r="18" fill="#e11d1d"/>
        <text x="120" y="165" font-family="Arial,sans-serif" font-size="36" font-weight="900" fill="#09090b" text-anchor="middle">SALA DO</text>
        <text x="120" y="210" font-family="Arial,sans-serif" font-size="38" font-weight="900" fill="#09090b" text-anchor="middle">FUTURO</text>
      </svg>
    `);

    cachedDefaultAssets = { brasaoFallback, seducFallback, salaFuturoFallback };
    return cachedDefaultAssets;
  }

  function getSchoolBranding(school) {
    const defaults = generateDefaultFallbackAssets();

    const brasaoUrl = typeof window.getSchoolCrestDataUrl === 'function'
      ? window.getSchoolCrestDataUrl(school)
      : (school?.crestLogo || school?.branding?.brasaoUrl || school?.brasaoUrl || defaults.brasaoFallback);

    const seducLogoUrl = school?.branding?.seducLogoUrl || window.DEFAULT_SEDUC_SP_SVG || defaults.seducFallback;

    let salaFuturoLogoUrl = '';
    if (school?.cardLogoHidden) {
      salaFuturoLogoUrl = '';
    } else if (typeof window.getStudentCardLogoDataUrl === 'function') {
      salaFuturoLogoUrl = window.getStudentCardLogoDataUrl(school);
    } else {
      salaFuturoLogoUrl = school?.cardLogo || school?.branding?.salaFuturoLogoUrl || defaults.salaFuturoFallback;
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
        const maxW = 180;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const prevPhoto = stu.photoUrl;
        const isPng = String(file.type || '').toLowerCase() === 'image/png' || /\.png$/i.test(file.name || '');
        stu.photoUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.84);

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

  window.handleStudentPhotoNativeInput = function (event, classId, studentId) {
    if (event && typeof event.stopPropagation === 'function') {
      event.stopPropagation();
    }
    const file = event?.target?.files?.[0];
    if (!file) return;
    processAndSaveStudentPhoto(file, classId, studentId, event.target);
  };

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

  document.addEventListener('change', function (e) {
    const target = e.target;
    if (target && target.classList && target.classList.contains('sige-student-photo-file')) {
      e.stopPropagation();
      const file = target.files && target.files[0];
      const classId = target.getAttribute('data-class-id');
      const studentId = target.getAttribute('data-student-id');
      if (file && classId && studentId) {
        processAndSaveStudentPhoto(file, classId, studentId, target);
      }
    }
  }, true);

  document.addEventListener('mousedown', function (e) {
    const target = e.target;
    if (!target || !target.closest) return;
    if (
      target.classList?.contains('sige-student-photo-file') ||
      target.closest('.sige-photo-upload-trigger') ||
      target.closest('.sige-remove-photo-btn') ||
      target.closest('.sige-print-single-btn')
    ) {
      e.stopPropagation();
    }
  }, true);

  document.addEventListener('click', function (e) {
    const target = e.target;
    if (!target || !target.closest) return;

    const removeBtn = target.closest('.sige-remove-photo-btn');
    if (removeBtn) {
      e.preventDefault();
      e.stopPropagation();
      const classId = removeBtn.getAttribute('data-class-id');
      const studentId = removeBtn.getAttribute('data-student-id');
      if (classId && studentId) {
        window.removeStudentPhoto(classId, studentId);
      }
      return;
    }

    const printBtn = target.closest('.sige-print-single-btn');
    if (printBtn) {
      e.preventDefault();
      e.stopPropagation();
      const classId = printBtn.getAttribute('data-class-id');
      const studentId = printBtn.getAttribute('data-student-id');
      if (classId && studentId) {
        window.printSingleStudentCard(classId, studentId);
      }
      return;
    }

    if (target.classList?.contains('sige-student-photo-file') || target.closest('.sige-photo-upload-trigger')) {
      e.stopPropagation();
    }
  }, true);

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
   * FRENTE DA CARTEIRINHA CR-80 (856x540) — Identidade SP (Preto/Grafite/Vermelho + Cabeçalho Branco Oficial)
   * Regra: NÃO exibe o logo Sala do Futuro na frente (somente Brasão SP + Secretaria da Educação).
   */
  window.buildStudentCardFrontSvg = function (student, cls, school) {
    const uid = String(student?.id || Math.random().toString(36).slice(2, 9)).replace(/[^a-zA-Z0-9_-]/g, '');
    const branding = getSchoolBranding(school);
    const schoolName = escapeHtml((school?.name || 'E.E. NOME DA ESCOLA ESTADUAL').toUpperCase());
    const schoolCie = escapeHtml(school?.cie || '000000');
    const className = escapeHtml(cls?.name || 'TURMA');
    const period = escapeHtml(cls?.period || 'Manhã');
    const callNum = escapeHtml(String(student?.callNum || '-'));
    const stuName = escapeHtml((student?.name || 'NOME DO ALUNO').toUpperCase());
    const raClean = cleanRaOnly(student?.ra);
    const raDisplay = escapeHtml(raClean || '000000000-0');
    const emails = buildInstitutionalEmails(student, raClean);
    const qrSrc = buildQrUrl(raClean);
    const currentYear = new Date().getFullYear();
    const hasPhoto = !!(student?.photoUrl && String(student.photoUrl).trim());

    const defaultPhotoSvg = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="176" height="224">
        <rect width="176" height="224" fill="#27272a"/>
        <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="26" fill="#a1a1aa">📷</text>
        <text x="50%" y="60%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#a1a1aa">FOTO 3X4</text>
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
      <rect x="48" y="186" width="176" height="224" rx="12" ry="12" />
    </clipPath>
    <linearGradient id="bg-grad-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#18181b" />
      <stop offset="100%" stop-color="#09090b" />
    </linearGradient>
    <pattern id="grid-pattern-${uid}" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.04"/>
    </pattern>
  </defs>

  <g clip-path="url(#clip-cartao-${uid})">
    <!-- Fundo Escuro Base -->
    <rect width="856" height="540" fill="url(#bg-grad-${uid})" />
    <rect width="856" height="540" fill="url(#grid-pattern-${uid})" />
    <circle cx="810" cy="180" r="240" fill="#dc2626" fill-opacity="0.14" />

    <!-- CABEÇALHO OFICIAL BRANCO (Brasão SP + Secretaria da Educação SP) -->
    <g>
      <rect x="0" y="0" width="856" height="114" fill="#ffffff" />
      <image x="48" y="14" width="72" height="86" preserveAspectRatio="xMidYMid meet" href="${branding.brasaoUrl}" />
      <rect x="138" y="24" width="2" height="66" fill="#e4e4e7" />
      <image x="156" y="16" width="330" height="82" preserveAspectRatio="xMidYMid meet" href="${branding.seducLogoUrl}" />
      <text x="808" y="52" fill="#18181b" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="bold" text-anchor="end" letter-spacing="1">IDENTIFICAÇÃO</text>
      <text x="808" y="74" fill="#dc2626" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="bold" text-anchor="end" letter-spacing="1">ESTUDANTIL</text>
    </g>

    <!-- Faixa Vermelha Divisória -->
    <rect x="0" y="114" width="856" height="6" fill="#dc2626" />

    <!-- Faixa com o Nome da Escola Cadastrada -->
    <g>
      <rect x="0" y="120" width="856" height="44" fill="#ffffff" fill-opacity="0.06" />
      <text x="48" y="148" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="bold" letter-spacing="0.8">${schoolName.slice(0, 48)}</text>
      <text x="808" y="148" fill="#fca5a5" font-family="Arial, Helvetica, sans-serif" font-size="13" font-weight="bold" text-anchor="end">CIE: ${schoolCie}</text>
    </g>

    <!-- Moldura e Foto 3x4 do Aluno -->
    <g>
      <rect x="44" y="182" width="184" height="232" rx="14" ry="14" fill="#dc2626" fill-opacity="0.5" />
      <image x="48" y="186" width="176" height="224" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-foto-${uid})" href="${photoHref}" />
    </g>

    <!-- Campos Dinâmicos de Texto -->
    <g font-family="Arial, Helvetica, sans-serif">
      <text x="256" y="204" fill="#fca5a5" font-size="12" font-weight="bold" letter-spacing="1">NOME COMPLETO DO ALUNO</text>
      <text x="256" y="230" fill="#ffffff" font-size="22" font-weight="bold">${stuName.slice(0, 36)}</text>

      <text x="256" y="272" fill="#fca5a5" font-size="12" font-weight="bold" letter-spacing="1">TURMA / PERÍODO / CHAMADA</text>
      <text x="256" y="296" fill="#f4f4f5" font-size="18">${className} • ${period} • Nº ${callNum}</text>

      <text x="256" y="338" fill="#fca5a5" font-size="12" font-weight="bold" letter-spacing="1">RA / MATRÍCULA</text>
      <text x="256" y="362" fill="#ffffff" font-size="18" font-weight="bold">${raDisplay}/SP</text>

      <text x="478" y="338" fill="#fca5a5" font-size="12" font-weight="bold" letter-spacing="1">VALIDADE</text>
      <text x="478" y="362" fill="#ffffff" font-size="18" font-weight="bold">12/${currentYear}</text>

      <text x="256" y="396" fill="#fca5a5" font-size="11.5" font-weight="bold" letter-spacing="0.8">E-MAIL INSTITUCIONAL (GOOGLE / MICROSOFT)</text>
      <text x="256" y="416" fill="#e4e4e7" font-size="13">${escapeHtml(emails.googleEmail).slice(0, 46)}</text>
      <text x="256" y="434" fill="#a1a1aa" font-size="13">${escapeHtml(emails.msEmail).slice(0, 46)}</text>
    </g>

    <!-- Área Reservada para QR Code (116x116) -->
    <g transform="translate(692, 294)">
      <rect x="0" y="0" width="116" height="116" rx="10" ry="10" fill="#ffffff" />
      <image x="8" y="8" width="100" height="100" preserveAspectRatio="xMidYMid meet" href="${qrSrc}" />
    </g>

    <!-- Faixa de Rodapé Vermelha -->
    <g>
      <rect x="0" y="468" width="856" height="72" fill="#dc2626" />
      <text x="48" y="510" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="bold">Documento pessoal e intransferível. Válido mediante apresentação de documento oficial com foto.</text>
    </g>
  </g>
</svg>`;
  };

  /**
   * VERSO DA CARTEIRINHA CR-80 (856x540)
   * Regra: Exibe o logotipo "SALA DO FUTURO" EXCLUSIVAMENTE aqui, no rodapé do lado direito.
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
      <stop offset="0%" stop-color="#18181b" />
      <stop offset="100%" stop-color="#09090b" />
    </linearGradient>
    <pattern id="grid-back-${uid}" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.04"/>
    </pattern>
  </defs>

  <g clip-path="url(#clip-back-${uid})">
    <rect width="856" height="540" fill="url(#bg-back-${uid})" />
    <rect width="856" height="540" fill="url(#grid-back-${uid})" />
    <circle cx="810" cy="180" r="240" fill="#dc2626" fill-opacity="0.14" />

    <!-- Cabeçalho do Verso -->
    <rect x="0" y="0" width="856" height="92" fill="#ffffff" fill-opacity="0.06" />
    <rect x="0" y="92" width="856" height="5" fill="#dc2626" />
    <text x="48" y="58" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" letter-spacing="0.8">REGRAS DE USO DO EQUIPAMENTO ESCOLAR</text>
    <text x="808" y="58" fill="#fca5a5" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" text-anchor="end">${currentYear}</text>

    <!-- Lista de Regras -->
    <g font-family="Arial, Helvetica, sans-serif" font-size="16.5" fill="#f4f4f5">
      <circle cx="58" cy="148" r="5" fill="#dc2626" />
      <text x="76" y="154"><tspan font-weight="bold" fill="#fca5a5">Uso pedagógico:</tspan> utilizar o equipamento exclusivamente para atividades escolares orientadas.</text>

      <circle cx="58" cy="210" r="5" fill="#dc2626" />
      <text x="76" y="216"><tspan font-weight="bold" fill="#fca5a5">Cuidado e conservação:</tspan> não remover etiquetas patrimoniais e manter o aparelho limpo.</text>

      <circle cx="58" cy="272" r="5" fill="#dc2626" />
      <text x="76" y="278"><tspan font-weight="bold" fill="#fca5a5">Devolução obrigatória:</tspan> devolver o equipamento ao término da aula no mesmo estado.</text>

      <circle cx="58" cy="334" r="5" fill="#dc2626" />
      <text x="76" y="340"><tspan font-weight="bold" fill="#fca5a5">Avaria ou extravio:</tspan> comunicar imediatamente o professor, a Gestão Escolar ou o PROATI.</text>

      <circle cx="58" cy="396" r="5" fill="#dc2626" />
      <text x="76" y="402"><tspan font-weight="bold" fill="#fca5a5">Identificação pessoal:</tspan> esta carteirinha é individual e intransferível.</text>
    </g>

    <!-- Rodapé Vermelho do Verso + Logo Sala do Futuro EXCLUSIVAMENTE no lado direito -->
    <g>
      <rect x="0" y="454" width="856" height="86" fill="#dc2626" />
      <text x="48" y="492" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="bold">Governo do Estado de São Paulo • Secretaria da Educação</text>
      <text x="48" y="516" fill="#fecaca" font-family="Arial, Helvetica, sans-serif" font-size="12.5">Sistema SIGE-Tech • Controle Patrimonial e Identificação Estudantil</text>
      ${branding.salaFuturoLogoUrl
        ? `<rect x="736" y="460" width="74" height="74" rx="10" fill="#ffffff" />
           <image x="741" y="465" width="64" height="64" preserveAspectRatio="xMidYMid meet" href="${branding.salaFuturoLogoUrl}" />`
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
      <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;max-width:182mm;margin:0 auto 6px auto;padding:6px 10px;background:#f4f4f5;border:1px solid #d4d4d8;border-radius:8px;flex-wrap:wrap;gap:8px;">
        <div style="font-size:12px;font-weight:800;color:#18181b;">
          🎓 ${stuName}
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <label class="sige-photo-upload-trigger" title="Inserir ou alterar foto 3x4 (PNG ou JPEG)" style="position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:4px;background:#18181b;color:#ffffff;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;margin:0;">
            <span style="pointer-events:none;">📷 ${hasPhoto ? 'Alterar Foto' : 'Inserir Foto 3x4'}</span>
            <input type="file" accept="image/png,image/jpeg" class="sige-student-photo-file" data-class-id="${cls.id}" data-student-id="${student.id}" style="position:absolute;top:0;left:0;width:100%;height:100%;opacity:0.001;cursor:pointer;z-index:30;font-size:100px;" />
          </label>
          ${hasPhoto ? `<button type="button" class="sige-remove-photo-btn" data-class-id="${cls.id}" data-student-id="${student.id}" title="Excluir foto do aluno" style="background:#dc2626;color:#ffffff;border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;"><span style="pointer-events:none;">🗑️ Excluir Foto</span></button>` : ''}
          <button type="button" class="sige-print-single-btn" data-class-id="${cls.id}" data-student-id="${student.id}" style="background:#16a34a;color:#ffffff;border:none;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;"><span style="pointer-events:none;">🖨️ Imprimir Unitário</span></button>
        </div>
      </div>
    `;

    return `
      <div class="cr80-pair-wrapper" style="margin-bottom:20px;page-break-inside:avoid;">
        ${screenToolbarHtml}
        <div class="cr80-pair" style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center;">
          <div class="cr80-card cr80-front" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;box-shadow:0 6px 16px rgba(9,9,11,0.25);">
            ${frontSvg}
          </div>
          <div class="cr80-card cr80-back" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;box-shadow:0 6px 16px rgba(9,9,11,0.25);">
            ${backSvg}
          </div>
        </div>
      </div>
    `;
  }

  window.renderCardsView = function () {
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
            background: #18181b;
            color: #ffffff;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 14px;
            border-bottom: 3px solid #dc2626;
          }
          @media print {
            .toolbar, .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <strong>${escapeHtml(title)}</strong>
          <button onclick="window.print()" style="padding:8px 18px;background:#dc2626;color:#ffffff;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir Folha A4</button>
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
      bindSaveNewSchoolHook();
      window.syncSchoolBrasaoPreview();
    });
  } else {
    setTimeout(() => {
      bindSaveNewSchoolHook();
      window.syncSchoolBrasaoPreview();
    }, 300);
  }
})();