// ==========================================================================
// MÓDULO DE CARTEIRINHAS ESTUDANTIS • LAYOUT EXATO + PADRÃO CR-80 (85,6x54mm)
// ==========================================================================

(function injectStudentCardStyles() {
  const existing = document.getElementById('sige-student-card-styles');
  if (existing) existing.remove();

  const style = document.createElement('style');
  style.id = 'sige-student-card-styles';
  style.textContent = `
    .cards-pair-list {
      display: flex !important;
      flex-direction: column !important;
      gap: 26px !important;
      margin-top: 18px !important;
      width: 100% !important;
    }
    .card-sheet-row {
      display: flex !important;
      flex-wrap: wrap !important;
      gap: 24px !important;
      align-items: flex-start !important;
      justify-content: flex-start !important;
    }
    .card-side-column {
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      gap: 8px !important;
    }
    .card-side-caption {
      text-align: center !important;
      line-height: 1.2 !important;
    }
    .card-side-caption-title {
      font-size: 13px !important;
      font-weight: 800 !important;
      color: #06223b !important;
      letter-spacing: 0.4px !important;
      text-transform: uppercase !important;
    }
    .card-side-caption-sub {
      font-size: 11px !important;
      font-weight: 500 !important;
      color: #475569 !important;
    }

    /* Cartão padrão CR-80 Horizontal: 85,6mm x 54mm (proporção 1.585:1) */
    .student-id-card {
      width: 416px !important;
      height: 262px !important;
      box-sizing: border-box !important;
      background: linear-gradient(160deg, #0b3d6b 0%, #10508a 52%, #1562a6 100%) !important;
      color: #ffffff !important;
      border: 1.5px solid #051d33 !important;
      border-radius: 12px !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      box-shadow: 0 6px 16px rgba(6, 33, 56, 0.22) !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .student-id-header {
      background: #06223b !important;
      padding: 8px 12px !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      gap: 8px !important;
      border-bottom: 2px solid #facc15 !important;
      flex-shrink: 0 !important;
    }
    .student-header-left {
      display: flex !important;
      align-items: center !important;
      gap: 9px !important;
      min-width: 0 !important;
      flex: 1 !important;
    }
    .student-school-crest {
      width: 36px !important;
      height: 36px !important;
      object-fit: contain !important;
      border-radius: 5px !important;
      background: rgba(255, 255, 255, 0.06) !important;
      padding: 1px !important;
      flex-shrink: 0 !important;
    }
    .student-id-school {
      color: #facc15 !important;
      font-weight: 800 !important;
      font-size: 12px !important;
      letter-spacing: 0.2px !important;
      text-transform: uppercase !important;
      line-height: 1.15 !important;
    }
    .student-id-sub {
      color: #e2e8f0 !important;
      font-size: 9.2px !important;
      margin-top: 2px !important;
      font-weight: 500 !important;
    }
    .student-id-actions {
      display: flex !important;
      align-items: center !important;
      gap: 4px !important;
      flex-shrink: 0 !important;
    }
    .btn-card-photo {
      background: #334155 !important;
      color: #ffffff !important;
      border: 1px solid #64748b !important;
      border-radius: 5px !important;
      padding: 3px 6px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
    }
    .btn-card-del-photo {
      background: #6b2128 !important;
      color: #fecaca !important;
      border: 1px solid #ef4444 !important;
      border-radius: 5px !important;
      padding: 3px 6px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
    }
    .btn-card-print {
      background: #16a34a !important;
      color: #ffffff !important;
      border: 1px solid #15803d !important;
      border-radius: 5px !important;
      padding: 3px 7px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
    }

    .student-id-body {
      padding: 10px 12px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 11px !important;
      flex: 1 !important;
      min-height: 0 !important;
    }
    .student-photo-box {
      width: 78px !important;
      height: 102px !important;
      border-radius: 7px !important;
      background: #06223b !important;
      border: 1.5px solid #7dd3fc !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      justify-content: center !important;
      color: #bae6fd !important;
      font-size: 10px !important;
      text-align: center !important;
      cursor: pointer !important;
      position: relative !important;
      flex-shrink: 0 !important;
    }
    .student-photo-box img {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
      display: block !important;
    }
    .student-photo-cam-badge {
      position: absolute !important;
      top: 4px !important;
      right: 4px !important;
      width: 18px !important;
      height: 18px !important;
      border-radius: 50% !important;
      background: rgba(6, 34, 59, 0.85) !important;
      border: 1px solid rgba(255, 255, 255, 0.5) !important;
      color: #ffffff !important;
      font-size: 9px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      pointer-events: none !important;
    }
    .student-photo-overlay-bar {
      position: absolute !important;
      bottom: 0 !important;
      left: 0 !important;
      right: 0 !important;
      background: rgba(6, 34, 59, 0.9) !important;
      border-top: 1px solid rgba(147, 197, 253, 0.35) !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      gap: 3px !important;
      padding: 2px 2px !important;
    }
    .student-photo-overlay-bar button {
      background: transparent !important;
      border: none !important;
      padding: 0 2px !important;
      font-size: 8.5px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      color: #f8fafc !important;
      white-space: nowrap !important;
    }
    .student-photo-overlay-bar button.del-link {
      color: #fca5a5 !important;
    }

    .student-info-col {
      flex: 1 !important;
      min-width: 0 !important;
    }
    .student-name-title {
      color: #ffffff !important;
      font-weight: 800 !important;
      font-size: 13px !important;
      line-height: 1.2 !important;
      text-transform: uppercase !important;
      margin-bottom: 6px !important;
      word-break: break-word !important;
    }
    .student-meta-line {
      color: #f1f5f9 !important;
      font-size: 11.5px !important;
      line-height: 1.42 !important;
    }
    .student-meta-line strong {
      color: #fde047 !important;
      font-weight: 700 !important;
    }

    .student-qr-box {
      background: #ffffff !important;
      padding: 6px !important;
      border-radius: 7px !important;
      border: 1.5px solid #bae6fd !important;
      width: 86px !important;
      height: 86px !important;
      flex-shrink: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    .student-qr-box img, .student-qr-box canvas {
      width: 74px !important;
      height: 74px !important;
      display: block !important;
    }

    .student-rules-body {
      padding: 10px 14px !important;
      flex: 1 !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: center !important;
      min-height: 0 !important;
    }
    .student-rules-list {
      margin: 0 !important;
      padding-left: 15px !important;
      color: #f8fafc !important;
      font-size: 10.5px !important;
      line-height: 1.38 !important;
    }
    .student-rules-list li {
      margin-bottom: 4px !important;
    }
    .student-rules-list strong {
      color: #fde047 !important;
    }

    .student-id-footer {
      background: #06223b !important;
      border-top: 1px solid rgba(255, 255, 255, 0.2) !important;
      padding: 4px 11px !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      gap: 6px !important;
      height: 30px !important;
      box-sizing: border-box !important;
      flex-shrink: 0 !important;
    }
    .footer-brand-group {
      display: flex !important;
      align-items: center !important;
      gap: 5px !important;
    }

    /* DIMENSÕES EXATAS NA IMPRESSÃO: PADRÃO CR-80 (85,6mm x 54mm) */
    @media print {
      @page {
        size: A4 portrait;
        margin: 8mm;
      }
      body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      .no-print-card-btn,
      .card-side-caption {
        display: none !important;
      }
      .cards-pair-list {
        gap: 4mm !important;
        margin-top: 0 !important;
      }
      .card-sheet-row {
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: nowrap !important;
        gap: 3mm !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        margin-bottom: 3mm !important;
      }
      .student-id-card {
        width: 85.6mm !important;
        height: 54mm !important;
        min-width: 85.6mm !important;
        max-width: 85.6mm !important;
        min-height: 54mm !important;
        max-height: 54mm !important;
        border-radius: 3.18mm !important;
        box-shadow: none !important;
        border: 0.3mm solid #062138 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .student-id-header {
        padding: 1.6mm 2.5mm !important;
        border-bottom-width: 0.4mm !important;
      }
      .student-school-crest {
        width: 6.5mm !important;
        height: 6.5mm !important;
      }
      .student-id-school {
        font-size: 7.5pt !important;
      }
      .student-id-sub {
        font-size: 5.8pt !important;
        margin-top: 0.3mm !important;
      }
      .student-id-body {
        padding: 1.8mm 2.5mm !important;
        gap: 2.2mm !important;
      }
      .student-photo-box {
        width: 16mm !important;
        height: 21mm !important;
        border-radius: 1.5mm !important;
        border-width: 0.3mm !important;
        font-size: 6pt !important;
      }
      .student-name-title {
        font-size: 8pt !important;
        margin-bottom: 1mm !important;
      }
      .student-meta-line {
        font-size: 7pt !important;
        line-height: 1.3 !important;
      }
      .student-qr-box {
        width: 18.5mm !important;
        height: 18.5mm !important;
        padding: 1mm !important;
        border-radius: 1.5mm !important;
        border-width: 0.3mm !important;
      }
      .student-qr-box img, .student-qr-box canvas {
        width: 16mm !important;
        height: 16mm !important;
      }
      .student-rules-body {
        padding: 1.5mm 3mm !important;
      }
      .student-rules-list {
        padding-left: 3.5mm !important;
        font-size: 6.2pt !important;
        line-height: 1.28 !important;
      }
      .student-rules-list li {
        margin-bottom: 0.8mm !important;
      }
      .student-id-footer {
        height: 6.5mm !important;
        padding: 0.8mm 2.5mm !important;
      }
    }
  `;
  document.head.appendChild(style);
})();

