const STUDENT_PHOTOS_STORAGE_PREFIX = 'SIGE_TECH_STUDENT_PHOTOS_V1_';
let studentPhotoCache = {};

function getStudentPhotosKey(schoolId) {
  return `${STUDENT_PHOTOS_STORAGE_PREFIX}${schoolId || 'default'}`;
}

function loadStudentPhotosForSchool(schoolId) {
  try {
    const raw = localStorage.getItem(getStudentPhotosKey(schoolId));
    studentPhotoCache = raw ? JSON.parse(raw) : {};
  } catch (e) {
    studentPhotoCache = {};
  }
  return studentPhotoCache;
}

function saveStudentPhotosForSchool(schoolId) {
  try {
    localStorage.setItem(getStudentPhotosKey(schoolId), JSON.stringify(studentPhotoCache));
  } catch (e) {
    if (typeof notify === 'function') {
      notify('Limite de armazenamento local atingido para fotos. Use fotos menores ou menos turmas por vez.', 'warning');
    }
  }
}

function normalizeRaKey(val) {
  return String(val || '').replace(/\D/g, '').trim();
}

function buildQrSvgMarkup(payloadText, sizePx = 120) {
  const text = String(payloadText || '');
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
  if (stSeduc) stSeduc.textContent = seduc ? '✅ Logo SEDUC carregado' : 'Não carregado';
  if (stSf) stSf.textContent = salaFuturo ? '✅ Logo Sala do Futuro carregado' : 'Não carregado';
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
      notify('Logo da Secretaria da Educação (SEDUC-SP) salvo!', 'success');
    } else {
      s.salaFuturoLogoDataUrl = dataUrl;
      try { localStorage.setItem(`sige_sf_logo_${s.id}`, dataUrl); } catch (err) {}
      notify('Logo da Sala do Futuro salvo!', 'success');
    }
    saveStateLocalOnly();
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
    notify('Logo SEDUC-SP removido.', 'info');
  } else {
    s.salaFuturoLogoDataUrl = '';
    try { localStorage.removeItem(`sige_sf_logo_${s.id}`); } catch (err) {}
    notify('Logo Sala do Futuro removido.', 'info');
  }
  saveStateLocalOnly();
  updateInstitutionalLogoStatusUI();
  renderStudentCards();
}

function initLabelsTab() {
  const s = getSchool();
  const brands = [...new Set(s.equipments.map(e => e.brand).filter(Boolean))];
  const depts = [...new Set(s.equipments.map(e => e.department).filter(Boolean))];
  document.getElementById('lblBrandFilter').innerHTML = '<option value="ALL">Todas as Marcas</option>' + brands.map(b => `<option value="${b}">${b}</option>`).join('');
  document.getElementById('lblDeptFilter').innerHTML = '<option value="ALL">Todos os Departamentos</option>' + depts.map(d => `<option value="${d}">${d}</option>`).join('');
  renderLabels();
}

function renderLabels() {
  const s = getSchool();
  const tpl = document.getElementById('lblTemplateSelect').value || 'pimaco21';
  const brandF = document.getElementById('lblBrandFilter').value || 'ALL';
  const deptF = document.getElementById('lblDeptFilter').value || 'ALL';
  const numStart = Math.max(1, Math.min(1000, parseInt(document.getElementById('lblNumStart').value, 10) || 1));
  const numEnd = Math.max(numStart, Math.min(1000, parseInt(document.getElementById('lblNumEnd').value, 10) || 42));
  const skipSlots = Math.max(0, Math.min(29, parseInt(document.getElementById('lblSkipSlots').value, 10) || 0));
  const qSerial = (document.getElementById('lblSerialSearch').value || '').trim().toLowerCase();

  const container = document.getElementById('labelsContainer');
  container.className = `labels-grid tpl-${tpl}`;

  let items = s.equipments.filter(e => {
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
      items.push({ id: `EQ-${String(n).padStart(3, '0')}`, num: n, brand: brandF !== 'ALL' ? brandF : 'EQUIPAMENTO SEDUC', department: deptF !== 'ALL' ? deptF : 'SALA', patrimonio: '-', serial: '-' });
    }
  }

  let html = '';
  for (let i = 0; i < skipSlots; i++) html += `<div class="label-item" style="border:1px dashed #e2e8f0; opacity:0.25;"></div>`;

  const topBannerHtml = s.logoDataUrl
    ? `<div class="label-top-logo"><img src="${s.logoDataUrl}" alt="Logo" /></div>`
    : `<div class="label-top-logo"><span>${s.name.slice(0, 28)}</span></div>`;

  items.forEach(eq => {
    const qrPayload = `COD:${eq.id}|NUM:${eq.num}|SER:${eq.serial || '-'}|PAT:${eq.patrimonio || '-'}`;
    html += `
      <div class="label-item">
        ${topBannerHtml}
        <div class="label-body">
          <div class="label-info">
            <div class="label-num">Nº ${String(eq.num).padStart(2, '0')} • ${eq.id}</div>
            <div>${eq.brand || '-'}</div>
            <div><b>Série:</b> ${eq.serial || '-'}</div>
            <div><b>Pat:</b> ${eq.patrimonio || '-'} • ${eq.department || ''}</div>
          </div>
          <div class="label-qr">${buildQrSvgMarkup(qrPayload, 96)}</div>
        </div>
      </div>`;
  });

  container.innerHTML = html;
  document.getElementById('labelsCountInfo').textContent = `${items.length} etiqueta(s) gerada(s) • ${typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'v19'} • Modelo: ${tpl}`;
}

