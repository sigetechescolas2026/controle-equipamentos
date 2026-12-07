const STUDENT_PHOTOS_STORAGE_PREFIX = 'SIGE_TECH_STUDENT_PHOTOS_V1_';
let studentPhotoCache = {};
let pendingDirectPhotoTarget = null;
let selectedStudentCardKeys = new Set();
let lastVisibleStudentCardKeys = [];
  return `${STUDENT_PHOTOS_STORAGE_PREFIX}${schoolId || 'default'}`;
}

function loadStudentPhotosForSchool(schoolId) {
  const sid = schoolId || (typeof getSchool === 'function' ? getSchool()?.id : 'default') || 'default';
  try {
    const raw = localStorage.getItem(getStudentPhotosKey(sid));
    const parsed = raw ? JSON.parse(raw) : {};
    studentPhotoCache = (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    studentPhotoCache = {};
  }
  return studentPhotoCache;
}

function saveStudentPhotosForSchool(schoolId) {
  const sid = schoolId || (typeof getSchool === 'function' ? getSchool()?.id : 'default') || 'default';
  try {
    localStorage.setItem(getStudentPhotosKey(sid), JSON.stringify(studentPhotoCache));
  } catch (e) {
    if (typeof notify === 'function') {
      notify('Limite de armazenamento local atingido para fotos. Use menos fotos ou reduza a resolução.', 'warning');
    }
  }
}

function getRaLookupKeys(val) {
  const rawDigits = String(val || '').replace(/\D/g, '').trim();
  if (!rawDigits) return [];
  const noLeadingZeros = rawDigits.replace(/^0+/, '');
  const keys = [rawDigits];
  if (noLeadingZeros && !keys.includes(noLeadingZeros)) keys.push(noLeadingZeros);
  return keys;
}

function getStudentFallbackPhotoKey(raVal, nameVal, classVal) {
  const cleanRa = String(raVal || '').trim().toLowerCase();
  const cleanName = String(nameVal || '').trim().toLowerCase();
  const cleanClass = String(classVal || '').trim().toLowerCase();
  return `STU_${cleanRa || cleanName}_${cleanClass}`;
}

function findStudentPhotoByRa(raVal, nameVal = '', classVal = '') {
  const keys = getRaLookupKeys(raVal);
  for (const k of keys) {
    if (studentPhotoCache && studentPhotoCache[k]) {
      return studentPhotoCache[k];
    }
  }
  const fallbackKey = getStudentFallbackPhotoKey(raVal, nameVal, classVal);
  if (studentPhotoCache && studentPhotoCache[fallbackKey]) {
    return studentPhotoCache[fallbackKey];
  }
  return '';
}

function setStudentPhotoByRa(raVal, dataUrl, nameVal = '', classVal = '') {
  if (!dataUrl) return false;
  const keys = getRaLookupKeys(raVal);
  keys.forEach(k => {
    studentPhotoCache[k] = dataUrl;
  });
  if (nameVal || classVal || !keys.length) {
    const fallbackKey = getStudentFallbackPhotoKey(raVal, nameVal, classVal);
    studentPhotoCache[fallbackKey] = dataUrl;
  }
  return true;
}

function removeStudentPhotoByRa(raVal, nameVal = '', classVal = '') {
  const keys = getRaLookupKeys(raVal);
  keys.forEach(k => {
    delete studentPhotoCache[k];
  });
  const fallbackKey = getStudentFallbackPhotoKey(raVal, nameVal, classVal);
  delete studentPhotoCache[fallbackKey];
}

function openDirectStudentPhotoPicker(encodedRa, encodedName, encodedClass) {
  pendingDirectPhotoTarget = {
    ra: decodeURIComponent(encodedRa || ''),
    name: decodeURIComponent(encodedName || ''),
    className: decodeURIComponent(encodedClass || '')
  };
  const input = document.getElementById('directStudentPhotoInput');
  if (input) {
    input.value = '';
    input.click();
  }
}

async function handleDirectStudentPhotoChange(ev) {
  const file = ev.target?.files?.[0];
  if (!file || !pendingDirectPhotoTarget) return;
  const { ra, name, className } = pendingDirectPhotoTarget;
  pendingDirectPhotoTarget = null;

  const s = getSchool();
  loadStudentPhotosForSchool(s.id);

  try {
    const dataUrl = await compressImageToDataUrl(file);
    setStudentPhotoByRa(ra, dataUrl, name, className);
    saveStudentPhotosForSchool(s.id);
    updateFolderPhotosStatus();
    renderStudentCards();
    if (typeof notify === 'function') {
      notify(`Foto de ${name || 'aluno'} adicionada na carteirinha!`, 'success');
    }
  } catch (e) {
    if (typeof notify === 'function') {
      notify('Não foi possível carregar a imagem selecionada.', 'error');
    }
  } finally {
    if (ev.target) ev.target.value = '';
  }
}

function deleteIndividualStudentPhoto(encodedRa, encodedName, encodedClass) {
  const ra = decodeURIComponent(encodedRa || '');
  const name = decodeURIComponent(encodedName || '');
  const className = decodeURIComponent(encodedClass || '');
  const s = getSchool();
  loadStudentPhotosForSchool(s.id);
  removeStudentPhotoByRa(ra, name, className);
  saveStudentPhotosForSchool(s.id);
  updateFolderPhotosStatus();
  renderStudentCards();
  if (typeof notify === 'function') {
    notify(`Foto de ${name || 'aluno'} removida.`, 'info');
  }
}

function clearAllStudentPhotos() {
  if (!confirm('Deseja remover todas as fotos de alunos carregadas?')) return;
  const s = getSchool();
  studentPhotoCache = {};
  saveStudentPhotosForSchool(s.id);
  updateFolderPhotosStatus();
  renderStudentCards();
  if (typeof notify === 'function') {
    notify('Todas as fotos de alunos foram removidas.', 'info');
  }
}

function buildQrSvgMarkup(payloadText, sizePx = 120) {
  const text = String(payloadText || 'SIGE-TECH');
  if (typeof qrcode === 'function') {
    try {
      const qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      const count = qr.getModuleCount();
      let rects = '';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${count} ${count}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges"><rect width="${count}" height="${count}" fill="#ffffff"/>${rects}</svg>`;
    } catch (e) {}
  }

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const n = 21;
  const grid = Array.from({ length: n }, () => Array(n).fill(false));

  const drawFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const onBorder = (r === 0 || r === 6 || c === 0 || c === 6);
        const onCenter = (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        grid[rr][cc] = (r >= 0 && r <= 6 && c >= 0 && c <= 6) ? (onBorder || onCenter) : false;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  let seed = (hash >>> 0) || 123456789;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const inF1 = r < 8 && c < 8;
      const inF2 = r < 8 && c >= n - 8;
      const inF3 = r >= n - 8 && c < 8;
      if (inF1 || inF2 || inF3) continue;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const mix = (seed ^ Math.imul(r + 1, 73856093) ^ Math.imul(c + 1, 19349663) ^ text.charCodeAt(c % Math.max(1, text.length))) >>> 0;
      grid[r][c] = (mix % 3 !== 0);
    }
  }

  let rects = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c]) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#ffffff"/>${rects}</svg>`;
}

