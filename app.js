// ==========================================================================
// app.js — SIGE-Tech v53 (Orquestrador de Interface, Navegação e Eventos)
// ==========================================================================

window.switchView = function (viewName) {
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.add('hidden');
    sec.classList.remove('active');
  });

  const target = document.getElementById('view-' + viewName);
  if (target) {
    target.classList.remove('hidden');
    target.classList.add('active');
  }

  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  window.refreshAllTablesAndViews();
};

function safeCall(fnName) {
  try {
    if (typeof window[fnName] === 'function') {
      window[fnName]();
    }
  } catch (err) {
    console.warn(`Aviso em ${fnName}:`, err);
  }
}

window.refreshAllTablesAndViews = function () {
  safeCall('renderDashboardAndLogs');
  safeCall('renderLoansView');
  safeCall('renderBookingsView');
  safeCall('renderCustodyView');
  safeCall('renderInventoryView');
  safeCall('renderClassesView');
  safeCall('renderCardsView');
  safeCall('renderLabelsView');
};

window.filterSidebarModules = function (query) {
  const q = String(query || '').trim().toLowerCase();
  document.querySelectorAll('.main-nav .nav-btn').forEach(btn => {
    const txt = (btn.textContent || '').toLowerCase();
    btn.style.display = !q || txt.includes(q) ? '' : 'none';
  });
};

window.saveSupabaseCloudConfig = function () {
  const url = (document.getElementById('cfgSupabaseUrl')?.value || '').trim();
  const anonKey = (document.getElementById('cfgSupabaseKey')?.value || '').trim();
  window.appState.supabase = { url, anonKey };
  saveAppState();
  notify('Configurações da Nuvem Supabase salvas!', 'success');
};

