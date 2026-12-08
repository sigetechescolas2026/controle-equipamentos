// service-inventory.js — SIGE-Tech v51 (Inventário em Lote, Garantia, Grade Horária, Disciplinas e Férias)
let pendingEditLockAction = null;
let editingClassId = null;

function requireEditPermission(callback) {
  if (!isCurrentUserAdmin()) {
    notify('Apenas Usuários Master ou Direção podem alterar registros.', 'error');
    return;
  }
  if (!appState.editLockPassword) {
    callback();
    return;
  }
  pendingEditLockAction = callback;
  const inp = document.getElementById('editLockVerifyInput');
  if (inp) inp.value = '';
  document.getElementById('editLockModal')?.classList.remove('hidden');
}

function confirmEditLockPassword() {
  const typed = (document.getElementById('editLockVerifyInput')?.value || '').trim();
  if (typed !== appState.editLockPassword) {
    notify('Senha de permissão de alteração incorreta.', 'error');
    return;
  }
  closeModal('editLockModal');
  const fn = pendingEditLockAction;
  pendingEditLockAction = null;
  if (typeof fn === 'function') fn();
}

function getVisibleEquipmentsForCurrentUser(school) {
  const all = Array.isArray(school?.equipments) ? school.equipments : [];
  if (isCurrentUserAdmin()) return all;
  const uid = appState.currentUser?.id || '';
  return all.filter(eq => {
    const activeCust = getActiveCustodyForEquip(school, eq.id);
    if (eq.status === 'custodia' || activeCust) {
      return activeCust?.holderUserId === uid || eq.assignedTeacherId === uid;
    }
    if (eq.assignedTeacherId && eq.assignedTeacherId !== uid) {
      return false;
    }
    return true;
  });
}

