// ==========================================================================
// SIGE-Tech v52 • Orquestrador Principal de Views, Dashboard e Parque Ao Vivo
// ==========================================================================

function filterSidebarModules(query) {
  const q = String(query || '').trim().toLowerCase();
  document.querySelectorAll('.main-nav .nav-btn').forEach(btn => {
    const txt = (btn.textContent || '').toLowerCase();
    btn.style.display = (!q || txt.includes(q)) ? '' : 'none';
  });
}

function updateHeaderAndPermissionsUI() {
  const sess = window.appState?.currentSession;
  const sc = typeof getSchool === 'function' ? getSchool() : null;
  const isAdmin = typeof isCurrentUserAdmin === 'function' ? isCurrentUserAdmin() : false;

  const nameEl = document.getElementById('headerSchoolName');
  const metaEl = document.getElementById('headerSchoolMeta');
  const logoImg = document.getElementById('headerSchoolLogo');
  const logoPh = document.getElementById('headerSchoolLogoPlaceholder');

  if (sc) {
    if (nameEl) nameEl.textContent = sc.name || 'SIGE-Tech v52';
    if (metaEl) metaEl.textContent = `CIE: ${sc.cie || '-'} • ${sc.de || 'Diretoria de Ensino'}`;
    if (sc.logoDataUrl && logoImg) {
      logoImg.src = sc.logoDataUrl;
      logoImg.classList.remove('hidden');
      if (logoPh) logoPh.classList.add('hidden');
    } else {
      if (logoImg) logoImg.classList.add('hidden');
      if (logoPh) logoPh.classList.remove('hidden');
    }
  } else {
    if (nameEl) nameEl.textContent = 'SIGE-Tech v52';
    if (metaEl) metaEl.textContent = 'Administração Central • Multi-Escola';
  }

  // Controles exclusivos de administradores
  document.querySelectorAll('.admin-only-control').forEach(el => {
    el.classList.toggle('hidden', !isAdmin);
  });

  const navAdmin = document.getElementById('navBtnAdmin');
  const tileAdmin = document.getElementById('tileBtnAdmin');
  if (navAdmin) navAdmin.classList.toggle('hidden', !isAdmin);
  if (tileAdmin) tileAdmin.classList.toggle('hidden', !isAdmin);

  const teacherBanner = document.getElementById('teacherClassRestrictionBanner');
  if (teacherBanner) teacherBanner.classList.toggle('hidden', isAdmin);

  const masterNotice = document.getElementById('masterOnlySchoolsNotice');
  if (masterNotice) masterNotice.classList.toggle('hidden', !!sess?.isSuperAdmin);
}

