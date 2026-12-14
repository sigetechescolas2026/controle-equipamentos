// ==========================================================================
// service-cards.js — SIGE-Tech v66 (Foto PNG/JPEG + Remoção Definitiva)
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
    // Se o navegador informar o MIME type, exige image/png ou image/jpeg; se vier vazio, valida pela extensão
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

    // 1. BRASÃO OFICIAL DO ESTADO DE SÃO PAULO (PNG Base64 via Canvas)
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

    // 2. LOGO SEDUC-SP + GOVERNO DE SÃO PAULO
    const cSeduc = document.createElement('canvas');
    cSeduc.width = 360;
    cSeduc.height = 64;
    const ctxS = cSeduc.getContext('2d');
    ctxS.fillStyle = '#ffffff';
    ctxS.font = '800 18px Arial, sans-serif';
    ctxS.fillText('SECRETARIA', 4, 26);
    ctxS.fillText('DA EDUCAÇÃO', 4, 49);

    ctxS.fillStyle = '#e11d48';
    ctxS.beginPath();
    ctxS.moveTo(146, 10);
    ctxS.lineTo(170, 10);
    ctxS.lineTo(185, 32);
    ctxS.lineTo(170, 54);
    ctxS.lineTo(146, 54);
    ctxS.lineTo(161, 32);
    ctxS.closePath();
    ctxS.fill();

    ctxS.fillStyle = '#ffffff';
    ctxS.beginPath();
    ctxS.moveTo(171, 10);
    ctxS.lineTo(183, 10);
    ctxS.lineTo(198, 32);
    ctxS.lineTo(183, 54);
    ctxS.lineTo(171, 54);
    ctxS.lineTo(186, 32);
    ctxS.closePath();
    ctxS.fill();

    ctxS.fillStyle = '#ffffff';
    ctxS.font = '900 21px Arial, sans-serif';
    ctxS.fillText('SÃO PAULO', 208, 29);
    ctxS.fillStyle = '#cbd5e1';
    ctxS.font = '700 13px Arial, sans-serif';
    ctxS.fillText('GOVERNO DO ESTADO', 208, 48);

    const seducPng = cSeduc.toDataURL('image/png');

    // 3. LOGO SALA DO FUTURO
    const cSala = document.createElement('canvas');
    cSala.width = 230;
    cSala.height = 64;
    const ctxF = cSala.getContext('2d');

    ctxF.fillStyle = '#f97316';
    ctxF.beginPath();
    ctxF.arc(20, 19, 6, 0, Math.PI * 2);
    ctxF.fill();
    ctxF.strokeStyle = '#f97316';
    ctxF.lineWidth = 4.5;
    ctxF.beginPath();
    ctxF.arc(20, 46, 12, Math.PI, 0);
    ctxF.stroke();

    ctxF.fillStyle = '#ef4444';
    ctxF.beginPath();
    ctxF.arc(42, 19, 6, 0, Math.PI * 2);
    ctxF.fill();
    ctxF.strokeStyle = '#ef4444';
    ctxF.lineWidth = 4.5;
    ctxF.beginPath();
    ctxF.arc(42, 46, 12, Math.PI, 0);
    ctxF.stroke();

    ctxF.fillStyle = '#ffffff';
    ctxF.font = '900 18px Arial, sans-serif';
    ctxF.fillText('SALA DO', 64, 27);
    ctxF.fillText('FUTURO', 64, 49);

    const salaFuturoPng = cSala.toDataURL('image/png');

    cachedDefaultAssets = { brasaoPng, seducPng, salaFuturoPng };
    return cachedDefaultAssets;
  }

  function getSchoolBranding(school) {
    const defaults = generateDefaultPngAssets();
    const b = school?.branding || {};
    return {
      brasaoUrl: b.brasaoUrl || school?.brasaoUrl || defaults.brasaoPng,
      seducLogoUrl: b.seducLogoUrl || defaults.seducPng,
      salaFuturoLogoUrl: b.salaFuturoLogoUrl || defaults.salaFuturoPng
    };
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
            safePersistState('Brasão da escola atualizado!');
            window.syncSchoolBrasaoPreview();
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

  // Processa foto do aluno (somente PNG ou JPEG) com redimensionamento leve (160px)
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
        const maxW = 160;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const prevPhoto = stu.photoUrl;
        const isPng = String(file.type || '').toLowerCase() === 'image/png' || /\.png$/i.test(file.name || '');
        stu.photoUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.82);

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

  // Delegação global em fase de captura (capture: true) para upload de foto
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

  // Evita que floating-windows.js engula o mousedown dos botões de foto/remover/imprimir da carteirinha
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

  // Delegação global em fase de captura para o botão REMOVER FOTO e UNITÁRIO
  document.addEventListener('click', function (e) {
    const target = e.target;
    if (!target || !target.closest) return;

    // 1. Botão Remover Foto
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

    // 2. Botão Unitário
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

    // 3. Gatilho de upload de foto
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

  window.toggleCardBrandingPanel = function () {
    const panel = document.getElementById('cardBrandingPanel');
    if (panel) panel.classList.toggle('hidden');
  };

  window.uploadSchoolCardAsset = function (event, fieldKey) {
    const file = event?.target?.files?.[0];
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!file || !s) return;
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
        const maxDim = 260;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        if (!s.branding) s.branding = {};
        s.branding[fieldKey] = canvas.toDataURL('image/png');
        safePersistState('Brasão / logotipo atualizado com sucesso!');
        window.syncSchoolBrasaoPreview();
        window.renderCardsView();
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  window.removeSingleSchoolCardAsset = function (fieldKey) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    if (s.branding) delete s.branding[fieldKey];
    if (fieldKey === 'brasaoUrl' && s.brasaoUrl) delete s.brasaoUrl;
    safePersistState('Imagem removida. Padrão oficial restaurado.');
    window.syncSchoolBrasaoPreview();
    window.renderCardsView();
  };

  window.resetSchoolCardAssets = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    s.branding = {};
    delete s.brasaoUrl;
    safePersistState('Brasão e logotipos restaurados para o padrão oficial.');
    window.syncSchoolBrasaoPreview();
    window.renderCardsView();
  };

  function buildSingleCardHtml(student, cls, school, isPrintMode) {
    const branding = getSchoolBranding(school);
    const schoolName = escapeHtml(school?.name || 'UNIDADE ESCOLAR ESTADUAL');
    const schoolCie = escapeHtml(school?.cie || '000000');
    const className = escapeHtml(cls?.name || 'TURMA');
    const period = escapeHtml(cls?.period || 'Noite');
    const stuName = escapeHtml(student?.name || 'ESTUDANTE');
    const raClean = cleanRaOnly(student?.ra);
    const raDisplay = escapeHtml(raClean || '-');
    const callNum = escapeHtml(String(student?.callNum || ''));
    const emails = buildInstitutionalEmails(student, raClean);
    const qrSrc = buildQrUrl(raClean);
    const currentYear = new Date().getFullYear();
    const hasPhoto = !!(student?.photoUrl && String(student.photoUrl).trim());

    const photoHtml = hasPhoto
      ? `<img src="${student.photoUrl}" alt="${stuName}" style="width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;" />`
      : `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:#cbd5e1;text-align:center;padding:2px;pointer-events:none;">
           <span style="font-size:13pt;line-height:1;">📷</span>
           <span style="font-size:5.5pt;font-weight:700;margin-top:2px;">Sem Foto</span>
         </div>`;

    const screenButtonsHtml = isPrintMode ? '' : `
      <div class="no-print" style="display:flex;gap:4px;flex-shrink:0;align-items:center;position:relative;z-index:40;">
        <label class="sige-photo-upload-trigger" title="Inserir foto (PNG ou JPEG)" style="position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.22);color:#ffffff;border:1px solid rgba(255,255,255,0.45);border-radius:4px;padding:2.5px 6px;font-size:6.5pt;font-weight:700;cursor:pointer;margin:0;">
          <span style="pointer-events:none;">📷 Foto</span>
          <input type="file" accept="image/png,image/jpeg" class="sige-student-photo-file" data-class-id="${cls.id}" data-student-id="${student.id}" style="position:absolute;top:0;left:0;width:100%;height:100%;opacity:0.001;cursor:pointer;z-index:30;font-size:100px;" />
        </label>
        ${hasPhoto ? `<button type="button" class="sige-remove-photo-btn" data-class-id="${cls.id}" data-student-id="${student.id}" title="Excluir foto do aluno" style="background:#dc2626;color:#ffffff;border:1px solid #fca5a5;border-radius:4px;padding:2.5px 6px;font-size:6.5pt;font-weight:800;cursor:pointer;position:relative;z-index:50;pointer-events:auto;"><span style="pointer-events:none;">🗑️ Excluir</span></button>` : ''}
        <button type="button" class="sige-print-single-btn" data-class-id="${cls.id}" data-student-id="${student.id}" style="background:#16a34a;color:#ffffff;border:none;border-radius:4px;padding:2.5px 7px;font-size:6.5pt;font-weight:800;cursor:pointer;position:relative;z-index:50;pointer-events:auto;"><span style="pointer-events:none;">🖨️ Unitário</span></button>
      </div>
    `;

    const photoBoxHtml = isPrintMode
      ? `<div style="position:relative;width:16.5mm;height:21.5mm;border:1.3px solid rgba(255,255,255,0.55);border-radius:2mm;background:#08274d;overflow:hidden;flex-shrink:0;">
           ${photoHtml}
         </div>`
      : `<label class="sige-photo-upload-trigger" title="Clique para inserir ou alterar foto (PNG ou JPEG)" style="position:relative;display:block;width:16.5mm;height:21.5mm;border:1.3px solid rgba(255,255,255,0.55);border-radius:2mm;background:#08274d;overflow:hidden;flex-shrink:0;cursor:pointer;margin:0;z-index:25;">
           ${photoHtml}
           <div class="no-print" style="position:absolute;bottom:0;left:0;right:0;background:rgba(7,25,48,0.88);color:#ffffff;font-size:5.4pt;font-weight:800;text-align:center;padding:2px 0;border-top:1px solid rgba(255,255,255,0.22);pointer-events:none;">
             🖼️ Alterar
           </div>
           <input type="file" accept="image/png,image/jpeg" class="sige-student-photo-file" data-class-id="${cls.id}" data-student-id="${student.id}" style="position:absolute;top:0;left:0;width:100%;height:100%;opacity:0.001;cursor:pointer;z-index:30;font-size:100px;" />
         </label>`;

    return `
      <div class="cr80-pair-wrapper" style="margin-bottom:18px;page-break-inside:avoid;">
        ${isPrintMode ? '' : `
        <div class="no-print" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;max-width:182mm;margin:0 auto 4px auto;text-align:center;">
          <div>
            <div style="font-size:11px;font-weight:900;color:#0f172a;letter-spacing:0.4px;">FRENTE</div>
            <div style="font-size:10px;color:#64748b;">Frente da Carteirinha</div>
          </div>
          <div>
            <div style="font-size:11px;font-weight:900;color:#0f172a;letter-spacing:0.4px;">VERSO</div>
            <div style="font-size:10px;color:#64748b;">Verso da Carteirinha</div>
          </div>
        </div>`}

        <div class="cr80-pair" style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center;">
          
          <!-- FRENTE CR-80 (85.6mm x 54mm) -->
          <div class="cr80-card cr80-front" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;background:linear-gradient(180deg,#0c4a8e 0%,#0b3b70 100%);display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 4px 12px rgba(7,25,48,0.28);font-family:Arial,Helvetica,sans-serif;border:1px solid #071930;">
            
            <!-- Topo Azul Marinho Escuro + Brasão da Escola / SP -->
            <div style="background:#071930;padding:1.8mm 2.6mm;display:flex;align-items:center;justify-content:space-between;gap:2mm;border-bottom:1.6px solid #facc15;">
              <div style="display:flex;align-items:center;gap:2mm;min-width:0;flex:1;">
                <img src="${branding.brasaoUrl}" alt="Brasão" style="width:8.5mm;height:9.2mm;object-fit:contain;flex-shrink:0;display:block;" />
                <div style="min-width:0;flex:1;">
                  <div style="font-size:6.8pt;font-weight:900;color:#facc15;line-height:1.12;text-transform:uppercase;">${schoolName}</div>
                  <div style="font-size:5.3pt;font-weight:700;color:#e2e8f0;line-height:1.15;margin-top:0.4mm;">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${schoolCie} • ${currentYear}</div>
                </div>
              </div>
              ${screenButtonsHtml}
            </div>

            <!-- Corpo Azul com Foto 3x4 + Dados Legíveis + QR Code -->
            <div style="padding:1.8mm 2.6mm;display:flex;align-items:center;justify-content:space-between;gap:2.2mm;flex:1;">
              
              <!-- Quadro Foto do Aluno -->
              ${photoBoxHtml}

              <!-- Dados do Estudante -->
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:0.7mm;">
                <div style="font-size:7.6pt;font-weight:900;color:#ffffff;line-height:1.14;text-transform:uppercase;word-break:break-word;">${stuName}</div>
                <div style="font-size:6.2pt;font-weight:800;color:#fde047;">Turma: <span style="color:#ffffff;">${className} - ${period}</span> • Nº: <span style="color:#ffffff;">${callNum}</span></div>
                <div style="font-size:6.6pt;font-weight:900;color:#fde047;font-family:Consolas,monospace;">RA: <span style="color:#ffffff;">${raDisplay} / SP</span></div>
                <div style="font-size:5.1pt;font-weight:700;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Google: <span style="color:#e0f2fe;font-weight:600;">${escapeHtml(emails.googleEmail)}</span></div>
                <div style="font-size:5.1pt;font-weight:700;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Microsoft: <span style="color:#e0f2fe;font-weight:600;">${escapeHtml(emails.msEmail)}</span></div>
              </div>

              <!-- QR Code Branco Sólido contendo SOMENTE o RA -->
              <div style="background:#ffffff;padding:1.2mm;border-radius:2mm;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,0.25);">
                <img src="${qrSrc}" alt="QR ${raDisplay}" style="width:18.5mm;height:18.5mm;display:block;image-rendering:pixelated;" />
              </div>
            </div>

            <!-- Rodapé Azul Marinho Escuro com Logos SEDUC-SP e Sala do Futuro -->
            <div style="background:#071930;padding:1.2mm 2.8mm;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,0.14);">
              <img src="${branding.seducLogoUrl}" alt="Secretaria da Educação SP" style="height:5.2mm;max-width:38mm;object-fit:contain;display:block;" />
              <div style="display:flex;align-items:center;gap:1.6mm;">
                <img src="${branding.salaFuturoLogoUrl}" alt="Sala do Futuro" style="height:5mm;max-width:24mm;object-fit:contain;display:block;" />
                <span style="color:rgba(255,255,255,0.35);font-size:7pt;">|</span>
                <span style="color:#ffffff;font-size:5.6pt;font-weight:900;letter-spacing:0.3px;">SIGE-TECH</span>
              </div>
            </div>
          </div>

          <!-- VERSO CR-80 (85.6mm x 54mm) -->
          <div class="cr80-card cr80-back" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;background:linear-gradient(180deg,#0c4a8e 0%,#0b3b70 100%);display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 4px 12px rgba(7,25,48,0.28);font-family:Arial,Helvetica,sans-serif;border:1px solid #071930;">
            
            <div style="background:#071930;padding:2.2mm 3mm;display:flex;justify-content:space-between;align-items:center;border-bottom:1.6px solid #facc15;">
              <span style="font-size:7.4pt;font-weight:900;color:#ffffff;letter-spacing:0.3px;">REGRAS DE USO DO EQUIPAMENTO</span>
              <span style="font-size:7.6pt;font-weight:900;color:#facc15;">${currentYear}</span>
            </div>

            <div style="padding:2mm 3.4mm;flex:1;display:flex;flex-direction:column;justify-content:center;gap:1.5mm;font-size:6.1pt;color:#f1f5f9;line-height:1.3;">
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Uso pedagógico:</strong> utilizar o equipamento exclusivamente para atividades escolares orientadas pelo professor.</span>
              </div>
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Cuidado e conservação:</strong> não remover etiquetas patrimoniais, não apoiar objetos pesados e manter as mãos limpas.</span>
              </div>
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Devolução obrigatória:</strong> devolver o aparelho ao final da aula no estado em que recebeu.</span>
              </div>
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Avaria ou extravio:</strong> comunicar imediatamente o professor, a Gestão ou o PROATI.</span>
              </div>
            </div>

            <div style="background:#071930;padding:1.2mm 2.8mm;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,0.14);">
              <img src="${branding.seducLogoUrl}" alt="Secretaria da Educação SP" style="height:5.2mm;max-width:38mm;object-fit:contain;display:block;" />
              <div style="display:flex;align-items:center;gap:1.6mm;">
                <img src="${branding.salaFuturoLogoUrl}" alt="Sala do Futuro" style="height:5mm;max-width:24mm;object-fit:contain;display:block;" />
                <span style="color:rgba(255,255,255,0.35);font-size:7pt;">|</span>
                <span style="color:#ffffff;font-size:5.6pt;font-weight:900;letter-spacing:0.3px;">SIGE-TECH</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    `;
  }

  window.renderCardsView = function () {
    bindSaveNewSchoolHook();
    window.syncSchoolBrasaoPreview();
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
            background: #071930;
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
          <button onclick="window.print()" style="padding:8px 18px;background:#facc15;color:#071930;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir Folha A4</button>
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
