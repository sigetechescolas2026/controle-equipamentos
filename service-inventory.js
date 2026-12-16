function ensureInventoryFilterSetup() {
  ['inventoryStatusFilter', 'invStatusFilter'].forEach(id => {
    getAllEls(id).forEach(statusSelect => {
      if (!statusSelect.dataset.bound) {
        statusSelect.dataset.bound = '1';
        statusSelect.addEventListener('change', () => window.renderInventoryView());
      }
    });
  });

  ['inventorySearchInput', 'invSearchInput'].forEach(id => {
    getAllEls(id).forEach(searchInput => {
      if (!searchInput.dataset.bound) {
        searchInput.dataset.bound = '1';
        searchInput.addEventListener('input', () => window.renderInventoryView());
      }
    });
  });
}