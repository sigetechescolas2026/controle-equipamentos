// ==========================================================================
// MÓDULO DE CARTEIRINHAS ESTUDANTIS (FRENTE E VERSO • FUNDO AZUL ALTO CONTRASTE)
// ==========================================================================

(function injectStudentCardStyles() {
  if (document.getElementById('sige-student-card-styles')) return;
  const style = document.createElement('style');
  style.id = 'sige-student-card-styles';
  style.textContent = `
    .cards-pair-list {
      display: flex !important;
      flex-direction: column !important;
      gap: 22px !important;
      margin-top: 18px !important;
      width: 100% !important;
    }
    .card-sheet-row {
      display: grid !important;
      grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)) !important;
      gap: 18px !important;
      align-items: stretch !important;
    }
    .student-id-card {
      background: linear-gradient(155deg, #0a3861 0%, #0f4c81 55%, #145e9e 100%) !important;
      color: #ffffff !important;
      border: 2px solid #062138 !important;
      border-radius: 12px !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      box-shadow: 0 4px 14px rgba(6, 33, 56, 0.25) !important;
      min-height: 235px !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .student-id-header {
      background: #06223b !important;
      padding: 10px 14px !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      gap: 10px !important;
      border-bottom: 2px solid #facc15 !important;
    }
    .student-header-left {
      display: flex !important;
      align-items: center !important;
      gap: 10px !important;
      min-width: 0 !important;
      flex: 1 !important;
    }
    .student-school-crest {
      width: 38px !important;
      height: 38px !important;
      object-fit: contain !important;
      border-radius: 6px !important;
      background: rgba(255, 255, 255, 0.08) !important;
      padding: 2px !important;
      flex-shrink: 0 !important;
    }
    .student-id-school {
      color: #facc15 !important;
      font-weight: 800 !important;
      font-size: 13px !important;
      letter-spacing: 0.3px !important;
      text-transform: uppercase !important;
      line-height: 1.2 !important;
    }
    .student-id-sub {
      color: #e2e8f0 !important;
      font-size: 10.5px !important;
      margin-top: 2px !important;
      font-weight: 500 !important;
    }
    .student-id-actions {
      display: flex !important;
      align-items: center !important;
      gap: 5px !important;
      flex-shrink: 0 !important;
    }
    .btn-card-photo {
      background: #1e293b !important;
      color: #ffffff !important;
      border: 1px solid #64748b !important;
      border-radius: 6px !important;
      padding: 4px 8px !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      white-space: nowrap !important;
    }
    .btn-card-photo:hover { background: #334155 !important; }
    .btn-card-del-photo {
      background: #7f1d1d !important;
      color: #fecaca !important;
      border: 1px solid #ef4444 !important;
      border-radius: 6px !important;
      padding: 4px 8px !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      white-space: nowrap !important;
    }
    .btn-card-del-photo:hover { background: #991b1b !important; color: #ffffff !important; }
    .btn-card-print {
      background: #16a34a !important;
      color: #ffffff !important;
      border: 1px solid #15803d !important;
      border-radius: 6px !important;
      padding: 4px 8px !important;
      font-size: 11px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      white-space: nowrap !important;
    }
    .btn-card-print:hover { background: #15803d !important; }

    .student-id-body {
      padding: 12px 14px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 12px !important;
      flex: 1 !important;
    }
    .student-photo-wrapper {
      display: flex !important;
      flex-direction: column !important;
      align-items: center !important;
      gap: 4px !important;
      flex-shrink: 0 !important;
    }
    .student-photo-box {
      width: 76px !important;
      height: 92px !important;
      border-radius: 8px !important;
      background: #06223b !important;
      border: 2px solid #93c5fd !important;
      overflow: hidden !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      color: #bae6fd !important;
      font-size: 11px !important;
      text-align: center !important;
      cursor: pointer !important;
      position: relative !important;
    }
    .student-photo-box img {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
    }
    .student-photo-mini-bar {
      display: flex !important;
      align-items: center !important;
      gap: 4px !important;
      background: #06223b !important;
      border: 1px solid #3b82f6 !important;
      border-radius: 5px !important;
      padding: 2px 5px !important;
      font-size: 10px !important;
    }
    .student-photo-mini-bar button {
      background: transparent !important;
      border: none !important;
      padding: 0 2px !important;
      font-size: 10px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      color: #e2e8f0 !important;
    }
    .student-photo-mini-bar button.del-link {
      color: #fca5a5 !important;
    }
    .student-photo-mini-bar button:hover {
      text-decoration: underline !important;
    }

    .student-info-col {
      flex: 1 !important;
      min-width: 0 !important;
    }
    .student-name-title {
      color: #ffffff !important;
      font-weight: 800 !important;
      font-size: 14px !important;
      line-height: 1.25 !important;
      text-transform: uppercase !important;
      margin-bottom: 6px !important;
      word-break: break-word !important;
    }
    .student-meta-line {
      color: #f1f5f9 !important;
      font-size: 12.5px !important;
      line-height: 1.45 !important;
    }
    .student-meta-line strong {
      color: #fde047 !important;
      font-weight: 700 !important;
    }
    .student-qr-box {
      background: #ffffff !important;
      padding: 6px !important;
      border-radius: 8px !important;
      border: 2px solid #bae6fd !important;
      width: 88px !important;
      height: 88px !important;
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
      padding: 12px 16px !important;
      flex: 1 !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: center !important;
    }
    .student-rules-list {
      margin: 0 !important;
      padding-left: 16px !important;
      color: #f8fafc !important;
      font-size: 11.5px !important;
      line-height: 1.45 !important;
    }
    .student-rules-list li {
      margin-bottom: 5px !important;
    }
    .student-rules-list strong {
      color: #fde047 !important;
    }

    .student-id-footer {
      background: #06223b !important;
      border-top: 1px solid rgba(255, 255, 255, 0.22) !important;
      padding: 6px 12px !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      gap: 8px !important;
      min-height: 32px !important;
    }
    .footer-brand-group {
      display: flex !important;
      align-items: center !important;
      gap: 6px !important;
    }

    @media print {
      .no-print-card-btn { display: none !important; }
      .card-sheet-row {
        grid-template-columns: 1fr 1fr !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
        margin-bottom: 12px !important;
      }
      .student-id-card {
        box-shadow: none !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
  `;
  document.head.appendChild(style);
})();