function renderDashboard() {
  const s = getSchool();
  if (!s) return;
  const isAdmin = isCurrentUserAdmin();
  const allVisibleEqs = getVisibleEquipmentsForCurrentUser(s);

  const brandFilterSel = document.getElementById('dashBrandFilter');
  let selectedBrand = 'ALL';
  if (brandFilterSel) {
    const prevBrand = brandFilterSel.value || 'ALL';
    const brands = [...new Set(allVisibleEqs.map(e => String(e.brand || '').trim()).filter(Boolean))].sort();
    brandFilterSel.innerHTML = '<option value="ALL">Todas as Marcas / Modelos</option>' +
      brands.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
    if (prevBrand === 'ALL' || brands.includes(prevBrand)) {
      brandFilterSel.value = prevBrand;
    }
    selectedBrand = brandFilterSel.value || 'ALL';
  }

  const eqs = selectedBrand === 'ALL'
    ? allVisibleEqs
    : allVisibleEqs.filter(e => String(e.brand || '').trim() === selectedBrand);

  const total = eqs.length;
  const disp = eqs.filter(e => e.status === 'disponivel' && !isEquipInActiveCustody(s, e.id) && !e.assignedTeacherId).length;
  const emp = eqs.filter(e => e.status === 'emprestado').length;
  const cust = eqs.filter(e => e.status === 'custodia' || isEquipInActiveCustody(s, e.id)).length;
  const manut = eqs.filter(e => e.status === 'manutencao').length;

  const setTxtVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };
  setTxtVal('kpiTotal', total);
  setTxtVal('kpiDisp', disp);
  setTxtVal('kpiEmp', emp);
  setTxtVal('kpiCust', cust);
  setTxtVal('kpiManut', manut);

  const kpiCustCard = document.getElementById('kpiCustCard');
  if (kpiCustCard) {
    kpiCustCard.classList.toggle('hidden', !isAdmin && cust === 0);
  }

  const activeLoansAll = (s.loans || []).filter(l => {
    if (l.status !== 'emprestado') return false;
    if (selectedBrand === 'ALL') return true;
    return String(l.equipBrand || '').trim() === selectedBrand;
  });

  const profBox = document.getElementById('dashProfessorsNowBox');
  if (profBox) {
    if (!activeLoansAll.length) {
      profBox.innerHTML = '<div style="color:var(--success); font-weight:700; font-size:0.9rem;">✓ Todos os aparelhos livres!</div>';
    } else {
      const groupedByProf = {};
      activeLoansAll.forEach(l => {
        const prof = l.teacherName || 'Docente';
        const cls = l.className || 'Uso Docente';
        const key = `${prof}|||${cls}`;
        if (!groupedByProf[key]) groupedByProf[key] = { prof, cls, period: l.period || '-', count: 0 };
        groupedByProf[key].count++;
      });
      profBox.innerHTML = Object.values(groupedByProf).map(g => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px dashed #e2e8f0; font-size:0.82rem;">
          <span>👩‍🏫 <strong>${escapeHtml(g.prof)}</strong> — ${escapeHtml(g.cls)} (${escapeHtml(g.period)})</span>
          <span class="badge b-amber">${g.count} aparelho(s)</span>
        </div>
      `).join('');
    }
  }

  const freeBalanceBox = document.getElementById('dashFreeBalanceBox');
  if (freeBalanceBox) {
    const freeSalaEqs = eqs.filter(e =>
      e.status === 'disponivel' &&
      !isEquipInActiveCustody(s, e.id) &&
      !e.assignedTeacherId
    );
    if (!freeSalaEqs.length) {
      freeBalanceBox.innerHTML = '<div style="color:var(--muted); font-size:0.84rem;">Nenhum aparelho livre disponível no momento.</div>';
    } else {
      const byBrand = {};
      freeSalaEqs.forEach(e => {
        const label = `${e.category ? e.category + ' ' : ''}${e.brand || 'EQUIPAMENTO'}`;
        byBrand[label] = (byBrand[label] || 0) + 1;
      });
      freeBalanceBox.innerHTML = '<div style="display:flex; flex-wrap:wrap; gap:8px;">' +
        Object.entries(byBrand).map(([lbl, cnt]) =>
          `<span class="badge b-green" style="font-size:0.78rem; padding:5px 10px;">🟢 ${escapeHtml(lbl)}: <strong>${cnt} livre(s)</strong></span>`
        ).join('') +
        '</div>';
    }
  }

  const rtTbody = document.getElementById('dashRealtimeLoansTbody');
  if (rtTbody) {
    if (!activeLoansAll.length) {
      rtTbody.innerHTML = '<tr><td colspan="9" style="color:var(--muted); padding:14px;">Nenhum equipamento em uso no momento.</td></tr>';
    } else {
      rtTbody.innerHTML = activeLoansAll.map(l => {
        const eqObj = (s.equipments || []).find(e => e.id === l.equipId);
        const codeStr = eqObj ? (eqObj.patrimonio || eqObj.serial || '-') : '-';
        const isProf = l.targetType === 'professor';
        return `
          <tr>
            <td><strong>${escapeHtml(l.equipBrand || '-')}</strong></td>
            <td><strong>#${String(l.equipNum || 0).padStart(2, '0')}</strong></td>
            <td>${escapeHtml(codeStr)}</td>
            <td>${escapeHtml(l.teacherName || '-')}</td>
            <td>${escapeHtml(l.className || '-')}</td>
            <td>${escapeHtml(l.period || '-')}</td>
            <td>${formatDateBr(l.date)}</td>
            <td>${isProf ? '<span class="badge b-gold">Uso Docente</span>' : escapeHtml(l.studentName || '-')}</td>
            <td><span class="badge b-amber">Em Uso</span></td>
          </tr>`;
      }).join('');
    }
  }

  const grid = document.getElementById('dashEquipGrid');
  if (!grid) return;

  const sorted = [...eqs].sort((a, b) => (a.num || 0) - (b.num || 0));
  if (!sorted.length) {
    grid.innerHTML = '<div style="grid-column:1/-1; color:var(--muted); padding:16px;">Nenhum equipamento disponível para visualização no seu perfil.</div>';
    return;
  }

  const activeLoans = (s.loans || []).filter(l => l.status === 'emprestado');

  grid.innerHTML = sorted.map(eq => {
    const activeCust = getActiveCustodyForEquip(s, eq.id);
    const st = activeCust ? 'custodia' : (eq.status || 'disponivel');
    const loan = activeLoans.find(l => l.equipId === eq.id);
    const statusLabel = st === 'custodia'
      ? '🛡️ Sob Custódia'
      : (st === 'disponivel' ? 'Disponível' : (st === 'emprestado' ? 'Em Uso' : 'Manutenção'));

    let holderInfo = '';
    if (activeCust) {
      holderInfo = `<div class="eq-holder" style="color:#4338ca; font-weight:600;">🛡️ ${escapeHtml(activeCust.holderName)}<br/><small>Termo ${escapeHtml(activeCust.termNumber || '-')}</small></div>`;
    } else if (loan) {
      holderInfo = `<div class="eq-holder">${loan.targetType === 'professor' ? '👩‍🏫 Prof.' : '🎓'} ${escapeHtml(loan.studentName)}<br/><small>${escapeHtml(loan.className || '')}</small></div>`;
    } else if (eq.assignedTeacherName) {
      holderInfo = `<div class="eq-holder" style="color:var(--primary); font-weight:600;">🔒 Vínculo Prof.: ${escapeHtml(eq.assignedTeacherName)}</div>`;
    } else {
      holderInfo = `<div class="eq-holder">${escapeHtml(eq.classroomOnly ? 'Uso em Sala' : (eq.department || 'Setor'))}</div>`;
    }

    const catTag = eq.category ? `<div style="font-size:0.65rem; font-weight:700; color:var(--accent); text-transform:uppercase;">${escapeHtml(eq.category)}</div>` : '';

    return `
      <div class="eq-tile ${escapeHtml(st)}" title="Patrimônio: ${escapeHtml(eq.patrimonio || '-')} | Série: ${escapeHtml(eq.serial || '-')}${eq.imei ? ' | IMEI: ' + escapeHtml(eq.imei) : ''}${eq.ean ? ' | EAN: ' + escapeHtml(eq.ean) : ''}">
        <div class="eq-num">#${String(eq.num || 0).padStart(2, '0')}</div>
        ${catTag}
        <div class="eq-brand">${escapeHtml(eq.brand || 'EQUIPAMENTO')}</div>
        <div class="eq-status">${statusLabel}</div>
        ${holderInfo}
      </div>`;
  }).join('');
}

function getNextEquipmentNumber(school) {
  const nums = (school.equipments || []).map(e => Number(e.num) || 0);
  if (!nums.length) return 1;
  return Math.max(...nums) + 1;
}

function getSelectedEquipCategory() {
  const sel = document.getElementById('eqCategorySelect')?.value || 'NOTEBOOK';
  if (sel === 'OUTRO') {
    const custom = (document.getElementById('eqCustomCategory')?.value || '').trim().toUpperCase();
    return custom || 'EQUIPAMENTO';
  }
  return sel.toUpperCase();
}

function onEquipCategoryChange() {
  const sel = document.getElementById('eqCategorySelect')?.value || '';
  const customWrap = document.getElementById('eqCustomCategoryWrap');
  const imeiWrap = document.getElementById('eqImeiWrap');
  if (customWrap) {
    customWrap.classList.toggle('hidden', sel !== 'OUTRO');
  }
  if (imeiWrap) {
    const isMobileCategory = sel === 'TABLET' || sel === 'SMARTPHONE' || sel === 'OUTRO';
    imeiWrap.style.opacity = isMobileCategory ? '1' : '0.88';
  }
}

function populateEquipTeacherAssignSelect() {
  const s = getSchool();
  const sel = document.getElementById('eqAssignedTeacherSelect');
  if (!sel || !s) return;
  const currentVal = sel.value;
  const staff = (s.users || [])
    .filter(u => !u.blocked)
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  sel.innerHTML = '<option value="">-- Sem vínculo exclusivo (Uso livre nas turmas) --</option>' +
    staff.map(u => {
      const subj = u.subject ? ` (${u.subject})` : '';
      return `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}${escapeHtml(subj)}</option>`;
    }).join('');
  if (staff.some(u => u.id === currentVal)) {
    sel.value = currentVal;
  }
}

function onEquipUsageModeChange() {
  const mode = document.getElementById('eqUsageMode')?.value || 'sala';
  const deptWrap = document.getElementById('eqDeptWrap');
  if (deptWrap) {
    deptWrap.classList.toggle('hidden', mode === 'sala');
  }
}

async function addEquipment(event) {
  event.preventDefault();
  if (!isCurrentUserAdmin()) {
    notify('Apenas Usuários Master ou Direção podem cadastrar equipamentos.', 'error');
    return;
  }
  const s = getSchool();
  if (!s || !s.id) {
    notify('Cadastre ou selecione uma Unidade Escolar antes de adicionar equipamentos.', 'error');
    return;
  }
  const num = getNextEquipmentNumber(s);
  const category = getSelectedEquipCategory();
  const brand = (document.getElementById('eqBrand')?.value || '').trim().toUpperCase();
  const usageMode = document.getElementById('eqUsageMode')?.value || 'sala';
  const classroomOnly = usageMode === 'sala';
  const department = classroomOnly
    ? 'SALA DE AULA'
    : ((document.getElementById('eqDepartment')?.value || 'SECRETARIA').trim().toUpperCase());
  const patrimonio = (document.getElementById('eqPatrimonio')?.value || '').trim() || '-';
  const serial = (document.getElementById('eqSerial')?.value || '').trim() || '-';
  const imei = (document.getElementById('eqImei')?.value || '').trim();
  const ean = (document.getElementById('eqEan')?.value || '').trim();
  const assignedTeacherId = (document.getElementById('eqAssignedTeacherSelect')?.value || '').trim();
  const assignedTeacherObj = assignedTeacherId ? (s.users || []).find(u => u.id === assignedTeacherId) : null;
  const assignedTeacherName = assignedTeacherObj ? assignedTeacherObj.name : '';

  if (!brand) {
    notify('Informe a marca e o modelo do equipamento.', 'error');
    return;
  }

  const newEq = {
    id: 'eq_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    num,
    category,
    brand,
    department,
    classroomOnly,
    patrimonio,
    serial,
    imei,
    ean,
    assignedTeacherId,
    assignedTeacherName,
    status: 'disponivel',
    note: ''
  };

  s.equipments.push(newEq);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('equipments', [{
      id: newEq.id,
      school_id: s.id,
      num: newEq.num,
      brand: newEq.brand,
      department: newEq.department,
      classroom_only: newEq.classroomOnly,
      patrimonio: newEq.patrimonio,
      serial: newEq.serial,
      status: newEq.status,
      note: serializeEquipNote(newEq)
    }]);
  }

  appendAuditLog(
    'CADASTRO_EQUIP',
    formatEquipBadge(newEq),
    assignedTeacherName || '-',
    department,
    `Patrimônio: ${patrimonio} | Série: ${serial}${imei ? ' | IMEI: ' + imei : ''}${ean ? ' | EAN: ' + ean : ''}`
  );
  document.getElementById('equipForm')?.reset();
  onEquipCategoryChange();
  onEquipUsageModeChange();
  populateEquipTeacherAssignSelect();
  renderInventory();
  renderDashboard();
  renderLoanFormOptions();
  notify(`Equipamento ${formatEquipBadge(newEq)} cadastrado com sucesso!`, 'success');
}

// ==================== CADASTRO EM LOTE & TROCA EM GARANTIA ====================
async function addEquipmentBatch(event) {
  event.preventDefault();
  if (!isCurrentUserAdmin()) {
    notify('Apenas Usuários Master ou Direção podem cadastrar equipamentos em lote.', 'error');
    return;
  }
  const s = getSchool();
  if (!s || !s.id) return;

  const category = (document.getElementById('eqBatchCategory')?.value || 'NOTEBOOK').toUpperCase();
  const brand = (document.getElementById('eqBatchBrand')?.value || '').trim().toUpperCase();
  const usageMode = document.getElementById('eqBatchUsageMode')?.value || 'sala';
  const classroomOnly = usageMode === 'sala';
  const department = classroomOnly ? 'SALA DE AULA' : ((document.getElementById('eqBatchDepartment')?.value || 'SECRETARIA').trim().toUpperCase());
  const rawLines = (document.getElementById('eqBatchLines')?.value || '').trim();

  if (!brand || !rawLines) {
    notify('Informe a Marca/Modelo e cole ao menos uma linha com S/N, IMEI ou EAN.', 'error');
    return;
  }

  const lines = rawLines.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let nextNum = getNextEquipmentNumber(s);
  const created = [];

  lines.forEach((line, idx) => {
    const parts = line.split(/[;\t,|]/).map(p => p.trim());
    // Formato aceito: Serial;IMEI;EAN;Patrimonio OU Patrimonio;Serial;IMEI;EAN
    let patrimonio = '-';
    let serial = '-';
    let imei = '';
    let ean = '';
    if (parts.length === 1) {
      serial = parts[0] || '-';
    } else if (parts.length === 2) {
      serial = parts[0] || '-';
      imei = parts[1] || '';
    } else if (parts.length === 3) {
      serial = parts[0] || '-';
      imei = parts[1] || '';
      ean = parts[2] || '';
    } else {
      patrimonio = parts[0] || '-';
      serial = parts[1] || '-';
      imei = parts[2] || '';
      ean = parts[3] || '';
    }

    const eqObj = {
      id: `eq_${Date.now()}_${idx}_${Math.floor(Math.random() * 1000)}`,
      num: nextNum++,
      category,
      brand,
      department,
      classroomOnly,
      patrimonio,
      serial,
      imei,
      ean,
      assignedTeacherId: '',
      assignedTeacherName: '',
      status: 'disponivel',
      note: ''
    };
    s.equipments.push(eqObj);
    created.push(eqObj);
  });

  saveStateLocalOnly();
  if (hasSupabase() && created.length) {
    await sbUpsert('equipments', created.map(eq => ({
      id: eq.id,
      school_id: s.id,
      num: eq.num,
      brand: eq.brand,
      department: eq.department,
      classroom_only: eq.classroomOnly,
      patrimonio: eq.patrimonio,
      serial: eq.serial,
      status: eq.status,
      note: serializeEquipNote(eq)
    })));
  }

  appendAuditLog('CADASTRO_LOTE', `${created.length}x ${category} ${brand}`, '-', department, `Do #${String(created[0].num).padStart(2, '0')} ao #${String(created[created.length - 1].num).padStart(2, '0')}`);
  document.getElementById('eqBatchForm')?.reset();
  renderInventory();
  renderDashboard();
  renderLoanFormOptions();
  notify(`${created.length} equipamento(s) cadastrados em lote sequencial!`, 'success');
}

function openWarrantySwapModal(equipId) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  const eq = (s?.equipments || []).find(e => e.id === equipId);
  if (!eq) return;
  if (eq.status === 'emprestado' || eq.status === 'custodia' || isEquipInActiveCustody(s, eq.id)) {
    notify('Devolva ou encerre a custódia do equipamento antes de registrar troca em garantia.', 'warning');
    return;
  }
  document.getElementById('warrantyEquipId').value = eq.id;
  document.getElementById('warrantyModalTitle').textContent = `🔄 Troca em Garantia — Equipamento #${String(eq.num).padStart(2, '0')} (Patr: ${eq.patrimonio || '-'})`;
  document.getElementById('warrantyOldInfo').textContent = `Atual: ${eq.category} ${eq.brand} | S/N: ${eq.serial || '-'} | IMEI: ${eq.imei || '-'} | EAN: ${eq.ean || '-'}`;
  document.getElementById('warrantyNewBrand').value = eq.brand || '';
  document.getElementById('warrantyNewSerial').value = '';
  document.getElementById('warrantyNewImei').value = '';
  document.getElementById('warrantyNewEan').value = '';
  document.getElementById('warrantyProtocol').value = '';
  document.getElementById('warrantySwapModal')?.classList.remove('hidden');
}

