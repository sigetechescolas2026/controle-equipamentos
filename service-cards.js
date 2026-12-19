// ==========================================================================
// service-cards.js — SIGE-Tech v68 (Carteirinhas Estudantis CR80 Frente/Verso,
//                    Sincronização de Turmas em Janelas Flutuantes, Foto 3x4 & PDF)
// ==========================================================================

(function () {
  window._cardsSelectedClassId = '';
  let pendingPhotoTarget = null;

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

  function buildCardPairHtml(student, cls, school, isPrint) {
    const schoolName = escapeHtml((school?.name || 'UNIDADE ESCOLAR ESTADUAL').toUpperCase());
    const schoolCie = escapeHtml(school?.cie || '-');
    const schoolDe = escapeHtml(school?.de || 'Diretoria de Ensino');
    const brasaoUrl = school?.branding?.brasaoUrl || school?.brasaoUrl || '';
    const year = new Date().getFullYear();

    const stName = escapeHtml((student.name || 'ESTUDANTE').toUpperCase());
    const stRa = escapeHtml(cleanRaOnly(student.ra) || '-');
    const stEmail = escapeHtml(student.email || '-');
    const clsName = escapeHtml(cls?.name || 'Turma');
    const clsPeriod = escapeHtml(cls?.period || 'Manhã');
    const qrSrc = buildQrUrl(student.ra);

    const photoHtml = student.photo
      ? `<img src="${student.photo}" alt="Foto 3x4" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : `<div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#e2e8f0;color:#64748b;font-size:9px;text-align:center;font-weight:700;"><span>FOTO</span><span>3x4</span></div>`;

    const brasaoHtml = brasaoUrl
      ? `<img src="${brasaoUrl}" alt="Brasão" style="width:26px;height:28px;object-fit:contain;flex-shrink:0;" />`
      : `<div style="width:24px;height:24px;border-radius:6px;background:#facc15;color:#06223b;font-weight:900;font-size:11px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">SP</div>`;

    const cardStyle = isPrint
      ? 'width:85.6mm;height:54mm;border:0.3mm solid #94a3b8;border-radius:3mm;overflow:hidden;background:#ffffff;display:flex;flex-direction:column;box-sizing:border-box;page-break-inside:avoid;'
      : 'width:324px;height:204px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#ffffff;display:flex;flex-direction:column;box-shadow:0 3px 10px rgba(15,23,42,0.12);box-sizing:border-box;';

    const frontHtml = `
      <div style="${cardStyle}">
        <div style="background:#06223b;color:#ffffff;padding:6px 10px;display:flex;align-items:center;gap:8px;border-bottom:3px solid #facc15;">
          ${brasaoHtml}
          <div style="min-width:0;flex:1;line-height:1.15;">
            <div style="font-size:7.5px;color:#facc15;font-weight:800;letter-spacing:0.3px;">IDENTIFICAÇÃO ESTUDANTIL • ${year}</div>
            <div style="font-size:9.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${schoolName}</div>
            <div style="font-size:7.5px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">CIE: ${schoolCie} • D.E.: ${schoolDe}</div>
          </div>
        </div>
        <div style="flex:1;display:flex;gap:10px;padding:10px;align-items:center;">
          <div ${!isPrint ? `onclick="triggerStudentCardPhotoUpload('${escapeHtml(cls?.id || '')}', '${escapeHtml(student.id || '')}')" title="Clique para enviar ou alterar a foto 3x4"` : ''} style="width:66px;height:86px;border:1.5px solid #06223b;border-radius:6px;overflow:hidden;flex-shrink:0;background:#f8fafc;position:relative;${!isPrint ? 'cursor:pointer;' : ''}">
            ${photoHtml}
            ${!isPrint ? `<div style="position:absolute;bottom:0;left:0;right:0;background:rgba(6,34,59,0.78);color:#facc15;font-size:8px;font-weight:800;text-align:center;padding:2px 0;">${student.photo ? 'Alterar' : 'Foto'}</div>` : ''}
          </div>
          <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:4px;">
            <div>
              <div style="font-size:7.5px;color:#64748b;font-weight:700;text-transform:uppercase;">Estudante</div>
              <div style="font-size:11px;font-weight:900;color:#0f172a;line-height:1.18;word-break:break-word;">${stName}</div>
            </div>
            <div style="display:flex;gap:10px;">
              <div>
                <div style="font-size:7.5px;color:#64748b;font-weight:700;text-transform:uppercase;">Turma</div>
                <div style="font-size:10px;font-weight:800;color:#06223b;">${clsName}</div>
              </div>
              <div>
                <div style="font-size:7.5px;color:#64748b;font-weight:700;text-transform:uppercase;">Período</div>
                <div style="font-size:10px;font-weight:700;color:#334155;">${clsPeriod}</div>
              </div>
            </div>
            <div>
              <div style="font-size:7.5px;color:#64748b;font-weight:700;text-transform:uppercase;">Registro do Aluno (RA)</div>
              <div style="font-size:11px;font-weight:900;font-family:monospace;color:#06223b;">${stRa}</div>
            </div>
          </div>
        </div>
        <div style="background:#f1f5f9;padding:4px 10px;font-size:7.5px;color:#475569;display:flex;justify-content:space-between;border-top:1px solid #e2e8f0;">
          <span>SIGE-Tech • Uso Escolar</span>
          <span>Validade: Dez/${year}</span>
        </div>
      </div>
    `;

    const backHtml = `
      <div style="${cardStyle}">
        <div style="background:#06223b;color:#facc15;padding:5px 10px;font-size:8.5px;font-weight:800;text-align:center;letter-spacing:0.4px;">
          CONTROLE DE EQUIPAMENTOS &amp; ACESSO RÁPIDO (QR CODE)
        </div>
        <div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:5px;padding:8px 12px;background:#0a2e52;color:#ffffff;font-size:7.8px;line-height:1.3;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1.5px solid #facc15;padding-bottom:3px;margin-bottom:2px;">
            <strong style="color:#facc15;font-size:8.5px;letter-spacing:0.3px;">REGRAS DE USO DO EQUIPAMENTO</strong>
            <span style="color:#facc15;font-weight:800;">${year}</span>
          </div>
          <div><strong style="color:#facc15;">• Uso pedagógico:</strong> utilizar exclusivamente para atividades escolares orientadas pelo professor.</div>
          <div><strong style="color:#facc15;">• Cuidado e conservação:</strong> não remover etiquetas patrimoniais, não apoiar objetos pesados e manter as mãos limpas.</div>
          <div><strong style="color:#facc15;">• Devolução obrigatória:</strong> devolver o aparelho ao final da aula no estado em que recebeu.</div>
          <div><strong style="color:#facc15;">• Avaria ou extravio:</strong> comunicar imediatamente o professor, a Gestão ou o PROATI.</div>
        </div>
        <div style="background:#f8fafc;padding:4px 10px;font-size:7.5px;color:#64748b;text-align:center;border-top:1px solid #e2e8f0;">
          Em caso de perda, comunicar imediatamente a Secretaria / PROATI.
        </div>
      </div>
    `;

    return { frontHtml, backHtml };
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
            const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

            const s = typeof getSchool === 'function' ? getSchool() : null;
            const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
            const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
            if (stu) {
              stu.photo = dataUrl;
              if (typeof saveAppState === 'function') saveAppState();
              window.renderCardsView();
              if (typeof notify === 'function') notify(`Foto de ${stu.name} atualizada!`, 'success');
            }
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
        ev.target.value = '';
      });
    }
    return input;
  }

  window.triggerStudentCardPhotoUpload = function (classId, studentId) {
    pendingPhotoTarget = { classId, studentId };
    const input = ensurePhotoInputBound();
    input.click();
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
        classes.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('');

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

    const cardsHtml = students.map(st => {
      const pair = buildCardPairHtml(st, cls, s, false);
      return `
        <div class="card-box" style="margin-bottom:14px;padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div>
              <strong>${escapeHtml(st.name)}</strong>
              <span class="muted-hint" style="margin-left:8px;">RA: <code>${escapeHtml(cleanRaOnly(st.ra))}</code></span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="triggerStudentCardPhotoUpload('${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')">📷 ${st.photo ? 'Trocar Foto 3x4' : 'Adicionar Foto 3x4'}</button>
              ${st.photo ? `<button type="button" class="btn btn-outline btn-sm" onclick="removeStudentCardPhoto('${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')">🗑️ Remover Foto</button>` : ''}
              <button type="button" class="btn btn-primary btn-sm" onclick="printSingleStudentCard('${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')">🖨️ Unitário</button>
            </div>
          </div>
          <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
            ${pair.frontHtml}
            ${pair.backHtml}
          </div>
        </div>
      `;
    }).join('');

    containers.forEach(c => { c.innerHTML = cardsHtml; });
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

    const win = window.open('', '_blank', 'width=1024,height=780');
    if (!win) {
      alert('Permita pop-ups no navegador para gerar o PDF das carteirinhas.');
      return;
    }

    const pairsHtml = students.map(st => {
      const pair = buildCardPairHtml(st, cls, s, true);
      return `
        <div class="cr80-pair">
          ${pair.frontHtml}
          ${pair.backHtml}
        </div>
      `;
    }).join('');

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Carteirinhas CR80 — ${escapeHtml(cls.name)}</title>
        <style>
          @page { size: A4 portrait; margin: 10mm; }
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
          .sheet {
            width: 210mm;
            margin: 12px auto;
            padding: 8mm;
            background: #ffffff;
            display: flex;
            flex-direction: column;
            gap: 6mm;
            align-items: center;
          }
          .cr80-pair {
            display: flex;
            gap: 6mm;
            page-break-inside: avoid;
          }
          @media print {
            body { background: #ffffff; }
            .toolbar { display: none !important; }
            .sheet { margin: 0; padding: 0; width: auto; }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <div>
            <strong>🪪 Carteirinhas CR80 — ${escapeHtml(cls.name)} (${students.length} aluno(s))</strong>
            <div style="font-size:12px;color:#e2e8f0;">Use Escala 100% e ative "Gráficos de segundo plano" ao salvar em PDF.</div>
          </div>
          <button onclick="window.print()" style="padding:8px 16px;background:#facc15;color:#06223b;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir / Salvar PDF</button>
        </div>
        <div class="sheet">
          ${pairsHtml}
        </div>
      </body>
      </html>
    `);
    win.document.close();
  };

  window.printSingleStudentCard = function (classId, studentId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    const classes = getAvailableClasses(s);
    const cls = classes.find(c => String(c.id) === String(classId));
    const st = (cls?.students || []).find(item => String(item.id) === String(studentId));
    if (!cls || !st) {
      alert('Aluno não encontrado para impressão individual.');
      return;
    }

    const win = window.open('', '_blank', 'width=960,height=640');
    if (!win) {
      alert('Permita pop-ups no navegador para imprimir a carteirinha.');
      return;
    }

    const pair = buildCardPairHtml(st, cls, s, true);
    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Carteirinha CR80 — ${escapeHtml(st.name)}</title>
        <style>
          @page { size: A4 portrait; margin: 10mm; }
          * { box-sizing: border-box; }
          body { margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background: #e2e8f0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .toolbar { position: sticky; top: 0; z-index: 99; background: #06223b; color: #facc15; padding: 12px 18px; display: flex; justify-content: space-between; align-items: center; }
          .sheet { width: 210mm; margin: 12px auto; padding: 12mm; background: #ffffff; display: flex; justify-content: center; gap: 6mm; }
          @media print { body { background: #ffffff; } .toolbar { display: none !important; } .sheet { margin: 0; padding: 0; width: auto; } }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <div>
            <strong>🪪 Carteirinha Individual — ${escapeHtml(st.name)}</strong>
            <div style="font-size:12px;color:#e2e8f0;">Use Escala 100% e ative "Gráficos de segundo plano" ao salvar em PDF.</div>
          </div>
          <button onclick="window.print()" style="padding:8px 16px;background:#facc15;color:#06223b;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir / Salvar PDF</button>
        </div>
        <div class="sheet">${pair.frontHtml}${pair.backHtml}</div>
      </body>
      </html>
    `);
    win.document.close();
  };
})();
