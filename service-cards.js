// ==========================================================================
// MÓDULO DE CARTEIRINHAS ESTUDANTIS (FRENTE E VERSO • FUNDO AZUL ALTO CONTRASTE)
// ==========================================================================

// Injeta estilos específicos de carteirinha frente/verso e impressão fiel em azul
(function injectStudentCardStyles() {
  if (document.getElementById('sige-student-card-styles')) return;
  const style = document.createElement('style');
  style.id = 'sige-student-card-styles';
  style.textContent = `
    .cards-pair-list {
      display: flex;
      flex-direction: column;
      gap: 20px;
      margin-top: 16px;
    }
    .card-sheet-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
      gap: 16px;
      align-items: stretch;
    }
    .student-id-card {
      background: linear-gradient(145deg, #0a365c 0%, #0f4c81 60%, #135d9e 100%);
      color: #ffffff;
      border: 2px solid #072540;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 4px 12px rgba(7, 37, 64, 0.22);
      min-height: 225px;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .student-id-header {
      background: #06233d;
      padding: 10px 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      border-bottom: 2px solid #facc15;
    }
    .student-id-school {
      color: #facc15;
      font-weight: 800;
      font-size: 13.5px;
      letter-spacing: 0.3px;
      text-transform: uppercase;
      line-height: 1.2;
    }
    .student-id-sub {
      color: #e2e8f0;
      font-size: 11px;
      margin-top: 2px;
      font-weight: 500;
    }
    .student-id-actions {
      display: flex;
      gap: 6px;
      flex-shrink: 0;
    }
    .btn-card-photo {
      background: #1e293b;
      color: #ffffff;
      border: 1px solid #64748b;
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-card-photo:hover { background: #334155; }
    .btn-card-print {
      background: #16a34a;
      color: #ffffff;
      border: 1px solid #15803d;
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-card-print:hover { background: #15803d; }

    .student-id-body {
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex: 1;
    }
    .student-photo-box {
      width: 74px;
      height: 92px;
      border-radius: 8px;
      background: #06233d;
      border: 2px solid #93c5fd;
      overflow: hidden;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #bae6fd;
      font-size: 11px;
      text-align: center;
      cursor: pointer;
    }
    .student-photo-box img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .student-info-col {
      flex: 1;
      min-width: 0;
    }
    .student-name-title {
      color: #ffffff;
      font-weight: 800;
      font-size: 14px;
      line-height: 1.25;
      text-transform: uppercase;
      margin-bottom: 6px;
      word-break: break-word;
    }
    .student-meta-line {
      color: #f1f5f9;
      font-size: 12.5px;
      line-height: 1.45;
    }
    .student-meta-line strong {
      color: #fde047;
      font-weight: 700;
    }
    .student-qr-box {
      background: #ffffff;
      padding: 6px;
      border-radius: 8px;
      border: 2px solid #bae6fd;
      width: 88px;
      height: 88px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .student-qr-box img, .student-qr-box canvas {
      width: 74px !important;
      height: 74px !important;
      display: block;
    }

    .student-rules-body {
      padding: 12px 16px;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .student-rules-list {
      margin: 0;
      padding-left: 16px;
      color: #f8fafc;
      font-size: 11.5px;
      line-height: 1.45;
    }
    .student-rules-list li {
      margin-bottom: 5px;
    }
    .student-rules-list strong {
      color: #fde047;
    }

    .student-id-footer {
      background: #06233d;
      border-top: 1px solid rgba(255, 255, 255, 0.2);
      padding: 6px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      color: #cbd5e1;
      font-weight: 600;
    }

    @media print {
      .no-print-card-btn { display: none !important; }
      .card-sheet-row {
        grid-template-columns: 1fr 1fr !important;
        page-break-inside: avoid;
        break-inside: avoid;
        margin-bottom: 12px;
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

// Gera QR Code (usa QRCode.js se disponível no projeto ou fallback SVG/API)
function buildStudentQrHtml(payloadText) {
  const encoded = encodeURIComponent(payloadText);
  return `<img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encoded}" alt="QR Code" crossorigin="anonymous" />`;
}

// Permite enviar foto do aluno diretamente no card da carteirinha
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
        // Redimensiona a foto para economizar espaço no localStorage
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

// Imprime apenas uma carteirinha (frente e verso) ou todas da turma
window.printStudentCards = function (singleStudentId = '') {
  const container = document.getElementById('cardsPreviewContainer') || document.getElementById('cardsGrid');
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
  const win = window.open('', '_blank', 'width=1000,height=750');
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
          setTimeout(function () { window.print(); window.close(); }, 350);
        };
      <\/script>
    </body>
    </html>
  `);
  win.document.close();
};

// Renderiza a tela de Carteirinhas (Frente + Verso em Azul com Alto Contraste)
window.renderCardsView = function () {
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.classes)) s.classes = [];

  // Sincroniza o seletor de turmas da aba Carteirinhas (aceita qualquer um dos IDs possíveis)
  const classSel = document.getElementById('cardsClassSelect') ||
    document.querySelector('#view-cards select, #view-carteirinhas select');

  if (classSel) {
    const prev = classSel.value;
    classSel.innerHTML = s.classes.length
      ? s.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')})</option>`).join('')
      : '<option value="">Nenhuma turma cadastrada</option>';

    if (prev && s.classes.some(c => String(c.id) === String(prev))) {
      classSel.value = prev;
    }
    if (!classSel.dataset.bound) {
      classSel.dataset.bound = '1';
      classSel.addEventListener('change', () => renderCardsView());
    }
  }

  const container = document.getElementById('cardsPreviewContainer') ||
    document.getElementById('cardsGrid') ||
    document.querySelector('#view-cards .cards-container, #view-carteirinhas .cards-container');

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
                <div class="student-id-school" style="color:#ffffff;">REGRAS DE USO DO EQUIPAMENTO</div>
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
