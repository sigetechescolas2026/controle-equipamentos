// ==========================================================================
// service-cards.js — SIGE-Tech v70 (Carteirinhas CR-80 + IndexedDB + Clique
//                    Blindado em Janelas Flutuantes + Lote por RA)
// ==========================================================================

(function () {
  window._cardsSelectedClassId = '';
  let pendingPhotoTarget = null;
  let pendingBatchClassId = '';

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

  function safeEscape(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanRaOnly(raRaw) {
    return String(raRaw || '')
      .trim()
      .replace(/^RA[:\s]*/i, '')
      .replace(/\s+/g, '')
      .toUpperCase();
  }

  function normalizeRaDigits(val) {
    return String(val || '').replace(/[^0-9]/g, '').replace(/^0+/, '');
  }

  function getSchoolKey(school) {
    return school?.id || school?.cie || school?.name || 'default';
  }

  function getStudentPhotoKey(school, student) {
    if (student?.photoKey) return student.photoKey;
    if (window.SIGEPhotoStore) {
      return window.SIGEPhotoStore.makeKey(getSchoolKey(school), student?.id, student?.ra);
    }
    return `${getSchoolKey(school)}::${student?.id || ''}`;
  }

  function getStudentPhotoDataUrl(school, student) {
    if (student?.photo && typeof student.photo === 'string' && student.photo.startsWith('data:')) {
      return student.photo;
    }
    if (window.SIGEPhotoStore) {
      return window.SIGEPhotoStore.getSync(getStudentPhotoKey(school, student));
    }
    return '';
  }

  function buildQrUrl(raOnly) {
    const clean = cleanRaOnly(raOnly) || '000000000-0';
    if (typeof window.generateOfflineQrDataUrl === 'function') {
      return window.generateOfflineQrDataUrl(clean, 240);
    }
    try {
      if (typeof window.QRCode === 'function') {
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
        document.body.appendChild(box);
        new window.QRCode(box, {
          text: clean,
          width: 240,
          height: 240,
          colorDark: '#000000',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
        });
        const canvas = box.querySelector('canvas');
        const img = box.querySelector('img');
        const url = canvas ? canvas.toDataURL('image/png') : (img?.src || '');
        box.remove();
        if (url && url.startsWith('data:')) return url;
      }
    } catch (e) {}
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#fff"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="18" fill="#000">${clean}</text></svg>`
    );
  }

  function getAvailableClasses(school) {
    if (!school) return [];
    if (typeof window.getAllowedClassesForCurrentUser === 'function') {
      const allowed = window.getAllowedClassesForCurrentUser();
      if (Array.isArray(allowed) && allowed.length) return allowed;
    }
    return Array.isArray(school.classes) ? school.classes : [];
  }

  function buildCardPairHtml(student, cls, school, isPrint, indexNumber) {
    const schoolName = safeEscape((school?.name || 'UNIDADE ESCOLAR ESTADUAL').toUpperCase());
    const schoolCie = safeEscape(school?.cie || '-');
    const brasaoUrl = school?.branding?.brasaoUrl || school?.brasaoUrl || '';
    const year = 2026;

    const stName = safeEscape((student.name || 'ESTUDANTE').toUpperCase());
    const stRa = safeEscape(cleanRaOnly(student.ra) || '-');
    const stNumber = safeEscape(student.number || student.chamada || student.callNum || (indexNumber != null ? String(indexNumber) : '-'));
    const stEmailGoogle = safeEscape(student.emailGoogle || student.email || '-');
    const stEmailMicrosoft = safeEscape(student.emailMicrosoft || student.emailMs || '-');
    const clsName = safeEscape(cls?.name || 'Turma');
    const clsPeriod = safeEscape(cls?.period || 'Manhã');
    const qrSrc = buildQrUrl(student.ra);
    const photoUrl = getStudentPhotoDataUrl(school, student);

    const photoImg = photoUrl
      ? `<img src="${photoUrl}" alt="Foto 3x4" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#1e293b;color:#cbd5e1;font-size:${isPrint ? '5.6pt' : '8px'};text-align:center;font-weight:700;gap:2px;"><span style="font-size:${isPrint ? '9pt' : '14px'};">📷</span><span>Sem Foto</span></div>`;

    const alterPhotoBtn = isPrint
      ? ''
      : `<button type="button" class="sige-card-photo-btn" data-class-id="${safeEscape(cls.id)}" data-student-id="${safeEscape(student.id)}" title="Alterar foto 3x4" style="position:absolute;bottom:0;left:0;right:0;border:none;background:rgba(4,26,46,0.92);color:#facc15;font-size:8px;font-weight:800;padding:3px 0;cursor:pointer;z-index:50;pointer-events:auto;">📷 Alterar</button>`;

    const actionBtnsHeader = isPrint
      ? ''
      : `<div style="display:flex;gap:4px;align-items:center;flex-shrink:0;z-index:50;pointer-events:auto;">
          <button type="button" class="sige-card-photo-btn" data-class-id="${safeEscape(cls.id)}" data-student-id="${safeEscape(student.id)}" style="background:#334155;color:#ffffff;border:1px solid #64748b;border-radius:4px;font-size:9px;font-weight:700;padding:3px 6px;cursor:pointer;">📷 Foto</button>
          <button type="button" class="sige-card-print-btn" data-class-id="${safeEscape(cls.id)}" data-student-id="${safeEscape(student.id)}" style="background:#16a34a;color:#ffffff;border:none;border-radius:4px;font-size:9px;font-weight:700;padding:3px 6px;cursor:pointer;">🖨️ Unitário</button>
        </div>`;

    const brasaoHtml = brasaoUrl
      ? `<img src="${brasaoUrl}" alt="Brasão" style="width:${isPrint ? '7.5mm' : '28px'};height:${isPrint ? '8mm' : '30px'};object-fit:contain;flex-shrink:0;" />`
      : `<div style="width:${isPrint ? '7mm' : '26px'};height:${isPrint ? '7mm' : '26px'};border-radius:50%;background:#dc2626;border:1.5px solid #facc15;color:#facc15;font-weight:900;font-size:${isPrint ? '6pt' : '9px'};display:flex;align-items:center;justify-content:center;flex-shrink:0;">SP</div>`;

    const cardStyle = isPrint
      ? 'width:85.6mm;height:54mm;border:0.25mm solid #94a3b8;border-radius:2.8mm;overflow:hidden;background:linear-gradient(135deg,#041a2e 0%,#0b3b66 60%,#05223d 100%);color:#ffffff;display:flex;flex-direction:column;box-sizing:border-box;page-break-inside:avoid;'
      : 'width:336px;height:212px;border:1px solid #0b3b66;border-radius:10px;overflow:hidden;background:linear-gradient(135deg,#041a2e 0%,#0b3b66 60%,#05223d 100%);color:#ffffff;display:flex;flex-direction:column;box-shadow:0 6px 16px rgba(4,26,46,0.28);box-sizing:border-box;';

    const footerHtml = `
      <div style="background:#020d1a;padding:${isPrint ? '1.2mm 2.8mm' : '4px 10px'};font-size:${isPrint ? '4.5pt' : '6.4px'};color:#e2e8f0;display:flex;justify-content:space-between;align-items:center;border-top:${isPrint ? '0.4mm' : '1.5px'} solid #facc15;letter-spacing:0.2px;font-weight:700;">
        <span>SECRETARIA DA EDUCAÇÃO <strong style="color:#ef4444;">▶</strong> SÃO PAULO</span>
        <span style="color:#facc15;">SALA DO FUTURO</span>
        <span>| &nbsp;SIGE-TECH</span>
      </div>
    `;

    const frontHtml = `
      <div style="${cardStyle}">
        <div style="padding:${isPrint ? '1.6mm 2.6mm' : '6px 10px'};display:flex;align-items:center;gap:${isPrint ? '2mm' : '8px'};border-bottom:${isPrint ? '0.6mm' : '2px'} solid #facc15;background:rgba(2,12,24,0.6);">
          ${brasaoHtml}
          <div style="min-width:0;flex:1;line-height:1.15;">
            <div style="font-size:${isPrint ? '6.6pt' : '9px'};font-weight:900;color:#facc15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${schoolName}</div>
            <div style="font-size:${isPrint ? '4.8pt' : '6.8px'};color:#e2e8f0;font-weight:700;">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${schoolCie} • ${year}</div>
          </div>
          ${actionBtnsHeader}
        </div>
        <div style="flex:1;display:flex;gap:${isPrint ? '2mm' : '8px'};padding:${isPrint ? '2mm 2.6mm' : '8px 10px'};align-items:center;min-height:0;">
          <div style="position:relative;width:${isPrint ? '17.5mm' : '64px'};height:${isPrint ? '23mm' : '84px'};border:${isPrint ? '0.4mm' : '1.5px'} solid #38bdf8;border-radius:${isPrint ? '1.2mm' : '5px'};overflow:hidden;flex-shrink:0;background:#1e293b;">
            ${photoImg}
            ${alterPhotoBtn}
          </div>
          <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:${isPrint ? '0.8mm' : '3px'};line-height:1.18;">
            <div style="font-size:${isPrint ? '6.8pt' : '9.5px'};font-weight:900;color:#ffffff;line-height:1.12;margin-bottom:2px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">
              ${stName}
            </div>
            <div style="font-size:${isPrint ? '5.4pt' : '7.6px'};color:#e2e8f0;font-weight:700;">
              <strong style="color:#facc15;">Turma:</strong> ${clsName} • ${clsPeriod} • <strong style="color:#facc15;">Nº:</strong> ${stNumber}
            </div>
            <div style="font-size:${isPrint ? '5.8pt' : '8px'};font-weight:800;color:#ffffff;">
              <strong style="color:#facc15;">RA:</strong> <span style="font-family:monospace;">${stRa} / SP</span>
            </div>
            <div style="font-size:${isPrint ? '4.5pt' : '6.4px'};color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              <strong style="color:#facc15;">Google:</strong> ${stEmailGoogle}
            </div>
            <div style="font-size:${isPrint ? '4.5pt' : '6.4px'};color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              <strong style="color:#facc15;">Microsoft:</strong> ${stEmailMicrosoft}
            </div>
          </div>
          <div style="width:${isPrint ? '18.5mm' : '68px'};height:${isPrint ? '18.5mm' : '68px'};padding:${isPrint ? '0.8mm' : '3px'};border-radius:${isPrint ? '1.2mm' : '5px'};background:#ffffff;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
            <img src="${qrSrc}" alt="QR ${stRa}" style="width:100%;height:100%;display:block;object-fit:contain;" />
          </div>
        </div>
        ${footerHtml}
      </div>
    `;

    const backHtml = `
      <div style="${cardStyle}">
        <div style="background:rgba(2,12,24,0.7);color:#ffffff;padding:${isPrint ? '2mm 3mm' : '7px 12px'};font-size:${isPrint ? '6.6pt' : '9.5px'};font-weight:900;display:flex;justify-content:space-between;align-items:center;border-bottom:${isPrint ? '0.6mm' : '2px'} solid #facc15;letter-spacing:0.3px;">
          <span>REGRAS DE USO DO EQUIPAMENTO</span>
          <span style="color:#facc15;font-size:${isPrint ? '6.6pt' : '9.5px'};">${year}</span>
        </div>
        <div style="flex:1;padding:${isPrint ? '2.4mm 3.2mm' : '10px 14px'};display:flex;flex-direction:column;justify-content:center;gap:${isPrint ? '1.8mm' : '7px'};font-size:${isPrint ? '5.4pt' : '7.9px'};line-height:1.28;color:#f1f5f9;">
          <div><strong style="color:#facc15;">• Uso pedagógico:</strong> utilizar o equipamento exclusivamente para atividades escolares orientadas pelo professor.</div>
          <div><strong style="color:#facc15;">• Cuidado e conservação:</strong> não remover etiquetas patrimoniais, não apoiar objetos pesados e manter as mãos limpas.</div>
          <div><strong style="color:#facc15;">• Devolução obrigatória:</strong> devolver o aparelho ao final da aula no estado em que recebeu.</div>
          <div><strong style="color:#facc15;">• Avaria ou extravio:</strong> comunicar imediatamente o professor, a Gestão ou o PROATI.</div>
        </div>
        ${footerHtml}
      </div>
    `;

    return { frontHtml, backHtml };
  }

  function resizeImageToDataUrl(file, callback) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        const maxW = 240;
        const maxH = 320;
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        callback(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () {
        alert('Não foi possível carregar esta imagem. Tente um arquivo JPG ou PNG.');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function ensurePhotoInputBound() {
    let input = document.getElementById('sigeGlobalStudentPhotoInput');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.id = 'sigeGlobalStudentPhotoInput';
      input.accept = 'image/*';
      input.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
      document.body.appendChild(input);
    }
    if (!input.dataset.cardsPhotoBound) {
      input.dataset.cardsPhotoBound = '1';
      input.addEventListener('change', function (ev) {
        const file = ev.target.files?.[0];
        if (!file || !pendingPhotoTarget) return;
        const { classId, studentId } = pendingPhotoTarget;
        resizeImageToDataUrl(file, async function (dataUrl) {
          const s = typeof getSchool === 'function' ? getSchool() : null;
          const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
          const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
          if (stu && s) {
            const key = getStudentPhotoKey(s, stu);
            if (window.SIGEPhotoStore) {
              await window.SIGEPhotoStore.set(key, dataUrl);
              stu.photoKey = key;
              delete stu.photo;
            } else {
              stu.photo = dataUrl;
            }
            if (typeof saveAppState === 'function') saveAppState();
            window.renderCardsView();
            if (typeof notify === 'function') notify(`Foto de ${stu.name} salva no IndexedDB!`, 'success');
          }
        });
        ev.target.value = '';
      });
    }
    return input;
  }

  function ensureBatchPhotoInputBound() {
    let input = document.getElementById('sigeBatchStudentPhotoInput');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.id = 'sigeBatchStudentPhotoInput';
      input.accept = 'image/*';
      input.multiple = true;
      input.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
      document.body.appendChild(input);
    }
    if (!input.dataset.cardsBatchBound) {
      input.dataset.cardsBatchBound = '1';
      input.addEventListener('change', function (ev) {
        const files = Array.from(ev.target.files || []);
        if (!files.length || !pendingBatchClassId) return;

        const s = typeof getSchool === 'function' ? getSchool() : null;
        const cls = (s?.classes || []).find(c => String(c.id) === String(pendingBatchClassId));
        if (!cls || !Array.isArray(cls.students)) return;

        const byRa = new Map();
        cls.students.forEach(st => {
          const norm = normalizeRaDigits(st.ra);
          if (norm) byRa.set(norm, st);
        });

        let matched = 0;
        let pending = 0;

        files.forEach(file => {
          const baseName = file.name.replace(/\.[^.]+$/, '');
          const normFile = normalizeRaDigits(baseName);
          const stu = byRa.get(normFile);
          if (!stu) return;

          pending++;
          resizeImageToDataUrl(file, async function (dataUrl) {
            const key = getStudentPhotoKey(s, stu);
            if (window.SIGEPhotoStore) {
              await window.SIGEPhotoStore.set(key, dataUrl);
              stu.photoKey = key;
              delete stu.photo;
            } else {
              stu.photo = dataUrl;
            }
            matched++;
            pending--;
            if (pending === 0) {
              if (typeof saveAppState === 'function') saveAppState();
              window.renderCardsView();
              const msg = `Importação em lote concluída: ${matched} foto(s) salva(s) no IndexedDB.`;
              if (typeof notify === 'function') notify(msg, 'success');
              else alert(msg);
            }
          });
        });

        if (pending === 0) {
          const msg = 'Nenhuma imagem correspondeu ao RA de um estudante desta turma.';
          if (typeof notify === 'function') notify(msg, 'warning');
          else alert(msg);
        }

        ev.target.value = '';
      });
    }
    return input;
  }

  window.triggerStudentCardPhotoUpload = function (classId, studentId) {
    pendingPhotoTarget = { classId, studentId };
    ensurePhotoInputBound().click();
  };

  window.triggerBatchCardPhotoUpload = function (classId) {
    pendingBatchClassId = classId || window._cardsSelectedClassId || '';
    if (!pendingBatchClassId) {
      alert('Selecione uma turma antes de importar fotos em lote.');
      return;
    }
    ensureBatchPhotoInputBound().click();
  };

  window.removeStudentCardPhoto = async function (classId, studentId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
    const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
    if (!stu || !s) return;
    if (window.SIGEPhotoStore) {
      await window.SIGEPhotoStore.remove(getStudentPhotoKey(s, stu));
    }
    delete stu.photoKey;
    delete stu.photo;
    if (typeof saveAppState === 'function') saveAppState();
    window.renderCardsView();
    if (typeof notify === 'function') notify('Foto removida da carteirinha.', 'info');
  };

  async function openPrintWindow(title, students, cls, s) {
    if (window.SIGEPhotoStore) {
      const keys = students.map(st => getStudentPhotoKey(s, st));
      await window.SIGEPhotoStore.preloadMany(keys);
    }

    const win = window.open('', '_blank', 'width=1024,height=780');
    if (!win) {
      alert('Permita pop-ups no navegador para gerar o PDF das carteirinhas.');
      return;
    }

    const pairsPerPage = 5;
    const pages = [];
    for (let i = 0; i < students.length; i += pairsPerPage) {
      const slice = students.slice(i, i + pairsPerPage);
      const gridItems = slice.map((st, localIdx) => {
        const pair = buildCardPairHtml(st, cls, s, true, i + localIdx + 1);
        return `${pair.frontHtml}${pair.backHtml}`;
      }).join('');
      pages.push(`<div class="a4-page">${gridItems}</div>`);
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>${safeEscape(title)}</title>
        <style>
          @page { size: A4 portrait; margin: 8mm; }
          * { box-sizing: border-box; }
          body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background: #e2e8f0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .toolbar { position: sticky; top: 0; z-index: 99; background: #06223b; color: #facc15; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center; }
          .a4-page { width: 210mm; margin: 10px auto; padding: 8mm; background: #ffffff; display: grid; grid-template-columns: 85.6mm 85.6mm; gap: 6mm; justify-content: center; align-content: start; page-break-after: always; }
          .a4-page:last-child { page-break-after: auto; }
          @media print {
            body { background: #ffffff; }
            .toolbar { display: none !important; }
            .a4-page { margin: 0; padding: 0; width: auto; }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <div>
            <strong>🪪 ${safeEscape(title)} (${students.length} aluno(s))</strong>
            <div style="font-size:12px;color:#e2e8f0;">Escala: 100% • Ative "Gráficos de segundo plano" ao salvar em PDF.</div>
          </div>
          <button onclick="window.print()" style="padding:8px 16px;background:#facc15;color:#06223b;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir / Salvar PDF</button>
        </div>
        ${pages.join('')}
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
    openPrintWindow(`Carteirinha CR-80 — ${stu.name}`, [stu], cls, s);
  };

  window.printStudentCards = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    const classes = getAvailableClasses(s);
    const activeSel = getActiveEl('cardsClassSelect');
    const classId = activeSel?.value || window._cardsSelectedClassId || classes[0]?.id || '';
    const cls = classes.find(c => String(c.id) === String(classId));
    const students = cls?.students || [];
    if (!cls || !students.length) {
      alert('Selecione uma turma com alunos matriculados para imprimir as carteirinhas.');
      return;
    }
    openPrintWindow(`Carteirinhas CR-80 — ${cls.name}`, students, cls, s);
  };

  window.renderCardsView = async function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const containers = getAllEls('cardsPreviewContainer');
    const selects = getAllEls('cardsClassSelect');
    if (!s || !containers.length) return;

    if (window.SIGEPhotoStore) {
      await window.SIGEPhotoStore.migrateLegacyPhotosFromSchool(s);
    }

    const classes = getAvailableClasses(s);
    const activeSel = getActiveEl('cardsClassSelect');
    let selectedId = activeSel?.value || window._cardsSelectedClassId || '';

    if ((!selectedId || !classes.some(c => String(c.id) === String(selectedId))) && classes.length > 0) {
      selectedId = classes[0].id;
    }
    window._cardsSelectedClassId = selectedId;

    const optionsHtml = !classes.length
      ? '<option value="">Nenhuma turma cadastrada</option>'
      : '<option value="">Selecione a turma...</option>' +
        classes.map(c => `<option value="${safeEscape(c.id)}">${safeEscape(c.name)} (${safeEscape(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('');

    selects.forEach(sel => {
      sel.innerHTML = optionsHtml;
      if (selectedId) sel.value = selectedId;
      if (!sel.dataset.cardsSyncBound) {
        sel.dataset.cardsSyncBound = '1';
        sel.addEventListener('change', (ev) => {
          window._cardsSelectedClassId = ev.target.value;
          getAllEls('cardsClassSelect').forEach(other => {
            if (other !== ev.target) other.value = ev.target.value;
          });
          window.renderCardsView();
        });
      }
    });

    if (!classes.length) {
      containers.forEach(c => {
        c.innerHTML = '<div class="card-box"><p class="muted-hint">Nenhuma turma cadastrada ainda.</p></div>';
      });
      return;
    }

    const cls = classes.find(c => String(c.id) === String(selectedId));
    const students = cls?.students || [];

    if (!cls || !students.length) {
      containers.forEach(c => {
        c.innerHTML = '<div class="card-box"><p class="muted-hint">Nenhum aluno matriculado nesta turma.</p></div>';
      });
      return;
    }

    if (window.SIGEPhotoStore) {
      const keys = students.map(st => getStudentPhotoKey(s, st));
      await window.SIGEPhotoStore.preloadMany(keys);
    }

    const batchBarHtml = `
      <div class="card-box" style="margin-bottom:14px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:#f8fafc;">
        <div style="font-size:12.5px;color:#334155;">
          <strong>${safeEscape(cls.name)}</strong> • ${students.length} estudante(s)
          <div style="font-size:11px;color:#64748b;">Fotos salvas no <strong>IndexedDB</strong> (sem limite de espaço). Para lote, nomeie com o RA (ex.: <code>1148168771.jpg</code>).</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm sige-card-batch-btn" data-class-id="${safeEscape(cls.id)}">📂 Importar Fotos em Lote (por RA)</button>
      </div>
    `;

    const cardsHtml = students.map((st, idx) => {
      const pair = buildCardPairHtml(st, cls, s, false, idx + 1);
      const hasPhoto = Boolean(getStudentPhotoDataUrl(s, st));
      return `
        <div style="margin-bottom:18px;display:flex;flex-direction:column;align-items:center;">
          <div style="display:flex;gap:18px;flex-wrap:wrap;justify-content:center;align-items:flex-start;">
            <div style="text-align:center;">
              <div style="font-size:11px;font-weight:900;color:#0f172a;letter-spacing:0.5px;">FRENTE</div>
              <div style="font-size:10px;color:#64748b;margin-bottom:6px;">Frente da Carteirinha</div>
              ${pair.frontHtml}
            </div>
            <div style="text-align:center;">
              <div style="font-size:11px;font-weight:900;color:#0f172a;letter-spacing:0.5px;">VERSO</div>
              <div style="font-size:10px;color:#64748b;margin-bottom:6px;">Verso da Carteirinha</div>
              ${pair.backHtml}
            </div>
          </div>
          ${hasPhoto ? `<div style="margin-top:6px;"><button type="button" class="btn btn-outline btn-sm sige-card-remove-photo-btn" data-class-id="${safeEscape(cls.id)}" data-student-id="${safeEscape(st.id)}" style="color:#dc2626;border-color:#fca5a5;">🗑️ Remover Foto</button></div>` : ''}
        </div>
      `;
    }).join('');

    containers.forEach(c => { c.innerHTML = batchBarHtml + cardsHtml; });
  };

  // Delegação global em fase de captura (nenhuma janela flutuante trava o clique)
  document.addEventListener('click', function (e) {
    const target = e.target;
    if (!target || !target.closest) return;

    const photoBtn = target.closest('.sige-card-photo-btn');
    if (photoBtn) {
      e.preventDefault();
      e.stopPropagation();
      window.triggerStudentCardPhotoUpload(
        photoBtn.getAttribute('data-class-id'),
        photoBtn.getAttribute('data-student-id')
      );
      return;
    }

    const printBtn = target.closest('.sige-card-print-btn');
    if (printBtn) {
      e.preventDefault();
      e.stopPropagation();
      window.printSingleStudentCard(
        printBtn.getAttribute('data-class-id'),
        printBtn.getAttribute('data-student-id')
      );
      return;
    }

    const batchBtn = target.closest('.sige-card-batch-btn');
    if (batchBtn) {
      e.preventDefault();
      e.stopPropagation();
      window.triggerBatchCardPhotoUpload(batchBtn.getAttribute('data-class-id'));
      return;
    }

    const removeBtn = target.closest('.sige-card-remove-photo-btn');
    if (removeBtn) {
      e.preventDefault();
      e.stopPropagation();
      window.removeStudentCardPhoto(
        removeBtn.getAttribute('data-class-id'),
        removeBtn.getAttribute('data-student-id')
      );
    }
  }, true);
})();