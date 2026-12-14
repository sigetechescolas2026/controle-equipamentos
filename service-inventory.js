// ==========================================================================
// BLINDAGEM DE MODAIS E ESCOLA ATIVA (RESOLVE + NOVA TURMA E + NOVO EQUIPAMENTO)
// ==========================================================================

(function enforceModalVisibilityFix() {
  // Injeta regra CSS de alta prioridade para garantir que TODO modal abra na frente de tudo
  if (!document.getElementById('sigeModalForceFixStyle')) {
    const st = document.createElement('style');
    st.id = 'sigeModalForceFixStyle';
    st.textContent = `
      .modal-backdrop:not(.hidden) {
        display: flex !important;
        visibility: visible !important;
        opacity: 1 !important;
        position: fixed !important;
        inset: 0 !important;
        z-index: 99999 !important;
        background: rgba(15, 23, 42, 0.72) !important;
        align-items: center !important;
        justify-content: center !important;
        pointer-events: auto !important;
      }
      .modal-backdrop:not(.hidden) .modal-card {
        display: block !important;
        visibility: visible !important;
        opacity: 1 !important;
        position: relative !important;
        z-index: 100000 !important;
        background: #ffffff !important;
        color: #0f172a !important;
        border-radius: 12px !important;
        padding: 20px 24px !important;
        max-height: 90vh !important;
        overflow-y: auto !important;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.45) !important;
      }
    `;
    document.head.appendChild(st);
  }
})();

// Garante que SEMPRE exista uma Unidade Escolar ativa (cria padrão se o banco estiver vazio)
function guaranteeSchoolExists() {
  if (!window.appState) {
    window.appState = { schools: [], activeSchoolId: null };
  }
  if (!Array.isArray(window.appState.schools)) {
    window.appState.schools = [];
  }
  if (window.appState.schools.length === 0) {
    const defaultSchool = {
      id: 'sch_default_' + Date.now(),
      name: 'Unidade Escolar Principal',
      cie: '000000',
      de: 'Diretoria de Ensino',
      equipments: [],
      classes: [],
      loans: [],
      bookings: [],
      custodies: [],
      users: [],
      logs: []
    };
    window.appState.schools.push(defaultSchool);
    window.appState.activeSchoolId = defaultSchool.id;
    if (typeof window.saveAppState === 'function') window.saveAppState();
    if (typeof window.populateSchoolSwitcher === 'function') window.populateSchoolSwitcher();
  }
  const activeId = window.appState.currentSession?.schoolId || window.appState.activeSchoolId || window.appState.schools[0].id;
  const sc = window.appState.schools.find(x => String(x.id) === String(activeId)) || window.appState.schools[0];
  window.appState.activeSchoolId = sc.id;
  if (!Array.isArray(sc.equipments)) sc.equipments = [];
  if (!Array.isArray(sc.classes)) sc.classes = [];
  return sc;
}

// Sobrescreve openModal e closeModal para forçar exibição imediata acima de qualquer janela flutuante
window.openModal = function (id) {
  const el = document.getElementById(id);
  if (!el) {
    alert('Erro interno: janela de formulário "' + id + '" não encontrada no HTML.');
    return;
  }
  el.classList.remove('hidden');
  el.style.setProperty('display', 'flex', 'important');
  el.style.setProperty('z-index', '99999', 'important');
  el.style.setProperty('opacity', '1', 'important');
  el.style.setProperty('visibility', 'visible', 'important');
  const firstInput = el.querySelector('input:not([type="hidden"]), select');
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
};

window.closeModal = function (id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('hidden');
  el.style.setProperty('display', 'none', 'important');
};

// Re-vincula abrir modal de Nova Turma e Novo Equipamento usando guaranteeSchoolExists()
window.openNewClassModal = function () {
  guaranteeSchoolExists();
  const nameEl = document.getElementById('newClassNameInput');
  const perEl = document.getElementById('newClassPeriodSelect');
  if (nameEl) nameEl.value = '';
  if (perEl) perEl.value = 'Manhã';
  window.openModal('newClassModal');
};

window.saveNewClass = function () {
  const s = guaranteeSchoolExists();
  const name = (document.getElementById('newClassNameInput')?.value || '').trim();
  const period = document.getElementById('newClassPeriodSelect')?.value || 'Manhã';
  if (!name) {
    alert('Informe o nome da turma (ex: 1ª Série A - EM).');
    return;
  }
  const cls = { id: 'cls_' + Date.now() + '_' + Math.floor(Math.random() * 999), name, period, students: [] };
  s.classes.push(cls);
  window._selectedClassIdCache = cls.id;
  if (typeof window.saveAppState === 'function') window.saveAppState();
  window.closeModal('newClassModal');
  if (typeof window.renderClassesView === 'function') window.renderClassesView();
  if (typeof window.refreshAllTablesAndViews === 'function') window.refreshAllTablesAndViews();
  if (typeof window.notify === 'function') window.notify(`Turma "${name}" criada com sucesso!`, 'success');
};

window.openEquipModal = function (equipId = '') {
  const s = guaranteeSchoolExists();
  document.getElementById('editEquipIdInput').value = equipId || '';
  document.getElementById('equipModalTitle').textContent = equipId ? '✏️ Editar Equipamento' : '💻 Cadastrar Novo Equipamento';

  if (equipId) {
    const eq = s.equipments.find(e => String(e.id) === String(equipId));
    if (eq) {
      document.getElementById('eqNumInput').value = eq.num || '';
      document.getElementById('eqPatrimonyInput').value = eq.patrimony || '';
      document.getElementById('eqCategoryInput').value = eq.category || 'Chromebook';
      document.getElementById('eqBrandInput').value = eq.brand || '';
      document.getElementById('eqModelInput').value = eq.model || '';
      document.getElementById('eqSerialInput').value = eq.serial || '';
      document.getElementById('eqStatusInput').value = normalizeEquipStatus(eq.status || 'disponivel');
      document.getElementById('eqNotesInput').value = eq.notes || '';
    }
  } else {
    const nextNum = s.equipments.reduce((max, e) => Math.max(max, Number(e.num) || 0), 0) + 1;
    document.getElementById('eqNumInput').value = nextNum;
    document.getElementById('eqPatrimonyInput').value = '';
    document.getElementById('eqCategoryInput').value = 'Chromebook';
    document.getElementById('eqBrandInput').value = '';
    document.getElementById('eqModelInput').value = '';
    document.getElementById('eqSerialInput').value = '';
    document.getElementById('eqStatusInput').value = 'disponivel';
    document.getElementById('eqNotesInput').value = '';
  }
  window.openModal('equipModal');
};