// ==========================================================================
// service-cards.js — SIGE-Tech v62 (Layout Oficial Azul Marinho CR-80)
// ==========================================================================

(function () {
  // 1. Brasão Oficial do Estado de São Paulo em SVG Data-URI (sempre carrega)
  const DEFAULT_BRASAO_SP_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 150">
      <defs>
        <linearGradient id="shieldGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d92626"/>
          <stop offset="100%" stop-color="#8b1111"/>
        </linearGradient>
      </defs>
      <path d="M30 116 C12 96, 10 60, 28 36" fill="none" stroke="#22c55e" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M110 116 C128 96, 130 60, 112 36" fill="none" stroke="#22c55e" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="18" cy="76" r="3.5" fill="#ef4444"/>
      <circle cx="21" cy="56" r="3.5" fill="#ef4444"/>
      <circle cx="122" cy="76" r="3.5" fill="#ef4444"/>
      <circle cx="119" cy="56" r="3.5" fill="#ef4444"/>
      <polygon points="70,4 74,15 86,15 76,22 80,33 70,26 60,33 64,22 54,15 66,15" fill="#facc15" stroke="#854d0e" stroke-width="1"/>
      <path d="M36 32 H104 V76 C104 104, 70 122, 70 122 C70 122, 36 104, 36 76 Z" fill="url(#shieldGrad)" stroke="#ffffff" stroke-width="3"/>
      <line x1="70" y1="38" x2="70" y2="112" stroke="#ffffff" stroke-width="4"/>
      <line x1="54" y1="54" x2="86" y2="54" stroke="#facc15" stroke-width="4"/>
      <text x="47" y="86" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="20">S</text>
      <text x="78" y="86" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="20">P</text>
      <rect x="14" y="120" width="112" height="19" rx="4" fill="#071930" stroke="#facc15" stroke-width="1.5"/>
      <text x="70" y="133" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="800" font-size="8.2">PRO BRASILIA FIANT EXIMIA</text>
    </svg>
  `);

  // 2. Logo SEDUC-SP + Governo de São Paulo (Rodapé Esquerdo)
  const DEFAULT_SEDUC_LOGO_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 36">
      <text x="2" y="15" fill="#ffffff" font-family="Arial, sans-serif" font-weight="800" font-size="10.5" letter-spacing="0.3">SECRETARIA</text>
      <text x="2" y="28" fill="#ffffff" font-family="Arial, sans-serif" font-weight="800" font-size="10.5" letter-spacing="0.3">DA EDUCAÇÃO</text>
      <polygon points="84,6 98,6 107,18 98,30 84,30 93,18" fill="#e11d48"/>
      <polygon points="98,6 105,6 114,18 105,30 98,30 107,18" fill="#ffffff"/>
      <text x="120" y="16" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="12" letter-spacing="0.4">SÃO PAULO</text>
      <text x="120" y="27" fill="#cbd5e1" font-family="Arial, sans-serif" font-weight="700" font-size="7.5" letter-spacing="0.3">GOVERNO DO ESTADO</text>
    </svg>
  `);

  // 3. Logo Sala do Futuro (Rodapé Direito)
  const DEFAULT_SALA_FUTURO_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 135 36">
      <circle cx="12" cy="11" r="3.2" fill="#f97316"/>
      <path d="M6 26 C6 18, 18 18, 18 26" fill="none" stroke="#f97316" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="24" cy="11" r="3.2" fill="#ef4444"/>
      <path d="M18 26 C18 18, 30 18, 30 26" fill="none" stroke="#ef4444" stroke-width="2.6" stroke-linecap="round"/>
      <text x="37" y="16" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="10.5">SALA DO</text>
      <text x="37" y="28" fill="#ffffff" font-family="Arial, sans-serif" font-weight="900" font-size="10.5">FUTURO</text>
    </svg>
  `);

  function getSchoolBranding(school) {
    const b = school?.branding || {};
    return {
      brasaoUrl: b.brasaoUrl || DEFAULT_BRASAO_SP_SVG,
      seducLogoUrl: b.seducLogoUrl || DEFAULT_SEDUC_LOGO_SVG,
      salaFuturoLogoUrl: b.salaFuturoLogoUrl || DEFAULT_SALA_FUTURO_SVG,
      hasCustomBrasao: Boolean(b.brasaoUrl),
      hasCustomSeduc: Boolean(b.seducLogoUrl),
      hasCustomSalaFuturo: Boolean(b.salaFuturoLogoUrl)
    };
  }

  // Limpa o RA mantendo apenas números e dígito (ex: "114816877-1 / SP" -> "114816877-1")
  function cleanRaOnly(rawRa) {
    let v = String(rawRa || '').trim();
    v = v.replace(/^RA[:\s]*/i, '');
    v = v.replace(/\s*\/\s*SP$/i, '');
    return v.trim();
  }

  // Gera e-mails institucionais Google e Microsoft SP automaticamente a partir do RA caso não estejam preenchidos
  function buildInstitutionalEmails(student, raClean) {
    const rawEmail = String(student?.email || '').trim();
    const digitsOnly = raClean.replace(/[^0-9]/g, '');
    const paddedRa = digitsOnly ? digitsOnly.padStart(14, '0') : '';

    let googleEmail = student?.googleEmail || '';
    let msEmail = student?.msEmail || '';

    if (rawEmail) {
      if (rawEmail.includes('@al.educacao.sp.gov.br')) {
        googleEmail = rawEmail;
        if (!msEmail) msEmail = rawEmail.replace('@al.educacao.sp.gov.br', '@aluno.educacao.sp.gov.br');
      } else if (rawEmail.includes('@aluno.educacao.sp.gov.br')) {
        msEmail = rawEmail;
        if (!googleEmail) googleEmail = rawEmail.replace('@aluno.educacao.sp.gov.br', '@al.educacao.sp.gov.br');
      } else {
        googleEmail = rawEmail;
      }
    }

    if (!googleEmail && paddedRa) googleEmail = `${paddedRa}sp@al.educacao.sp.gov.br`;
    if (!msEmail && paddedRa) msEmail = `${paddedRa}sp@aluno.educacao.sp.gov.br`;

    return { googleEmail, msEmail };
  }

  // URL confiável de QR Code com margem branca obrigatória (qzone=2) e ECC=M para leitura instantânea
  function buildQrUrl(raOnly) {
    const clean = cleanRaOnly(raOnly) || '000000000-0';
    return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&ecc=M&qzone=2&color=000000&bgcolor=ffffff&data=${encodeURIComponent(clean)}`;
  }

  // Abre/fecha painel de ajuste de Brasão e Logos
  window.toggleCardBrandingPanel = function () {
    const panel = document.getElementById('cardBrandingPanel');
    if (panel) {
      panel.classList.toggle('hidden');
    }
  };

  // Upload de Brasão SP, Logo SEDUC-SP ou Logo Sala do Futuro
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
      if (typeof notify === 'function') notify('Imagem aplicada nas carteirinhas!', 'success');
    };
    reader.readAsDataURL(file);
  };

  // Remove uma imagem específica voltando ao padrão oficial
  window.removeSingleSchoolCardAsset = function (fieldKey) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s || !s.branding) return;
    delete s.branding[fieldKey];
    if (typeof saveAppState === 'function') saveAppState();
    window.renderCardsView();
    if (typeof notify === 'function') notify('Imagem removida. Padrão oficial restaurado.', 'info');
  };

  window.resetSchoolCardAssets = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    s.branding = {};
    if (typeof saveAppState === 'function') saveAppState();
    window.renderCardsView();
    if (typeof notify === 'function') notify('Brasão e logotipos restaurados para o padrão oficial.', 'info');
  };

  // Dispara seletor de foto para um aluno específico
  window.triggerStudentPhotoUpload = function (classId, studentId) {
    const input = document.getElementById(`photo-input-${classId}-${studentId}`);
    if (input) {
      input.value = '';
      input.click();
    }
  };

  // Salva foto do aluno com redimensionamento leve para caber no localStorage/nuvem
  window.handleStudentPhotoSelected = function (event, classId, studentId) {
    const file = event?.target?.files?.[0];
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!file || !s) return;

    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
    if (!stu) return;

    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        const maxW = 240;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        stu.photoUrl = canvas.toDataURL('image/jpeg', 0.85);
        if (typeof saveAppState === 'function') saveAppState();
        window.renderCardsView();
        if (typeof notify === 'function') notify(`Foto de ${stu.name} salva na carteirinha!`, 'success');
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Remove foto do aluno
  window.removeStudentPhoto = function (classId, studentId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    const cls = (s.classes || []).find(c => String(c.id) === String(classId));
    const stu = (cls?.students || []).find(st => String(st.id) === String(studentId));
    if (!stu) return;
    delete stu.photoUrl;
    if (typeof saveAppState === 'function') saveAppState();
    window.renderCardsView();
    if (typeof notify === 'function') notify(`Foto de ${stu.name} removida.`, 'info');
  };

  // Monta HTML da carteirinha CR-80 Frente e Verso (Layout Oficial Azul Marinho)
  function buildSingleCardHtml(student, cls, school, isPrintMode) {
    const branding = getSchoolBranding(school);
    const schoolName = escapeHtml(school?.name || 'UNIDADE ESCOLAR ESTADUAL');
    const schoolCie = escapeHtml(school?.cie || '000000');
    const className = escapeHtml(cls?.name || 'TURMA');
    const period = escapeHtml(cls?.period || 'Noite');
    const stuName = escapeHtml(student?.name || 'ESTUDANTE');
    const raClean = cleanRaOnly(student?.ra);
    const raDisplay = escapeHtml(raClean || '-');
    const callNum = escapeHtml(String(student?.callNum || ''));
    const emails = buildInstitutionalEmails(student, raClean);
    const qrSrc = buildQrUrl(raClean);
    const currentYear = new Date().getFullYear();

    const photoHtml = student?.photoUrl
      ? `<img src="${student.photoUrl}" alt="${stuName}" style="width:100%;height:100%;object-fit:cover;display:block;" />`
      : `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;color:#cbd5e1;text-align:center;padding:2px;">
           <span style="font-size:13pt;line-height:1;">📷</span>
           <span style="font-size:5.5pt;font-weight:700;margin-top:2px;">Sem Foto</span>
         </div>`;

    const screenButtonsHtml = isPrintMode ? '' : `
      <div class="no-print" style="display:flex;gap:4px;flex-shrink:0;">
        <button type="button" onclick="triggerStudentPhotoUpload('${cls.id}', '${student.id}')" style="background:rgba(255,255,255,0.14);color:#ffffff;border:1px solid rgba(255,255,255,0.28);border-radius:4px;padding:2px 6px;font-size:6.5pt;font-weight:700;cursor:pointer;">📷 Foto</button>
        ${student?.photoUrl ? `<button type="button" onclick="removeStudentPhoto('${cls.id}', '${student.id}')" title="Remover foto" style="background:rgba(220,38,38,0.85);color:#ffffff;border:none;border-radius:4px;padding:2px 5px;font-size:6.5pt;font-weight:700;cursor:pointer;">✕</button>` : ''}
        <button type="button" onclick="printSingleStudentCard('${cls.id}', '${student.id}')" style="background:#16a34a;color:#ffffff;border:none;border-radius:4px;padding:2px 7px;font-size:6.5pt;font-weight:800;cursor:pointer;">🖨️ Unitário</button>
      </div>
      <input type="file" id="photo-input-${cls.id}-${student.id}" accept="image/*" style="display:none;" onchange="handleStudentPhotoSelected(event, '${cls.id}', '${student.id}')" />
    `;

    const photoOverlayActionHtml = isPrintMode ? '' : `
      <div class="no-print" onclick="triggerStudentPhotoUpload('${cls.id}', '${student.id}')" style="position:absolute;bottom:0;left:0;right:0;background:rgba(7,25,48,0.85);color:#ffffff;font-size:5.4pt;font-weight:800;text-align:center;padding:1.5px 0;cursor:pointer;border-top:1px solid rgba(255,255,255,0.2);">
        🖼️ Alterar
      </div>
    `;

    return `
      <div class="cr80-pair-wrapper" style="margin-bottom:18px;page-break-inside:avoid;">
        ${isPrintMode ? '' : `
        <div class="no-print" style="display:grid;grid-template-columns:1fr 1fr;gap:14px;max-width:182mm;margin:0 auto 4px auto;text-align:center;">
          <div>
            <div style="font-size:11px;font-weight:900;color:#0f172a;letter-spacing:0.4px;">FRENTE</div>
            <div style="font-size:10px;color:#64748b;">Frente da Carteirinha</div>
          </div>
          <div>
            <div style="font-size:11px;font-weight:900;color:#0f172a;letter-spacing:0.4px;">VERSO</div>
            <div style="font-size:10px;color:#64748b;">Verso da Carteirinha</div>
          </div>
        </div>`}

        <div class="cr80-pair" style="display:flex;flex-wrap:wrap;gap:14px;justify-content:center;">
          
          <!-- ================= FRENTE CR-80 (85.6mm x 54mm) ================= -->
          <div class="cr80-card cr80-front" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;background:linear-gradient(180deg,#0c4a8e 0%,#0b3b70 100%);display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 4px 12px rgba(7,25,48,0.28);font-family:Arial,Helvetica,sans-serif;border:1px solid #071930;">
            
            <!-- Topo Azul Marinho Escuro + Brasão SP -->
            <div style="background:#071930;padding:1.8mm 2.6mm;display:flex;align-items:center;justify-content:space-between;gap:2mm;border-bottom:1.6px solid #facc15;">
              <div style="display:flex;align-items:center;gap:2mm;min-width:0;flex:1;">
                <img src="${branding.brasaoUrl}" alt="Brasão SP" style="width:8.5mm;height:9.2mm;object-fit:contain;flex-shrink:0;" />
                <div style="min-width:0;flex:1;">
                  <div style="font-size:6.8pt;font-weight:900;color:#facc15;line-height:1.12;text-transform:uppercase;">${schoolName}</div>
                  <div style="font-size:5.3pt;font-weight:700;color:#e2e8f0;line-height:1.15;margin-top:0.4mm;">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${schoolCie} • ${currentYear}</div>
                </div>
              </div>
              ${screenButtonsHtml}
            </div>

            <!-- Corpo Azul com Foto 3x4 + Dados Legíveis + QR Code -->
            <div style="padding:1.8mm 2.6mm;display:flex;align-items:center;justify-content:space-between;gap:2.2mm;flex:1;">
              
              <!-- Quadro Foto do Aluno -->
              <div style="position:relative;width:16.5mm;height:21.5mm;border:1.3px solid rgba(255,255,255,0.55);border-radius:2mm;background:#08274d;overflow:hidden;flex-shrink:0;">
                ${photoHtml}
                ${photoOverlayActionHtml}
              </div>

              <!-- Dados do Estudante com Letras Claras e de Alta Visibilidade -->
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:0.7mm;">
                <div style="font-size:7.6pt;font-weight:900;color:#ffffff;line-height:1.14;text-transform:uppercase;word-break:break-word;">${stuName}</div>
                <div style="font-size:6.2pt;font-weight:800;color:#fde047;">Turma: <span style="color:#ffffff;">${className} - ${period}</span> • Nº: <span style="color:#ffffff;">${callNum}</span></div>
                <div style="font-size:6.6pt;font-weight:900;color:#fde047;font-family:Consolas,monospace;">RA: <span style="color:#ffffff;">${raDisplay} / SP</span></div>
                <div style="font-size:5.1pt;font-weight:700;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Google: <span style="color:#e0f2fe;font-weight:600;">${escapeHtml(emails.googleEmail)}</span></div>
                <div style="font-size:5.1pt;font-weight:700;color:#fde047;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Microsoft: <span style="color:#e0f2fe;font-weight:600;">${escapeHtml(emails.msEmail)}</span></div>
              </div>

              <!-- QR Code Branco Sólido com Margem Silenciosa contendo SOMENTE o RA -->
              <div style="background:#ffffff;padding:1.2mm;border-radius:2mm;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,0.25);">
                <img src="${qrSrc}" alt="QR ${raDisplay}" style="width:18.5mm;height:18.5mm;display:block;image-rendering:pixelated;" />
              </div>
            </div>

            <!-- Rodapé Azul Marinho Escuro com Logos SEDUC-SP e Sala do Futuro -->
            <div style="background:#071930;padding:1.2mm 2.8mm;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,0.14);">
              <img src="${branding.seducLogoUrl}" alt="Secretaria da Educação SP" style="height:5.2mm;max-width:38mm;object-fit:contain;display:block;" />
              <div style="display:flex;align-items:center;gap:1.6mm;">
                <img src="${branding.salaFuturoLogoUrl}" alt="Sala do Futuro" style="height:5mm;max-width:24mm;object-fit:contain;display:block;" />
                <span style="color:rgba(255,255,255,0.35);font-size:7pt;">|</span>
                <span style="color:#ffffff;font-size:5.6pt;font-weight:900;letter-spacing:0.3px;">SIGE-TECH</span>
              </div>
            </div>
          </div>

          <!-- ================= VERSO CR-80 (85.6mm x 54mm) ================= -->
          <div class="cr80-card cr80-back" style="width:85.6mm;height:54mm;border-radius:3.5mm;overflow:hidden;background:linear-gradient(180deg,#0c4a8e 0%,#0b3b70 100%);display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 4px 12px rgba(7,25,48,0.28);font-family:Arial,Helvetica,sans-serif;border:1px solid #071930;">
            
            <!-- Topo Verso -->
            <div style="background:#071930;padding:2.2mm 3mm;display:flex;justify-content:space-between;align-items:center;border-bottom:1.6px solid #facc15;">
              <span style="font-size:7.4pt;font-weight:900;color:#ffffff;letter-spacing:0.3px;">REGRAS DE USO DO EQUIPAMENTO</span>
              <span style="font-size:7.6pt;font-weight:900;color:#facc15;">${currentYear}</span>
            </div>

            <!-- Regras em Lista Clara e Legível -->
            <div style="padding:2mm 3.4mm;flex:1;display:flex;flex-direction:column;justify-content:center;gap:1.5mm;font-size:6.1pt;color:#f1f5f9;line-height:1.3;">
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Uso pedagógico:</strong> utilizar o equipamento exclusivamente para atividades escolares orientadas pelo professor.</span>
              </div>
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Cuidado e conservação:</strong> não remover etiquetas patrimoniais, não apoiar objetos pesados e manter as mãos limpas.</span>
              </div>
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Devolução obrigatória:</strong> devolver o aparelho ao final da aula no estado em que recebeu.</span>
              </div>
              <div style="display:flex;gap:1.5mm;align-items:flex-start;">
                <span style="color:#facc15;font-weight:900;">•</span>
                <span><strong style="color:#facc15;">Avaria ou extravio:</strong> comunicar imediatamente o professor, a Gestão ou o PROATI.</span>
              </div>
            </div>

            <!-- Rodapé Verso com Logos SEDUC-SP e Sala do Futuro -->
            <div style="background:#071930;padding:1.2mm 2.8mm;display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(255,255,255,0.14);">
              <img src="${branding.seducLogoUrl}" alt="Secretaria da Educação SP" style="height:5.2mm;max-width:38mm;object-fit:contain;display:block;" />
              <div style="display:flex;align-items:center;gap:1.6mm;">
                <img src="${branding.salaFuturoLogoUrl}" alt="Sala do Futuro" style="height:5mm;max-width:24mm;object-fit:contain;display:block;" />
                <span style="color:rgba(255,255,255,0.35);font-size:7pt;">|</span>
                <span style="color:#ffffff;font-size:5.6pt;font-weight:900;letter-spacing:0.3px;">SIGE-TECH</span>
              </div>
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
      container.innerHTML = '<p class="muted-hint" style="margin-top:12px;">Cadastre uma turma e importe os alunos no módulo <strong>Turmas &amp; Alunos</strong> para gerar as carteirinhas.</p>';
      return;
    }

    const prev = sel.value;
    sel.innerHTML = s.classes.map(c => `<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')} • ${(c.students || []).length} alunos)</option>`).join('');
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
      <div style="margin-top:14px;">
        ${students.map(st => buildSingleCardHtml(st, cls, s, false)).join('')}
      </div>
    `;
  };

  function openPrintWindow(title, cardsHtml) {
    const win = window.open('', '_blank', 'width=980,height=780');
    if (!win) {
      alert('Permita pop-ups no navegador para abrir a folha A4 de impressão das carteirinhas.');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4 portrait; margin: 10mm; }
          body {
            font-family: Arial, Helvetica, sans-serif;
            margin: 0;
            padding: 0;
            background: #ffffff;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .toolbar {
            padding: 12px 16px;
            background: #071930;
            color: #ffffff;
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 14px;
          }
          @media print {
            .toolbar, .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <strong>${escapeHtml(title)}</strong>
          <button onclick="window.print()" style="padding:8px 18px;background:#facc15;color:#071930;border:none;border-radius:6px;font-weight:900;cursor:pointer;">🖨️ Imprimir Folha A4</button>
        </div>
        ${cardsHtml}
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
    if (!cls || !stu) return;

    openPrintWindow(
      `Carteirinha CR-80 - ${stu.name} (${cls.name})`,
      buildSingleCardHtml(stu, cls, s, true)
    );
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

    openPrintWindow(
      `Carteirinhas CR-80 • ${s.name} • ${cls.name} (${students.length} alunos)`,
      students.map(st => buildSingleCardHtml(st, cls, s, true)).join('')
    );
  };
})();