// Logos institucionais em SVG embutido (SEDUC-SP + Sala do Futuro + SIGE-TECH)
function getInstitutionalFooterLogosHtml() {
  const sedSpLogo = `
    <div class="footer-brand-group" title="Secretaria da Educação - Governo do Estado de São Paulo">
      <div style="text-align:right;line-height:1.05;color:#ffffff;font-size:6.5px;font-weight:700;letter-spacing:0.1px;">
        SECRETARIA<br/>DA EDUCAÇÃO
      </div>
      <svg width="22" height="16" viewBox="0 0 32 22" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
        <path d="M1 2 H16 L20 11 L16 20 H1 Z" fill="#ffffff"/>
        <path d="M18 2 H31 V20 H18 L22 11 Z" fill="#dc2626"/>
      </svg>
      <div style="line-height:1.02;color:#ffffff;">
        <div style="font-size:8px;font-weight:900;letter-spacing:0.2px;">SÃO PAULO</div>
        <div style="font-size:5.3px;color:#e2e8f0;font-weight:700;letter-spacing:0.15px;">GOVERNO DO ESTADO</div>
      </div>
    </div>
  `;

  const salaFuturoLogo = `
    <div class="footer-brand-group">
      <div style="display:flex;align-items:center;gap:3px;" title="Sala do Futuro">
        <svg width="17" height="15" viewBox="0 0 24 22" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
          <circle cx="7" cy="4" r="2.2" fill="#f97316"/>
          <path d="M3 9 L7 7 L11 9 M7 7 V14 L4 20 M7 14 L10 20" stroke="#f97316" stroke-width="2.1" fill="none" stroke-linecap="round"/>
          <circle cx="17" cy="4" r="2.2" fill="#ef4444"/>
          <path d="M13 9 L17 7 L21 9 M17 7 V14 L14 20 M17 14 L20 20" stroke="#ef4444" stroke-width="2.1" fill="none" stroke-linecap="round"/>
        </svg>
        <div style="line-height:1.02;color:#ffffff;font-size:7px;font-weight:800;">
          SALA DO<br/>FUTURO
        </div>
      </div>
      <span style="color:rgba(255,255,255,0.35);font-size:10px;">|</span>
      <span style="color:#ffffff;font-size:7.5px;font-weight:700;letter-spacing:0.3px;">SIGE-TECH</span>
    </div>
  `;

  return `${sedSpLogo}${salaFuturoLogo}`;
}

