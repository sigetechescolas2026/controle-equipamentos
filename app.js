// ==========================================================================
// app.js — SIGE-Tech (Orquestrador de Vistas, Brasão Escolar & Logo Carteirinhas)
// ==========================================================================

/**
 * 1. BRASÃO OFICIAL DO ESTADO DE SÃO PAULO (PADRÃO DA ESCOLA)
 */
window.DEFAULT_SP_CREST_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 300" width="260" height="300">
  <polygon points="130,8 142,42 178,42 149,63 160,97 130,76 100,97 111,63 82,42 118,42" fill="#94a3b8" stroke="#1e293b" stroke-width="3"/>
  <polygon points="130,8 130,76 160,97 149,63 178,42 142,42" fill="#cbd5e1"/>
  <path d="M68,90 C32,125 32,195 75,232" fill="none" stroke="#15803d" stroke-width="11" stroke-linecap="round"/>
  <path d="M192,90 C228,125 228,195 185,232" fill="none" stroke="#15803d" stroke-width="11" stroke-linecap="round"/>
  <circle cx="48" cy="130" r="6" fill="#eab308"/><circle cx="44" cy="162" r="6" fill="#eab308"/><circle cx="54" cy="195" r="6" fill="#eab308"/>
  <circle cx="212" cy="130" r="6" fill="#eab308"/><circle cx="216" cy="162" r="6" fill="#eab308"/><circle cx="206" cy="195" r="6" fill="#eab308"/>
  <path d="M68,85 H192 V175 C192,216 130,244 130,244 C130,244 68,216 68,175 Z" fill="#dc2626" stroke="#1e293b" stroke-width="4"/>
  <text x="95" y="148" font-family="Georgia, serif" font-size="54" font-weight="bold" fill="#ffffff" stroke="#1e293b" stroke-width="1.5" text-anchor="middle">S</text>
  <text x="165" y="148" font-family="Georgia, serif" font-size="54" font-weight="bold" fill="#ffffff" stroke="#1e293b" stroke-width="1.5" text-anchor="middle">P</text>
  <rect x="125" y="102" width="10" height="82" rx="2" fill="#f8fafc" stroke="#1e293b" stroke-width="2"/>
  <polygon points="125,102 130,90 135,102" fill="#f8fafc" stroke="#1e293b" stroke-width="2"/>
  <rect x="112" y="184" width="36" height="7" rx="2" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/>
  <rect x="126" y="191" width="8" height="16" fill="#cbd5e1" stroke="#1e293b" stroke-width="2"/>
  <path d="M24,236 Q130,266 236,236 L228,266 Q130,294 32,266 Z" fill="#dc2626" stroke="#1e293b" stroke-width="3"/>
  <text x="130" y="264" font-family="Arial, sans-serif" font-size="12.5" font-weight="bold" fill="#ffffff" letter-spacing="0.8" text-anchor="middle">PRO BRASILIA FIANT EXIMIA</text>