async function confirmWarrantySwap() {
  const s = getSchool();
  const equipId = document.getElementById('warrantyEquipId')?.value;
  const eq = (s?.equipments || []).find(e => e.id === equipId);
  if (!eq) return;

  const newBrand = (document.getElementById('warrantyNewBrand')?.value || eq.brand).trim().toUpperCase();
  const newSerial = (document.getElementById('warrantyNewSerial')?.value || '').trim();
  const newImei = (document.getElementById('warrantyNewImei')?.value || '').trim();
  const newEan = (document.getElementById('warrantyNewEan')?.value || '').trim();
  const protocol = (document.getElementById('warrantyProtocol')?.value || '').trim();

  if (!newSerial) {
    notify('Informe o novo Número de Série (S/N) da unidade substituída em garantia.', 'error');
    return;
  }

  const oldSerial = eq.serial || '-';
  eq.brand = newBrand;
  eq.serial = newSerial;
  eq.imei = newImei;
  eq.ean = newEan;
  eq.status = 'disponivel';
  eq.note = `[Troca Garantia ${formatDateBr(todayIsoDate())}${protocol ? ' - Prot. ' + protocol : ''}] S/N anterior: ${oldSerial}`;

  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('equipments', [{
      id: eq.id,
      school_id: s.id,
      num: eq.num,
      brand: eq.brand,
      department: eq.department,
      classroom_only: !!eq.classroomOnly,
      patrimonio: eq.patrimonio,
      serial: eq.serial,
      status: eq.status,
      note: serializeEquipNote(eq)
    }]);
  }

  appendAuditLog('TROCA_GARANTIA', formatEquipBadge(eq), '-', `Patrimônio mantido: ${eq.patrimonio || '-'}`, `S/N antigo: ${oldSerial} -> Novo S/N: ${newSerial}${protocol ? ' | Protocolo: ' + protocol : ''}`);
  closeModal('warrantySwapModal');
  renderInventory();
  renderDashboard();
  renderLoanFormOptions();
  notify(`Troca em garantia concluída! Nº #${String(eq.num).padStart(2, '0')} e Patrimônio ${eq.patrimonio || '-'} preservados.`, 'success');
}