function getInstitutionalLogos(school) {
  const sid = school?.id || 'default';
  const seduc = school?.seducLogoDataUrl || localStorage.getItem(`sige_seduc_logo_${sid}`) || '';
  const salaFuturo = school?.salaFuturoLogoDataUrl || localStorage.getItem(`sige_sf_logo_${sid}`) || '';
  return { seduc, salaFuturo };
}

function updateInstitutionalLogoStatusUI() {
  const s = getSchool();
  const { seduc, salaFuturo } = getInstitutionalLogos(s);
  const stSeduc = document.getElementById('seducLogoStatus');
  const stSf = document.getElementById('salaFuturoLogoStatus');
  if (stSeduc) stSeduc.textContent = seduc ? '✅ Logo carregado' : 'Não carregado';
  if (stSf) stSf.textContent = salaFuturo ? '✅ Logo carregado' : 'Não carregado';
}

function uploadInstitutionalLogo(ev, kind) {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = e => {
    const s = getSchool();
    const dataUrl = e.target.result;
    if (kind === 'seduc') {
      s.seducLogoDataUrl = dataUrl;
      try { localStorage.setItem(`sige_seduc_logo_${s.id}`, dataUrl); } catch (err) {}
      notify('Logo institucional salvo para o rodapé da carteirinha!', 'success');
    } else {
      s.salaFuturoLogoDataUrl = dataUrl;
      try { localStorage.setItem(`sige_sf_logo_${s.id}`, dataUrl); } catch (err) {}
      notify('Logo do programa salvo para o rodapé da carteirinha!', 'success');
    }
    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
    updateInstitutionalLogoStatusUI();
    renderStudentCards();
  };
  r.readAsDataURL(f);
  ev.target.value = '';
}

