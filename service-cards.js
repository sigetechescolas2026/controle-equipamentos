// ==========================================================================
// service-cards.js — SIGE-Tech v67 (SVG Vetorial CR-80 + Foto PNG/JPEG + Logos)
// ==========================================================================

(function () {
  let cachedDefaultAssets = null;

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

  function generateDefaultPngAssets() {
    if (cachedDefaultAssets) return cachedDefaultAssets;

    // 1. BRASÃO OFICIAL DO ESTADO DE SÃO PAULO (Fallback caso app.js ainda não carregou)
    const cBrasao = document.createElement('canvas');
    cBrasao.width = 160;
    cBrasao.height = 175;
    const ctxB = cBrasao.getContext('2d');

    ctxB.strokeStyle = '#22c55e';
    ctxB.lineWidth = 7;
    ctxB.lineCap = 'round';
    ctxB.beginPath();
    ctxB.moveTo(34, 134);
    ctxB.bezierCurveTo(10, 108, 10, 66, 32, 40);
    ctxB.stroke();

    ctxB.beginPath();
    ctxB.moveTo(126, 134);
    ctxB.bezierCurveTo(150, 108, 150, 66, 128, 40);
    ctxB.stroke();

    ctxB.fillStyle = '#ef4444';
    [[19, 88], [22, 64], [141, 88], [138, 64]].forEach(([x, y]) => {
      ctxB.beginPath();
      ctxB.arc(x, y, 4.5, 0, Math.PI * 2);
      ctxB.fill();
    });

    ctxB.fillStyle = '#facc15';
    ctxB.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = (i * 72 - 90) * Math.PI / 180;
      const a2 = (i * 72 + 36 - 90) * Math.PI / 180;
      ctxB.lineTo(80 + Math.cos(a1) * 16, 19 + Math.sin(a1) * 16);
      ctxB.lineTo(80 + Math.cos(a2) * 7, 19 + Math.sin(a2) * 7);
    }
    ctxB.closePath();
    ctxB.fill();

    ctxB.fillStyle = '#c81e1e';
    ctxB.strokeStyle = '#ffffff';
    ctxB.lineWidth = 4;
    ctxB.beginPath();
    ctxB.moveTo(40, 38);
    ctxB.lineTo(120, 38);
    ctxB.lineTo(120, 88);
    ctxB.quadraticCurveTo(120, 122, 80, 140);
    ctxB.quadraticCurveTo(40, 122, 40, 88);
    ctxB.closePath();
    ctxB.fill();
    ctxB.stroke();

    ctxB.strokeStyle = '#ffffff';
    ctxB.lineWidth = 5;
    ctxB.beginPath();
    ctxB.moveTo(80, 44);
    ctxB.lineTo(80, 130);
    ctxB.stroke();

    ctxB.strokeStyle = '#facc15';
    ctxB.lineWidth = 5;
    ctxB.beginPath();
    ctxB.moveTo(60, 64);
    ctxB.lineTo(100, 64);
    ctxB.stroke();

    ctxB.fillStyle = '#ffffff';
    ctxB.font = '900 24px Arial, sans-serif';
    ctxB.textAlign = 'center';
    ctxB.fillText('S', 61, 102);
    ctxB.fillText('P', 99, 102);

    ctxB.fillStyle = '#071930';
    ctxB.strokeStyle = '#facc15';
    ctxB.lineWidth = 2;
    ctxB.fillRect(14, 140, 132, 24);
    ctxB.strokeRect(14, 140, 132, 24);
    ctxB.fillStyle = '#ffffff';
    ctxB.font = '800 9.5px Arial, sans-serif';
    ctxB.fillText('PRO BRASILIA FIANT EXIMIA', 80, 155);

    const brasaoPng = cBrasao.toDataURL('image/png');

    // 2. LOGO SALA DO FUTURO (Fallback caso app.js ainda não carregou)
    const cSala = document.createElement('canvas');
    cSala.width = 230;
    cSala.height = 64;
    const ctxF = cSala.getContext('2d');
    ctxF.fillStyle = '#ef4444';
    ctxF.beginPath();
    ctxF.arc(20, 19, 6, 0, Math.PI * 2);
    ctxF.fill();
    ctxF.beginPath();
    ctxF.arc(42, 19, 6, 0, Math.PI * 2);
    ctxF.fill();
    ctxF.fillStyle = '#0f172a';
    ctxF.font = '900 18px Arial, sans-serif';
    ctxF.fillText('SALA DO', 64, 27);
    ctxF.fillText('FUTURO', 64, 49);
    const salaFuturoPng = cSala.toDataURL('image/png');

    cachedDefaultAssets = { brasaoPng, salaFuturoPng };
    return cachedDefaultAssets;
  }

  function getSchoolBranding(school) {
    const defaults = generateDefaultPngAssets();
    const brasaoUrl = typeof window.getSchoolCrestDataUrl === 'function'
      ? window.getSchoolCrestDataUrl(school)
      : (school?.crestLogo || school?.branding?.brasaoUrl || school?.brasaoUrl || defaults.brasaoPng);

    // Respeita a exclusão/substituição configurada no painel do Sala do Futuro
    let salaFuturoLogoUrl = '';
    if (school?.cardLogoHidden) {
      salaFuturoLogoUrl = '';
    } else if (typeof window.getStudentCardLogoDataUrl === 'function') {
      salaFuturoLogoUrl = window.getStudentCardLogoDataUrl(school);
    } else {
      salaFuturoLogoUrl = school?.cardLogo || school?.branding?.salaFuturoLogoUrl || defaults.salaFuturoPng;
    }

    return { brasaoUrl, salaFuturoLogoUrl };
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

  // Processa foto do aluno (somente PNG ou JPEG) com redimensionamento leve (220px)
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
        const maxW = 220;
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
   * Constrói o SVG Vetorial da Frente CR-80 (856x540) com IDs únicos por aluno,
   * integrado ao Brasão da Escola e ao Logo Sala do Futuro (com suporte a exclusão/substituição).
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
      `<svg xmlns="http://www.w3.org/2000/svg" width="184" height="236">
        <rect width="184" height="236" fill="#1e293b"/>
        <text x="50%" y="46%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="28" fill="#94a3b8">📷</text>
        <text x="50%" y="60%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#94a3b8">FOTO 3X4</text>
      </svg>`
    );
    const photoHref = hasPhoto ? student.photoUrl : defaultPhotoSvg;

    return `
<svg class="sige-carteirinha-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 856 540" style="width:100%;height:100%;display:block;">
  <defs>
    <clipPath id="clip-foto-${uid}">
      <rect x="48" y="148" width="184" height="236" rx="12" ry="12" />
    </clipPath>
    <linearGradient id="bg-grad-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e3a8a" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <pattern id="grid-pattern-${uid}" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.04"/>
    </pattern>
  </defs>

  <!-- Fundo Base -->
  <rect width="856" height="540" rx="20" ry="20" fill="url(#bg-grad-${uid})" />
  <rect width="856" height="540" rx="20" ry="20" fill="url(#grid-pattern-${uid})" />

  <!-- Elementos Gráficos Decorativos -->
  <circle cx="810" cy="60" r="240" fill="#3b82f6" fill-opacity="0.12" />
  <path d="M0 0 H856 V112 H0 Z" fill="#ffffff" fill-opacity="0.06" />
  <rect x="48" y="110" width="760" height="2" fill="#60a5fa" fill-opacity="0.4" />

  <!-- Cabeçalho Institucional: Brasão da Escola (esquerda) + Logo Sala do Futuro (direita se ativo) -->
  <g>
    <rect x="46" y="22" width="60" height="68" rx="10" fill="#ffffff" />
    <image x="50" y="26" width="52" height="60" preserveAspectRatio="xMidYMid meet" href="${branding.brasaoUrl}" />

    <text x="122" y="52" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="21" font-weight="bold" letter-spacing="0.4">${schoolName.slice(0, 42)}</text>
    <text x="122" y="78" fill="#93c5fd" font-family="Arial, Helvetica, sans-serif" font-size="13.5" font-weight="bold" letter-spacing="1.6">CARTEIRA ESTUDANTIL • CIE: ${schoolCie} • ${currentYear}</text>

    ${branding.salaFuturoLogoUrl
      ? `<rect x="724" y="18" width="84" height="76" rx="12" fill="#ffffff" />
         <image x="730" y="22" width="72" height="68" preserveAspectRatio="xMidYMid meet" href="${branding.salaFuturoLogoUrl}" />`
      : ''
    }
  </g>

  <!-- Moldura e Foto 3x4 do Aluno -->
  <g>
    <rect x="44" y="144" width="192" height="244" rx="14" ry="14" fill="#60a5fa" fill-opacity="0.3" />
    <image x="48" y="148" width="184" height="236" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-foto-${uid})" href="${photoHref}" />
  </g>

  <!-- Campos Dinâmicos de Texto -->
  <g font-family="Arial, Helvetica, sans-serif">
    <text x="268" y="166" fill="#93c5fd" font-size="13" font-weight="bold" letter-spacing="1">NOME COMPLETO</text>
    <text x="268" y="194" fill="#ffffff" font-size="22" font-weight="bold">${stuName.slice(0, 35)}</text>

    <text x="268" y="236" fill="#93c5fd" font-size="13" font-weight="bold" letter-spacing="1">TURMA / PERÍODO</text>
    <text x="268" y="262" fill="#f8fafc" font-size="18.5" font-weight="bold">${className} • ${period} (Nº ${callNum})</text>

    <text x="268" y="306" fill="#93c5fd" font-size="13" font-weight="bold" letter-spacing="1">MATRÍCULA (RA)</text>
    <text x="268" y="332" fill="#ffffff" font-size="19.5" font-weight="bold">${raDisplay} / SP</text>

    <text x="495" y="306" fill="#93c5fd" font-size="13" font-weight="bold" letter-spacing="1">VALIDADE</text>
    <text x="495" y="332" fill="#ffffff" font-size="19.5" font-weight="bold">12/${currentYear}</text>

    <text x="268" y="372" fill="#93c5fd" font-size="12" font-weight="bold" letter-spacing="0.8">E-MAIL GOOGLE / MICROSOFT</text>
    <text x="268" y="394" fill="#e2e8f0" font-size="13.5">${escapeHtml(emails.googleEmail).slice(0, 46)}</text>
    <text x="268" y="414" fill="#cbd5e1" font-size="13.5">${escapeHtml(emails.msEmail).slice(0, 46)}</text>
  </g>

  <!-- Área Reservada para QR Code (120x120) -->
  <g transform="translate(688, 268)">
    <rect x="0" y="0" width="120" height="120" rx="10" ry="10" fill="#ffffff" />
    <image x="10" y="10" width="100" height="100" preserveAspectRatio="xMidYMid meet" href="${qrSrc}" />
  </g>

  <!-- Faixa de Rodapé -->
  <g>
    <path d="M0 456 H856 V520 Q856 540 836 540 H20 Q0 540 0 520 Z" fill="#000000" fill-opacity="0.32" />
    <text x="48" y="504" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="13.5">Documento pessoal e intransferível • Sistema SIGE-Tech • Secretaria da Educação SP</text>
  </g>
</svg>`;
  };

  /**
   * Constrói o SVG Vetorial do Verso CR-80 (856x540) seguindo a mesma identidade visual.
   */
  window.buildStudentCardBackSvg = function (cls, school) {
    const uid = String(cls?.id || Math.random().toString(36).slice(2, 9)).replace(/[^a-zA-Z0-9_-]/g, '');
    const branding = getSchoolBranding(school);
    const currentYear = new Date().getFullYear();

    return `
<svg class="sige-carteirinha-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 856 540" style="width:100%;height:100%;display:block;">
  <defs>
    <linearGradient id="bg-back-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e3a8a" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <pattern id="grid-back-${uid}" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.04"/>
    </pattern>
  </defs>

  <rect width="856" height="540" rx="20" ry="20" fill="url(#bg-back-${uid})" />
  <rect width="856" height="540" rx="20" ry="20" fill="url(#grid-back-${uid})" />
  <path d="M0 0 H856 V96 H0 Z" fill="#ffffff" fill-opacity="0.06" />
  <rect x="48" y="94" width="760" height="2" fill="#60a5fa" fill-opacity="0.4" />

  <!-- Cabeçalho do Verso -->
  <text x="48" y="60" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" letter-spacing="0.8">REGRAS DE USO DO EQUIPAMENTO ESCOLAR</text>
  <text x="808" y="60" fill="#93c5fd" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="bold" text-anchor="end">${currentYear}</text>

  <!-- Lista de Regras -->
  <g font-family="Arial, Helvetica, sans-serif" font-size="16.5" fill="#f1f5f9">
    <circle cx="58" cy="148" r="5" fill="#60a5fa" />
    <text x="76" y="154"><tspan font-weight="bold" fill="#93c5fd">Uso pedagógico:</tspan> utilizar o equipamento exclusivamente para atividades escolares orientadas.</text>

    <circle cx="58" cy="212" r="5" fill="#60a5fa" />
    <text x="76" y="218"><tspan font-weight="bold" fill="#93c5fd">Cuidado e conservação:</tspan> não remover etiquetas patrimoniais e manter o aparelho limpo.</text>

    <circle cx="58" cy="276" r="5" fill="#60a5fa" />
    <text x="76" y="282"><tspan font-weight="bold" fill="#93c5fd">Devolução obrigatória:</tspan> devolver o equipamento ao término da aula no mesmo estado.</text>

    <circle cx="58" cy="340" r="5" fill="#60a5fa" />
    <text x="76" y="346"><tspan font-weight="bold" fill="#93c5fd">Avaria ou extravio:</tspan> comunicar imediatamente o professor, a Gestão Escolar ou o PROATI.</text>

    <circle cx="58" cy="404" r="5" fill="#60a5fa" />
    <text x="76" y="410"><tspan font-weight="bold" fill="#93c5fd">Identificação pessoal:</tspan> esta carteirinha é individual e intransferível.</text>
  </g>

  <!-- Rodapé do Verso -->
  <g>
    <path d="M0 456 H856 V520 Q856 540 836 540 H20 Q0 540 0 520 Z" fill="#000000" fill-opacity="0.32" />
    <text x="48" y="504" fill="#cbd5e1" font-family="Arial, Helvetica, sans-serif" font-size="13.5">Governo do Estado de São Paulo • Secretaria da Educação • SIGE-Tech</text>
    ${branding.salaFuturoLogoUrl
      ? `<rect x="742" y="464" width="66" height="66" rx="10" fill="#ffffff" />
         <image x="746" y="468" width="58" height="58" preserveAspectRatio="xMidYMid meet" href="${branding.salaFuturoLogoUrl}" />`
      : ''
    }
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
          <label class="sige-photo-upload-trigger" title="Inserir ou alterar foto 3x4 (PNG ou JPEG)" style="position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:4px;background:#1e3a8a;color:#ffffff;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;margin:0;">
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
            color: #ffffff;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 14px;
          }
          @media print {
            .toolbar, .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <strong>${escapeHtml(title)}</strong>
          <button onclick="window.print()" style="padding:8px 18px;background:#3b82f6;color:#ffffff;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir Folha A4</button>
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