function renderDashboard() {
  const sc = typeof getSchool === 'function' ? getSchool() : null;
  const equips = sc?.equipments || [];
  const loans = sc?.loans || [];

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  setTxt('kpiTotalEquip', equips.length);
  setTxt('kpiAvailEquip', equips.filter(e => e.status === 'disponivel').length);
  setTxt('kpiLoanedEquip', equips.filter(e => e.status === 'emprestado').length);
  setTxt('kpiCustodyEquip', equips.filter(e => e.status === 'posse').length);
  setTxt('kpiMaintEquip', equips.filter(e => ['manutencao', 'danificado', 'baixado'].includes(e.status)).length);

  // Distribuição por Categoria
  const catBox = document.getElementById('dashboardCategoryBars');
  if (catBox) {
    if (!equips.length) {
      catBox.innerHTML = '<p class="muted-hint">Nenhum equipamento cadastrado no inventário.</p>';
    } else {
      const counts = {};
      equips.forEach(e => {
        const cat = e.category || 'Outro';
        counts[cat] = (counts[cat] || 0) + 1;
      });
      const maxVal = Math.max(...Object.values(counts), 1);
      catBox.innerHTML = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, qty]) => {
          const pct = Math.round((qty / maxVal) * 100);
          return `
            <div style="margin-bottom:10px;">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:3px;">
                <strong>${escapeHtml(cat)}</strong>
                <span>${qty} un. (${Math.round((qty / equips.length) * 100)}%)</span>
              </div>
              <div style="background:#e2e8f0;border-radius:999px;height:8px;overflow:hidden;">
                <div style="background:#092544;width:${pct}%;height:100%;border-radius:999px;"></div>
              </div>
            </div>
          `;
        }).join('');
    }
  }

  // Ranking de Turmas
  const rankBox = document.getElementById('dashboardTopClassesList');
  if (rankBox) {
    if (!loans.length) {
      rankBox.innerHTML = '<p class="muted-hint">Nenhum empréstimo registrado ainda.</p>';
    } else {
      const classCounts = {};
      loans.forEach(l => {
        const cls = l.className || 'Turma não informada';
        classCounts[cls] = (classCounts[cls] || 0) + 1;
      });
      rankBox.innerHTML = Object.entries(classCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([cls, qty], idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-bottom:1px solid #f1f5f9;">
            <span><strong>#${idx + 1}</strong> ${escapeHtml(cls)}</span>
            <span class="badge badge-info">${qty} usos</span>
          </div>
        `).join('');
    }
  }
}

function renderCrossTeacherAllocationBoards() {
  const sc = typeof getSchool === 'function' ? getSchool() : null;
  const equips = sc?.equipments || [];
  const activeLoans = (sc?.loans || []).filter(l => l.status === 'ativo');

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  setTxt('homeKpiTotal', equips.length);
  setTxt('homeKpiInUse', equips.filter(e => e.status === 'emprestado' || e.status === 'posse').length);
  setTxt('homeKpiAvail', equips.filter(e => e.status === 'disponivel').length);
  setTxt('homeKpiMaint', equips.filter(e => ['manutencao', 'danificado', 'baixado'].includes(e.status)).length);

  const groups = {};
  activeLoans.forEach(l => {
    const teacher = l.teacherName || 'Professor não informado';
    const cls = l.className || 'Turma não informada';
    const lessons = Array.isArray(l.lessons) && l.lessons.length
      ? l.lessons.join(', ')
      : (l.lesson || 'Aula em curso');
    const key = `${teacher}__${cls}__${lessons}`;
    if (!groups[key]) {
      groups[key] = { teacher, cls, lessons, items: [] };
    }
    groups[key].items.push(l.patrimony || l.equipmentName || l.equipmentId);
  });

  const groupList = Object.values(groups);
  const html = !groupList.length
    ? '<p class="muted-hint" style="padding:8px 0;">Nenhum equipamento alocado em sala neste momento. Todo o parque disponível está livre.</p>'
    : groupList.map(g => `
        <div class="alloc-card">
          <div class="alloc-card-header">
            <strong>👩‍🏫 ${escapeHtml(g.teacher)}</strong>
            <span class="badge badge-info">${g.items.length} equip.</span>
          </div>
          <div class="alloc-card-meta">
            🎓 <strong>Turma:</strong> ${escapeHtml(g.cls)}<br/>
            ⏰ <strong>Aulas:</strong> ${escapeHtml(g.lessons)}
          </div>
          <div class="alloc-equip-tags">
            ${g.items.map(p => `<span class="alloc-equip-pill">${escapeHtml(p)}</span>`).join('')}
          </div>
        </div>
      `).join('');

  ['homeActiveSummaryBoxes', 'crossTeacherLiveBoard', 'activePosseGroupedCards'].forEach(boxId => {
    const box = document.getElementById(boxId);
    if (box) box.innerHTML = html;
  });

  const teacherSel = document.getElementById('activeLoansTeacherFilter');
  if (teacherSel) {
    const cur = teacherSel.value;
    const uniqueTeachers = [...new Set(activeLoans.map(l => l.teacherName).filter(Boolean))].sort();
    teacherSel.innerHTML = '<option value="">Todos os Professores</option>' +
      uniqueTeachers.map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    teacherSel.value = cur;
  }
}

window.refreshAllTablesAndViews = function () {
  updateHeaderAndPermissionsUI();
  renderCrossTeacherAllocationBoards();
  renderDashboard();

  const safeCall = (fnName) => {
    if (typeof window[fnName] === 'function') {
      try { window[fnName](); } catch (e) { console.warn(`Aviso em ${fnName}:`, e); }
    }
  };

  safeCall('populateRoomSelectors');
  safeCall('renderRoomSessionTable');
  safeCall('renderActiveLoans');
  safeCall('populateBookingSelectors');
  safeCall('renderBookingsView');
  safeCall('populateCustodyEquipmentSelect');
  safeCall('renderCustodyView');
  safeCall('renderInventory');
  safeCall('renderClassesGrid');
  safeCall('populateCardsClassFilter');
  safeCall('renderStudentCardsView');
  safeCall('renderLabelsView');
  safeCall('populateReportFilters');
  safeCall('renderReports');
  safeCall('renderLogs');
  safeCall('renderAdminSchoolsTable');
  safeCall('renderAdminUsersTable');
  safeCall('renderAdminSubjectsAndSlots');
  safeCall('loadSchoolIdentityFields');
};

window.switchView = function (viewName) {
  document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
  document.querySelectorAll('.main-nav .nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  const target = document.getElementById('view-' + viewName);
  if (target) target.classList.add('active');

  if (viewName === 'home' || viewName === 'loans' || viewName === 'activeposse') {
    renderCrossTeacherAllocationBoards();
  }
  if (viewName === 'dashboard') renderDashboard();
  if (viewName === 'admin' && typeof renderAdminAllSections === 'function') {
    renderAdminAllSections();
  }
};

window.initAuthenticatedSession = function () {
  updateHeaderAndPermissionsUI();
  if (typeof populateSchoolSwitcher === 'function') populateSchoolSwitcher();
  if (typeof renderAdminAllSections === 'function') renderAdminAllSections();
  refreshAllTablesAndViews();
};

// Boot inicial leve e resiliente
window.addEventListener('DOMContentLoaded', () => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  if (typeof hydrateStateFromLocalStorage === 'function') {
    hydrateStateFromLocalStorage();
  }

  if (typeof populateLoginSchoolSelector === 'function') {
    populateLoginSchoolSelector();
  }

  // Restaura sessão ativa se existir e não estiver bloqueada
  const sess = window.appState?.currentSession;
  if (sess && (sess.isSuperAdmin || sess.userId)) {
    if (typeof enterAuthenticatedApp === 'function') {
      enterAuthenticatedApp(sess);
    }
  }
});