function renderInventory() {
  populateEquipTeacherAssignSelect();
  const s = getSchool();
  const tbody = document.getElementById('inventoryTbody');
  if (!tbody || !s) return;

  const isAdmin = isCurrentUserAdmin();
  const sorted = [...getVisibleEquipmentsForCurrentUser(s)].sort((a, b) => (a.num || 0) - (b.num || 0));

  if (!sorted.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--muted); padding:18px;">Nenhum equipamento no inventário.</td></tr>';
    return;
  }

  tbody.innerHTML = sorted.map(eq => {
    const activeCust = getActiveCustodyForEquip(s, eq.id);
    const st = activeCust ? 'custodia' : (eq.status || 'disponivel');
    const badge = st === 'custodia'
      ? `<span class="badge b-purple">🛡️ Custódia (${escapeHtml(activeCust?.holderName || eq.assignedTeacherName || 'Docente')})</span>`
      : (st === 'disponivel'
        ? '<span class="badge b-green">Disponível</span>'
        : (st === 'emprestado'
          ? '<span class="badge b-amber">Em Uso</span>'
          : '<span class="badge b-red">Manutenção</span>'));

    const toggleLabel = st === 'manutencao' ? '✅ Liberar' : '🔧 Manutenção';
    const actionsHtml = isAdmin
      ? `
        <button type="button" class="btn btn-outline btn-sm" onclick="toggleEquipMaintenance('${escapeHtml(eq.id)}')">${toggleLabel}</button>
        <button type="button" class="btn btn-accent btn-sm" onclick="openWarrantySwapModal('${escapeHtml(eq.id)}')" title="Troca em Garantia mantendo Nº e Patrimônio">🔄 Garantia</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteEquipment('${escapeHtml(eq.id)}')">🗑️</button>
      `
      : '<span style="color:var(--muted); font-size:0.78rem;">Somente leitura</span>';

    const codesList = [
      `Patr: <strong>${escapeHtml(eq.patrimonio || '-')}</strong>`,
      `Série: ${escapeHtml(eq.serial || '-')}`,
      eq.imei ? `IMEI: <strong>${escapeHtml(eq.imei)}</strong>` : '',
      eq.ean ? `EAN: ${escapeHtml(eq.ean)}` : ''
    ].filter(Boolean).join(' • ');

    const teacherTag = eq.assignedTeacherName
      ? `<br/><span class="badge b-blue" style="margin-top:3px;">👩‍🏫 Exclusivo: ${escapeHtml(eq.assignedTeacherName)}</span>`
      : '';

    return `
      <tr>
        <td><strong>#${String(eq.num || 0).padStart(2, '0')}</strong></td>
        <td><span class="badge b-gray">${escapeHtml(eq.category || 'EQUIPAMENTO')}</span><br/><strong>${escapeHtml(eq.brand || '-')}</strong></td>
        <td>${escapeHtml(eq.classroomOnly ? 'Uso em Sala de Aula' : (eq.department || 'Setor'))}${teacherTag}</td>
        <td style="font-size:0.78rem;">${codesList}</td>
        <td>${badge}</td>
        <td style="font-size:0.78rem; color:var(--muted);">${escapeHtml(eq.note || '-')}</td>
        <td style="white-space:nowrap;">${actionsHtml}</td>
      </tr>`;
  }).join('');
}

function toggleEquipMaintenance(equipId) {
  requireEditPermission(async () => {
    const s = getSchool();
    const eq = (s.equipments || []).find(e => e.id === equipId);
    if (!eq) return;
    if (eq.status === 'emprestado' || eq.status === 'custodia' || isEquipInActiveCustody(s, eq.id)) {
      notify('Encerre o empréstimo ou o Termo de Custódia antes de alterar o status.', 'warning');
      return;
    }
    eq.status = eq.status === 'manutencao' ? 'disponivel' : 'manutencao';
    saveStateLocalOnly();

    if (hasSupabase()) {
      await sbUpsert('equipments', [{
        id: eq.id,
        school_id: s.id,
        num: eq.num,
        brand: eq.brand,
        department: eq.department,
        classroom_only: !!eq.classroomOnly,
        patrimonio: eq.patrimonio,
        serial: eq.serial,
        status: eq.status,
        note: serializeEquipNote(eq)
      }]);
    }

    appendAuditLog('STATUS_EQUIP', formatEquipBadge(eq), '-', '-', `Status alterado para ${eq.status}`);
    renderInventory();
    renderDashboard();
    renderLoanFormOptions();
    notify(`Status do equipamento #${String(eq.num).padStart(2, '0')} atualizado.`, 'success');
  });
}

function deleteEquipment(equipId) {
  requireEditPermission(async () => {
    const s = getSchool();
    const eq = (s.equipments || []).find(e => e.id === equipId);
    if (!eq) return;
    if (eq.status === 'emprestado' || eq.status === 'custodia' || isEquipInActiveCustody(s, eq.id)) {
      notify('Realize a devolução ou encerre a custódia antes de excluir este equipamento.', 'error');
      return;
    }
    if (!confirm(`Confirma a exclusão do equipamento ${formatEquipBadge(eq)}?`)) return;

    s.equipments = s.equipments.filter(e => e.id !== equipId);
    saveStateLocalOnly();

    if (hasSupabase()) {
      await sbRequest('equipments', 'DELETE', null, `id=eq.${encodeURIComponent(equipId)}`).catch(() => {});
    }

    appendAuditLog('EXCLUSAO_EQUIP', formatEquipBadge(eq), '-', '-', 'Equipamento removido do inventário');
    renderInventory();
    renderDashboard();
    renderLoanFormOptions();
    notify('Equipamento excluído.', 'info');
  });
}

function parseStudentsBulkText(rawText) {
  const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const parsed = [];
  let autoNum = 1;

  lines.forEach(line => {
    let callNum = '';
    let name = '';
    let ra = '';

    if (line.includes(';') || line.includes('\t')) {
      const sep = line.includes(';') ? ';' : '\t';
      const cols = line.split(sep).map(c => c.trim());
      if (cols.length >= 3) {
        callNum = cols[0].replace(/\D/g, '') || String(autoNum);
        name = cols[1];
        ra = cols[2];
      } else if (cols.length === 2) {
        if (/^\d{1,3}$/.test(cols[0])) {
          callNum = cols[0];
          name = cols[1];
        } else {
          callNum = String(autoNum);
          name = cols[0];
          ra = cols[1];
        }
      }
    } else {
      const m = line.match(/^(\d{1,3})\s*[-–.)]?\s+(.+?)(?:\s+[-–|]\s*RA[:\s]*([A-Za-z0-9.-]+))?$/i);
      if (m) {
        callNum = m[1];
        name = m[2].trim();
        ra = (m[3] || '').trim();
      } else {
        callNum = String(autoNum);
        name = line;
      }
    }

    if (name) {
      parsed.push({
        callNum: Number(callNum) || autoNum,
        name: name.toUpperCase(),
        ra
      });
      autoNum++;
    }
  });

  return parsed;
}