function buildStudentQrHtml(payloadText) {
  const encoded = encodeURIComponent(payloadText);
  return `<img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encoded}" alt="QR Code" crossorigin="anonymous" />`;
}

function getActiveCardsScope() {
  const floatingWindows = Array.from(document.querySelectorAll('.floating-window, .modal-window, [id*="float"], [class*="float"]'))
    .filter(el => el.offsetParent !== null && (el.querySelector('#view-cards, #view-carteirinhas, #cardsClassSelect') || /carteirinhas/i.test(el.textContent || '')));

  if (floatingWindows.length) {
    return floatingWindows[floatingWindows.length - 1];
  }

  return document.getElementById('view-cards') ||
    document.getElementById('view-carteirinhas') ||
    document.querySelector('.view-section.active') ||
    document;
}

function resolveCardsViewElements() {
  const scope = getActiveCardsScope();

  const selects = Array.from(scope.querySelectorAll('select'));
  const classSel = selects.find(s => s.offsetParent !== null) ||
    scope.querySelector('#cardsClassSelect') ||
    document.getElementById('cardsClassSelect');

  let container = Array.from(scope.querySelectorAll('#cardsPreviewContainer, #cardsGrid, #cardsListContainer, #sigeCardsDynamicContainer'))
    .find(el => el.offsetParent !== null);

  if (!container && classSel) {
    const headerRow = classSel.closest('.card, .panel, .box, .toolbar, div') || scope;
    const targetParent = (headerRow.parentElement && headerRow.parentElement !== scope && headerRow.children.length <= 3)
      ? headerRow.parentElement
      : headerRow;

    container = document.createElement('div');
    container.id = 'sigeCardsDynamicContainer';
    targetParent.appendChild(container);
  }

  const printBtn = Array.from(scope.querySelectorAll('button, a'))
    .find(b => b.offsetParent !== null && /imprimir/i.test(b.textContent || ''));

  if (printBtn && !printBtn.dataset.cardPrintBound) {
    printBtn.dataset.cardPrintBound = '1';
    printBtn.onclick = function (e) {
      e.preventDefault();
      window.printStudentCards();
    };
  }

  return { scope, classSel, container };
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
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);

        const s = typeof getSchool === 'function' ? getSchool() : null;
        const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
        const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
        if (st) {
          st.photoUrl = compressedDataUrl;
          if (typeof saveAppState === 'function') saveAppState();
          window.renderCardsView();
          if (typeof showToast === 'function') showToast(`Foto de ${st.name} atualizada!`, 'success');
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };
  input.click();
};