</svg>
`);

/**
 * 2. LOGOTIPO OFICIAL "SALA DO FUTURO" CODIFICADO EM SVG (PADRÃO DAS CARTEIRINHAS)
 */
window.DEFAULT_SALA_FUTURO_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">
  <!-- Figura Esquerda (Menino em Vermelho) -->
  <path d="M98,16 C112,16 122,26 122,40 C122,54 111,64 98,64 C85,64 76,53 76,40 C76,34 78,28 73,21 C71,18 75,15 81,18 C87,20 92,16 98,16 Z" fill="#e11d1d"/>
  <path d="M44,88 C62,88 76,84 89,75 C106,63 128,44 155,14 C157,12 158,15 156,22 C148,48 134,76 116,95 L114,136 L126,170 C127,174 121,176 118,172 L99,144 L83,174 C80,178 74,175 75,170 L83,131 L81,100 C66,101 51,97 42,91 C40,89 41,88 44,88 Z" fill="#e11d1d"/>
  <!-- Figura Direita (Menina em Vermelho) -->
  <path d="M214,24 C228,24 238,35 238,50 C238,58 235,64 231,67 L234,73 L197,71 C195,64 195,55 196,46 C197,33 204,24 214,24 Z" fill="#e11d1d"/>
  <path d="M166,15 C182,36 196,55 207,69 L228,72 C242,84 257,90 274,90 C277,90 277,92 274,94 C262,99 249,101 236,99 L246,138 L228,139 L236,166 C237,171 231,173 228,168 L214,141 L199,170 C196,174 190,172 191,167 L199,138 L186,136 L195,97 C182,77 171,50 164,21 C163,16 164,13 166,15 Z" fill="#e11d1d"/>
  <!-- Tipografia SALA DO FUTURO -->
  <text x="160" y="232" font-family="'Arial Rounded MT Bold', 'Trebuchet MS', Arial, sans-serif" font-size="48" font-weight="900" fill="#09090b" letter-spacing="2" text-anchor="middle">SALA DO</text>
  <text x="160" y="290" font-family="'Arial Rounded MT Bold', 'Trebuchet MS', Arial, sans-serif" font-size="52" font-weight="900" fill="#09090b" letter-spacing="2.5" text-anchor="middle">FUTURO</text>
</svg>
`);

/**
 * Helper genérico para comprimir imagens enviadas sem estourar o localStorage.
 */
function compressCrestImageFile(file, maxSize = 220) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        let w = img.width;
        let h = img.height;
        if (w > maxSize || h > maxSize) {
          if (w > h) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          } else {
            w = Math.round((w * maxSize) / h);
            h = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png', 0.9));
      };
      img.onerror = () => reject(new Error('Arquivo de imagem inválido ou corrompido.'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });
}

// ==========================================================================
// GERENCIAMENTO DO BRASÃO DA ESCOLA (CADASTRO / IDENTIDADE)
// ==========================================================================
window.getSchoolCrestDataUrl = function (school) {
  const sc = school || (typeof window.getSchool === 'function' ? window.getSchool() : null);
  if (sc && sc.crestLogo && typeof sc.crestLogo === 'string' && sc.crestLogo.startsWith('data:image')) {
    return sc.crestLogo;
  }
  return window.DEFAULT_SP_CREST_SVG;
};

window.renderSchoolCrestManagerUI = function () {
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  const currentSrc = window.getSchoolCrestDataUrl(sc);
  const hasCustom = !!(sc && sc.crestLogo);

  document.querySelectorAll('.sige-school-crest-preview').forEach(img => {
    img.src = currentSrc;
  });
  document.querySelectorAll('.sige-school-crest-status').forEach(badge => {
    badge.textContent = hasCustom ? 'Logo Personalizado Ativo' : 'Brasão Padrão (Estado de SP)';
    badge.style.background = hasCustom ? '#dbeafe' : '#f1f5f9';
    badge.style.color = hasCustom ? '#1e40af' : '#475569';
  });
  document.querySelectorAll('.sige-btn-restore-crest').forEach(btn => {
    btn.style.display = hasCustom ? 'inline-flex' : 'none';
  });

  document.querySelectorAll('#schoolIdentityName').forEach(nameInput => {
    const formContainer = nameInput.closest('form') || nameInput.closest('.card-box') || nameInput.parentElement?.parentElement;
    if (!formContainer || formContainer.querySelector('.sige-crest-box')) return;

    const box = document.createElement('div');
    box.className = 'sige-crest-box';
    box.style.cssText = 'display:flex;align-items:center;gap:16px;padding:14px 16px;margin-bottom:16px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;flex-wrap:wrap;';
    box.innerHTML = `
      <div style="width:76px;height:86px;border-radius:8px;border:1px solid #e2e8f0;background:#ffffff;display:flex;align-items:center;justify-content:center;padding:6px;flex-shrink:0;">
        <img class="sige-school-crest-preview" src="${currentSrc}" alt="Brasão Institucional" style="max-width:100%;max-height:100%;object-fit:contain;">
      </div>
      <div style="flex:1;min-width:220px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <strong style="font-size:14px;color:#0f172a;">Brasão / Logotipo Institucional</strong>
          <span class="sige-school-crest-status" style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:${hasCustom ? '#dbeafe' : '#f1f5f9'};color:${hasCustom ? '#1e40af' : '#475569'};">
            ${hasCustom ? 'Logo Personalizado Ativo' : 'Brasão Padrão (Estado de SP)'}
          </span>
        </div>
        <p style="margin:0 0 10px 0;font-size:12px;color:#64748b;">
          Exibido nos cabeçalhos, relatórios PDF e documentos da escola. Substitua por outra imagem quando necessário sem afetar os cadastros.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;margin:0;display:inline-flex;align-items:center;gap:6px;">
            🖼️ Substituir Imagem
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="display:none;" onchange="window.handleSchoolCrestUpload(event)">
          </label>
          <button type="button" class="btn btn-outline btn-sm sige-btn-restore-crest" style="display:${hasCustom ? 'inline-flex' : 'none'};align-items:center;gap:6px;color:#dc2626;border-color:#fca5a5;" onclick="window.restoreDefaultSchoolCrest()">
            ↩️ Restaurar Brasão SP
          </button>
        </div>
      </div>
    `;
    formContainer.insertBefore(box, formContainer.firstChild);
  });
};