function resetClassForm() {
  editingClassId = null;
  const form = document.getElementById('classForm');
  if (form) form.reset();
  const titleEl = document.getElementById('classFormTitle');
  const submitBtn = document.getElementById('classFormSubmitBtn');
  const cancelBtn = document.getElementById('classFormCancelBtn');
  if (titleEl) titleEl.textContent = '➕ Cadastrar Nova Turma e Lista de Alunos';
  if (submitBtn) submitBtn.textContent = '💾 Salvar Turma e Alunos';
  if (cancelBtn) cancelBtn.classList.add('hidden');
}

function editClass(classId) {
  if (!canCurrentUserManageClasses()) {
    notify('Apenas Usuários Master ou Direção podem editar turmas.', 'error');
    return;
  }
  const s = getSchool();
  const cls = (s.classes || []).find(c => c.id === classId);
  if (!cls) return;

  editingClassId = cls.id;
  const nameInp = document.getElementById('classNameInput');
  const periodSel = document.getElementById('classPeriodSelect');
  const bulkTxt = document.getElementById('classStudentsBulk');
  const titleEl = document.getElementById('classFormTitle');
  const submitBtn = document.getElementById('classFormSubmitBtn');
  const cancelBtn = document.getElementById('classFormCancelBtn');

  if (nameInp) nameInp.value = cls.name || '';
  if (periodSel) periodSel.value = cls.period || 'Manhã';
  if (bulkTxt) {
    const sorted = [...(cls.students || [])].sort((a, b) => (Number(a.callNum) || 999) - (Number(b.callNum) || 999));
    bulkTxt.value = sorted
      .map(st => `${st.callNum || ''};${st.name || ''};${st.ra || ''}`)
      .join('\n');
  }
  if (titleEl) titleEl.textContent = `✏️ Editando Turma: ${cls.name}`;
  if (submitBtn) submitBtn.textContent = '💾 Atualizar Turma';
  if (cancelBtn) cancelBtn.classList.remove('hidden');
  nameInp?.focus();
}

async function saveClass(event) {
  event.preventDefault();
  if (!canCurrentUserManageClasses()) {
    notify('Apenas Usuários Master ou Direção podem cadastrar ou editar turmas.', 'error');
    return;
  }
  const s = getSchool();
  if (!s || !s.id) {
    notify('Cadastre ou selecione uma Unidade Escolar antes de cadastrar turmas.', 'error');
    return;
  }
  const name = (document.getElementById('classNameInput')?.value || '').trim();
  const period = document.getElementById('classPeriodSelect')?.value || 'Manhã';
  const rawStudents = document.getElementById('classStudentsBulk')?.value || '';

  if (!name) {
    notify('Informe a série/nome da turma.', 'error');
    return;
  }

  const students = parseStudentsBulkText(rawStudents);

  if (editingClassId) {
    const existing = (s.classes || []).find(c => c.id === editingClassId);
    if (!existing) {
      resetClassForm();
      return;
    }
    existing.name = name;
    existing.period = period;
    existing.students = students;
    saveStateLocalOnly();

    if (hasSupabase()) {
      await sbUpsert('classes', [{
        id: existing.id,
        school_id: s.id,
        name: existing.name,
        period: existing.period,
        students: existing.students
      }]);
    }

    appendAuditLog('EDICAO_TURMA', '-', '-', `${name} (${period})`, `${students.length} aluno(s) atualizados`);
    resetClassForm();
    renderClasses();
    renderLoanFormOptions();
    renderUsersAdmin();
    notify(`Turma "${name}" atualizada com ${students.length} aluno(s)!`, 'success');
    return;
  }

  const newClass = {
    id: 'cls_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    period,
    students
  };

  s.classes.push(newClass);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('classes', [{
      id: newClass.id,
      school_id: s.id,
      name: newClass.name,
      period: newClass.period,
      students: newClass.students
    }]);
  }

  appendAuditLog('CADASTRO_TURMA', '-', '-', `${name} (${period})`, `${students.length} aluno(s) importados`);
  resetClassForm();
  renderClasses();
  renderLoanFormOptions();
  renderUsersAdmin();
  notify(`Turma "${name}" cadastrada com ${students.length} aluno(s)!`, 'success');
}

function deleteClass(classId) {
  if (!canCurrentUserManageClasses()) {
    notify('Apenas Usuários Master ou Direção podem excluir turmas.', 'error');
    return;
  }
  requireEditPermission(async () => {
    const s = getSchool();
    const cls = (s.classes || []).find(c => c.id === classId);
    if (!cls) return;
    if (!confirm(`Excluir a turma "${cls.name}" e sua lista de alunos?`)) return;

    s.classes = s.classes.filter(c => c.id !== classId);
    (s.users || []).forEach(u => {
      if (Array.isArray(u.allowedClassIds)) {
        u.allowedClassIds = u.allowedClassIds.filter(id => id !== classId);
      }
    });
    saveStateLocalOnly();

    if (hasSupabase()) {
      await sbRequest('classes', 'DELETE', null, `id=eq.${encodeURIComponent(classId)}`).catch(() => {});
    }

    appendAuditLog('EXCLUSAO_TURMA', '-', '-', cls.name, 'Turma excluída');
    renderClasses();
    renderLoanFormOptions();
    renderUsersAdmin();
    notify('Turma excluída.', 'info');
  });
}

function renderClasses() {
  const tbody = document.getElementById('classesTbody');
  if (!tbody) return;

  const canManage = canCurrentUserManageClasses();
  const visibleClasses = getAllowedClassesForCurrentUser();

  if (!visibleClasses.length) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--muted); padding:18px;">Nenhuma turma vinculada ao seu perfil de acesso.</td></tr>';
    return;
  }

  tbody.innerHTML = visibleClasses.map(c => {
    const count = Array.isArray(c.students) ? c.students.length : 0;
    const actionsHtml = canManage
      ? `
        <button type="button" class="btn btn-accent btn-sm" onclick="editClass('${escapeHtml(c.id)}')">✏️ Editar</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="deleteClass('${escapeHtml(c.id)}')">🗑️ Excluir</button>
      `
      : '<span class="badge b-blue">Vinculada ao seu perfil</span>';

    return `
      <tr>
        <td><strong>${escapeHtml(c.name)}</strong></td>
        <td>${escapeHtml(c.period || 'Manhã')}</td>
        <td><span class="badge b-green">${count} estudante(s)</span></td>
        <td style="white-space:nowrap;">${actionsHtml}</td>
      </tr>`;
  }).join('');
}

