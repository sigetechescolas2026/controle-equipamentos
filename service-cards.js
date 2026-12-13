// ==========================================================================
// service-cards.js — SIGE-Tech v58 (Carteirinhas CR-80 Frente e Verso)
// ==========================================================================

(function () {
  // Brasão oficial estilizado do Estado de São Paulo em SVG vetorial (nunca quebra na impressão)
  const BRASAO_SP_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130" width="38" height="41">
      <defs>
        <linearGradient id="spShield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#b91c1c"/>
          <stop offset="100%" stop-color="#7f1d1d"/>
        </linearGradient>
      </defs>
      <!-- Ramos laterais de louro e café -->
      <path d="M24 102 C10 86, 8 56, 22 34" fill="none" stroke="#15803d" stroke-width="4" stroke-linecap="round"/>
      <path d="M96 102 C110 86, 112 56, 98 34" fill="none" stroke="#15803d" stroke-width="4" stroke-linecap="round"/>
      <circle cx="15" cy="68" r="2.6" fill="#dc2626"/>
      <circle cx="17" cy="52" r="2.6" fill="#dc2626"/>
      <circle cx="105" cy="68" r="2.6" fill="#dc2626"/>
      <circle cx="103" cy="52" r="2.6" fill="#dc2626"/>
      <!-- Estrela superior -->
      <polygon points="60,4 63,13 72,13 65,18 67,27 60,22 53,27 55,18 48,13 57,13" fill="#facc15" stroke="#854d0e" stroke-width="0.8"/>
      <!-- Escudo Português -->
      <path d="M30 28 H90 V68 C90 92, 60 108, 60 108 C60 108, 30 92, 30 68 Z" fill="url(#spShield)" stroke="#facc15" stroke-width="2.5"/>
      <!-- Espada central e sigla SP -->
      <line x1="60" y1="34" x2="60" y2="98" stroke="#ffffff" stroke-width="3"/>
      <line x1="48" y1="48" x2="72" y2="48" stroke="#facc15" stroke-width="3"/>
      <text x="41" y="75" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="16">S</text>
      <text x="67" y="75" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="16">P</text>
      <!-- Faixa inferior -->
      <rect x="20" y="106" width="80" height="15" rx="4" fill="#06223b" stroke="#facc15" stroke-width="1.2"/>
      <text x="60" y="116" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="800" font-size="7.2" letter-spacing="0.4">PRO BRASILIA FIANT EXIMIA</text>
    </svg>
  `;

  // Logo institucional SIGE-Tech / SEDUC-SP limpo em SVG
  const LOGO_SIGE_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 36" width="82" height="27">
      <rect x="1" y="1" width="108" height="34" rx="7" fill="#06223b" stroke="#facc15" stroke-width="1.5"/>
      <circle cx="18" cy="18" r="9" fill="#1665ad"/>
      <path d="M14 18 L17 21 L23 15" fill="none" stroke="#facc15" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="33" y="16" fill="#facc15" font-family="Arial, sans-serif" font-weight="900" font-size="10.5">SIGE-Tech</text>
      <text x="33" y="27" fill="#e2e8f0" font-family="Arial, sans-serif" font-weight="700" font-size="7.2">SEDUC • SP</text>
    </svg>
  `;

  function cleanRaOnly(rawRa) {
    return String(rawRa || '').trim().replace(/^RA[:\s]*/i, '');
  }

  function buildQrUrl(raOnly) {
    const clean = cleanRaOnly(raOnly) || '000000000-0';
    return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=2&data=${encodeURIComponent(clean)}`;
  }

  function buildSingleCardHtml(student, cls, school) {
    const schoolName = escapeHtml(school?.name || 'UNIDADE ESCOLAR ESTADUAL');
    const schoolCie = escapeHtml(school?.cie || '000000');
    const schoolDe = escapeHtml(school?.de || 'DIRETORIA DE ENSINO');
    const className = escapeHtml(cls?.name || 'TURMA');
    const period = escapeHtml(cls?.period || 'Manhã');
    const stuName = escapeHtml(student?.name || 'ALUNO(A)');
    const raClean = cleanRaOnly(student?.ra);
    const raEscaped = escapeHtml(raClean || '-');
    const callNum = String(student?.callNum || '').padStart(2, '0');
    const qrSrc = buildQrUrl(raClean);

    return `
      <div class="cr80-pair" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-bottom:16px;page-break-inside:avoid;">
        <!-- FRENTE CR-80 (85.6mm x 54mm) -->
        <div class="cr80-card cr80-front" style="width:85.6mm;height:54mm;border:1.5px solid #06223b;border-radius:3.5mm;overflow:hidden;background:#ffffff;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 3px 10px rgba(0,0,0,0.12);font-family:Arial,sans-serif;">
          <!-- Cabeçalho Oficial SP -->
          <div style="background:linear-gradient(90deg,#06223b 0%,#0d4375 100%);color:#ffffff;padding:2.2mm 3mm;display:flex;align-items:center;gap:2.5mm;border-bottom:2px solid #facc15;">
            <div style="flex-shrink:0;line-height:0;">${BRASAO_SP_SVG}</div>
            <div style="min-width:0;flex:1;">
              <div style="font-size:6.2pt;font-weight:800;color:#facc15;letter-spacing:0.3px;text-transform:uppercase;">Governo do Estado de São Paulo</div>
              <div style="font-size:5.8pt;color:#e2e8f0;font-weight:700;">Secretaria da Educação • DE ${schoolDe}</div>
              <div style="font-size:7pt;font-weight:900;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:0.5mm;">${schoolName}</div>
            </div>
          </div>

          <!-- Corpo com Dados do Estudante e QR Code RA -->
          <div style="padding:2.2mm 3mm;display:flex;align-items:center;justify-content:space-between;gap:2.5mm;flex:1;">
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1.3mm;">
              <div style="font-size:5.8pt;font-weight:800;color:#0d4375;text-transform:uppercase;">Carteira de Identificação Estudantil</div>
              <div>
                <div style="font-size:5.5pt;color:#64748b;font-weight:700;">ESTUDANTE</div>
                <div style="font-size:7.6pt;font-weight:900;color:#0f172a;line-height:1.15;word-break:break-word;">${stuName}</div>
              </div>
              <div style="display:flex;gap:3mm;margin-top:0.5mm;">
                <div>
                  <div style="font-size:5.3pt;color:#64748b;font-weight:700;">RA (REGISTRO)</div>
                  <div style="font-size:7.5pt;font-weight:900;color:#06223b;font-family:monospace;">${raEscaped}</div>
                </div>
                <div>
                  <div style="font-size:5.3pt;color:#64748b;font-weight:700;">TURMA / Nº</div>
                  <div style="font-size:7pt;font-weight:800;color:#1e293b;">${className} • Nº ${callNum}</div>
                </div>
              </div>
            </div>

            <!-- QR Code contendo SOMENTE o RA -->
            <div style="display:flex;flex-direction:column;align-items:center;background:#f8fafc;border:1px solid #cbd5e1;border-radius:2mm;padding:1.2mm;">
              <img src="${qrSrc}" alt="QR ${raEscaped}" style="width:20mm;height:20mm;display:block;" />
              <span style="font-size:5.2pt;font-weight:800;color:#06223b;margin-top:0.5mm;font-family:monospace;">${raEscaped}</span>
            </div>
          </div>

          <!-- Rodapé -->
          <div style="background:#f1f5f9;border-top:1px solid #cbd5e1;padding:1.2mm 3mm;display:flex;justify-content:space-between;align-items:center;font-size:5.5pt;font-weight:700;color:#334155;">
            <span>CIE: ${schoolCie} • Período: ${period}</span>
            <span style="color:#0d4375;font-weight:800;">SIGE-Tech • Uso Escolar</span>
          </div>
        </div>

        <!-- VERSO CR-80 (85.6mm x 54mm) -->
        <div class="cr80-card cr80-back" style="width:85.6mm;height:54mm;border:1.5px solid #06223b;border-radius:3.5mm;overflow:hidden;background:#f8fafc;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 3px 10px rgba(0,0,0,0.12);font-family:Arial,sans-serif;">
          <div style="background:#06223b;color:#facc15;padding:1.8mm 3mm;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:6.5pt;font-weight:800;letter-spacing:0.3px;">TERMO DE USO &amp; CONTROLE DE EQUIPAMENTOS</span>
            <div style="line-height:0;">${LOGO_SIGE_SVG}</div>
          </div>

          <div style="padding:2.5mm 3.2mm;font-size:6pt;color:#1e293b;line-height:1.35;flex:1;display:flex;flex-direction:column;justify-content:center;gap:1.5mm;">
            <p style="margin:0;">1. Esta credencial é pessoal e intransferível para retirada e devolução de Chromebooks, tablets e equipamentos pedagógicos na Unidade Escolar.</p>
            <p style="margin:0;">2. O QR Code da frente contém exclusivamente o <strong>RA</strong> do estudante para leitura óptica rápida em sala de aula.</p>
            <p style="margin:0;">3. Em caso de perda ou extravio, comunicar imediatamente à Secretaria ou ao PROATI da escola.</p>
          </div>

          <div style="padding:1.5mm 3.2mm 2.5mm 3.2mm;border-top:1px dashed #94a3b8;display:flex;justify-content:space-between;align-items:flex-end;font-size:5.5pt;color:#475569;">
            <div>
              <div style="width:36mm;border-bottom:1px solid #334155;margin-bottom:0.8mm;"></div>
              <span>Assinatura do Estudante / Responsável</span>
            </div>
            <div style="text-align:right;font-weight:800;color:#06223b;">
              Ano Letivo 2026
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.renderCardsView = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const sel = document.getElementById('cardsClassSelect');
    const container = document.getElementById('cardsPreviewContainer');
    if (!sel || !container) return;

    if (!s || !Array.isArray(s.classes) || !s.classes.length) {
      sel.innerHTML = '<option value="">Nenhuma turma cadastrada</option>';
      container.innerHTML = '<p class="muted-hint" style="margin-top:12px;">Cadastre uma turma e importe os alunos no módulo <strong>Turmas &amp; Alunos</strong> para visualizar as carteirinhas.</p>';
      return;
    }

    const prev = sel.value;
    sel.innerHTML = s.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${(c.students || []).length} alunos)</option>`).join('');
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
      <div style="margin:12px 0;padding:8px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;font-size:12.5px;color:#1e3a8a;">
        Exibindo <strong>${students.length} carteirinha(s)</strong> padrão ISO CR-80 (85,6 × 54 mm) da turma <strong>${escapeHtml(cls.name)}</strong> • QR Code configurado exclusivamente com o <strong>RA</strong>.
      </div>
      <div>
        ${students.map(st => buildSingleCardHtml(st, cls, s)).join('')}
      </div>
    `;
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

    const win = window.open('', '_blank', 'width=960,height=760');
    if (!win) {
      alert('Permita pop-ups no navegador para abrir a folha A4 de impressão das carteirinhas.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Carteirinhas CR-80 - ${escapeHtml(cls.name)}</title>
        <style>
          @page { size: A4 portrait; margin: 10mm; }
          body { font-family: Arial, sans-serif; margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .toolbar { padding: 12px; background: #06223b; color: #fff; display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
          @media print { .toolbar { display: none !important; } }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <strong>Carteirinhas CR-80 • ${escapeHtml(s.name)} • ${escapeHtml(cls.name)} (${students.length} alunos)</strong>
          <button onclick="window.print()" style="padding:8px 16px;background:#facc15;color:#06223b;border:none;border-radius:6px;font-weight:800;cursor:pointer;">🖨️ Imprimir Folha A4</button>
        </div>
        ${students.map(st => buildSingleCardHtml(st, cls, s)).join('')}
      </body>
      </html>
    `);
    win.document.close();
  };
})();