// Logos institucionais em SVG embutido (funcionam offline e na impressão)
function getInstitutionalFooterLogosHtml() {
  const sedSpSvg = `
    <div class="footer-brand-group" title="Secretaria da Educação - Governo do Estado de São Paulo">
      <div style="text-align:right;line-height:1.05;color:#ffffff;font-size:8px;font-weight:700;">
        SECRETARIA<br/>DA EDUCAÇÃO
      </div>
      <svg width="22" height="18" viewBox="0 0 28 22" xmlns="http://www.w3.org/2000/svg">
        <path d="M2 3 H15 L19 11 L15 19 H2 Z" fill="#ffffff"/>
        <path d="M17 3 H26 V19 H17 L21 11 Z" fill="#dc2626"/>
      </svg>
      <div style="line-height:1.05;color:#ffffff;">
        <div style="font-size:9.5px;font-weight:800;letter-spacing:0.2px;">SÃO PAULO</div>
        <div style="font-size:6.5px;color:#cbd5e1;font-weight:600;">GOVERNO DO ESTADO</div>
      </div>
    </div>
  `;

  const salaFuturoSvg = `
    <div class="footer-brand-group">
      <div style="display:flex;align-items:center;gap:4px;" title="Sala do Futuro">
        <svg width="20" height="18" viewBox="0 0 24 22" xmlns="http://www.w3.org/2000/svg">
          <circle cx="7" cy="4" r="2.2" fill="#f97316"/>
          <path d="M3 9 L7 7 L11 9 M7 7 V14 L4 20 M7 14 L10 20" stroke="#f97316" stroke-width="2" fill="none" stroke-linecap="round"/>
          <circle cx="17" cy="4" r="2.2" fill="#ef4444"/>
          <path d="M13 9 L17 7 L21 9 M17 7 V14 L14 20 M17 14 L20 20" stroke="#ef4444" stroke-width="2" fill="none" stroke-linecap="round"/>
        </svg>
        <div style="line-height:1.05;color:#ffffff;font-size:8.5px;font-weight:800;">
          SALA DO<br/>FUTURO
        </div>
      </div>
      <span style="color:rgba(255,255,255,0.3);font-size:12px;">|</span>
      <span style="color:#e2e8f0;font-size:9px;font-weight:700;letter-spacing:0.3px;">SIGE-TECH</span>
    </div>
  `;

  return `${sedSpSvg}${salaFuturoSvg}`;
}