// ==================== GRADE HORÁRIA E DISCIPLINAS / ÁREAS ====================
function renderScheduleAndSubjectsAdmin() {
  const s = getSchool();
  if (!s) return;

  // Popular seletor de disciplinas no cadastro de usuário
  const subjUserSel = document.getElementById('usrSubject');
  const subjects = (s.subjects && s.subjects.length) ? s.subjects : [
    'Língua Portuguesa', 'Matemática', 'Ciências / Biologia', 'História', 'Geografia', 'Inglês', 'Arte', 'Educação Física', 'Tecnologia / Robótica', 'PROATI / Gestão'
  ];
  if (subjUserSel && subjUserSel.tagName === 'SELECT') {
    const prev = subjUserSel.value;
    subjUserSel.innerHTML = '<option value="">-- Selecione a Disciplina / Área --</option>' +
      subjects.map(sub => `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`).join('');
    if (subjects.includes(prev)) subjUserSel.value = prev;
  }

  const subjListBox = document.getElementById('adminSubjectsList');
  if (subjListBox) {
    subjListBox.innerHTML = subjects.map(sub => `
      <span class="badge b-blue" style="display:inline-flex; align-items:center; gap:6px; padding:5px 9px;">
        ${escapeHtml(sub)}
        <button type="button" onclick="removeSchoolSubject('${escapeHtml(sub)}')" style="border:none; background:none; color:#1e3a8a; font-weight:800; cursor:pointer;">×</button>
      </span>
    `).join('');
  }

  const slotsTbody = document.getElementById('adminScheduleSlotsTbody');
  if (slotsTbody) {
    const slots = typeof getSchoolScheduleSlots === 'function' ? getSchoolScheduleSlots() : [];
    slotsTbody.innerHTML = slots.map(sl => `
      <tr>
        <td><span class="badge b-gray">${escapeHtml(sl.period)}</span></td>
        <td><strong>${escapeHtml(sl.label)}</strong></td>
        <td>${escapeHtml(sl.start)} às ${escapeHtml(sl.end)}</td>
        <td><button type="button" class="btn btn-danger btn-sm" onclick="removeScheduleSlot('${escapeHtml(sl.id)}')">🗑️</button></td>
      </tr>
    `).join('');
  }
}

async function addSchoolSubject() {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  const inp = document.getElementById('newSubjectInput');
  const val = (inp?.value || '').trim();
  if (!s || !val) return;
  s.subjects = Array.isArray(s.subjects) ? s.subjects : [];
  if (!s.subjects.includes(val)) {
    s.subjects.push(val);
    saveStateLocalOnly();
    if (hasSupabase()) {
      await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: serializeSchoolDe(s), logo_data_url: s.logoDataUrl || '' }]);
    }
  }
  if (inp) inp.value = '';
  renderScheduleAndSubjectsAdmin();
  notify(`Disciplina/Área "${val}" adicionada!`, 'success');
}

async function removeSchoolSubject(name) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;
  s.subjects = (s.subjects || []).filter(x => x !== name);
  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: serializeSchoolDe(s), logo_data_url: s.logoDataUrl || '' }]);
  }
  renderScheduleAndSubjectsAdmin();
}

async function addScheduleSlot(event) {
  event.preventDefault();
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;
  const period = document.getElementById('slotPeriodSelect')?.value || 'Manhã';
  const label = (document.getElementById('slotLabelInput')?.value || '').trim();
  const start = document.getElementById('slotStartInput')?.value || '';
  const end = document.getElementById('slotEndInput')?.value || '';
  if (!label || !start || !end) {
    notify('Preencha turno, nome da aula, horário de início e término.', 'error');
    return;
  }
  if (!Array.isArray(s.scheduleSlots) || !s.scheduleSlots.length) {
    s.scheduleSlots = typeof getSchoolScheduleSlots === 'function' ? [...getSchoolScheduleSlots()] : [];
  }
  s.scheduleSlots.push({ id: 'slot_' + Date.now(), period, label, start, end });
  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: serializeSchoolDe(s), logo_data_url: s.logoDataUrl || '' }]);
  }
  document.getElementById('slotLabelInput').value = '';
  renderScheduleAndSubjectsAdmin();
  renderLoanFormOptions();
  notify(`Horário "${label} (${start}–${end})" salvo na grade!`, 'success');
}

async function removeScheduleSlot(slotId) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s) return;
  if (!Array.isArray(s.scheduleSlots) || !s.scheduleSlots.length) {
    s.scheduleSlots = typeof getSchoolScheduleSlots === 'function' ? [...getSchoolScheduleSlots()] : [];
  }
  s.scheduleSlots = s.scheduleSlots.filter(x => x.id !== slotId);
  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: serializeSchoolDe(s), logo_data_url: s.logoDataUrl || '' }]);
  }
  renderScheduleAndSubjectsAdmin();
  renderLoanFormOptions();
}

function renderSchoolsAdminTable() {
  const tbody = document.getElementById('schoolsAdminTbody');
  if (!tbody) return;
  const schools = (appState.schools || []).filter(s => s && !isFictitiousSchool(s));
  const activeId = appState.activeSchoolId || '';

  if (!schools.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--muted); padding:16px;">Nenhuma unidade escolar cadastrada ainda. Clique em <strong>+ Cadastrar Nova Unidade Escolar</strong>.</td></tr>';
    return;
  }

  tbody.innerHTML = schools.map(s => {
    const isCurrent = s.id === activeId;
    const masters = (s.users || []).filter(u => String(u.role || '').toLowerCase() === 'master');
    const masterHtml = masters.length
      ? masters.map(m => `<div style="font-size:0.78rem;">⭐ <strong>${escapeHtml(m.name)}</strong><br/><small style="color:var(--muted);">${escapeHtml(m.email)}</small></div>`).join('')
      : '<span class="badge b-red">Sem Master definido</span>';

    const contactParts = [s.address, s.phone, s.schoolEmail].filter(Boolean).map(escapeHtml);
    const activeBadge = isCurrent ? ' <span class="badge b-green">Ativa no Painel</span>' : '';

    return `
      <tr>
        <td><strong>${escapeHtml(s.name)}</strong>${activeBadge}<br/><small style="color:var(--muted);">CIE: <strong>${escapeHtml(s.cie || '-')}</strong></small></td>
        <td>${escapeHtml(s.de || '-')}${s.city ? '<br/><small>' + escapeHtml(s.city) + '</small>' : ''}</td>
        <td style="font-size:0.78rem;">${contactParts.length ? contactParts.join(' • ') : '-'}</td>
        <td>${masterHtml}</td>
        <td style="white-space:nowrap;">
          ${!isCurrent ? `<button type="button" class="btn btn-outline btn-sm" onclick="switchActiveSchoolAsSuperAdmin('${escapeHtml(s.id)}')">🏫 Acessar</button> ` : ''}
          <button type="button" class="btn btn-accent btn-sm" onclick="openNewSchoolModal('${escapeHtml(s.id)}')">✏️ Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="openDeleteSchoolModal('${escapeHtml(s.id)}')">🗑️ Excluir</button>
        </td>
      </tr>`;
  }).join('');
}

