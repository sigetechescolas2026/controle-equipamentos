// ==========================================================================
// service-cards.js — SIGE-Tech v61 (Carteirinhas CR-80 Frente e Verso)
// ==========================================================================

(function () {
  // Brasão Oficial do Estado de São Paulo em SVG vetorial Data-URI (nunca falha nem bloqueia na impressão)
  const DEFAULT_BRASAO_SP_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 150">
      <defs>
        <linearGradient id="shieldGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c81e1e"/>
          <stop offset="100%" stop-color="#7f1d1d"/>
        </linearGradient>
      </defs>
      <!-- Ramos de Café e Louro -->
      <path d="M30 116 C12 96, 10 60, 28 36" fill="none" stroke="#15803d" stroke-width="5" stroke-linecap="round"/>
      <path d="M110 116 C128 96, 130 60, 112 36" fill="none" stroke="#15803d" stroke-width="5" stroke-linecap="round"/>
      <circle cx="18" cy="76" r="3.2" fill="#dc2626"/>
      <circle cx="21" cy="56" r="3.2" fill="#dc2626"/>
      <circle cx="122" cy="76" r="3.2" fill="#dc2626"/>
      <circle cx="119" cy="56" r="3.2" fill="#dc2626"/>
      <!-- Estrela Superior -->
      <polygon points="70,4 74,15 86,15 76,22 80,33 70,26 60,33 64,22 54,15 66,15" fill="#facc15" stroke="#854d0e" stroke-width="1"/>
      <!-- Escudo Português -->
      <path d="M36 32 H104 V76 C104 104, 70 122, 70 122 C70 122, 36 104, 36 76 Z" fill="url(#shieldGrad)" stroke="#facc15" stroke-width="3"/>
      <!-- Cruz / Espada e Letras SP -->
      <line x1="70" y1="38" x2="70" y2="112" stroke="#ffffff" stroke-width="4"/>
      <line x1="54" y1="54" x2="86" y2="54" stroke="#facc15" stroke-width="4"/>
      <text x="48" y="86" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="20">S</text>
      <text x="78" y="86" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="20">P</text>
      <!-- Faixa Lema -->
      <rect x="18" y="120" width="104" height="18" rx="4" fill="#0b3b70" stroke="#facc15" stroke-width="1.5"/>
      <text x="70" y="132" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="800" font-size="8.2" letter-spacing="0.4">PRO BRASILIA FIANT EXIMIA</text>
    </svg>
  `);

  // Selo SEDUC-SP em SVG vetorial Data-URI para o rodapé
  const DEFAULT_SEDUC_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 135 34">
      <rect x="1" y="1" width="133" height="32" rx="6" fill="#0b3b70"/>
      <rect x="7" y="7" width="20" height="20" rx="4" fill="#dc2626"/>
      <text x="17" y="21" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="11">SP</text>
      <text x="34" y="15" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="10.5">SEDUC-SP</text>
      <text x="34" y="26" fill="#bfdbfe" font-family="Arial, sans-serif" font-weight="700" font-size="7.2">Secretaria da Educação</text>
    </svg>
  `);

  // Selo Sala do Futuro em SVG vetorial Data-URI para o rodapé
  const DEFAULT_SALA_FUTURO_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 34">
      <rect x="1" y="1" width="146" height="32" rx="6" fill="#14559c"/>
      <circle cx="17" cy="17" r="9" fill="#facc15"/>
      <path d="M13 17 L16 20 L22 14" fill="none" stroke="#0b3b70" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="32" y="15" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="10">Sala do Futuro</text>
      <text x="32" y="26" fill="#fde047" font-family="Arial, sans-serif" font-weight="700" font-size="7.2">Educação Digital SP</text>
    </svg>
  `);

  function getSchoolBranding(school) {
    const b = school?.branding || {};
    return {
      brasaoUrl: b.brasaoUrl || DEFAULT_BRASAO_SP_SVG,
      seducLogoUrl: b.seducLogoUrl || DEFAULT_SEDUC_SVG,
      salaFuturoLogoUrl: b.salaFuturoLogoUrl || DEFAULT_SALA_FUTURO_SVG
    };
  }

  function cleanRaOnly(rawRa) {
    return String(rawRa || '').trim().replace(/^RA[:\s]*/i, '');
  }

  function buildQrUrl(raOnly) {
    const clean = cleanRaOnly(raOnly) || '000000000-0';
    return `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=2&data=${encodeURIComponent(clean)}`;
  }

  window.toggleCardBrandingPanel = function () {
    const panel = document.getElementById('cardBrandingPanel');
    if (panel) panel.classList.toggle('hidden');
  };

  window.uploadSchoolCardAsset = function (event, fieldKey) {
    const file = event?.target?.files?.[0];
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!file || !s) return;

    const reader = new FileReader();
    reader.onload = function (e) {
      if (!s.branding) s.branding = {};
      s.branding[fieldKey] = e.target.result;
      if (typeof saveAppState === 'function') saveAppState();
      window.renderCardsView();
      if (typeof notify === 'function') notify('Imagem atualizada na carteirinha!', 'success');
    };
    reader.readAsDataURL(file);
  };

  window.resetSchoolCardAssets = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    s.branding = {};
    if (typeof saveAppState === 'function') saveAppState();
    window.renderCardsView();
    if (typeof notify === 'function') notify('Brasão e logotipos restaurados para o padrão oficial.', 'info');
  };

  function buildSingleCardHtml(student, cls, school) {
    const branding = getSchoolBranding(school);
    const schoolName = escapeHtml(school?.name || 'UNIDADE ESCOLAR ESTADUAL');
    const schoolCie = escapeHtml(school?.cie || '000000');
    const schoolDe = escapeHtml(school?.de || 'DIRETORIA DE ENSINO');
    const className = escapeHtml(cls?.name || 'TURMA');
    const period = escapeHtml(cls?.period || 'Manhã');
    const stuName = escapeHtml(student?.name || 'ALUNO(A)');
    const raClean = cleanRaOnly(student?.ra);
    const raEscaped = escapeHtml(raClean || '-');
    const stuEmail = escapeHtml(student?.email || '');
    const callNum = String(student?.callNum || '').padStart(2, '0');
    const qrSrc = buildQrUrl(raClean);

    return `
      <div class="cr80-pair" style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center;margin-bottom:18px;page-break-inside:avoid;">
        <!-- FRENTE CR-80 (85.6mm x 54mm) -->
        <div class="cr80-card cr80-front" style="width:85.6mm;height:54mm;border:1.8px solid #0b3b70;border-radius:3.5mm;overflow:hidden;background:linear-gradient(180deg,#ffffff 0%,#eff6ff 100%);display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 4px 12px rgba(11,59,112,0.16);font-family:Arial,Helvetica,sans-serif;">
          
          <!-- Cabeçalho Azul Institucional com Brasão Oficial SP -->
          <div style="background:linear-gradient(90deg,#0b3b70 0%,#14559c 100%);color:#ffffff;padding:1.8mm 2.8mm;display:flex;align-items:center;gap:2.5mm;border-bottom:2px solid #facc15;">
            <img src="${branding.brasaoUrl}" alt="Brasão SP" style="width:9.5mm;height:10.2mm;object-fit:contain;flex-shrink:0;background:#ffffff;border-radius:1.4mm;padding:0.4mm;" />
            <div style="min-width:0;flex:1;">
              <div style="font-size:6.2pt;font-weight:900;color:#fde047;letter-spacing:0.35px;text-transform:uppercase;line-height:1.15;">Governo do Estado de São Paulo</div>
              <div style="font-size:5.8pt;color:#e0f2fe;font-weight:700;line-height:1.15;">Secretaria da Educação • DE ${schoolDe}</div>
              <div style="font-size:7.3pt;font-weight:900;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:0.5mm;line-height:1.15;">${schoolName}</div>
            </div>
          </div>

          <!-- Corpo com Tipografia Reforçada de Alta Legibilidade + QR Code RA -->
          <div style="padding:1.6mm 2.8mm;display:flex;align-items:center;justify-content:space-between;gap:2.2mm;flex:1;">
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1mm;">
              <div style="font-size:5.8pt;font-weight:900;color:#14559c;text-transform:uppercase;letter-spacing:0.2px;">Carteira de Identificação Estudantil</div>
              <div>
                <div style="font-size:5.2pt;color:#475569;font-weight:800;">ESTUDANTE</div>
                <div style="font-size:8pt;font-weight:900;color:#091e3a;line-height:1.14;word-break:break-word;">${stuName}</div>
              </div>
              <div style="display:flex;gap:3.2mm;align-items:baseline;">
                <div>
                  <div style="font-size:5.2pt;color:#475569;font-weight:800;">RA (COM DÍGITO)</div>
                  <div style="font-size:8.2pt;font-weight:900;color:#0b3b70;font-family:Consolas,monospace;">${raEscaped}</div>
                </div>
                <div>
                  <div style="font-size:5.2pt;color:#475569;font-weight:800;">TURMA / Nº</div>
                  <div style="font-size:7.4pt;font-weight:900;color:#0f172a;">${className} • Nº ${callNum}</div>
                </div>
              </div>
              ${stuEmail ? `
              <div>
                <div style="font-size:5pt;color:#475569;font-weight:800;">E-MAIL INSTITUCIONAL</div>
                <div style="font-size:6pt;font-weight:800;color:#14559c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${stuEmail}</div>
              </div>` : ''}
            </div>

            <!-- QR Code contendo SOMENTE o RA -->
            <div style="display:flex;flex-direction:column;align-items:center;background:#ffffff;border:1.2px solid #93c5fd;border-radius:2mm;padding:1mm;flex-shrink:0;">
              <img src="${qrSrc}" alt="QR ${raEscaped}" style="width:19mm;height:19mm;display:block;" />
              <span style="font-size:5.4pt;font-weight:900;color:#0b3b70;margin-top:0.3mm;font-family:Consolas,monospace;">${raEscaped}</span>
            </div>
          </div>

          <!-- Rodapé com Logos SEDUC-SP e Sala do Futuro -->
          <div style="background:#dbeafe;border-top:1.2px solid #93c5fd;padding:1.1mm 2.8mm;display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <span style="font-size:5.8pt;font-weight:800;color:#0b3b70;white-space:nowrap;">CIE: ${schoolCie} • ${period}</span>
            <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
              <img src="${branding.seducLogoUrl}" alt="SEDUC-SP" style="height:4.6mm;max-width:21mm;object-fit:contain;display:block;" />
              <img src="${branding.salaFuturoLogoUrl}" alt="Sala do Futuro" style="height:4.6mm;max-width:23mm;object-fit:contain;display:block;" />
            </div>
          </div>
        </div>

        <!-- VERSO CR-80 (85.6mm x 54mm) -->
        <div class="cr80-card cr80-back" style="width:85.6mm;height:54mm;border:1.8px solid #0b3b70;border-radius:3.5mm;overflow:hidden;background:#f8fafc;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 4px 12px rgba(11,59,112,0.16);font-family:Arial,Helvetica,sans-serif;">
          <div style="background:linear-gradient(90deg,#0b3b70 0%,#14559c 100%);color:#ffffff;padding:2mm 3mm;display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #facc15;">
            <span style="font-size:6.6pt;font-weight:900;color:#fde047;letter-spacing:0.3px;">TERMO DE USO &amp; CONTROLE DE EQUIPAMENTOS</span>
            <span style="font-size:6.5pt;font-weight:900;color:#ffffff;">SIGE-Tech</span>
          </div>

          <div style="padding:2.2mm 3.2mm;font-size:6.3pt;color:#0f172a;font-weight:600;line-height:1.35;flex:1;display:flex;flex-direction:column;justify-content:center;gap:1.4mm;">
            <p style="margin:0;">1. Esta credencial é pessoal e intransferível para retirada e devolução de Chromebooks, tablets e equipamentos pedagógicos na Unidade Escolar.</p>
            <p style="margin:0;">2. O QR Code da frente contém exclusivamente o <strong>RA</strong> do estudante para leitura óptica rápida em sala de aula.</p>
            <p style="margin:0;">3. Em caso de perda ou extravio, comunicar imediatamente à Secretaria ou ao PROATI da escola.</p>
          </div>

          <div style="background:#eff6ff;padding:1.4mm 3mm 2mm 3mm;border-top:1px dashed #93c5fd;display:flex;justify-content:space-between;align-items:flex-end;font-size:5.8pt;color:#1e3a8a;font-weight:700;">
            <div>
              <div style="width:36mm;border-bottom:1.2px solid #0b3b70;margin-bottom:0.8mm;"></div>
              <span>Assinatura do Estudante / Responsável</span>
            </div>
            <div style="display:flex;align-items:center;gap:4px;">
              <img src="${branding.seducLogoUrl}" alt="SEDUC-SP" style="height:4.2mm;object-fit:contain;" />
              <img src="${branding.salaFuturoLogoUrl}" alt="Sala do Futuro" style="height:4.2mm;object-fit:contain;" />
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
        Exibindo <strong>${students.length} carteirinha(s)</strong> padrão ISO CR-80 (85,6 × 54 mm) da turma <strong>${escapeHtml(cls.name)}</strong> • Brasão SP, SEDUC-SP &amp; Sala do Futuro no rodapé • QR Code somente com o <strong>RA</strong>.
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
          body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .toolbar { padding: 12px; background: #0b3b70; color: #fff; display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
          @media print { .toolbar { display: none !important; } }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <strong>Carteirinhas CR-80 • ${escapeHtml(s.name)} • ${escapeHtml(cls.name)} (${students.length} alunos)</strong>
          <button onclick="window.print()" style="padding:8px 16px;background:#facc15;color:#0b3b70;border:none;border-radius:6px;font-weight:800;cursor:pointer;">🖨️ Imprimir Folha A4</button>
        </div>
        ${students.map(st => buildSingleCardHtml(st, cls, s)).join('')}
      </body>
      </html>
    `);
    win.document.close();
  };
})();