function buildStudentQrHtml(payloadText) {
  const encoded = encodeURIComponent(payloadText);
  return `<img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encoded}" alt="QR Code" crossorigin="anonymous" />`;
}

// Localiza ou cria automaticamente o contentor das carteirinhas
function resolveCardsViewElements() {
  const viewSec = document.getElementById('view-cards') ||
    document.getElementById('view-carteirinhas') ||
    document.querySelector('.view-section.active');

  const classSel = document.getElementById('cardsClassSelect') ||
    (viewSec ? viewSec.querySelector('select') : null);

  let container = document.getElementById('cardsPreviewContainer') ||
    document.getElementById('cardsGrid') ||
    document.getElementById('cardsListContainer') ||
    document.getElementById('sigeCardsDynamicContainer');

  if (!container && viewSec) {
    const hostCard = classSel ? (classSel.closest('.card, .panel, .box, div[style], section') || viewSec) : viewSec;
    const targetParent = (hostCard.parentElement && hostCard.parentElement !== viewSec && hostCard.children.length <= 3)
      ? hostCard.parentElement
      : hostCard;

    container = document.createElement('div');
    container.id = 'sigeCardsDynamicContainer';
    targetParent.appendChild(container);
  }

  if (viewSec) {
    const btns = Array.from(viewSec.querySelectorAll('button, a'));
    const printAllBtn = btns.find(b => /imprimir/i.test(b.textContent || ''));
    if (printAllBtn && !printAllBtn.dataset.cardPrintBound) {
      printAllBtn.dataset.cardPrintBound = '1';
      printAllBtn.onclick = function (e) {
        e.preventDefault();
        window.printStudentCards();
      };
    }
  }

  return { viewSec, classSel, container };
}

// Inserir ou alterar foto do aluno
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

        const s = getSchool();
        const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
        const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
        if (st) {
          st.photoUrl = compressedDataUrl;
          if (typeof saveAppState === 'function') saveAppState();
          renderCardsView();
          if (typeof notify === 'function') notify(`Foto de ${st.name} atualizada!`, 'success');
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };
  input.click();
};

// Excluir foto do aluno
window.removeStudentCardPhoto = function (classId, studentId) {
  const s = getSchool();
  const cls = (s?.classes || []).find(c => String(c.id) === String(classId));
  const st = (cls?.students || []).find(x => String(x.id) === String(studentId));
  if (!st || !st.photoUrl) return;

  if (!confirm(`Remover a foto da carteirinha de ${st.name}?`)) return;

  delete st.photoUrl;
  if (typeof saveAppState === 'function') saveAppState();
  renderCardsView();
  if (typeof notify === 'function') notify(`Foto de ${st.name} removida.`, 'warning');
};