async function addUser(event) {
  event.preventDefault();
  if (!isCurrentUserAdmin()) {
    notify('Apenas Usuários Master ou Direção podem cadastrar usuários.', 'error');
    return;
  }
  const s = getSchool();
  if (!s || !s.id) {
    notify('Cadastre ou selecione uma Unidade Escolar antes de cadastrar usuários.', 'error');
    return;
  }
  const name = (document.getElementById('usrName')?.value || '').trim();
  const email = (document.getElementById('usrEmail')?.value || '').trim().toLowerCase();
  const subject = (document.getElementById('usrSubject')?.value || '').trim();
  const role = (document.getElementById('usrRole')?.value || 'professor').trim().toLowerCase();
  const pwd = (document.getElementById('usrPwd')?.value || '').trim() || '123456';
  const vacationStart = document.getElementById('usrVacationStart')?.value || '';
  const vacationEnd = document.getElementById('usrVacationEnd')?.value || '';

  if (role === 'master' && !isSuperAdmin()) {
    notify('Somente o Administrador Geral (admin) pode atribuir o perfil Usuário Master.', 'error');
    return;
  }

  if (!name || !email) {
    notify('Informe o nome e o e-mail do usuário.', 'error');
    return;
  }

  if ((s.users || []).some(u => String(u.email || '').trim().toLowerCase() === email)) {
    notify('Este e-mail já está cadastrado nesta escola.', 'error');
    return;
  }

  const newUser = {
    id: 'usr_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
    name,
    email,
    subject,
    role,
    password: pwd,
    mustChangePassword: true,
    blocked: false,
    vacationStart,
    vacationEnd,
    allowedClassIds: []
  };

  s.users.push(newUser);
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: newUser.id,
      school_id: s.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      password_hash: newUser.password,
      must_change_password: true,
      blocked: false,
      allowed_class_ids: serializeUserAllowedClasses(newUser)
    }]);
  }

  appendAuditLog('CADASTRO_USUARIO', '-', name, role, `E-mail: ${email}${subject ? ' | Disciplina: ' + subject : ''}${vacationStart ? ` | Férias: ${vacationStart} a ${vacationEnd}` : ''}`);
  document.getElementById('userForm')?.reset();
  renderUsersAdmin();
  renderSchoolsAdminTable();
  renderLoanFormOptions();
  populateEquipTeacherAssignSelect();
  notify(`Usuário "${name}" cadastrado! Vincule as turmas permitidas na tabela abaixo.`, 'success');
}

function getRoleBadgeHtml(role) {
  const r = String(role || '').toLowerCase();
  if (r === 'master') return '<span class="badge b-gold">⭐ Usuário Master</span>';
  if (r === 'admin') return '<span class="badge b-red">Gestor / Admin</span>';
  if (r === 'diretor') return '<span class="badge b-red">Diretor(a)</span>';
  if (r === 'vice') return '<span class="badge b-red">Vice-Diretor(a)</span>';
  if (r === 'coordenador') return '<span class="badge b-amber">Coordenador(a)</span>';
  if (r === 'proati') return '<span class="badge b-blue">PROATI</span>';
  if (r === 'gestao') return '<span class="badge b-gray">Apoio Escolar</span>';
  if (r === 'professor_eventual') return '<span class="badge b-amber">Professor(a) Eventual</span>';
  return '<span class="badge b-green">Professor(a)</span>';
}

function isUserOnScheduledVacation(user) {
  if (!user || !user.vacationStart || !user.vacationEnd) return false;
  const today = todayIsoDate();
  return today >= user.vacationStart && today <= user.vacationEnd;
}

async function editUserVacationPeriod(userId) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  const u = (s?.users || []).find(x => x.id === userId);
  if (!u) return;
  const start = prompt(`Início das férias de ${u.name} (AAAA-MM-DD ou vazio para limpar):`, u.vacationStart || '');
  if (start === null) return;
  const end = start.trim() ? prompt(`Término das férias de ${u.name} (AAAA-MM-DD):`, u.vacationEnd || start.trim()) : '';
  if (end === null) return;

  u.vacationStart = start.trim();
  u.vacationEnd = end.trim();
  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: u.password || '', must_change_password: !!u.mustChangePassword,
      blocked: !!u.blocked, allowed_class_ids: serializeUserAllowedClasses(u)
    }]);
  }
  renderUsersAdmin();
  notify(u.vacationStart ? `Férias programadas: ${formatDateBr(u.vacationStart)} a ${formatDateBr(u.vacationEnd)}.` : 'Período de férias removido.', 'success');
}

function renderUsersAdmin() {
  renderScheduleAndSubjectsAdmin();
  const s = getSchool();
  const tbody = document.getElementById('usersAdminTbody');
  if (!tbody || !s) return;

  const classes = s.classes || [];
  const superAdm = isSuperAdmin();

  if (!(s.users || []).length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--muted); padding:16px;">Nenhum usuário cadastrado nesta escola.</td></tr>';
    return;
  }

  tbody.innerHTML = (s.users || []).map(u => {
    const isAdminRole = ADMIN_ROLES.has(String(u.role || '').toLowerCase());
    const allowedSet = new Set(Array.isArray(u.allowedClassIds) ? u.allowedClassIds : []);

    let classAssignHtml = '';
    if (isAdminRole) {
      classAssignHtml = '<span class="badge b-blue">Acesso total (Todas as turmas)</span>';
    } else if (!classes.length) {
      classAssignHtml = '<span style="font-size:0.78rem; color:var(--muted);">Cadastre turmas primeiro</span>';
    } else {
      classAssignHtml = `<div style="display:flex; flex-wrap:wrap; gap:6px;">` +
        classes.map(c => {
          const checked = allowedSet.has(c.id) ? 'checked' : '';
          return `
            <label style="display:inline-flex; align-items:center; gap:4px; font-size:0.75rem; background:#f1f5f9; border:1px solid var(--border); padding:3px 7px; border-radius:6px; cursor:pointer;">
              <input type="checkbox" ${checked} onchange="toggleUserClassPermission('${escapeHtml(u.id)}', '${escapeHtml(c.id)}', this.checked)" />
              <span>${escapeHtml(c.name)}</span>
            </label>`;
        }).join('') +
        `</div>`;
    }

    const onVacation = isUserOnScheduledVacation(u);
    const vacationTag = u.vacationStart
      ? `<br/><small style="color:${onVacation ? '#b91c1c' : '#475569'}; font-weight:600;">🏖️ Férias: ${formatDateBr(u.vacationStart)} a ${formatDateBr(u.vacationEnd)}</small>`
      : '';

    const statusBadge = u.blocked
      ? '<span class="badge b-red">Bloqueado</span>'
      : (onVacation ? '<span class="badge b-amber">Bloqueio Férias</span>' : '<span class="badge b-green">Ativo</span>');

    const subjectInfo = u.subject ? `<br/><small style="color:var(--accent);">Disciplina: <strong>${escapeHtml(u.subject)}</strong></small>` : '';

    const masterBtn = superAdm
      ? `<button type="button" class="btn btn-gold btn-sm" onclick="toggleUserMasterRole('${escapeHtml(u.id)}')">${String(u.role || '').toLowerCase() === 'master' ? '⬇️ Revogar Master' : '⭐ Tornar Master'}</button> `
      : '';

    return `
      <tr>
        <td><strong>${escapeHtml(u.name)}</strong><br/><small style="color:var(--muted);">${escapeHtml(u.email)}</small>${subjectInfo}${vacationTag}</td>
        <td>${getRoleBadgeHtml(u.role)}</td>
        <td>${classAssignHtml}</td>
        <td>${statusBadge}</td>
        <td style="white-space:nowrap;">
          ${masterBtn}
          <button type="button" class="btn btn-outline btn-sm" onclick="editUserVacationPeriod('${escapeHtml(u.id)}')" title="Definir período de férias">🏖️ Férias</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="resetUserPassword('${escapeHtml(u.id)}')">🔑 Resetar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="toggleUserBlock('${escapeHtml(u.id)}')">${u.blocked ? 'Desbloquear' : 'Bloquear'}</button>
        </td>
      </tr>`;
  }).join('');
}