window.exportFullBackupJson = function () {
  const blob = new Blob([JSON.stringify(window.appState, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Backup_SIGE_Tech_v53_${todayIsoDate()}.json`;
  a.click();
};

window.importFullBackupJson = function (event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || !Array.isArray(parsed.schools)) {
        alert('Arquivo de backup inválido.');
        return;
      }
      window.appState = parsed;
      saveStateLocalOnly();
      if (typeof populateSchoolSwitcher === 'function') populateSchoolSwitcher();
      if (typeof renderAdminSchoolsTable === 'function') renderAdminSchoolsTable();
      if (typeof renderAdminUsersTable === 'function') renderAdminUsersTable();
      window.refreshAllTablesAndViews();
      notify('Backup restaurado com sucesso!', 'success');
    } catch (err) {
      alert('Erro ao restaurar backup: ' + err.message);
    }
    event.target.value = '';
  };
  reader.readAsText(file);
};

window.initAuthenticatedSession = function () {
  const isAdmin = isCurrentUserAdmin();
  document.querySelectorAll('.admin-only').forEach(el => {
    el.style.display = isAdmin ? '' : 'none';
  });

  const sbUrlEl = document.getElementById('cfgSupabaseUrl');
  const sbKeyEl = document.getElementById('cfgSupabaseKey');
  if (sbUrlEl) sbUrlEl.value = window.appState?.supabase?.url || '';
  if (sbKeyEl) sbKeyEl.value = window.appState?.supabase?.anonKey || '';

  window.refreshAllTablesAndViews();
};

document.addEventListener('DOMContentLoaded', () => {
  // Registra Service Worker com atualização imediata
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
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
      gap: 20px !important;
      margin-top: 18px !important;
      width: 100% !important;
    }
    .card-sheet-row {
      display: grid !important;
      grid-template-columns: repeat(auto-fit, minmax(350px, 1fr)) !important;
      gap: 16px !important;
      align-items: stretch !important;
    }
    .student-id-card {
      background: linear-gradient(145deg, #0a365c 0%, #0f4c81 60%, #135d9e 100%) !important;
      color: #ffffff !important;
      border: 2px solid #072540 !important;
      border-radius: 12px !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      box-shadow: 0 4px 12px rgba(7, 37, 64, 0.25) !important;
      min-height: 225px !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .student-id-header {
      background: #06233d !important;
      padding: 10px 14px !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: flex-start !important;
      gap: 8px !important;
      border-bottom: 2px solid #facc15 !important;
    }
    .student-id-school {
      color: #facc15 !important;
      font-weight: 800 !important;
      font-size: 13.5px !important;
      letter-spacing: 0.3px !important;
      text-transform: uppercase !important;
      line-height: 1.2 !important;
    }
    .student-id-sub {
      color: #e2e8f0 !important;
      font-size: 11px !important;
      margin-top: 2px !important;
      font-weight: 500 !important;
    }
    .student-id-actions {
      display: flex !important;
      gap: 6px !important;
      flex-shrink: 0 !important;
    }
    .btn-card-photo {
      background: #1e293b !important;
      color: #ffffff !important;
      border: 1px solid #64748b !important;
      border-radius: 6px !important;
      padding: 4px 9px !important;
      font-size: 11.5px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
    }
    .btn-card-photo:hover { background: #334155 !important; }
    .btn-card-print {
      background: #16a34a !important;
      color: #ffffff !important;
      border: 1px solid #15803d !important;
      border-radius: 6px !important;
      padding: 4px 9px !important;
      font-size: 11.5px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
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
    .student-photo-box {
      width: 74px !important;
      height: 92px !important;
      border-radius: 8px !important;
      background: #06233d !important;
      border: 2px solid #93c5fd !important;
      overflow: hidden !important;
      flex-shrink: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
      color: #bae6fd !important;
      font-size: 11px !important;
      text-align: center !important;
      cursor: pointer !important;
    }
    .student-photo-box img {
      width: 100% !important;
      height: 100% !important;
      object-fit: cover !important;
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
      background: #06233d !important;
      border-top: 1px solid rgba(255, 255, 255, 0.2) !important;
      padding: 6px 14px !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      font-size: 10px !important;
      color: #cbd5e1 !important;
      font-weight: 600 !important;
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

function buildStudentQrHtml(payloadText) {
  const encoded = encodeURIComponent(payloadText);
  return `<img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encoded}" alt="QR Code" crossorigin="anonymous" />`;
}

// Localiza ou cria automaticamente o contentor onde as carteirinhas devem aparecer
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

  // Se nenhum contentor foi encontrado pelo ID, cria um dentro do cartão da vista ativa
  if (!container && viewSec) {
    const hostCard = classSel ? (classSel.closest('.card, .panel, .box, div[style], section') || viewSec) : viewSec;
    // Se o pai imediato do select for apenas a linha flex do cabeçalho, sobe um nível
    const targetParent = (hostCard.parentElement && hostCard.parentElement !== viewSec && hostCard.children.length <= 3)
      ? hostCard.parentElement
      : hostCard;

    container = document.createElement('div');
    container.id = 'sigeCardsDynamicContainer';
    targetParent.appendChild(container);
  }

  // Liga o botão "Imprimir Carteirinhas" da vista ativa caso exista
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

  container.innerHTML = `
    <div class="cards-pair-list">
      ${cls.students.map((st, idx) => {
        const callNum = st.callNum || (idx + 1);
        const stName = escapeHtml(st.name || 'ALUNO');
        const stRa = escapeHtml(st.ra || '-');
        const qrData = JSON.stringify({ schoolId: s.id, classId: cls.id, studentId: st.id, ra: st.ra, name: st.name });
        const photoHtml = st.photoUrl
          ? `<img src="${st.photoUrl}" alt="Foto de ${stName}" />`
          : `<span>📷<br/>Sem Foto</span>`;

        return `
          <div class="card-sheet-row" id="card-row-${st.id}">
            <!-- FRENTE DA CARTEIRINHA -->
            <div class="student-id-card">
              <div class="student-id-header">
                <div>
                  <div class="student-id-school">${schoolName}</div>
                  <div class="student-id-sub">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${cie} • ${year}</div>
                </div>
                <div class="student-id-actions no-print-card-btn">
                  <button type="button" class="btn-card-photo" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">📷 Foto</button>
                  <button type="button" class="btn-card-print" onclick="printStudentCards('${st.id}')">🖨️ Unitário</button>
                </div>
              </div>

              <div class="student-id-body">
                <div class="student-photo-box" title="Clique para inserir/alterar foto" onclick="uploadStudentCardPhoto('${cls.id}', '${st.id}')">
                  ${photoHtml}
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
                <span>SECRETARIA DA EDUCAÇÃO • SP</span>
                <span>SALA DO FUTURO • SIGE-TECH</span>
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
                <span>SECRETARIA DA EDUCAÇÃO • SP</span>
                <span>SALA DO FUTURO • SIGE-TECH</span>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
};
  // Restaura sessão ativa se o usuário recarregar a página
  if (window.appState?.currentSession && typeof enterAuthenticatedApp === 'function') {
    enterAuthenticatedApp(window.appState.currentSession);
  }
});