// Impressão unitária ou de toda a turma
window.printStudentCards = function (singleStudentId = '') {
  const { container } = resolveCardsViewElements();
  if (!container) {
    window.print();
    return;
  }

  let htmlToPrint = '';
  if (singleStudentId) {
    const targetRow = document.getElementById('card-row-' + singleStudentId);
    if (!targetRow) return;
    htmlToPrint = targetRow.outerHTML;
  } else {
    htmlToPrint = container.innerHTML;
  }

  const styleHtml = document.getElementById('sige-student-card-styles')?.outerHTML || '';
  const win = window.open('', '_blank', 'width=1050,height=780');
  if (!win) {
    window.print();
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8" />
      <title>Impressão de Carteirinhas • SIGE-Tech</title>
      ${styleHtml}
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; margin: 14px; background: #fff; }
        .no-print-card-btn { display: none !important; }
        .card-sheet-row { grid-template-columns: 1fr 1fr !important; margin-bottom: 14px; page-break-inside: avoid; }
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

// Renderização principal das Carteirinhas
window.renderCardsView = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.classes)) s.classes = [];

  const { classSel, container } = resolveCardsViewElements();

  if (classSel) {
    const prev = classSel.value;
    classSel.innerHTML = s.classes.length
      ? s.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')})</option>`).join('')
      : '<option value="">Nenhuma turma cadastrada</option>';

    if (prev && s.classes.some(c => String(c.id) === String(prev))) {
      classSel.value = prev;
    }
    if (!classSel.dataset.cardChangeBound) {
      classSel.dataset.cardChangeBound = '1';
      classSel.addEventListener('change', () => renderCardsView());
    }
  }

  if (!container) return;

  const selectedClassId = classSel?.value || s.classes[0]?.id || '';
  const cls = s.classes.find(c => String(c.id) === String(selectedClassId));

  if (!cls || !(cls.students || []).length) {
    container.innerHTML = '<p class="muted-hint" style="padding:16px;">Selecione uma turma com alunos matriculados para gerar as carteirinhas (Frente e Verso).</p>';
    return;
  }

  const year = new Date().getFullYear();
  const schoolName = escapeHtml(s.name || 'UNIDADE ESCOLAR');
  const cie = escapeHtml(s.cie || '-');
  const classLabel = escapeHtml(`${cls.name}${cls.period ? ' - ' + cls.period : ''}`);
  const footerLogos = getInstitutionalFooterLogosHtml();

  // Detecta automaticamente se a escola possui brasão/logo cadastrado
  const schoolLogoSrc = s.logoUrl || s.crestUrl || s.brasaoUrl || s.logo || s.brasao || '';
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

        const photoHtml = hasPhoto
          ? `<img src="${st.photoUrl}" alt="Foto de ${stName}" />`
          : `<span>📷<br/>Sem Foto</span>`;

        return `
          <div class="card-sheet-row" id="card-row-${st.id}">
            <!-- FRENTE DA CARTEIRINHA -->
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
                <div class="student-photo-wrapper">
                  <div class="student-photo-box" title="Clique para inserir ou alterar a foto" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">
                    ${photoHtml}
                  </div>
                  <div class="student-photo-mini-bar no-print-card-btn">
                    <button type="button" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">📷 Alterar</button>
                    ${hasPhoto ? `<span style="color:#64748b;">|</span><button type="button" class="del-link" onclick="removeStudentCardPhoto('${cls.id}', '${st.id}')">✕ Excluir</button>` : ''}
                  </div>
                </div>

                <div class="student-info-col">
                  <div class="student-name-title">${stName}</div>
                  <div class="student-meta-line"><strong>Turma:</strong> ${classLabel} &nbsp;•&nbsp; <strong>Nº:</strong> ${callNum}</div>
                  <div class="student-meta-line"><strong>RA:</strong> ${stRa}</div>
                </div>

                <div class="student-qr-box">
                  ${buildStudentQrHtml(qrData)}
                </div>
              </div>

              <div class="student-id-footer">
                ${footerLogos}
              </div>
            </div>

            <!-- VERSO DA CARTEIRINHA (REGRAS DE USO) -->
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
        `;
      }).join('')}
    </div>
  `;
};
// Sincroniza automaticamente os KPIs do Painel/Início com a escola ativa
window.syncDashboardCounters = function () {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s) return;

  const equips = Array.isArray(s.equipments) ? s.equipments : [];
  const classes = Array.isArray(s.classes) ? s.classes : [];
  const totalStudents = classes.reduce((acc, c) => acc + (Array.isArray(c.students) ? c.students.length : 0), 0);
  const availableEquips = equips.filter(e => !e.status || ['disponivel', 'funcionando', 'ok'].includes(String(e.status).toLowerCase())).length;
  const inUseEquips = equips.filter(e => ['em_uso', 'posse'].includes(String(e.status).toLowerCase())).length;
  const maintEquips = equips.filter(e => ['manutencao', 'extraviado'].includes(String(e.status).toLowerCase())).length;

  // Espelha na raiz do appState caso algum módulo legado leia diretamente de lá
  window.appState.equipments = equips;
  window.appState.classes = classes;

  // Atualiza por IDs comuns de KPIs
  const setByIds = (ids, val) => {
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    });
  };

  setByIds(['kpiTotalEquipments', 'dashTotalEquipments', 'homeTotalEquipments', 'statTotalEquipments'], equips.length);
  setByIds(['kpiAvailableEquipments', 'dashAvailableEquipments', 'homeAvailableEquipments', 'statAvailableEquipments'], availableEquips);
  setByIds(['kpiInUseEquipments', 'dashInUseEquipments', 'homeInUseEquipments', 'statInUseEquipments'], inUseEquips);
  setByIds(['kpiMaintenanceEquipments', 'dashMaintenanceEquipments', 'homeMaintenanceEquipments'], maintEquips);
  setByIds(['kpiTotalStudents', 'dashTotalStudents', 'homeTotalStudents', 'statTotalStudents'], totalStudents);
  setByIds(['kpiTotalClasses', 'dashTotalClasses', 'homeTotalClasses', 'statTotalClasses'], classes.length);

  // Fallback inteligente: varre cards de KPI cujo título mencione Equipamentos, Alunos ou Turmas e esteja marcando 0
  document.querySelectorAll('.kpi-card, .stat-card, .card').forEach(card => {
    const txt = (card.textContent || '').toLowerCase();
    const numEl = card.querySelector('h2, h3, .kpi-value, .stat-value, strong[style*="font-size"]');
    if (!numEl || numEl.textContent.trim() !== '0') return;

    if (txt.includes('dispon') && txt.includes('equip')) numEl.textContent = String(availableEquips);
    else if (txt.includes('total') && txt.includes('equip')) numEl.textContent = String(equips.length);
    else if (txt.includes('equipamento') && !txt.includes('uso') && !txt.includes('manut')) numEl.textContent = String(equips.length);
    else if (txt.includes('aluno')) numEl.textContent = String(totalStudents);
    else if (txt.includes('turma')) numEl.textContent = String(classes.length);
  });
};

// Encadeia automaticamente no refreshAllTablesAndViews existente
const _origRefresh = window.refreshAllTablesAndViews;
window.refreshAllTablesAndViews = function () {
  if (typeof _origRefresh === 'function') _origRefresh();
  window.syncDashboardCounters();
};
// ==========================================================================
// BLINDAGEM DE PERSISTÊNCIA E SINCRONIZAÇÃO DO PAINEL PRINCIPAL (SIGE-Tech v53)
// ==========================================================================

(function setupStateProtectionAndDashboardSync() {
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

    // Prioriza o estado que possui mais escolas, alunos, equipamentos ou senha já alterada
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

  // 1. Recupera imediatamente os dados salvos se window.appState iniciou vazio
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

  // 2. Intercepta saveAppState para gravar sempre na chave principal e no espelho seguro
  const originalSaveAppState = window.saveAppState;
  window.saveAppState = function () {
    if (typeof originalSaveAppState === 'function') {
      try { originalSaveAppState.apply(this, arguments); } catch (e) {}
    }
    try {
      if (window.appState && typeof window.appState === 'object') {
        const serialized = JSON.stringify(window.appState);
        localStorage.setItem(SAFE_STORAGE_KEY, serialized);
        // Só atualiza o espelho se houver escola cadastrada ou senha personalizada (evita sobrescrever com vazio)
        if ((window.appState.schools?.length || 0) > 0 || window.appState.superAdmin?.passwordHash !== 'admin123') {
          localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
        }
      }
    } catch (e) {
      console.warn('Erro ao salvar estado no localStorage:', e);
    }
  };

  // 3. Sincroniza os KPIs do Painel de Acesso Rápido (Equipamentos + Turmas & Alunos)
  window.syncHomeDashboardCards = function () {
    const s = typeof getSchool === 'function' ? getSchool() : (window.appState?.schools?.[0] || null);
    const equips = Array.isArray(s?.equipments) ? s.equipments : [];
    const classes = Array.isArray(s?.classes) ? s.classes : [];
    const totalStudents = classes.reduce((sum, c) => sum + (Array.isArray(c.students) ? c.students.length : 0), 0);

    const norm = (st) => String(st || 'disponivel').toLowerCase().trim();
    const totalInv = equips.length;
    const inUse = equips.filter(e => ['em_uso', 'posse'].includes(norm(e.status))).length;
    const available = equips.filter(e => ['disponivel', 'funcionando', 'ok', ''].includes(norm(e.status))).length;
    const maint = equips.filter(e => ['manutencao', 'extraviado', 'baixado'].includes(norm(e.status))).length;

    const homeView = document.getElementById('view-home') || document.getElementById('view-dashboard') || document;

    // Atualiza os cards existentes pelo texto do rótulo
    homeView.querySelectorAll('.kpi-card, .stat-card, .card, div').forEach(box => {
      if (box.children.length > 4) return;
      const labelText = (box.textContent || '').toLowerCase();
      const numNode = box.querySelector('h1, h2, h3, .kpi-number, .kpi-value, strong, span');
      if (!numNode) return;

      // Garante que estamos mexendo apenas no elemento numérico principal do card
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

    // Adiciona o 5º card de KPI ("Turmas & Alunos") na barra superior do Painel se ainda não existir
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

    // Atualiza também os subtítulos dos atalhos "Inventário Geral" e "Turmas & Alunos"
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

  // Encadeia na atualização global de views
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
// ==========================================================================
// MÓDULO DE CARTEIRINHAS (COMPATÍVEL COM JANELAS FLUTUANTES E TELA NORMAL)
// ==========================================================================

function getActiveCardsScope() {
  // 1. Verifica se existe uma janela flutuante visível contendo a seção de carteirinhas
  const floatingWindows = Array.from(document.querySelectorAll('.floating-window, .modal-window, [id*="float"], [class*="float"]'))
    .filter(el => el.offsetParent !== null && (el.querySelector('#view-cards, #view-carteirinhas, #cardsClassSelect') || /carteirinhas/i.test(el.textContent || '')));

  if (floatingWindows.length) {
    // Pega a janela flutuante mais recente/ativa
    return floatingWindows[floatingWindows.length - 1];
  }

  // 2. Caso contrário, usa a seção padrão da página
  return document.getElementById('view-cards') ||
    document.getElementById('view-carteirinhas') ||
    document.querySelector('.view-section.active') ||
    document;
}

function resolveCardsViewElements() {
  const scope = getActiveCardsScope();

  // Busca o <select> visível dentro do escopo ativo (evita pegar um clone oculto)
  const selects = Array.from(scope.querySelectorAll('select'));
  const classSel = selects.find(s => s.offsetParent !== null) ||
    scope.querySelector('#cardsClassSelect') ||
    document.getElementById('cardsClassSelect');

  // Busca ou cria o contentor das carteirinhas dentro do mesmo escopo visível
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

  // Vincula o botão "Imprimir Carteirinhas" dentro da janela/tela ativa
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
    container.innerHTML = '<p class="muted-hint" style="padding:16px;">Selecione uma turma com alunos matriculados para gerar as carteirinhas (Frente e Verso).</p>';
    return;
  }

  const year = new Date().getFullYear();
  const schoolName = escapeHtml(s.name || 'UNIDADE ESCOLAR');
  const cie = escapeHtml(s.cie || '-');
  const classLabel = escapeHtml(`${cls.name}${cls.period ? ' - ' + cls.period : ''}`);
  const footerLogos = typeof getInstitutionalFooterLogosHtml === 'function'
    ? getInstitutionalFooterLogosHtml()
    : '<span>SECRETARIA DA EDUCAÇÃO • SP</span><span>SALA DO FUTURO • SIGE-TECH</span>';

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

        const photoHtml = hasPhoto
          ? `<img src="${st.photoUrl}" alt="Foto de ${stName}" />`
          : `<span>📷<br/>Sem Foto</span>`;

        return `
          <div class="card-sheet-row" id="card-row-${st.id}">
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
                <div class="student-photo-wrapper">
                  <div class="student-photo-box" title="Clique para inserir ou alterar a foto" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">
                    ${photoHtml}
                  </div>
                  <div class="student-photo-mini-bar no-print-card-btn">
                    <button type="button" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">📷 Alterar</button>
                    ${hasPhoto ? `<span style="color:#64748b;">|</span><button type="button" class="del-link" onclick="removeStudentCardPhoto('${cls.id}', '${st.id}')">✕ Excluir</button>` : ''}
                  </div>
                </div>

                <div class="student-info-col">
                  <div class="student-name-title">${stName}</div>
                  <div class="student-meta-line"><strong>Turma:</strong> ${classLabel} &nbsp;•&nbsp; <strong>Nº:</strong> ${callNum}</div>
                  <div class="student-meta-line"><strong>RA:</strong> ${stRa}</div>
                </div>

                <div class="student-qr-box">
                  ${buildStudentQrHtml(qrData)}
                </div>
              </div>

              <div class="student-id-footer">
                ${footerLogos}
              </div>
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
        `;
      }).join('')}
    </div>
  `;
};