window.removeStudentCardPhoto = function (classId, studentId) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
  if (!st || !st.photoUrl) return;

  if (!confirm(`Remover a foto da carteirinha de ${st.name}?`)) return;

  delete st.photoUrl;
  if (typeof saveAppState === 'function') saveAppState();
  window.renderCardsView();
  if (typeof showToast === 'function') showToast(`Foto de ${st.name} removida.`, 'warning');
};

window.printStudentCards = function (singleStudentId = '') {
  const { container } = resolveCardsViewElements();
  if (!container) {
    window.print();
    return;
  }

  let htmlToPrint = '';
  if (singleStudentId) {
    const targetRow = container.querySelector('#card-row-' + singleStudentId) || document.getElementById('card-row-' + singleStudentId);
    if (!targetRow) return;
    htmlToPrint = targetRow.outerHTML;
  } else {
    htmlToPrint = container.innerHTML;
  }

  const styleHtml = document.getElementById('sige-student-card-styles')?.outerHTML || '';
  const win = window.open('', '_blank', 'width=950,height=780');
  if (!win) {
    window.print();
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8" />
      <title>Impressão de Carteirinhas CR-80 (85,6mm x 54mm) • SIGE-Tech</title>
      ${styleHtml}
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; margin: 8mm; background: #fff; }
        .no-print-card-btn, .card-side-caption { display: none !important; }
        .card-sheet-row { display: flex !important; flex-direction: row !important; gap: 3mm !important; margin-bottom: 3mm !important; page-break-inside: avoid !important; }
        .student-id-card {
          width: 85.6mm !important;
          height: 54mm !important;
          min-width: 85.6mm !important;
          max-width: 85.6mm !important;
          min-height: 54mm !important;
          max-height: 54mm !important;
        }
      </style>
    </head>
    <body>
      <div class="cards-pair-list">${htmlToPrint}</div>
      <script>
        window.onload = function () {
          setTimeout(function () { window.print(); window.close(); }, 450);
        };
      <\/script>
    </body>
    </html>
  `);
  win.document.close();
};

window.renderCardsView = function () {
  const s = typeof getSchool === 'function' ? getSchool() : (window.appState?.schools?.[0] || null);
  if (!s) return;
  if (!Array.isArray(s.classes)) s.classes = [];

  const { classSel, container } = resolveCardsViewElements();

  if (classSel) {
    const prev = classSel.value;
    classSel.innerHTML = s.classes.length
      ? s.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('')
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
  const schoolName = escapeHtml(s.name || 'UNIDADE ESCOLAR');
  const cie = escapeHtml(s.cie || '-');
  const classLabel = escapeHtml(`${cls.name}${cls.period ? ' - ' + cls.period : ''}`);
  const footerLogos = getInstitutionalFooterLogosHtml();

  // Exibe automaticamente o brasão da escola apenas se tiver sido cadastrado na escola
  const schoolLogoSrc = s.logoUrl || s.crestUrl || s.brasaoUrl || s.logo || s.brasao || s.logoDataUrl || '';
  const schoolCrestHtml = schoolLogoSrc
    ? `<img src="${schoolLogoSrc}" alt="Brasão da Escola" class="student-school-crest" />`
    : '';

  container.innerHTML = `
    <div class="cards-pair-list">
      ${cls.students.map((st, idx) => {
        const callNum = st.callNum || (idx + 1);
        const stName = escapeHtml(st.name || 'ALUNO');
        const stRa = escapeHtml(st.ra || '-');
        const qrData = JSON.stringify({ schoolId: s.id, classId: cls.id, studentId: st.id, ra: st.ra, name: st.name });
        const hasPhoto = Boolean(st.photoUrl);

        const photoContentHtml = hasPhoto
          ? `<img src="${st.photoUrl}" alt="Foto de ${stName}" />`
          : `<span>📷<br/>Sem Foto</span>`;

        return `
          <div class="card-sheet-row" id="card-row-${st.id}">
            <!-- COLUNA FRENTE -->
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
                    <div class="student-meta-line"><strong>Turma:</strong> ${classLabel} &nbsp;•&nbsp;</div>
                    <div class="student-meta-line"><strong>Nº:</strong> ${callNum}</div>
                    <div class="student-meta-line"><strong>RA:</strong> ${stRa} / SP</div>
                  </div>

                  <div class="student-qr-box">
                    ${buildStudentQrHtml(qrData)}
                  </div>
                </div>

                <div class="student-id-footer">
                  ${footerLogos}
                </div>
              </div>
            </div>

            <!-- COLUNA VERSO -->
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

                <div class="student-id-footer">
                  ${footerLogos}
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
};
