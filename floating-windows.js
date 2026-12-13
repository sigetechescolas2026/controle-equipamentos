// ==========================================================================
// floating-windows.js — SIGE-Tech v56 (Janelas Flutuantes Modulares + Dock)
// ==========================================================================

(function () {
  const MODE_STORAGE_KEY = 'sigetech_layout_mode_v53';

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
    openWindows: [],
    minimizedWindows: [],
    activeWindow: null,
    zCounter: 300
  };

  function isFloatingActive() {
    return window.sigeWindowManager.mode === 'floating';
  }

  function findLogoutButton() {
    return Array.from(document.querySelectorAll('button')).find(
      b => b.id === 'btnLogout' || (b.textContent || '').trim() === 'Sair'
    );
  }

  function ensureDockAndToggleUI() {
    if (!document.getElementById('btnToggleLayoutMode')) {
      const logoutBtn = findLogoutButton();
      const container = logoutBtn?.parentElement || document.querySelector('.topbar-right');
      if (container) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btnToggleLayoutMode';
        btn.style.cssText = 'margin-right:8px;padding:6px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.35);background:rgba(255,255,255,0.14);color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
        btn.onclick = window.toggleSigeLayoutMode;
        if (logoutBtn && logoutBtn.parentElement === container) {
          container.insertBefore(btn, logoutBtn);
        } else {
          container.appendChild(btn);
        }
      }
    }

    if (!document.getElementById('sigeFloatingDock') && document.body) {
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
      btn.title = 'Alternar para o layout clássico de tela única';
    } else {
      btn.innerHTML = '🪟 Janelas Flutuantes';
      btn.title = 'Ativar layout de Janelas Flutuantes';
    }
  }

  function refreshSpecificView(viewName, targetSec) {
    if (typeof window.refreshAllTablesAndViews === 'function') {
      try { window.refreshAllTablesAndViews(); } catch (e) {}
    }
    if (viewName === 'loans') {
      if (typeof window.syncClassroomControlWindow === 'function') {
        try { window.syncClassroomControlWindow(targetSec); } catch (e) {}
      }
      if (typeof window.renderLoansView === 'function') {
        try { window.renderLoansView(); } catch (e) {}
      }
    } else if (viewName === 'classes') {
      if (typeof window.renderClassesView === 'function') {
        try { window.renderClassesView(); } catch (e) {}
      }
    } else if (viewName === 'cards') {
      if (typeof window.renderCardsView === 'function') {
        try { window.renderCardsView(targetSec); } catch (e) {}
      }
    } else if (viewName === 'inventory') {
      if (typeof window.renderInventoryView === 'function') {
        try { window.renderInventoryView(); } catch (e) {}
      }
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
        <span class="sige-win-badge">Janela Ativa</span>
      </div>
      <div class="sige-win-actions">
        <button type="button" class="sige-win-btn" title="Minimizar para a barra inferior" onclick="event.stopPropagation(); window.minimizeFloatingWindow('${viewName}')">—</button>
        <button type="button" class="sige-win-btn" title="Expandir / Restaurar tamanho" onclick="event.stopPropagation(); window.toggleMaximizeFloatingWindow('${viewName}')">▢</button>
        <button type="button" class="sige-win-btn sige-win-close" title="Fechar janela" onclick="event.stopPropagation(); window.closeFloatingWindow('${viewName}')">×</button>
      </div>
    `;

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
      const newLeft = Math.max(10, Math.min(window.innerWidth - 220, origLeft + (e.clientX - startX)));
      const newTop = Math.max(58, Math.min(window.innerHeight - 100, origTop + (e.clientY - startY)));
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
      refreshSpecificView(viewName, sec);
    }
    renderDock();
  };

  window.minimizeFloatingWindow = function (viewName) {
    const wm = window.sigeWindowManager;
    if (!wm.minimizedWindows.includes(viewName)) wm.minimizedWindows.push(viewName);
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
    document.querySelectorAll(`[data-view="${viewName}"]`).forEach(el => el.classList.remove('active'));
    if (wm.openWindows.length === 0) {
      document.querySelectorAll('[data-view="home"]').forEach(el => el.classList.add('active'));
    }
    renderDock();
  };

  window.closeAllFloatingWindows = function () {
    [...window.sigeWindowManager.openWindows].forEach(v => window.closeFloatingWindow(v));
  };

  function wrapSwitchView() {
    if (window.__sigeSwitchViewWrapped) return;
    const originalSwitchView = window.switchView;
    window.__sigeSwitchViewWrapped = true;

    window.switchView = function (viewName) {
      ensureDockAndToggleUI();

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
          const res = originalSwitchView(viewName);
          refreshSpecificView(viewName, document.getElementById('view-' + viewName));
          return res;
        }
        document.querySelectorAll('.view-section').forEach(s => s.classList.add('hidden'));
        const target = document.getElementById('view-' + viewName);
        if (target) {
          target.classList.remove('hidden');
          refreshSpecificView(viewName, target);
        }
        return;
      }

      document.body.classList.add('sige-mode-floating');
      const homeSec = document.getElementById('view-home');
      if (homeSec) {
        homeSec.classList.remove('hidden');
        homeSec.classList.add('active');
      }

      if (viewName === 'home') {
        window.sigeWindowManager.openWindows.forEach(v => window.minimizeFloatingWindow(v));
        document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === 'home'));
        return;
      }

      const targetSec = document.getElementById('view-' + viewName);
      if (!targetSec) return;

      const wm = window.sigeWindowManager;
      const isNew = !wm.openWindows.includes(viewName);
      if (isNew) wm.openWindows.push(viewName);
      wm.minimizedWindows = wm.minimizedWindows.filter(v => v !== viewName);

      injectWindowHeader(targetSec, viewName);
      targetSec.classList.remove('hidden');
      targetSec.classList.add('active', 'sige-floating-win');

      if (isNew && !targetSec.style.left) {
        const idx = wm.openWindows.length - 1;
        const offsetLeft = Math.min(265 + idx * 42, Math.max(250, window.innerWidth - 720));
        const offsetTop = Math.min(115 + idx * 34, 240);
        targetSec.style.position = 'fixed';
        targetSec.style.left = offsetLeft + 'px';
        targetSec.style.top = offsetTop + 'px';
      }

      document.querySelectorAll('[data-view]').forEach(b => {
        b.classList.toggle('active', b.dataset.view === viewName || wm.openWindows.includes(b.dataset.view));
      });

      window.focusFloatingWindow(viewName);
    };
  }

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
      if (typeof window.showToast === 'function') window.showToast('Layout Clássico ativado.', 'info');
    } else {
      wm.mode = 'floating';
      localStorage.setItem(MODE_STORAGE_KEY, 'floating');
      updateLayoutToggleButton();
      window.switchView('home');
      if (typeof window.showToast === 'function') window.showToast('Layout Janelas Flutuantes ativado!', 'success');
    }
  };

  function boot() {
    wrapSwitchView();
    ensureDockAndToggleUI();
    if (isFloatingActive()) document.body.classList.add('sige-mode-floating');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  setTimeout(boot, 600);
  setTimeout(boot, 1800);
})();