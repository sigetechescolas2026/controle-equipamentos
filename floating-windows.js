// ==========================================================================
// floating-windows.js — Opção 3: Janelas Flutuantes Modulares + Dock Inferior
// Com Chave Instantânea de Downgrade para Layout Padrão (1 clique / localStorage)
// ==========================================================================

(function () {
  const MODE_STORAGE_KEY = 'sigetech_layout_mode_v53'; // 'floating' | 'classic'

  const VIEW_META = {
    home:        { title: 'Início (Acesso Rápido)', icon: '🏠' },
    loans:       { title: 'Controle em Sala', icon: '📋' },
    activeposse: { title: 'Posse Atual (Tempo Real)', icon: '📍' },
    bookings:    { title: 'Agendamentos', icon: '📅' },
    custody:     { title: 'Termo de Posse', icon: '🔑' },
    dashboard:   { title: 'Painel Geral', icon: '📊' },
    inventory:   { title: 'Inventário Geral', icon: '📦' },
    classes:     { title: 'Turmas & Alunos', icon: '🎓' },
    cards:       { title: 'Carteirinhas', icon: '🪪' },
    labels:      { title: 'Etiquetas QR Code', icon: '🏷️' },
    reports:     { title: 'Relatórios & PDF', icon: '📑' },
    logs:        { title: 'Log de Auditoria', icon: '🛡️' },
    admin:       { title: 'Administração', icon: '⚙️' }
  };

  window.sigeWindowManager = {
    mode: localStorage.getItem(MODE_STORAGE_KEY) || 'floating',
    openWindows: [],      // ['loans', 'activeposse', ...]
    minimizedWindows: [], // ['inventory', ...]
    activeWindow: null,
    zCounter: 300
  };

  function isFloatingActive() {
    return window.sigeWindowManager.mode === 'floating';
  }

  function ensureDockAndToggleUI() {
    // 1. Botão de alternância rápida (Downgrade / Upgrade) na Topbar
    const topbarRight = document.querySelector('.topbar-right');
    if (topbarRight && !document.getElementById('btnToggleLayoutMode')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btnToggleLayoutMode';
      btn.className = 'btn btn-outline-light btn-sm';
      btn.style.marginRight = '6px';
      btn.title = 'Alternar entre Janelas Flutuantes (Opção 3) e Layout Clássico';
      btn.onclick = window.toggleSigeLayoutMode;
      topbarRight.insertBefore(btn, topbarRight.firstChild);
    }

    // 2. Barra Dock Inferior Translúcida
    if (!document.getElementById('sigeFloatingDock')) {
      const dock = document.createElement('div');
      dock.id = 'sigeFloatingDock';
      dock.className = 'sige-floating-dock hidden';
      document.body.appendChild(dock);
    }

    updateLayoutToggleButton();
  }

  function updateLayoutToggleButton() {
    const btn = document.getElementById('btnToggleLayoutMode');
    if (!btn) return;
    if (isFloatingActive()) {
      btn.innerHTML = '↩️ Modo Clássico';
      btn.title = 'Fazer downgrade imediato para o layout clássico de tela única';
    } else {
      btn.innerHTML = '🪟 Janelas Flutuantes';
      btn.title = 'Ativar layout de Janelas Flutuantes (Opção 3)';
    }
  }

  function injectWindowHeader(section, viewName) {
    if (section.querySelector('.sige-win-titlebar')) return;
    const meta = VIEW_META[viewName] || { title: viewName, icon: '📄' };
    const bar = document.createElement('div');
    bar.className = 'sige-win-titlebar';
    bar.innerHTML = `
      <div class="sige-win-title">
        <span>${meta.icon}</span>
        <strong>${meta.title}</strong>
        <span class="sige-win-badge">Módulo Ativo</span>
      </div>
      <div class="sige-win-actions">
        <button type="button" class="sige-win-btn" title="Minimizar para a barra inferior" onclick="event.stopPropagation(); window.minimizeFloatingWindow('${viewName}')">—</button>
        <button type="button" class="sige-win-btn" title="Expandir / Restaurar tamanho" onclick="event.stopPropagation(); window.toggleMaximizeFloatingWindow('${viewName}')">▢</button>
        <button type="button" class="sige-win-btn sige-win-close" title="Fechar janela" onclick="event.stopPropagation(); window.closeFloatingWindow('${viewName}')">×</button>
      </div>
    `;

    // Suporte a arrastar janela pelo cabeçalho (desktop)
    let isDragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
    bar.addEventListener('mousedown', (e) => {
      if (!isFloatingActive() || section.classList.contains('sige-win-maximized')) return;
      if (e.target.closest('button')) return;
      isDragging = true;
      window.focusFloatingWindow(viewName);
      const rect = section.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      section.style.position = 'fixed';
      section.style.margin = '0';
      section.style.left = origLeft + 'px';
      section.style.top = origTop + 'px';
      document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const newLeft = Math.max(10, Math.min(window.innerWidth - 220, origLeft + dx));
      const newTop = Math.max(58, Math.min(window.innerHeight - 100, origTop + dy));
      section.style.left = newLeft + 'px';
      section.style.top = newTop + 'px';
    });

    document.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        document.body.style.userSelect = '';
      }
    });

    section.addEventListener('mousedown', () => {
      if (isFloatingActive()) window.focusFloatingWindow(viewName);
    });

    section.insertBefore(bar, section.firstChild);
  }

  function renderDock() {
    const dock = document.getElementById('sigeFloatingDock');
    if (!dock) return;
    const wm = window.sigeWindowManager;

    if (!isFloatingActive() || wm.openWindows.length === 0) {
      dock.classList.add('hidden');
      return;
    }

    dock.classList.remove('hidden');
    let html = `<span class="sige-dock-label">Módulos Abertos &amp; Minimizados:</span>`;
    wm.openWindows.forEach(v => {
      const meta = VIEW_META[v] || { title: v, icon: '📄' };
      const isMin = wm.minimizedWindows.includes(v);
      const isFocused = wm.activeWindow === v && !isMin;
      html += `
        <button type="button" class="sige-dock-item ${isFocused ? 'focused' : ''} ${isMin ? 'minimized' : ''}"
                onclick="window.restoreOrFocusFloatingWindow('${v}')">
          <span class="sige-dock-dot"></span>
          <span>${meta.icon} ${meta.title}</span>
          <small>${isMin ? 'Minimizado' : 'Ativo'}</small>
        </button>
      `;
    });
    html += `
      <button type="button" class="sige-dock-clear" onclick="window.closeAllFloatingWindows()" title="Fechar todas as janelas">
        Limpar Tela
      </button>
    `;
    dock.innerHTML = html;
  }

  window.focusFloatingWindow = function (viewName) {
    const wm = window.sigeWindowManager;
    wm.activeWindow = viewName;
    wm.zCounter += 1;
    const sec = document.getElementById('view-' + viewName);
    if (sec) {
      sec.style.zIndex = wm.zCounter;
      document.querySelectorAll('.view-section.sige-floating-win').forEach(el => el.classList.remove('sige-win-focused'));
      sec.classList.add('sige-win-focused');
    }
    renderDock();
  };

  window.minimizeFloatingWindow = function (viewName) {
    const wm = window.sigeWindowManager;
    if (!wm.minimizedWindows.includes(viewName)) {
      wm.minimizedWindows.push(viewName);
    }
    const sec = document.getElementById('view-' + viewName);
    if (sec) sec.classList.add('hidden');
    if (wm.activeWindow === viewName) {
      const remaining = wm.openWindows.filter(v => !wm.minimizedWindows.includes(v));
      wm.activeWindow = remaining[remaining.length - 1] || null;
    }
    renderDock();
  };

  window.restoreOrFocusFloatingWindow = function (viewName) {
    const wm = window.sigeWindowManager;
    wm.minimizedWindows = wm.minimizedWindows.filter(v => v !== viewName);
    const sec = document.getElementById('view-' + viewName);
    if (sec) sec.classList.remove('hidden');
    window.focusFloatingWindow(viewName);
  };

  window.toggleMaximizeFloatingWindow = function (viewName) {
    const sec = document.getElementById('view-' + viewName);
    if (!sec) return;
    const isMax = sec.classList.toggle('sige-win-maximized');
    if (isMax) {
      sec.dataset.prevLeft = sec.style.left || '';
      sec.dataset.prevTop = sec.style.top || '';
      sec.style.left = '';
      sec.style.top = '';
    } else {
      sec.style.left = sec.dataset.prevLeft || '';
      sec.style.top = sec.dataset.prevTop || '';
    }
    window.focusFloatingWindow(viewName);
  };

  window.closeFloatingWindow = function (viewName) {
    const wm = window.sigeWindowManager;
    wm.openWindows = wm.openWindows.filter(v => v !== viewName);
    wm.minimizedWindows = wm.minimizedWindows.filter(v => v !== viewName);
    const sec = document.getElementById('view-' + viewName);
    if (sec) {
      sec.classList.add('hidden');
      sec.classList.remove('sige-floating-win', 'sige-win-focused', 'sige-win-maximized');
      sec.style.position = '';
      sec.style.left = '';
      sec.style.top = '';
      sec.style.zIndex = '';
    }
    document.querySelector(`.nav-btn[data-view="${viewName}"]`)?.classList.remove('active');
    if (wm.openWindows.length === 0) {
      document.querySelector('.nav-btn[data-view="home"]')?.classList.add('active');
    }
    renderDock();
  };

  window.closeAllFloatingWindows = function () {
    [...window.sigeWindowManager.openWindows].forEach(v => window.closeFloatingWindow(v));
  };

  // Sobrescrita não-destrutiva do switchView original
  function wrapSwitchView() {
    const originalSwitchView = window.switchView;
    window.switchView = function (viewName) {
      ensureDockAndToggleUI();

      // Se estiver no modo clássico (Downgrade ativo), executa comportamento 100% original
      if (!isFloatingActive()) {
        document.body.classList.remove('sige-mode-floating');
        document.querySelectorAll('.view-section').forEach(sec => {
          sec.classList.remove('sige-floating-win', 'sige-win-focused', 'sige-win-maximized');
          sec.style.position = '';
          sec.style.left = '';
          sec.style.top = '';
          sec.style.zIndex = '';
        });
        if (typeof originalSwitchView === 'function') {
          return originalSwitchView(viewName);
        }
        document.querySelectorAll('.view-section').forEach(s => s.classList.add('hidden'));
        document.getElementById('view-' + viewName)?.classList.remove('hidden');
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === viewName));
        return;
      }

      // MODO OPÇÃO 3: JANELAS FLUTUANTES
      document.body.classList.add('sige-mode-floating');
      const homeSec = document.getElementById('view-home');
      if (homeSec) {
        homeSec.classList.remove('hidden');
        homeSec.classList.add('active');
      }

      // Clicar em "Início" minimiza as janelas para mostrar o painel de botões flutuantes limpo
      if (viewName === 'home') {
        window.sigeWindowManager.openWindows.forEach(v => window.minimizeFloatingWindow(v));
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === 'home'));
        return;
      }

      const targetSec = document.getElementById('view-' + viewName);
      if (!targetSec) return;

      const wm = window.sigeWindowManager;
      const isNew = !wm.openWindows.includes(viewName);
      if (isNew) {
        wm.openWindows.push(viewName);
      }
      wm.minimizedWindows = wm.minimizedWindows.filter(v => v !== viewName);

      injectWindowHeader(targetSec, viewName);
      targetSec.classList.remove('hidden');
      targetSec.classList.add('active', 'sige-floating-win');

      // Posicionamento em cascata inteligente para não cobrir totalmente a janela anterior
      if (isNew && !targetSec.style.left) {
        const idx = wm.openWindows.length - 1;
        const offsetLeft = Math.min(260 + idx * 42, window.innerWidth - 680);
        const offsetTop = Math.min(115 + idx * 34, 240);
        targetSec.style.position = 'fixed';
        targetSec.style.left = Math.max(245, offsetLeft) + 'px';
        targetSec.style.top = offsetTop + 'px';
      }

      document.querySelectorAll('.nav-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.view === viewName || wm.openWindows.includes(b.dataset.view));
      });

      // Atualiza dados do módulo sem esconder os demais
      if (typeof window.refreshAllTablesAndViews === 'function') {
        try { window.refreshAllTablesAndViews(); } catch (e) {}
      }

      window.focusFloatingWindow(viewName);
    };
  }

  // Botão e Atalho de Downgrade / Upgrade Instantâneo
  window.toggleSigeLayoutMode = function () {
    const wm = window.sigeWindowManager;
    if (isFloatingActive()) {
      wm.mode = 'classic';
      localStorage.setItem(MODE_STORAGE_KEY, 'classic');
      const lastView = wm.activeWindow || 'home';
      wm.openWindows = [];
      wm.minimizedWindows = [];
      renderDock();
      updateLayoutToggleButton();
      window.switchView(lastView);
      if (typeof window.showToast === 'function') {
        window.showToast('Downgrade aplicado: Layout Clássico ativado.', 'info');
      }
    } else {
      wm.mode = 'floating';
      localStorage.setItem(MODE_STORAGE_KEY, 'floating');
      updateLayoutToggleButton();
      window.switchView('home');
      if (typeof window.showToast === 'function') {
        window.showToast('Layout Janelas Flutuantes (Opção 3) ativado!', 'success');
      }
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    wrapSwitchView();
    ensureDockAndToggleUI();
    if (isFloatingActive()) {
      document.body.classList.add('sige-mode-floating');
    }
  });
})();
