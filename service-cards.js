// ==========================================================================
// MÓDULO DE CARTEIRINHAS ESTUDANTIS • MODELO OFICIAL + CR-80 (85,6mm x 54mm)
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
    .student-id-card {
      width: 428px !important;
      height: 270px !important;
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
      width: 38px !important;
      height: 38px !important;
      object-fit: contain !important;
      flex-shrink: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    .student-id-school {
      color: #facc15 !important;
      font-weight: 800 !important;
      font-size: 12.5px !important;
      letter-spacing: 0.2px !important;
      text-transform: uppercase !important;
      line-height: 1.15 !important;
    }
    .student-id-sub {
      color: #e2e8f0 !important;
      font-size: 9.5px !important;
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
      padding: 3px 7px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
    }
    .btn-card-del-photo {
      background: #6b2128 !important;
      color: #fecaca !important;
      border: 1px solid #ef4444 !important;
      border-radius: 5px !important;
      padding: 3px 7px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
    }
    .btn-card-print {
      background: #16a34a !important;
      color: #ffffff !important;
      border: 1px solid #15803d !important;
      border-radius: 5px !important;
      padding: 3px 8px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
    }

    .student-id-body {
      padding: 10px 13px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 12px !important;
      flex: 1 !important;
      min-height: 0 !important;
    }
    .student-photo-box {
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
    .student-photo-box img {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
      display: block !important;
    }
    .student-photo-cam-badge {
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
    .student-photo-overlay-bar {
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
      font-size: 13.5px !important;
      line-height: 1.2 !important;
      text-transform: uppercase !important;
      margin-bottom: 6px !important;
      word-break: break-word !important;
    }
    .student-meta-line {
      color: #f1f5f9 !important;
      font-size: 12px !important;
      line-height: 1.4 !important;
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
      width: 90px !important;
      height: 90px !important;
      flex-shrink: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    .student-qr-box img, .student-qr-box canvas {
      width: 78px !important;
      height: 78px !important;
      display: block !important;
    }

    .student-rules-body {
      padding: 10px 15px !important;
      flex: 1 !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: center !important;
      min-height: 0 !important;
    }
    .student-rules-list {
      margin: 0 !important;
      padding-left: 16px !important;
      color: #f8fafc !important;
      font-size: 11px !important;
      line-height: 1.4 !important;
    }
    .student-rules-list li {
      margin-bottom: 4.5px !important;
    }
    .student-rules-list strong {
      color: #fde047 !important;
    }

    .student-id-footer {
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
    .footer-brand-group {
      display: flex !important;
      align-items: center !important;
      gap: 6px !important;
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
        width: 7mm !important;
        height: 7mm !important;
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

// Brasão oficial SP vetorial padrão (caso a escola não tenha enviado um brasão próprio)
function getDefaultSpCrestSvg() {
  return `
    <div class="student-school-crest" title="Governo do Estado de São Paulo">
      <svg width="36" height="36" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
        <!-- Estrela dourada no topo -->
        <polygon points="32,2 34.5,9 42,9 36,13.5 38,20.5 32,16 26,20.5 28,13.5 22,9 29.5,9" fill="#facc15"/>
        <!-- Ramos verdes laterais -->
        <path d="M16,22 C9,30 9,44 18,52" stroke="#22c55e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M48,22 C55,30 55,44 46,52" stroke="#22c55e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <!-- Escudo vermelho central -->
        <path d="M20,20 H44 V36 C44,45 32,51 32,51 C32,51 20,45 20,36 Z" fill="#dc2626" stroke="#ffffff" stroke-width="1.8"/>
        <line x1="32" y1="20" x2="32" y2="50" stroke="#ffffff" stroke-width="1.2" opacity="0.65"/>
        <text x="26" y="37" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="11" text-anchor="middle">S</text>
        <text x="38" y="37" fill="#ffffff" font-family="sans-serif" font-weight="900" font-size="11" text-anchor="middle">P</text>
        <!-- Faixa vermelha inferior -->
        <path d="M13,51 Q32,58 51,51 L49,56 Q32,62 15,56 Z" fill="#dc2626" stroke="#facc15" stroke-width="0.8"/>
      </svg>
    </div>
  `;
}

// Marca oficial da Secretaria da Educação / Governo do Estado de São Paulo + Sala do Futuro + SIGE-TECH
function getInstitutionalFooterLogosHtml() {
  const sedSpLogo = `
    <div class="footer-brand-group" title="Secretaria da Educação - Governo do Estado de São Paulo">
      <div style="text-align:right;line-height:1.05;color:#ffffff;font-size:6.8px;font-weight:700;letter-spacing:0.15px;">
        SECRETARIA<br/>DA EDUCAÇÃO
      </div>
      <!-- Marca oficial SP Governo do Estado (seta branca à esquerda + bloco vermelho à direita) -->
      <svg width="26" height="17" viewBox="0 0 36 22" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
        <path d="M1 3 H15 L21 11 L15 19 H1 L6 11 Z" fill="#ffffff"/>
        <path d="M18 3 H35 V19 H18 L24 11 Z" fill="#dc2626"/>
      </svg>
      <div style="line-height:1.02;color:#ffffff;">
        <div style="font-size:8.5px;font-weight:900;letter-spacing:0.25px;">SÃO PAULO</div>
        <div style="font-size:5.5px;color:#e2e8f0;font-weight:700;letter-spacing:0.15px;">GOVERNO DO ESTADO</div>
      </div>
    </div>
  `;

  const salaFuturoLogo = `
    <div class="footer-brand-group">
      <div style="display:flex;align-items:center;gap:4px;" title="Sala do Futuro">
        <svg width="18" height="16" viewBox="0 0 24 22" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0;">
          <circle cx="7" cy="4" r="2.2" fill="#f97316"/>
          <path d="M3 9 L7 7 L11 9 M7 7 V14 L4 20 M7 14 L10 20" stroke="#f97316" stroke-width="2.1" fill="none" stroke-linecap="round"/>
          <circle cx="17" cy="4" r="2.2" fill="#ef4444"/>
          <path d="M13 9 L17 7 L21 9 M17 7 V14 L14 20 M17 14 L20 20" stroke="#ef4444" stroke-width="2.1" fill="none" stroke-linecap="round"/>
        </svg>
        <div style="line-height:1.02;color:#ffffff;font-size:7.2px;font-weight:800;">
          SALA DO<br/>FUTURO
        </div>
      </div>
      <span style="color:rgba(255,255,255,0.35);font-size:11px;">|</span>
      <span style="color:#ffffff;font-size:7.8px;font-weight:700;letter-spacing:0.3px;">SIGE-TECH</span>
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

  // Usa o brasão próprio da escola se cadastrado; caso contrário, exibe o Brasão oficial SP
  const schoolLogoSrc = s.logoUrl || s.crestUrl || s.brasaoUrl || s.logo || s.brasao || s.logoDataUrl || '';
  const schoolCrestHtml = schoolLogoSrc
    ? `<img src="${schoolLogoSrc}" alt="Brasão da Escola" class="student-school-crest" />`
    : getDefaultSpCrestSvg();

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

// ==========================================================================
// CORREÇÃO GLOBAL PARA JANELAS FLUTUANTES (EVITA COLISÃO DE IDs CLONADOS)
// ==========================================================================

(function enableFloatingWindowIdResolution() {
  if (window.__sigeFloatingIdHooked) return;
  window.__sigeFloatingIdHooked = true;

  const origGetElementById = Document.prototype.getElementById;

  function getTopActiveFloatingWindow() {
    const candidates = Array.from(document.querySelectorAll('div, section, dialog')).filter(el => {
      if (el.offsetParent === null) return false;
      const cls = String(el.className || '');
      const id = String(el.id || '');
      const isFloat = /float|window|modal-win/i.test(cls + ' ' + id);
      if (!isFloat) return false;
      return el.querySelector('[id]') !== null && /Janela Ativa/i.test(el.textContent || '');
    });

    if (!candidates.length) return null;

    candidates.sort((a, b) => {
      const zA = parseInt(window.getComputedStyle(a).zIndex, 10) || 0;
      const zB = parseInt(window.getComputedStyle(b).zIndex, 10) || 0;
      if (zB !== zA) return zB - zA;
      return a.querySelectorAll('*').length - b.querySelectorAll('*').length;
    });

    return candidates[0];
  }

  Document.prototype.getElementById = function (id) {
    if (!id) return null;
    const activeWin = getTopActiveFloatingWindow();
    if (activeWin) {
      const safeId = String(id).replace(/([^\w-])/g, '\\$1');
      const inside = activeWin.querySelector('#' + safeId);
      if (inside) return inside;
    }
    return origGetElementById.call(this, id);
  };

  document.addEventListener('click', (e) => {
    const btn = e.target?.closest('button, a, .shortcut-card, .menu-item, li, div[onclick]');
    if (!btn) return;
    const label = (btn.textContent || '').toLowerCase();

    setTimeout(() => {
      if (label.includes('turma') || label.includes('aluno')) {
        if (typeof window.renderClassesView === 'function') window.renderClassesView();
      } else if (label.includes('carteirinha')) {
        if (typeof window.renderCardsView === 'function') window.renderCardsView();
      } else if (label.includes('invent')) {
        if (typeof window.renderInventoryView === 'function') window.renderInventoryView();
      } else if (typeof window.refreshAllTablesAndViews === 'function') {
        window.refreshAllTablesAndViews();
      }
    }, 100);
  });
})();

// ==========================================================================
// BLINDAGEM DE PERSISTÊNCIA E SINCRONIZAÇÃO DO PAINEL PRINCIPAL (SIGE-Tech v53)
// ==========================================================================

(function setupStateProtectionAndDashboardSync() {
  if (window.__sigePersistenceHooked) return;
  window.__sigePersistenceHooked = true;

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
    } catch (e) {
      console.warn('Erro ao salvar estado no localStorage:', e);
    }
  };

  window.syncHomeDashboardCards = function () {
    const s = typeof getSchool === 'function' ? getSchool() : (window.appState?.schools?.[0] || null);
    const equips = Array.isArray(s?.equipments) ? s.equipments : [];
    const classes = Array.isArray(s?.classes) ? s.classes : [];
    const totalStudents = classes.reduce((sum, c) => sum + (Array.isArray(c.students) ? c.students.length : 0), 0);

    if (window.appState) {
      window.appState.equipments = equips;
      window.appState.classes = classes;
    }

    const norm = (st) => String(st || 'disponivel').toLowerCase().trim();
    const totalInv = equips.length;
    const inUse = equips.filter(e => ['em_uso', 'posse'].includes(norm(e.status))).length;
    const available = equips.filter(e => ['disponivel', 'funcionando', 'ok', ''].includes(norm(e.status))).length;
    const maint = equips.filter(e => ['manutencao', 'extraviado', 'baixado'].includes(norm(e.status))).length;

    const setByIds = (ids, val) => {
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(val);
      });
    };

    setByIds(['kpiTotalEquipments', 'dashTotalEquipments', 'homeTotalEquipments', 'statTotalEquipments'], totalInv);
    setByIds(['kpiAvailableEquipments', 'dashAvailableEquipments', 'homeAvailableEquipments', 'statAvailableEquipments'], available);
    setByIds(['kpiInUseEquipments', 'dashInUseEquipments', 'homeInUseEquipments', 'statInUseEquipments'], inUse);
    setByIds(['kpiMaintenanceEquipments', 'dashMaintenanceEquipments', 'homeMaintenanceEquipments'], maint);
    setByIds(['kpiTotalStudents', 'dashTotalStudents', 'homeTotalStudents', 'statTotalStudents'], totalStudents);
    setByIds(['kpiTotalClasses', 'dashTotalClasses', 'homeTotalClasses', 'statTotalClasses'], classes.length);

    const homeView = document.getElementById('view-home') || document.getElementById('view-dashboard') || document;

    homeView.querySelectorAll('.kpi-card, .stat-card, .card, div').forEach(box => {
      if (box.children.length > 4) return;
      const labelText = (box.textContent || '').toLowerCase();
      const numNode = box.querySelector('h1, h2, h3, .kpi-number, .kpi-value, strong, span');
      if (!numNode) return;

      const cleanNum = numNode.textContent.trim();
      if (!/^\d+$/.test(cleanNum)) return;

      if (labelText.includes('total no invent')) {
        numNode.textContent = String(totalInv);
      } else if (labelText.includes('em uso nas salas')) {
        numNode.textContent = String(inUse);
      } else if (labelText.includes('dispon') && labelText.includes('agora')) {
        numNode.textContent = String(available);
      } else if (labelText.includes('manuten') && labelText.includes('baixa')) {
        numNode.textContent = String(maint);
      } else if (labelText.includes('alunos matriculados')) {
        numNode.textContent = String(totalStudents);
      }
    });

    const totalCardLabel = Array.from(homeView.querySelectorAll('*')).find(
      el => el.children.length === 0 && /total no invent[aá]rio/i.test(el.textContent || '')
    );
    if (totalCardLabel) {
      const kpiCard = totalCardLabel.closest('.kpi-card, .stat-card, .card, div[class]');
      const kpiGrid = kpiCard?.parentElement;
      if (kpiGrid && !document.getElementById('kpiCardStudentsSummary')) {
        const studentCard = kpiCard.cloneNode(true);
        studentCard.id = 'kpiCardStudentsSummary';
        const numEl = studentCard.querySelector('h1, h2, h3, .kpi-number, .kpi-value, strong, span');
        const lblEl = Array.from(studentCard.querySelectorAll('*')).find(
          el => el.children.length === 0 && /total no invent[aá]rio/i.test(el.textContent || '')
        );
        if (numEl) {
          numEl.textContent = String(totalStudents);
          numEl.style.color = '#2563eb';
        }
        if (lblEl) {
          lblEl.textContent = `Alunos Matriculados (${classes.length} turma${classes.length === 1 ? '' : 's'})`;
        }
        kpiGrid.appendChild(studentCard);
      } else if (document.getElementById('kpiCardStudentsSummary')) {
        const sc = document.getElementById('kpiCardStudentsSummary');
        const numEl = sc.querySelector('h1, h2, h3, .kpi-number, .kpi-value, strong, span');
        const lblEl = Array.from(sc.querySelectorAll('*')).find(
          el => el.children.length === 0 && /alunos matriculados/i.test(el.textContent || '')
        );
        if (numEl) numEl.textContent = String(totalStudents);
        if (lblEl) lblEl.textContent = `Alunos Matriculados (${classes.length} turma${classes.length === 1 ? '' : 's'})`;
      }
    }

    homeView.querySelectorAll('div, button, a').forEach(tile => {
      if (tile.children.length > 5) return;
      const titleEl = Array.from(tile.querySelectorAll('strong, h3, h4, div, span')).find(
        el => el.children.length === 0 && el.textContent.trim() === 'Turmas & Alunos'
      );
      if (titleEl && titleEl.nextElementSibling) {
        titleEl.nextElementSibling.textContent = `${classes.length} turma(s) • ${totalStudents} aluno(s)`;
      }
      const invTitleEl = Array.from(tile.querySelectorAll('strong, h3, h4, div, span')).find(
        el => el.children.length === 0 && el.textContent.trim() === 'Inventário Geral'
      );
      if (invTitleEl && invTitleEl.nextElementSibling) {
        invTitleEl.nextElementSibling.textContent = `${totalInv} equip. • ${available} disponíveis`;
      }
    });
  };

  const prevRefresh = window.refreshAllTablesAndViews;
  window.refreshAllTablesAndViews = function () {
    if (typeof prevRefresh === 'function') prevRefresh.apply(this, arguments);
    window.syncHomeDashboardCards();
  };

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
      if (typeof populateSchoolSwitcher === 'function') populateSchoolSwitcher();
      window.syncHomeDashboardCards();
    }, 150);
  });
})();