window.handleSchoolCrestUpload = async function (event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  if (!sc) {
    alert('Nenhuma Unidade Escolar ativa selecionada.');
    if (event.target) event.target.value = '';
    return;
  }
  try {
    sc.crestLogo = await compressCrestImageFile(file, 220);
    if (typeof window.saveAppState === 'function') window.saveAppState();
    window.renderSchoolCrestManagerUI();
    if (typeof window.notify === 'function') window.notify('Brasão/logotipo atualizado com sucesso!', 'success');
  } catch (err) {
    alert('Não foi possível aplicar a imagem: ' + err.message);
  } finally {
    if (event.target) event.target.value = '';
  }
};

window.restoreDefaultSchoolCrest = function () {
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  if (!sc) return;
  delete sc.crestLogo;
  if (typeof window.saveAppState === 'function') window.saveAppState();
  window.renderSchoolCrestManagerUI();
  if (typeof window.notify === 'function') window.notify('Brasão padrão do Estado de São Paulo restaurado!', 'info');
};

// ==========================================================================
// GERENCIAMENTO DO LOGO "SALA DO FUTURO" NAS CARTEIRINHAS (INCLUSÃO / EXCLUSÃO)
// ==========================================================================
window.getStudentCardLogoDataUrl = function (school) {
  const sc = school || (typeof window.getSchool === 'function' ? window.getSchool() : null);
  if (sc && sc.cardLogoHidden) return '';
  if (sc && sc.cardLogo && typeof sc.cardLogo === 'string' && sc.cardLogo.startsWith('data:image')) {
    return sc.cardLogo;
  }
  return window.DEFAULT_SALA_FUTURO_SVG;
};