// Garante re-renderização automática assim que a janela flutuante de Carteirinhas for aberta
document.addEventListener('click', (e) => {
  if (e.target && /carteirinha/i.test(e.target.textContent || '')) {
    setTimeout(() => {
      if (typeof window.renderCardsView === 'function') window.renderCardsView();
    }, 120);
  }
});
// ==========================================================================
// CORREÇÃO GLOBAL PARA JANELAS FLUTUANTES (EVITA COLISÃO DE IDs CLONADOS)
// ==========================================================================

(function enableFloatingWindowIdResolution() {
  const origGetElementById = Document.prototype.getElementById;

  function getTopActiveFloatingWindow() {
    const candidates = Array.from(document.querySelectorAll('div, section, dialog')).filter(el => {
      if (el.offsetParent === null) return false;
      const cls = String(el.className || '');
      const id = String(el.id || '');
      const isFloat = /float|window|modal-win/i.test(cls + ' ' + id);
      if (!isFloat) return false;
      // Verifica se é o container externo da janela (que contém o cabeçalho "Janela Ativa")
      return el.querySelector('[id]') !== null && /Janela Ativa/i.test(el.textContent || '');
    });

    if (!candidates.length) return null;

    // Pega a janela mais específica (menor árvore DOM que contém "Janela Ativa" e os inputs) e com maior z-index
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
      // Escapa o ID para querySelector e busca primeiro dentro da Janela Ativa visível
      const safeId = String(id).replace(/([^\w-])/g, '\\$1');
      const inside = activeWin.querySelector('#' + safeId);
      if (inside) return inside;
    }
    return origGetElementById.call(this, id);
  };

  // Re-renderiza automaticamente o módulo sempre que uma janela flutuante é aberta ou clicada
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