function updateFolderPhotosStatus() {
  const el = document.getElementById('folderPhotosStatus');
  if (!el) return;
  const total = Object.keys(studentPhotoCache || {}).length;
  el.textContent = total > 0 ? `✅ ${total} foto(s) vinculada(s) por RA` : 'Nenhuma foto de aluno carregada';
}

function initCardsTab() {
  const s = getSchool();
  loadStudentPhotosForSchool(s.id);
  const cSel = document.getElementById('cardClassSelect');
  cSel.innerHTML = '<option value="ALL">Todas as Turmas</option>' + s.classes.map(c => `<option value="${c.id}">${c.name}${c.period ? ' (' + c.period + ')' : ''}</option>`).join('');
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
        let w = img.width, h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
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
  const files = Array.from(fileList).filter(f => f.type.startsWith('image/'));
  if (!files.length) { notify('Nenhuma imagem válida encontrada.', 'warning'); return; }

  let matched = 0;
  for (const file of files) {
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const digits = normalizeRaKey(baseName);
    if (!digits) continue;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      studentPhotoCache[digits] = dataUrl;
      matched++;
    } catch (e) {}
  }
  saveStudentPhotosForSchool(s.id);
  updateFolderPhotosStatus();
  renderStudentCards();
  notify(`${matched} foto(s) de aluno vinculada(s) por RA!`, matched ? 'success' : 'warning');
}

function renderStudentCards() {
  const s = getSchool();
  loadStudentPhotosForSchool(s.id);
  const { seduc, salaFuturo } = getInstitutionalLogos(s);
  const clsF = document.getElementById('cardClassSelect').value || 'ALL';
  const q = (document.getElementById('cardStudentSearch').value || '').trim().toLowerCase();
  const year = document.getElementById('cardSchoolYear').value || '2026';
  const ver = typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'v19';

  const list = [];
  s.classes.forEach(c => {
    if (clsF !== 'ALL' && c.id !== clsF) return;
    const classLabel = `${c.name}${c.period ? ' • ' + c.period : ''}`;
    (c.students || []).forEach((st, idx) => {
      if (q && !st.name.toLowerCase().includes(q) && !String(st.ra).toLowerCase().includes(q)) return;
      list.push({ ...st, callNum: st.callNum || (idx + 1), className: classLabel });
    });
  });

  const headerLogosHtml = [
    s.logoDataUrl ? `<img src="${s.logoDataUrl}" alt="Logo Escola" style="max-height:8.5mm; max-width:20mm; object-fit:contain; background:#fff; border-radius:3px; padding:1px 2px;" />` : '',
    seduc ? `<img src="${seduc}" alt="Logo SEDUC" style="max-height:8.5mm; max-width:20mm; object-fit:contain; background:#fff; border-radius:3px; padding:1px 2px;" />` : '',
    salaFuturo ? `<img src="${salaFuturo}" alt="Logo Sala do Futuro" style="max-height:8.5mm; max-width:20mm; object-fit:contain; background:#fff; border-radius:3px; padding:1px 2px;" />` : ''
  ].filter(Boolean).join('');

  document.getElementById('cardsContainer').innerHTML = list.map(st => {
    const raDigits = normalizeRaKey(st.ra);
    const photoUrl = studentPhotoCache[raDigits] || '';
    const photoBox = photoUrl
      ? `<img src="${photoUrl}" alt="${st.name}" style="width:16mm; height:21mm; object-fit:cover; border-radius:4px; border:1px solid #cbd5e1; flex-shrink:0;" />`
      : `<div style="width:16mm; height:21mm; border-radius:4px; border:1px dashed #94a3b8; background:#f8fafc; display:flex; align-items:center; justify-content:center; font-size:6pt; color:#64748b; text-align:center; flex-shrink:0;">SEM FOTO<br/>RA</div>`;
    const qrPayload = `RA:${st.ra}|NOME:${st.name}|TURMA:${st.className}`;
    return `
      <div class="student-id-card">
        <div class="id-card-header">
          <div>
            <div class="id-card-school">${s.name}</div>
            <div class="id-card-subtitle">CIE: ${s.cie} • Ano Letivo ${year} • ${ver}</div>
          </div>
          <div style="display:flex; align-items:center; gap:3px;">${headerLogosHtml}</div>
        </div>
        <div class="id-card-body">
          ${photoBox}
          <div class="id-card-details">
            <div class="id-card-name">${st.name}</div>
            <div><b>RA:</b> ${st.ra}-${st.dg || ''} (${st.uf || 'SP'})</div>
            <div><b>Turma:</b> ${st.className}</div>
            <div><b>Chamada:</b> Nº ${st.callNum}</div>
          </div>
          <div class="id-card-qr">${buildQrSvgMarkup(qrPayload, 96)}</div>
        </div>
        <div class="id-card-footer">Carteirinha Estudantil — Controle de Equipamentos SEDUC-SP</div>
      </div>`;
  }).join('') || '<p style="color:var(--muted);">Nenhum aluno encontrado para os filtros atuais.</p>';

  document.getElementById('cardsCountInfo').textContent = `${list.length} carteirinha(s) exibida(s) • ${ver}`;
}

function uploadSchoolLogo(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = async e => {
    const s = getSchool();
    s.logoDataUrl = e.target.result;
    saveStateLocalOnly();
    applySchoolBranding();
    renderLabels();
    renderStudentCards();
    await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: s.de, logo_data_url: s.logoDataUrl }]);
    notify('Logo da escola atualizado!', 'success');
  };
  r.readAsDataURL(f);
  ev.target.value = '';
}

async function removeSchoolLogo() {
  const s = getSchool();
  s.logoDataUrl = '';
  saveStateLocalOnly();
  applySchoolBranding();
  renderLabels();
  renderStudentCards();
  await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: s.de, logo_data_url: '' }]);
  notify('Logo da escola removido.', 'info');
}
