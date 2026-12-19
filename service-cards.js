// ==========================================================================
// service-cards.js — SIGE-Tech v69 (Carteirinhas Estudantis CR-80 Frente/Verso,
//                    Fotos Individual e em Lote por RA, Impressão Unitária e
//                    5 Pares por Folha A4)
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

  function safeEscape(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildCardPairHtml(student, cls, school, isPrint, indexNumber) {
    const schoolName = safeEscape((school?.name || 'UNIDADE ESCOLAR ESTADUAL').toUpperCase());
    const schoolCie = safeEscape(school?.cie || '-');
    const brasaoUrl = school?.branding?.brasaoUrl || school?.brasaoUrl || '';
    const year = 2026;

    const stName = safeEscape((student.name || 'ESTUDANTE').toUpperCase());
    const stRa = safeEscape(cleanRaOnly(student.ra) || '-');
    const stNumber = safeEscape(student.number || student.chamada || (indexNumber != null ? String(indexNumber) : '-'));
    const stEmailGoogle = safeEscape(student.emailGoogle || student.email || '-');
    const stEmailMicrosoft = safeEscape(student.emailMicrosoft || student.emailMs || '-');
    const clsName = safeEscape(cls?.name || 'Turma');
    const clsPeriod = safeEscape(cls?.period || 'Manhã');
    const qrSrc = buildQrUrl(student.ra);

    const photoImg = student.photo
      ? `<img src="${student.photo}" alt="Foto 3x4" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#e2e8f0;color:#475569;font-size:${isPrint ? '6pt' : '8.5px'};text-align:center;font-weight:800;line-height:1.15;"><span>FOTO</span><span>3×4</span></div>`;

    const alterPhotoBtn = isPrint
      ? ''
      : `<button type="button" onclick="triggerStudentCardPhotoUpload('${safeEscape(cls.id)}', '${safeEscape(student.id)}')" title="Alterar foto 3x4" style="position:absolute;bottom:0;left:0;right:0;border:none;background:rgba(6,34,59,0.82);color:#facc15;font-size:8px;font-weight:800;padding:2px 0;cursor:pointer;letter-spacing:0.2px;">Alterar</button>`;

    const brasaoHtml = brasaoUrl
      ? `<img src="${brasaoUrl}" alt="Brasão" style="width:${isPrint ? '7mm' : '26px'};height:${isPrint ? '7.5mm' : '28px'};object-fit:contain;flex-shrink:0;" />`
      : `<div style="width:${isPrint ? '6.5mm' : '24px'};height:${isPrint ? '6.5mm' : '24px'};border-radius:5px;background:#facc15;color:#06223b;font-weight:900;font-size:${isPrint ? '6.5pt' : '10px'};display:flex;align-items:center;justify-content:center;flex-shrink:0;">SP</div>`;

    const cardStyle = isPrint
      ? 'width:85.6mm;height:54mm;border:0.25mm solid #94a3b8;border-radius:2.8mm;overflow:hidden;background:linear-gradient(135deg,#041a2e 0%,#0b3558 55%,#06223b 100%);color:#ffffff;display:flex;flex-direction:column;box-sizing:border-box;page-break-inside:avoid;'
      : 'width:324px;height:204px;border:1px solid #0b3558;border-radius:10px;overflow:hidden;background:linear-gradient(135deg,#041a2e 0%,#0b3558 55%,#06223b 100%);color:#ffffff;display:flex;flex-direction:column;box-shadow:0 4px 12px rgba(4,26,46,0.25);box-sizing:border-box;';

    const footerHtml = `
      <div style="background:rgba(2,12,24,0.85);padding:${isPrint ? '1.1mm 2.8mm' : '4px 10px'};font-size:${isPrint ? '4.8pt' : '6.8px'};color:#e2e8f0;display:flex;justify-content:space-between;align-items:center;border-top:${isPrint ? '0.35mm' : '1.5px'} solid #facc15;letter-spacing:0.2px;font-weight:700;">
        <span>SECRETARIA DA EDUCAÇÃO | SÃO PAULO</span>
        <span style="color:#facc15;">SALA DO FUTURO</span>
        <span>SIGE-TECH</span>
      </div>
    `;

    const frontHtml = `
      <div style="${cardStyle}">
        <!-- Cabeçalho Frente -->
        <div style="padding:${isPrint ? '1.6mm 2.6mm' : '6px 10px'};display:flex;align-items:center;gap:${isPrint ? '2mm' : '8px'};border-bottom:${isPrint ? '0.6mm' : '2.5px'} solid #facc15;background:rgba(2,12,24,0.45);">
          ${brasaoHtml}
          <div style="min-width:0;flex:1;line-height:1.15;">
            <div style="font-size:${isPrint ? '5.4pt' : '7.5px'};color:#facc15;font-weight:800;letter-spacing:0.35px;">CARTEIRA DE IDENTIFICAÇÃO ESTUDANTIL • ${year}</div>
            <div style="font-size:${isPrint ? '6.8pt' : '9.5px'};font-weight:900;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${schoolName}</div>
            <div style="font-size:${isPrint ? '5.2pt' : '7.2px'};color:#cbd5e1;">CIE: ${schoolCie}</div>
          </div>
        </div>

        <!-- Corpo Frente -->
        <div style="flex:1;display:flex;gap:${isPrint ? '2mm' : '8px'};padding:${isPrint ? '2mm 2.6mm' : '8px 10px'};align-items:center;min-height:0;">
          <!-- Foto 3x4 à esquerda -->
          <div style="position:relative;width:${isPrint ? '17mm' : '62px'};height:${isPrint ? '22.5mm' : '82px'};border:${isPrint ? '0.4mm' : '1.5px'} solid #facc15;border-radius:${isPrint ? '1.2mm' : '5px'};overflow:hidden;flex-shrink:0;background:#e2e8f0;">
            ${photoImg}
            ${alterPhotoBtn}
          </div>

          <!-- Dados do Estudante -->
          <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:${isPrint ? '0.8mm' : '3px'};line-height:1.18;">
            <div>
              <div style="font-size:${isPrint ? '4.8pt' : '6.8px'};color:#facc15;font-weight:700;text-transform:uppercase;">Estudante</div>
              <div style="font-size:${isPrint ? '6.8pt' : '9.5px'};font-weight:900;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${stName}</div>
            </div>
            <div style="display:flex;gap:${isPrint ? '2mm' : '8px'};flex-wrap:nowrap;">
              <div>
                <div style="font-size:${isPrint ? '4.5pt' : '6.5px'};color:#94a3b8;font-weight:700;">TURMA</div>
                <div style="font-size:${isPrint ? '6pt' : '8.5px'};font-weight:800;color:#ffffff;">${clsName}</div>
              </div>
              <div>
                <div style="font-size:${isPrint ? '4.5pt' : '6.5px'};color:#94a3b8;font-weight:700;">PERÍODO</div>
                <div style="font-size:${isPrint ? '6pt' : '8.5px'};font-weight:700;color:#e2e8f0;">${clsPeriod}</div>
              </div>
              <div>
                <div style="font-size:${isPrint ? '4.5pt' : '6.5px'};color:#94a3b8;font-weight:700;">Nº</div>
                <div style="font-size:${isPrint ? '6pt' : '8.5px'};font-weight:800;color:#facc15;">${stNumber}</div>
              </div>
            </div>
            <div>
              <div style="font-size:${isPrint ? '4.5pt' : '6.5px'};color:#94a3b8;font-weight:700;">RA / SP</div>
              <div style="font-size:${isPrint ? '6.5pt' : '9px'};font-weight:900;font-family:monospace;color:#facc15;">${stRa}</div>
            </div>
            <div style="font-size:${isPrint ? '4.6pt' : '6.4px'};color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              <strong style="color:#facc15;">G:</strong> ${stEmailGoogle}
            </div>
            <div style="font-size:${isPrint ? '4.6pt' : '6.4px'};color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              <strong style="color:#38bdf8;">M:</strong> ${stEmailMicrosoft}
            </div>
          </div>

          <!-- QR Code à direita -->
          <div style="width:${isPrint ? '17.5mm' : '64px'};height:${isPrint ? '17.5mm' : '64px'};padding:${isPrint ? '0.8mm' : '3px'};border-radius:${isPrint ? '1.2mm' : '5px'};background:#ffffff;flex-shrink:0;display:flex;align-items:center;justify-content:center;">
            <img src="${qrSrc}" alt="QR ${stRa}" style="width:100%;height:100%;display:block;object-fit:contain;" />
          </div>
        </div>

        ${footerHtml}
      </div>
    `;

    const backHtml = `
      <div style="${cardStyle}">
        <!-- Cabeçalho Verso -->
        <div style="background:rgba(2,12,24,0.65);color:#facc15;padding:${isPrint ? '1.8mm 2.8mm' : '6px 10px'};font-size:${isPrint ? '6.2pt' : '8.5px'};font-weight:900;display:flex;justify-content:space-between;align-items:center;border-bottom:${isPrint ? '0.6mm' : '2.5px'} solid #facc15;letter-spacing:0.35px;">
          <span>REGRAS DE USO DO EQUIPAMENTO</span>
          <span style="background:#facc15;color:#06223b;padding:${isPrint ? '0.3mm 1.5mm' : '1px 6px'};border-radius:3px;font-size:${isPrint ? '5.6pt' : '7.5px'};">${year}</span>
        </div>

        <!-- Corpo Verso -->
        <div style="flex:1;padding:${isPrint ? '2.2mm 3mm' : '8px 12px'};display:flex;flex-direction:column;justify-content:center;gap:${isPrint ? '1.6mm' : '6px'};font-size:${isPrint ? '5.5pt' : '7.8px'};line-height:1.25;color:#e2e8f0;">
          <div>
            <strong style="color:#facc15;">1. Uso pedagógico:</strong> O equipamento destina-se exclusivamente às atividades escolares e educacionais orientadas pelo professor.
          </div>
          <div>
            <strong style="color:#facc15;">2. Cuidado e conservação:</strong> Mantenha o dispositivo limpo, longe de líquidos, quedas e não altere configurações ou etiquetas patrimoniais.
          </div>
          <div>
            <strong style="color:#facc15;">3. Devolução obrigatória:</strong> Ao término da aula ou atividade, o equipamento deve ser devolvido nas mesmas condições ao professor ou responsável.
          </div>
          <div>
            <strong style="color:#facc15;">4. Avaria ou extravio:</strong> Qualquer defeito, dano ou perda deve ser comunicado imediatamente à Equipe Gestora / PROATI.
          </div>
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
      input.style.display = 'none';
      document.body.appendChild(input);
    }
    if (!input.dataset.cardsPhotoBound) {
      input.dataset.cardsPhotoBound = '1';
      input.addEventListener('change', function (ev) {
        const file = ev.target.files?.[0];
        if (!file || !pendingPhotoTarget) return;
        const { classId, studentId } = pendingPhotoTarget;
        resizeImageToDataUrl(file, function (dataUrl) {
          const s = typeof getSchool === 'function' ? getSchool() : null;
          const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
          const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
          if (stu) {
            stu.photo = dataUrl;
            if (typeof saveAppState === 'function') saveAppState();
            window.renderCardsView();
            if (typeof notify === 'function') notify(`Foto de ${stu.name} atualizada!`, 'success');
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
      input.style.display = 'none';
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
          resizeImageToDataUrl(file, function (dataUrl) {
            stu.photo = dataUrl;
            matched++;
            pending--;
            if (pending === 0) {
              if (typeof saveAppState === 'function') saveAppState();
              window.renderCardsView();
              const msg = `Importação em lote concluída: ${matched} foto(s) vinculada(s) por RA.`;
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

  window.removeStudentCardPhoto = function (classId, studentId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
    const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
    if (!stu) return;
    stu.photo = '';
    if (typeof saveAppState === 'function') saveAppState();
    window.renderCardsView();
    if (typeof notify === 'function') notify('Foto removida da carteirinha.', 'info');
  };

  function openPrintWindow(title, students, cls, s) {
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
          body {
            margin: 0;
            padding: 0;
            font-family: Arial, Helvetica, sans-serif;
            background: #e2e8f0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .toolbar {
            position: sticky;
            top: 0;
            z-index: 99;
            background: #06223b;
            color: #facc15;
            padding: 12px 18px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .a4-page {
            width: 210mm;
            margin: 10px auto;
            padding: 8mm;
            background: #ffffff;
            display: grid;
            grid-template-columns: 85.6mm 85.6mm;
            gap: 6mm;
            justify-content: center;
            align-content: start;
            page-break-after: always;
          }
          .a4-page:last-child {
            page-break-after: auto;
          }
          @media print {
            body { background: #ffffff; }
            .toolbar { display: none !important; }
            .a4-page {
              margin: 0;
              padding: 0;
              width: auto;
              page-break-after: always;
            }
            .a4-page:last-child {
              page-break-after: auto;
            }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <div>
            <strong>🪪 ${safeEscape(title)} (${students.length} aluno(s))</strong>
            <div style="font-size:12px;color:#e2e8f0;">Escala: 100% • Margem: Padrão ou Mínima • Ative "Gráficos de segundo plano" ao salvar em PDF.</div>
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
    if (!cls || !stu) {
      alert('Estudante não encontrado.');
      return;
    }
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

  window.renderCardsView = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const containers = getAllEls('cardsPreviewContainer');
    const selects = getAllEls('cardsClassSelect');
    if (!s || !containers.length) return;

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
      const emptyMsg = '<div class="card-box"><p class="muted-hint">Nenhuma turma cadastrada ainda. Cadastre turmas e alunos no módulo <strong>Turmas &amp; Alunos</strong> para emitir carteirinhas.</p></div>';
      containers.forEach(c => { c.innerHTML = emptyMsg; });
      return;
    }

    const cls = classes.find(c => String(c.id) === String(selectedId));
    const students = cls?.students || [];

    if (!cls || !students.length) {
      const noStuMsg = '<div class="card-box"><p class="muted-hint">Nenhum aluno matriculado nesta turma. Adicione ou importe alunos em <strong>Turmas &amp; Alunos</strong>.</p></div>';
      containers.forEach(c => { c.innerHTML = noStuMsg; });
      return;
    }

    const batchBarHtml = `
      <div class="card-box" style="margin-bottom:14px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:#f8fafc;">
        <div style="font-size:13px;color:#334155;">
          <strong>${safeEscape(cls.name)}</strong> • ${students.length} estudante(s)
          <div style="font-size:11px;color:#64748b;">Dica: nomeie as imagens com o número do RA (ex.: <code>1148168771.jpg</code> ou <code>000114816877-1.png</code>).</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" onclick="triggerBatchCardPhotoUpload('${safeEscape(cls.id)}')">📂 Importar Fotos em Lote (por RA)</button>
      </div>
    `;

    const cardsHtml = students.map((st, idx) => {
      const pair = buildCardPairHtml(st, cls, s, false, idx + 1);
      return `
        <div class="card-box" style="margin-bottom:14px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div>
              <strong>${safeEscape(st.name)}</strong>
              <span class="muted-hint" style="margin-left:8px;">RA: <code>${safeEscape(cleanRaOnly(st.ra))}</code></span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="triggerStudentCardPhotoUpload('${safeEscape(cls.id)}', '${safeEscape(st.id)}')">📷 Foto</button>
              <button type="button" class="btn btn-sm" style="background:#16a34a;color:#ffffff;border:none;font-weight:700;" onclick="printSingleStudentCard('${safeEscape(cls.id)}', '${safeEscape(st.id)}')">🖨️ Unitário</button>
            </div>
          </div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
            ${pair.frontHtml}
            ${pair.backHtml}
          </div>
          ${st.photo ? `<div style="margin-top:8px;"><button type="button" class="btn btn-outline btn-sm" onclick="removeStudentCardPhoto('${safeEscape(cls.id)}', '${safeEscape(st.id)}')">🗑️ Remover Foto</button></div>` : ''}
        </div>
      `;
    }).join('');

    containers.forEach(c => { c.innerHTML = batchBarHtml + cardsHtml; });
  };
})();