function removeInstitutionalLogo(kind) {
  const s = getSchool();
  if (kind === 'seduc') {
    s.seducLogoDataUrl = '';
    try { localStorage.removeItem(`sige_seduc_logo_${s.id}`); } catch (err) {}
    notify('Logo institucional removido.', 'info');
  } else {
    s.salaFuturoLogoDataUrl = '';
    try { localStorage.removeItem(`sige_sf_logo_${s.id}`); } catch (err) {}
    notify('Logo do programa removido.', 'info');
  }
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  updateInstitutionalLogoStatusUI();
  renderStudentCards();
}

function initLabelsTab() {
  const s = getSchool();
  const eqs = s.equipments || [];
  const brands = [...new Set(eqs.map(e => e.brand).filter(Boolean))];
  const depts = [...new Set(eqs.map(e => e.department).filter(Boolean))];
  const bSel = document.getElementById('lblBrandFilter');
  const dSel = document.getElementById('lblDeptFilter');
  if (bSel) bSel.innerHTML = '<option value="ALL">Todas as Marcas</option>' + brands.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('');
  if (dSel) dSel.innerHTML = '<option value="ALL">Todos os Departamentos</option>' + depts.map(d => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('');
  renderLabels();
}

function renderLabels() {
  const s = getSchool();
  const container = document.getElementById('labelsContainer');
  if (!container) return;

  const tpl = document.getElementById('lblTemplateSelect')?.value || 'pimaco21';
  const brandF = document.getElementById('lblBrandFilter')?.value || 'ALL';
  const deptF = document.getElementById('lblDeptFilter')?.value || 'ALL';
  const numStart = Math.max(1, Math.min(1000, parseInt(document.getElementById('lblNumStart')?.value, 10) || 1));
  const numEnd = Math.max(numStart, Math.min(1000, parseInt(document.getElementById('lblNumEnd')?.value, 10) || 42));
  const skipSlots = Math.max(0, Math.min(29, parseInt(document.getElementById('lblSkipSlots')?.value, 10) || 0));
  const qSerial = (document.getElementById('lblSerialSearch')?.value || '').trim().toLowerCase();

  container.className = `labels-grid tpl-${tpl}`;

  let items = (s.equipments || []).filter(e => {
    const n = parseInt(e.num, 10) || 0;
    if (n < numStart || n > numEnd) return false;
    if (brandF !== 'ALL' && e.brand !== brandF) return false;
    if (deptF !== 'ALL' && (e.department || '') !== deptF) return false;
    if (qSerial) {
      const hay = `${e.id} ${e.serial || ''} ${e.patrimonio || ''} ${e.brand || ''}`.toLowerCase();
      if (!hay.includes(qSerial)) return false;
    }
    return true;
  });

  if (!items.length) {
    const step = (numEnd - numStart + 1) <= 60 ? 1 : 5;
    for (let n = numStart; n <= Math.min(numEnd, numStart + 41); n += step) {
      items.push({ id: `EQ-${String(n).padStart(3, '0')}`, num: n, brand: brandF !== 'ALL' ? brandF : 'EQUIPAMENTO ESCOLAR', department: deptF !== 'ALL' ? deptF : 'SALA', patrimonio: '-', serial: '-' });
    }
  }

  let html = '';
  for (let i = 0; i < skipSlots; i++) html += `<div class="label-item" style="border:1px dashed #e2e8f0; opacity:0.25;"></div>`;

  const topBannerHtml = s.logoDataUrl
    ? `<div class="label-top-logo"><img src="${s.logoDataUrl}" alt="Logo" /></div>`
    : `<div class="label-top-logo"><span>${escapeHtml((s.name || 'ESCOLA').slice(0, 28))}</span></div>`;

  items.forEach(eq => {
    const qrPayload = `COD:${eq.id}|NUM:${eq.num}|SER:${eq.serial || '-'}|MOD:${eq.brand || '-'}|PAT:${eq.patrimonio || '-'}`;
    html += `
      <div class="label-item">
        ${topBannerHtml}
        <div class="label-body">
          <div class="label-info">
            <div class="label-num">Nº ${String(eq.num).padStart(2, '0')} • ${escapeHtml(eq.id)}</div>
            <div>${escapeHtml(eq.brand || '-')}</div>
            <div><b>Série:</b> ${escapeHtml(eq.serial || '-')}</div>
            <div><b>Pat:</b> ${escapeHtml(eq.patrimonio || '-')} • ${escapeHtml(eq.department || '')}</div>
          </div>
          <div class="label-qr">${buildQrSvgMarkup(qrPayload, 96)}</div>
        </div>
      </div>`;
  });

  container.innerHTML = html;
  const infoEl = document.getElementById('labelsCountInfo');
  if (infoEl) infoEl.textContent = `${items.length} etiqueta(s) gerada(s) • ${typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'v20'} • Modelo: ${tpl}`;
}

function updateFolderPhotosStatus() {
  const el = document.getElementById('folderPhotosStatus');
  if (!el) return;
  const uniquePhotos = new Set(Object.values(studentPhotoCache || {}).filter(Boolean)).size;
  el.textContent = uniquePhotos > 0 ? `✅ ${uniquePhotos} foto(s) carregada(s)` : 'Nenhuma foto de aluno carregada';
}

function initCardsTab() {
  const s = getSchool();
  loadStudentPhotosForSchool(s.id);
  const cSel = document.getElementById('cardClassSelect');
  if (cSel) {
    const prev = cSel.value || 'ALL';
    cSel.innerHTML = '<option value="ALL">Todas as Turmas</option>' + (s.classes || []).map(c =>
      `<option value="${escapeHtml(c.id)}" ${c.id === prev ? 'selected' : ''}>${escapeHtml(c.name)}${c.period ? ' (' + escapeHtml(c.period) + ')' : ''}</option>`
    ).join('');
  }
  updateFolderPhotosStatus();
  updateInstitutionalLogoStatusUI();
  renderStudentCards();
}

function compressImageToDataUrl(file, maxW = 240, maxH = 300, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        let w = img.width || 160, h = img.height || 200;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(ev.target.result);
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleBatchOrSingleRaPhotos(fileList) {
  if (!fileList || !fileList.length) return;
  const s = getSchool();
  loadStudentPhotosForSchool(s.id);
  const files = Array.from(fileList).filter(f => f && (f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name || '')));
  if (!files.length) {
    if (typeof notify === 'function') notify('Nenhuma imagem válida encontrada.', 'warning');
    return;
  }

  let matched = 0;
  for (const file of files) {
    const baseName = String(file.name || '').replace(/\.[^.]+$/, '');
    const keys = getRaLookupKeys(baseName);
    if (!keys.length) continue;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (setStudentPhotoByRa(baseName, dataUrl)) {
        matched++;
      }
    } catch (e) {}
  }

  saveStudentPhotosForSchool(s.id);
  updateFolderPhotosStatus();
  renderStudentCards();
  if (typeof notify === 'function') {
    notify(`${matched} foto(s) de aluno vinculada(s) por RA!`, matched ? 'success' : 'warning');
  }
}