window.renderCardLogoManagerUI = function () {
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  const isHidden = !!(sc && sc.cardLogoHidden);
  const hasCustom = !!(sc && sc.cardLogo && !isHidden);
  const currentSrc = window.getStudentCardLogoDataUrl(sc);

  // Atualiza controles existentes em todas as instâncias de #view-cards
  document.querySelectorAll('#view-cards').forEach(view => {
    let bar = view.querySelector('.sige-card-logo-bar');
    if (!bar) {
      const targetBox = view.querySelector('.card-box') || view;
      bar = document.createElement('div');
      bar.className = 'sige-card-logo-bar';
      bar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;margin-bottom:14px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;flex-wrap:wrap;';
      targetBox.insertBefore(bar, targetBox.firstChild);
    }

    const statusText = isHidden
      ? 'Logo Excluído / Oculto nas Carteirinhas'
      : hasCustom
        ? 'Logo Personalizado Ativo'
        : 'Logo Padrão: Sala do Futuro';

    const statusStyle = isHidden
      ? 'background:#fee2e2;color:#991b1b;'
      : hasCustom
        ? 'background:#dbeafe;color:#1e40af;'
        : 'background:#dcfce7;color:#166534;';

    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
        <div style="width:54px;height:54px;border-radius:8px;border:1px solid #e2e8f0;background:#ffffff;display:flex;align-items:center;justify-content:center;padding:4px;flex-shrink:0;">
          ${currentSrc
            ? `<img src="${currentSrc}" alt="Logo Carteirinha" style="max-width:100%;max-height:100%;object-fit:contain;">`
            : `<span style="font-size:10px;color:#94a3b8;text-align:center;line-height:1.1;">Sem<br>Logo</span>`
          }
        </div>
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:13px;color:#0f172a;">Logotipo das Carteirinhas</strong>
            <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;${statusStyle}">${statusText}</span>
          </div>
          <p style="margin:2px 0 0 0;font-size:11.5px;color:#64748b;">
            Exibido automaticamente nas carteirinhas dos alunos. Você pode substituir por outro logo ou excluir quando necessário.
          </p>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <label class="btn btn-secondary btn-sm" style="cursor:pointer;margin:0;display:inline-flex;align-items:center;gap:5px;">
          🖼️ ${isHidden ? 'Incluir Outro Logo' : 'Substituir Logo'}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="display:none;" onchange="window.handleCardLogoUpload(event)">
        </label>
        ${!isHidden ? `
          <button type="button" class="btn btn-danger btn-sm" onclick="window.removeStudentCardLogo()">
            🗑️ Excluir Logo
          </button>
        ` : ''}
        ${(isHidden || hasCustom) ? `
          <button type="button" class="btn btn-outline btn-sm" style="border-color:#94a3b8;color:#1e293b;" onclick="window.restoreDefaultCardLogo()">
            ↩️ Restaurar Sala do Futuro
          </button>
        ` : ''}
      </div>
    `;
  });

  window.injectLogoIntoRenderedCards();
};

/**
 * Injeta ou remove o logotipo nas carteirinhas já renderizadas no DOM.
 */
window.injectLogoIntoRenderedCards = function () {
  const logoSrc = window.getStudentCardLogoDataUrl();
  const cardSelectors = [
    '#view-cards .student-card',
    '#view-cards .id-card',
    '#view-cards .carteirinha-card',
    '#cardsPreviewGrid > div',
    '#cardsContainer > div'
  ];
  const cards = document.querySelectorAll(cardSelectors.join(','));

  cards.forEach(card => {
    // Evita aplicar na barra de controle
    if (card.classList.contains('sige-card-logo-bar')) return;

    const existingBadge = card.querySelector('.sige-card-sf-logo');
    if (!logoSrc) {
      if (existingBadge) existingBadge.remove();
      return;
    }

    if (existingBadge) {
      const img = existingBadge.querySelector('img');
      if (img && img.src !== logoSrc) img.src = logoSrc;
      return;
    }

    // Garante posicionamento relativo no cartão para ancorar o logo no canto superior direito
    const computedPos = window.getComputedStyle(card).position;
    if (computedPos === 'static') {
      card.style.position = 'relative';
    }

    const logoWrap = document.createElement('div');
    logoWrap.className = 'sige-card-sf-logo';
    logoWrap.style.cssText = 'position:absolute;top:10px;right:12px;width:48px;height:48px;background:#ffffff;border-radius:8px;padding:3px;box-shadow:0 1px 4px rgba(0,0,0,0.12);display:flex;align-items:center;justify-content:center;z-index:5;pointer-events:none;';
    logoWrap.innerHTML = `<img src="${logoSrc}" alt="Sala do Futuro" style="max-width:100%;max-height:100%;object-fit:contain;">`;
    card.appendChild(logoWrap);
  });
};

window.handleCardLogoUpload = async function (event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  if (!sc) {
    alert('Nenhuma Unidade Escolar ativa selecionada.');
    if (event.target) event.target.value = '';
    return;
  }
  try {
    sc.cardLogo = await compressCrestImageFile(file, 200);
    sc.cardLogoHidden = false;
    if (typeof window.saveAppState === 'function') window.saveAppState();
    window.renderCardLogoManagerUI();
    if (typeof window.notify === 'function') window.notify('Logotipo das carteirinhas atualizado!', 'success');
  } catch (err) {
    alert('Erro ao carregar logotipo: ' + err.message);
  } finally {
    if (event.target) event.target.value = '';
  }
};

window.removeStudentCardLogo = function () {
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  if (!sc) return;
  sc.cardLogoHidden = true;
  if (typeof window.saveAppState === 'function') window.saveAppState();
  window.renderCardLogoManagerUI();
  if (typeof window.notify === 'function') window.notify('Logotipo removido das carteirinhas.', 'info');
};

window.restoreDefaultCardLogo = function () {
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  if (!sc) return;
  delete sc.cardLogo;
  sc.cardLogoHidden = false;
  if (typeof window.saveAppState === 'function') window.saveAppState();
  window.renderCardLogoManagerUI();
  if (typeof window.notify === 'function') window.notify('Logotipo "Sala do Futuro" restaurado nas carteirinhas!', 'success');
};

// ==========================================================================
// ORQUESTRAÇÃO DE VISTAS E INICIALIZAÇÃO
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

  document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  window.refreshAllTablesAndViews();
};

window.refreshAllTablesAndViews = function () {
  const renderers = [
    'renderDashboardAndLogs',
    'renderInventoryView',
    'renderClassesView',
    'renderLoansView',
    'renderBookingsView',
    'renderCustodyView',
    'renderLabelsView',
    'renderCardsView',
    'renderSchoolCrestManagerUI',
    'renderCardLogoManagerUI'
  ];
  renderers.forEach(fnName => {
    if (typeof window[fnName] === 'function') {
      try { window[fnName](); } catch (e) {}
    }
  });
};

window.saveSchoolIdentity = function () {
  const sc = typeof window.getSchool === 'function' ? window.getSchool() : null;
  if (!sc) {
    alert('Nenhuma Unidade Escolar ativa.');
    return;
  }
  const getVal = (id) => (document.getElementById(id)?.value || '').trim();
  sc.name = getVal('schoolIdentityName') || sc.name;
  sc.cie = getVal('schoolIdentityCie') || sc.cie;
  sc.de = getVal('schoolIdentityDe') || sc.de;
  sc.city = getVal('schoolIdentityCity');
  sc.phone = getVal('schoolIdentityPhone');
  sc.email = getVal('schoolIdentityEmail');
  sc.address = getVal('schoolIdentityAddress');

  if (typeof window.saveAppState === 'function') window.saveAppState();
  if (typeof window.populateSchoolSwitcher === 'function') window.populateSchoolSwitcher();
  if (typeof window.renderAdminSchoolsTable === 'function') window.renderAdminSchoolsTable();
  window.renderSchoolCrestManagerUI();
  if (typeof window.notify === 'function') window.notify('Dados institucionais e brasão atualizados!', 'success');
};

window.initAuthenticatedSession = function () {
  window.refreshAllTablesAndViews();
};

document.addEventListener('DOMContentLoaded', async () => {
  if ('serviceWorker' in navigator) {
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      regs.forEach(r => r.unregister());
    } catch (e) {}
  }

  if (typeof window.syncFromSupabase === 'function') {
    try { await window.syncFromSupabase(); } catch (e) {}
  }

  if (typeof window.populateLoginSchoolSelector === 'function') {
    window.populateLoginSchoolSelector();
  }

  const sess = window.appState?.currentSession;
  if (sess && (sess.isSuperAdmin || sess.userId)) {
    if (typeof window.enterAuthenticatedApp === 'function') {
      window.enterAuthenticatedApp(sess);
    }
  }

  window.renderSchoolCrestManagerUI();
  window.renderCardLogoManagerUI();

  // Observa mudanças na aba de carteirinhas para manter o logo sincronizado ao trocar de turma
  const cardsView = document.getElementById('view-cards');
  if (cardsView && typeof MutationObserver !== 'undefined') {
    const obs = new MutationObserver(() => {
      window.injectLogoIntoRenderedCards();
    });
    obs.observe(cardsView, { childList: true, subtree: true });
  }
});