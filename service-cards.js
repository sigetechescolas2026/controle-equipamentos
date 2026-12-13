// ==========================================================================
// service-cards.js — SIGE-Tech v60 (Carteirinhas CR-80 Frente e Verso)
// ==========================================================================

(function () {
  // Brasão Oficial do Estado de São Paulo (URL oficial Wikimedia + fallback vetorial limpo)
  const DEFAULT_BRASAO_SP_URL = 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Bras%C3%A3o_do_estado_de_S%C3%A3o_Paulo.svg/240px-Bras%C3%A3o_do_estado_de_S%C3%A3o_Paulo.svg.png';
  const DEFAULT_SEDUC_LOGO_URL = 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/Bandeira_do_estado_de_S%C3%A3o_Paulo.svg/240px-Bandeira_do_estado_de_S%C3%A3o_Paulo.svg.png';

  function getSchoolBranding(school) {
    const b = school?.branding || {};
    return {
      brasaoUrl: b.brasaoUrl || DEFAULT_BRASAO_SP_URL,
      schoolLogoUrl: b.schoolLogoUrl || DEFAULT_SEDUC_LOGO_URL,
      backLogoUrl: b.backLogoUrl || './icon-app.svg'
    };
  }

  function cleanRaOnly(rawRa) {
    return String(rawRa || '').trim().replace(/^RA[:\s]*/i, '');
  }

  function buildQrUrl(raOnly) {
    const clean = cleanRaOnly(raOnly) || '000000000-0';
    return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=2&data=${encodeURIComponent(clean)}`;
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
      if (typeof notify === 'function') notify('Imagem institucional atualizada na carteirinha!', 'success');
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
      <div class="cr80-pair" style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-bottom:16px;page-break-inside:avoid;">
        <!-- FRENTE CR-80 (85.6mm x 54mm) -->
        <div class="cr80-card cr80-front" style="width:85.6mm;height:54mm;border:1.5px solid #06223b;border-radius:3.5mm;overflow:hidden;background:#ffffff;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 3px 10px rgba(0,0,0,0.12);font-family:Arial,sans-serif;">
          <!-- Cabeçalho Oficial SP com Brasão à Esquerda e Logo/Bandeira à Direita -->
          <div style="background:linear-gradient(90deg,#06223b 0%,#0d4375 100%);color:#ffffff;padding:2mm 2.8mm;display:flex;align-items:center;gap:2.2mm;border-bottom:2px solid #facc15;">
            <img src="${branding.brasaoUrl}" alt="Brasão SP" style="width:8.5mm;height:9.5mm;object-fit:contain;flex-shrink:0;background:#fff;border-radius:1.2mm;padding:0.4mm;" />
            <div style="min-width:0;flex:1;text-align:center;">
              <div style="font-size:5.8pt;font-weight:800;color:#facc15;letter-spacing:0.3px;text-transform:uppercase;">Governo do Estado de São Paulo</div>
              <div style="font-size:5.4pt;color:#e2e8f0;font-weight:700;">Secretaria da Educação • DE ${schoolDe}</div>
              <div style="font-size:6.8pt;font-weight:900;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:0.4mm;">${schoolName}</div>
            </div>
            <img src="${branding.schoolLogoUrl}" alt="Logo Institucional" style="width:9.5mm;height:7mm;object-fit:contain;flex-shrink:0;border-radius:1mm;" />
          </div>

          <!-- Corpo com Dados do Estudante (Nome, RA+Dígito, E-mail) e QR Code RA -->
          <div style="padding:1.8mm 2.8mm;display:flex;align-items:center;justify-content:space-between;gap:2.2mm;flex:1;">
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:1mm;">
              <div style="font-size:5.5pt;font-weight:800;color:#0d4375;text-transform:uppercase;">Carteira de Identificação Estudantil</div>
              <div>
                <div style="font-size:5pt;color:#64748b;font-weight:700;">ESTUDANTE</div>
                <div style="font-size:7.2pt;font-weight:900;color:#0f172a;line-height:1.12;word-break:break-word;">${stuName}</div>
              </div>
              <div style="display:flex;gap:3mm;">
                <div>
                  <div style="font-size:5pt;color:#64748b;font-weight:700;">RA (COM DÍGITO)</div>
                  <div style="font-size:7.4pt;font-weight:900;color:#06223b;font-family:monospace;">${raEscaped}</div>
                </div>
                <div>
                  <div style="font-size:5pt;color:#64748b;font-weight:700;">TURMA / Nº</div>
                  <div style="font-size:6.8pt;font-weight:800;color:#1e293b;">${className} • Nº ${callNum}</div>
                </div>
              </div>
              ${stuEmail ? `
              <div>
                <div style="font-size:4.8pt;color:#64748b;font-weight:700;">E-MAIL INSTITUCIONAL</div>
                <div style="font-size:5.6pt;font-weight:700;color:#0d4375;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${stuEmail}</div>
              </div>` : ''}
            </div>

            <!-- QR Code contendo SOMENTE o RA -->
            <div style="display:flex;flex-direction:column;align-items:center;background:#f8fafc;border:1px solid #cbd5e1;border-radius:2mm;padding:1mm;flex-shrink:0;">
              <img src="${qrSrc}" alt="QR ${raEscaped}" style="width:19.5mm;height:19.5mm;display:block;" />
              <span style="font-size:5pt;font-weight:800;color:#06223b;margin-top:0.4mm;font-family:monospace;">${raEscaped}</span>
            </div>
          </div>

          <!-- Rodapé -->
          <div style="background:#f1f5f9;border-top:1px solid #cbd5e1;padding:1.1mm 2.8mm;display:flex;justify-content:space-between;align-items:center;font-size:5.4pt;font-weight:700;color:#334155;">
            <span>CIE: ${schoolCie} • Período: ${period}</span>
            <span style="color:#0d4375;font-weight:800;">SIGE-Tech • Uso Escolar</span>
          </div>
        </div>

        <!-- VERSO CR-80 (85.6mm x 54mm) -->
        <div class="cr80-card cr80-back" style="width:85.6mm;height:54mm;border:1.5px solid #06223b;border-radius:3.5mm;overflow:hidden;background:#f8fafc;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 3px 10px rgba(0,0,0,0.12);font-family:Arial,sans-serif;">
          <div style="background:#06223b;color:#facc15;padding:1.8mm 3mm;display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:6.2pt;font-weight:800;letter-spacing:0.3px;">TERMO DE USO &amp; CONTROLE DE EQUIPAMENTOS</span>
            <div style="display:flex;align-items:center;gap:4px;">
              <img src="${branding.backLogoUrl}" alt="Logo" style="width:16px;height:16px;object-fit:contain;" />
              <strong style="font-size:7pt;color:#ffffff;">SIGE-Tech</strong>
            </div>
          </div>

          <div style="padding:2.4mm 3.2mm;font-size:5.9pt;color:#1e293b;line-height:1.35;flex:1;display:flex;flex-direction:column;justify-content:center;gap:1.4mm;">
            <p style="margin:0;">1. Esta credencial é pessoal e intransferível para retirada e devolução de Chromebooks, tablets e equipamentos pedagógicos na Unidade Escolar.</p>
            <p style="margin:0;">2. O QR Code da frente contém exclusivamente o <strong>RA</strong> do estudante para leitura óptica rápida em sala de aula.</p>
            <p style="margin:0;">3. Em caso de perda ou extravio, comunicar imediatamente à Secretaria ou ao PROATI da escola.</p>
          </div>

          <div style="padding:1.5mm 3.2mm 2.4mm 3.2mm;border-top:1px dashed #94a3b8;display:flex;justify-content:space-between;align-items:flex-end;font-size:5.5pt;color:#475569;">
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