async function toggleUserMasterRole(userId) {
  if (!isSuperAdmin()) {
    notify('Somente o Administrador Geral (admin) pode conceder ou revogar poderes de Usuário Master.', 'error');
    return;
  }
  const s = getSchool();
  const u = (s.users || []).find(x => x.id === userId);
  if (!u) return;

  const isCurrentlyMaster = String(u.role || '').toLowerCase() === 'master';
  u.role = isCurrentlyMaster ? 'gestao' : 'master';

  saveStateLocalOnly();
  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: u.password || '', must_change_password: !!u.mustChangePassword,
      blocked: !!u.blocked, allowed_class_ids: serializeUserAllowedClasses(u)
    }]);
  }
  renderSchoolsAdminTable();
  renderUsersAdmin();
  notify(isCurrentlyMaster ? `Poderes Master revogados de ${u.name}.` : `⭐ ${u.name} promovido(a) a Usuário Master da escola!`, 'success');
}

async function toggleUserClassPermission(userId, classId, isAllowed) {
  if (!isCurrentUserAdmin()) {
    notify('Apenas Usuários Master ou Direção podem alterar vínculos de turmas.', 'error');
    return;
  }
  const s = getSchool();
  const u = (s.users || []).find(x => x.id === userId);
  if (!u) return;
  if (!Array.isArray(u.allowedClassIds)) u.allowedClassIds = [];

  if (isAllowed) {
    if (!u.allowedClassIds.includes(classId)) u.allowedClassIds.push(classId);
  } else {
    u.allowedClassIds = u.allowedClassIds.filter(id => id !== classId);
  }

  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: u.password || '', must_change_password: !!u.mustChangePassword,
      blocked: !!u.blocked, allowed_class_ids: serializeUserAllowedClasses(u)
    }]);
  }

  const cls = (s.classes || []).find(c => c.id === classId);
  appendAuditLog('VINCULO_TURMA', '-', u.name, cls?.name || classId, isAllowed ? 'Turma liberada para acesso' : 'Acesso à turma revogado');
  notify(`Permissão de turma atualizada para ${u.name}.`, 'success');
}

async function resetUserPassword(userId) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  const u = (s.users || []).find(x => x.id === userId);
  if (!u) return;

  u.password = '123456';
  u.mustChangePassword = true;
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: '123456', must_change_password: true,
      blocked: !!u.blocked, allowed_class_ids: serializeUserAllowedClasses(u)
    }]);
  }

  appendAuditLog('RESET_SENHA', '-', u.name, '-', 'Senha redefinida para 123456 (troca obrigatória)');
  notify(`Senha de ${u.name} resetada para 123456.`, 'info');
}

async function toggleUserBlock(userId) {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  const u = (s.users || []).find(x => x.id === userId);
  if (!u) return;

  u.blocked = !u.blocked;
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('users', [{
      id: u.id, school_id: s.id, name: u.name, email: u.email, role: u.role,
      password_hash: u.password || '', must_change_password: !!u.mustChangePassword,
      blocked: !!u.blocked, allowed_class_ids: serializeUserAllowedClasses(u)
    }]);
  }

  appendAuditLog('BLOQUEIO_USUARIO', '-', u.name, '-', u.blocked ? 'Usuário bloqueado' : 'Usuário desbloqueado');
  renderUsersAdmin();
  notify(u.blocked ? `Usuário ${u.name} bloqueado.` : `Usuário ${u.name} desbloqueado.`, 'warning');
}

function populateSyncFields() {
  const s = getSchool();
  const urlEl = document.getElementById('sbUrl');
  const keyEl = document.getElementById('sbKey');
  const lockEl = document.getElementById('editLockPwdInput');
  const schNameEl = document.getElementById('cfgSchoolName');
  const schCieEl = document.getElementById('cfgSchoolCie');
  const schDeEl = document.getElementById('cfgSchoolDe');

  if (urlEl) urlEl.value = appState.supabase?.url || '';
  if (keyEl) keyEl.value = appState.supabase?.key || '';
  if (lockEl) lockEl.value = appState.editLockPassword || '';
  if (schNameEl) schNameEl.value = s?.id ? (s.name || '') : '';
  if (schCieEl) schCieEl.value = s?.id ? (s.cie || '') : '';
  if (schDeEl) schDeEl.value = s?.id ? (s.de || '') : '';
  renderSchoolsAdminTable();
}

async function saveSchoolConfig() {
  if (!isCurrentUserAdmin()) return;
  const s = getSchool();
  if (!s || !s.id) {
    notify('Cadastre ou selecione uma Unidade Escolar primeiro.', 'warning');
    return;
  }
  const name = (document.getElementById('cfgSchoolName')?.value || '').trim();
  const cie = (document.getElementById('cfgSchoolCie')?.value || '').trim();
  const de = (document.getElementById('cfgSchoolDe')?.value || '').trim();

  if (!name) {
    notify('Informe o nome da Unidade Escolar.', 'error');
    return;
  }
  s.name = name;
  s.cie = cie;
  s.de = de;
  saveStateLocalOnly();

  if (hasSupabase()) {
    await sbUpsert('schools', [{
      id: s.id, name: s.name, cie: s.cie, de: serializeSchoolDe(s), logo_data_url: s.logoDataUrl || ''
    }]);
  }

  renderSchoolSelector();
  renderSchoolsAdminTable();
  appendAuditLog('CONFIG_ESCOLA', '-', '-', s.name, `CIE: ${cie} | DE: ${de}`);
  notify('Dados da Unidade Escolar atualizados!', 'success');
}

function handleSchoolLogoUpload(event) {
  if (!isCurrentUserAdmin()) return;
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async e => {
    const s = getSchool();
    if (!s || !s.id) return;
    s.logoDataUrl = String(e.target?.result || '');
    saveStateLocalOnly();
    if (hasSupabase()) {
      await sbUpsert('schools', [{
        id: s.id, name: s.name, cie: s.cie, de: serializeSchoolDe(s), logo_data_url: s.logoDataUrl
      }]);
    }
    renderSchoolSelector();
    notify('Brasão da escola atualizado!', 'success');
  };
  reader.readAsDataURL(file);
}

function handleSeducLogoUpload(event) {
  if (!isCurrentUserAdmin()) return;
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const s = getSchool();
    if (!s || !s.id) return;
    s.seducLogoDataUrl = String(e.target?.result || '');
    saveStateLocalOnly();
    notify('Logo da Secretaria de Educação atualizado para os relatórios!', 'success');
  };
  reader.readAsDataURL(file);
}

function handleSalaFuturoLogoUpload(event) {
  if (!isCurrentUserAdmin()) return;
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const s = getSchool();
    if (!s || !s.id) return;
    s.salaFuturoLogoDataUrl = String(e.target?.result || '');
    saveStateLocalOnly();
    notify('Logo Sala do Futuro atualizado para os relatórios!', 'success');
  };
  reader.readAsDataURL(file);
}

function saveEditLockPassword() {
  if (!isCurrentUserAdmin()) return;
  const pwd = (document.getElementById('editLockPwdInput')?.value || '').trim();
  appState.editLockPassword = pwd;
  saveStateLocalOnly();
  appendAuditLog('SENHA_EDICAO', '-', '-', '-', pwd ? 'Senha de alteração configurada' : 'Senha de alteração removida');
  notify(pwd ? 'Senha de permissão de alteração salva!' : 'Bloqueio de edição desativado.', 'success');
}

async function saveSyncConfig() {
  if (!isCurrentUserAdmin()) return;
  appState.supabase = {
    url: (document.getElementById('sbUrl')?.value || '').trim(),
    key: (document.getElementById('sbKey')?.value || '').trim()
  };
  saveStateLocalOnly();
  await syncFromSupabase(true);
}