function renderStudentCards() {
  const s = getSchool();
  const cardsEl = document.getElementById('cardsContainer');
  if (!cardsEl) return;

  loadStudentPhotosForSchool(s.id);
  const { seduc, salaFuturo } = getInstitutionalLogos(s);
  const clsF = document.getElementById('cardClassSelect')?.value || 'ALL';
  const q = (document.getElementById('cardStudentSearch')?.value || '').trim().toLowerCase();
  const year = document.getElementById('cardSchoolYear')?.value || '2026';
  const ver = typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'v20';

  const list = [];
  (s.classes || []).forEach(c => {
    if (clsF !== 'ALL' && c.id !== clsF) return;
    const classLabel = `${c.name}${c.period ? ' • ' + c.period : ''}`;
    (c.students || []).forEach((st, idx) => {
      if (q && !String(st.name || '').toLowerCase().includes(q) && !String(st.ra || '').toLowerCase().includes(q)) return;
      const callNum = st.callNum || (idx + 1);
      const cardKey = `${c.id}__${String(st.ra || st.name || '').trim()}__${callNum}`;
      list.push({ ...st, callNum, className: classLabel, cardKey });
    });
  });

  lastVisibleStudentCardKeys = list.map(item => item.cardKey);

  const schoolHeaderLogoHtml = s.logoDataUrl
    ? `<img src="${s.logoDataUrl}" alt="Logo Escola" style="max-height:8.5mm; max-width:22mm; object-fit:contain; background:#fff; border-radius:3px; padding:1px 2px;" />`
    : '';

  const footerLogosHtml = [
    seduc ? `<img src="${seduc}" alt="Logo Institucional" />` : '',
    salaFuturo ? `<img src="${salaFuturo}" alt="Logo Programa" />` : ''
  ].filter(Boolean).join('');

  cardsEl.innerHTML = list.map(st => {
    const photoUrl = findStudentPhotoByRa(st.ra, st.name, st.className);
    const encRa = encodeURIComponent(String(st.ra || '')).replace(/'/g, '%27');
    const encName = encodeURIComponent(String(st.name || '')).replace(/'/g, '%27');
    const encClass = encodeURIComponent(String(st.className || '')).replace(/'/g, '%27');
    const encCardKey = encodeURIComponent(String(st.cardKey || '')).replace(/'/g, '%27');
    const isChecked = selectedStudentCardKeys.has(st.cardKey);
    const photoBox = photoUrl
      ? `
        <div class="id-card-photo-wrap">
          <img class="id-card-photo" src="${photoUrl}" alt="${escapeHtml(st.name || 'Aluno')}" title="Clique para trocar a foto" onclick="openDirectStudentPhotoPicker('${encRa}', '${encName}', '${encClass}')" />
          <div class="id-card-photo-actions no-print">
            <button type="button" class="id-card-photo-btn add" title="Trocar foto" onclick="openDirectStudentPhotoPicker('${encRa}', '${encName}', '${encClass}')">📷</button>
            <button type="button" class="id-card-photo-btn del" title="Excluir foto" onclick="deleteIndividualStudentPhoto('${encRa}', '${encName}', '${encClass}')">🗑️</button>
          </div>
        </div>`
      : `
        <div class="id-card-photo-wrap">
          <div class="id-card-photo-empty" title="Clique para incluir foto" onclick="openDirectStudentPhotoPicker('${encRa}', '${encName}', '${encClass}')">
            <span>SEM FOTO</span>
            <span class="no-print" style="color:#0284c7; font-weight:700; margin-top:2px;">+ Incluir</span>
          </div>
          <div class="id-card-photo-actions no-print">
            <button type="button" class="id-card-photo-btn add" title="Incluir foto" onclick="openDirectStudentPhotoPicker('${encRa}', '${encName}', '${encClass}')">📷 Incluir</button>
          </div>
        </div>`;
    const qrPayload = `RA:${st.ra}|NOME:${st.name}|TURMA:${st.className}`;

    return `
      <div class="student-card-pair ${isChecked ? 'is-selected' : ''}" data-card-key="${escapeHtml(st.cardKey)}">
        <div class="card-select-bar no-print">
          <label class="card-select-label">
            <input type="checkbox" class="student-card-chk" value="${escapeHtml(st.cardKey)}" ${isChecked ? 'checked' : ''} onchange="toggleStudentCardSelection('${encCardKey}', this.checked)" />
            Selecionar — ${escapeHtml(st.name)} (Nº ${escapeHtml(st.callNum)} • ${escapeHtml(st.className)})
          </label>
          <button type="button" class="btn btn-outline btn-sm" onclick="printSingleStudentCard('${encCardKey}')">🖨️ Imprimir Individual</button>
        </div>
        <div class="student-card-pair-grid">
          <div class="student-id-card">
            <div class="id-card-header">
              <div>
                <div class="id-card-school">${escapeHtml(s.name)}</div>
                <div class="id-card-subtitle">CIE: ${escapeHtml(s.cie)} • Ano Letivo ${escapeHtml(year)} • ${escapeHtml(ver)}</div>
              </div>
              ${schoolHeaderLogoHtml}
            </div>
            <div class="id-card-body">
              ${photoBox}
              <div class="id-card-details">
                <div class="id-card-name">${escapeHtml(st.name)}</div>
                <div><b>RA:</b> ${escapeHtml(st.ra)}${st.dg ? '-' + escapeHtml(st.dg) : ''} (${escapeHtml(st.uf || 'SP')})</div>
                <div><b>Turma:</b> ${escapeHtml(st.className)}</div>
                <div><b>Chamada:</b> Nº ${escapeHtml(st.callNum)}</div>
              </div>
              <div class="id-card-qr">${buildQrSvgMarkup(qrPayload, 96)}</div>
            </div>
            <div class="id-card-footer">
              <span>Carteirinha Estudantil — Controle de Equipamentos</span>
              <div class="id-card-footer-logos">${footerLogosHtml}</div>
            </div>
          </div>

          <div class="student-id-card-back">
            <div class="id-card-back-title">Regras de Utilização dos Equipamentos — ${escapeHtml(s.name)}</div>
            <ol class="id-card-back-rules">
              <li>O equipamento é de uso pedagógico exclusivo durante a aula e nas dependências da unidade escolar.</li>
              <li>É obrigatório conferir o estado físico do aparelho no ato da retirada e comunicá-lo imediatamente ao docente.</li>
              <li>É proibido alterar configurações do sistema, remover etiquetas patrimoniais ou utilizar para fins ilícitos.</li>
              <li>O equipamento deve ser devolvido ao final da aula nas mesmas condições em que foi recebido.</li>
            </ol>
            <div class="id-card-back-footer">
              <span>RA: <b>${escapeHtml(st.ra)}${st.dg ? '-' + escapeHtml(st.dg) : ''}</b> • Ano ${escapeHtml(year)}</span>
              <div class="id-card-footer-logos">${footerLogosHtml}</div>
            </div>
          </div>
        </div>
      </div>`;
  }).join('') || '<p style="color:var(--muted);">Nenhum aluno encontrado para os filtros atuais.</p>';

  const countEl = document.getElementById('cardsCountInfo');
  if (countEl) countEl.textContent = `${list.length} carteirinha(s) (frente e verso) exibida(s) • ${ver}`;
  updateStudentCardSelectionUI();
}

function updateStudentCardSelectionUI() {
  const visibleSet = new Set(lastVisibleStudentCardKeys);
  const selectedVisibleCount = Array.from(selectedStudentCardKeys).filter(k => visibleSet.has(k)).length;

  const badge = document.getElementById('cardsSelectedBadge');
  if (badge) {
    badge.textContent = `${selectedVisibleCount} selecionada(s)`;
    badge.className = selectedVisibleCount > 0 ? 'badge b-green' : 'badge b-gray';
  }

  const btnPrintSel = document.getElementById('btnPrintSelectedCards');
  if (btnPrintSel) {
    btnPrintSel.disabled = selectedVisibleCount === 0;
    btnPrintSel.textContent = `🖨️ Imprimir Selecionadas (${selectedVisibleCount})`;
  }
}

function toggleStudentCardSelection(encodedKey, isChecked) {
  const key = decodeURIComponent(encodedKey || '');
  if (!key) return;
  if (isChecked) selectedStudentCardKeys.add(key);
  else selectedStudentCardKeys.delete(key);

  document.querySelectorAll('.student-card-pair').forEach(el => {
    if (el.dataset.cardKey === key) {
      el.classList.toggle('is-selected', !!isChecked);
    }
  });
  updateStudentCardSelectionUI();
}

function toggleSelectAllStudentCards(selectAll) {
  lastVisibleStudentCardKeys.forEach(key => {
    if (selectAll) selectedStudentCardKeys.add(key);
    else selectedStudentCardKeys.delete(key);
  });

  document.querySelectorAll('.student-card-pair').forEach(el => {
    const key = el.dataset.cardKey || '';
    const checked = selectedStudentCardKeys.has(key);
    el.classList.toggle('is-selected', checked);
    const chk = el.querySelector('.student-card-chk');
    if (chk) chk.checked = checked;
  });
  updateStudentCardSelectionUI();
}

function executeFilteredCardsPrint(allowedKeysSet) {
  const pairs = Array.from(document.querySelectorAll('#cardsContainer .student-card-pair'));
  if (!pairs.length) {
    if (typeof notify === 'function') notify('Nenhuma carteirinha disponível para impressão.', 'warning');
    return;
  }

  pairs.forEach(el => {
    const key = el.dataset.cardKey || '';
    const keep = allowedKeysSet === null || allowedKeysSet.has(key);
    el.classList.toggle('print-excluded', !keep);
  });

  const cleanup = () => {
    pairs.forEach(el => el.classList.remove('print-excluded'));
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1000);
}

function printAllStudentCards() {
  executeFilteredCardsPrint(null);
}

function printSelectedStudentCards() {
  const visibleSet = new Set(lastVisibleStudentCardKeys);
  const chosen = new Set(Array.from(selectedStudentCardKeys).filter(k => visibleSet.has(k)));
  if (!chosen.size) {
    if (typeof notify === 'function') notify('Selecione ao menos uma carteirinha para imprimir.', 'warning');
    return;
  }
  executeFilteredCardsPrint(chosen);
}

function printSingleStudentCard(encodedKey) {
  const key = decodeURIComponent(encodedKey || '');
  if (!key) return;
  executeFilteredCardsPrint(new Set([key]));
}
        </div>
        <div class="id-card-body">
          ${photoBox}
          <div class="id-card-details">
            <div class="id-card-name">${escapeHtml(st.name)}</div>
            <div><b>RA:</b> ${escapeHtml(st.ra)}${st.dg ? '-' + escapeHtml(st.dg) : ''} (${escapeHtml(st.uf || 'SP')})</div>
            <div><b>Turma:</b> ${escapeHtml(st.className)}</div>
            <div><b>Chamada:</b> Nº ${escapeHtml(st.callNum)}</div>
          </div>
          <div class="id-card-qr">${buildQrSvgMarkup(qrPayload, 96)}</div>
        </div>
        <div class="id-card-footer">
          <span>Carteirinha Estudantil — Controle de Equipamentos</span>
          <div class="id-card-footer-logos">${footerLogosHtml}</div>
        </div>
      </div>

      <div class="student-id-card-back">
        <div class="id-card-back-title">Regras de Utilização dos Equipamentos — ${escapeHtml(s.name)}</div>
        <ol class="id-card-back-rules">
          <li>O equipamento é de uso pedagógico exclusivo durante a aula e nas dependências da unidade escolar.</li>
          <li>É obrigatório conferir o estado físico do aparelho no ato da retirada e comunicá-lo imediatamente ao docente.</li>
          <li>É proibido alterar configurações do sistema, remover etiquetas patrimoniais ou utilizar para fins ilícitos.</li>
          <li>O equipamento deve ser devolvido ao final da aula nas mesmas condições em que foi recebido.</li>
        </ol>
        <div class="id-card-back-footer">
          <span>RA: <b>${escapeHtml(st.ra)}${st.dg ? '-' + escapeHtml(st.dg) : ''}</b> • Ano ${escapeHtml(year)}</span>
          <div class="id-card-footer-logos">${footerLogosHtml}</div>
        </div>
      </div>`;
  }).join('') || '<p style="color:var(--muted);">Nenhum aluno encontrado para os filtros atuais.</p>';

  const countEl = document.getElementById('cardsCountInfo');
  if (countEl) countEl.textContent = `${list.length} carteirinha(s) (frente e verso) exibida(s) • ${ver}`;
}

function compressLogoToDataUrl(file, maxW = 360, maxH = 180, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        let w = img.width || maxW;
        let h = img.height || maxH;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Prioriza WebP (mantém transparência e gera arquivo bem menor); fallback para PNG/JPEG
        let out = canvas.toDataURL('image/webp', quality);
        if (!out || !out.startsWith('data:image/webp')) {
          out = canvas.toDataURL('image/png');
        }
        // Se ainda ficar acima de ~140 KB em Base64, comprime em JPEG com fundo branco
        if (out.length > 190000) {
          ctx.globalCompositeOperation = 'destination-over';
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          out = canvas.toDataURL('image/jpeg', 0.78);
        }
        resolve(out);
      };
      img.onerror = () => resolve(ev.target.result);
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadSchoolLogo(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  try {
    const compressedDataUrl = await compressLogoToDataUrl(f, 360, 180, 0.82);
    const approxKb = Math.max(1, Math.round((compressedDataUrl.length * 3) / 4 / 1024));
    const s = getSchool();
    s.logoDataUrl = compressedDataUrl;
    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
    if (typeof applySchoolBranding === 'function') applySchoolBranding();
    renderLabels();
    renderStudentCards();
    if (typeof sbUpsert === 'function') {
      await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: s.de, logo_data_url: s.logoDataUrl }]);
    }
    if (typeof notify === 'function') {
      notify(`Logo da escola otimizado (${approxKb} KB) e salvo no banco!`, 'success');
    }
  } catch (err) {
    if (typeof notify === 'function') {
      notify('Não foi possível processar a imagem do logo.', 'error');
    }
  } finally {
    ev.target.value = '';
  }
}

async function removeSchoolLogo() {
  const s = getSchool();
  s.logoDataUrl = '';
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  if (typeof applySchoolBranding === 'function') applySchoolBranding();
  renderLabels();
  renderStudentCards();
  if (typeof sbUpsert === 'function') {
    await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: s.de, logo_data_url: '' }]);
  }
  if (typeof notify === 'function') notify('Logo da escola removido.', 'info');
}
