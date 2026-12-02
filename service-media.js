const QR_CORE = (() => {
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256); let x = 1;
  for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  function rsGenPoly(deg) {
    let p = [1];
    for (let i = 0; i < deg; i++) { const next = new Array(p.length + 1).fill(0); for (let j = 0; j < p.length; j++) { next[j] ^= p[j]; next[j + 1] ^= gfMul(p[j], EXP[i]); } p = next; }
    return p;
  }
  function rsEncode(data, ecLen) {
    const gen = rsGenPoly(ecLen), res = new Uint8Array(data.length + ecLen); res.set(data);
    for (let i = 0; i < data.length; i++) { const c = res[i]; if (c !== 0) for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], c); }
    return res.slice(data.length);
  }
  const VERSIONS = [null, { size: 21, data: 19, ec: 7, align: [] }, { size: 25, data: 34, ec: 10, align: [6, 18] }, { size: 29, data: 55, ec: 15, align: [6, 22] }, { size: 33, data: 80, ec: 20, align: [6, 26] }, { size: 37, data: 108, ec: 26, align: [6, 30] }];
  function buildMatrix(text) {
    const bytes = new TextEncoder().encode(text); let ver = 1;
    while (ver <= 4 && bytes.length + 2 > VERSIONS[ver].data) ver++;
    const cfg = VERSIONS[ver], N = cfg.size, bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    pushBits(0b0100, 4); pushBits(bytes.length, 8); bytes.forEach(b => pushBits(b, 8));
    pushBits(0, Math.min(4, cfg.data * 8 - bits.length)); while (bits.length % 8 !== 0) bits.push(0);
    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; dataCW.push(b); }
    const pads = [0xec, 0x11]; let pIdx = 0; while (dataCW.length < cfg.data) dataCW.push(pads[pIdx++ % 2]);
    const allCW = [...dataCW, ...rsEncode(new Uint8Array(dataCW), cfg.ec)], codeBits = [];
    allCW.forEach(cw => { for (let i = 7; i >= 0; i--) codeBits.push((cw >>> i) & 1); });

    const mod = Array.from({ length: N }, () => new Int8Array(N)), isFunc = Array.from({ length: N }, () => new Uint8Array(N));
    const setFunc = (r, c, dark) => { if (r >= 0 && r < N && c >= 0 && c < N) { mod[r][c] = dark ? 1 : -1; isFunc[r][c] = 1; } };
    const placeFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const dark = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setFunc(r0 + r, c0 + c, dark);
      }
    };
    placeFinder(0, 0); placeFinder(0, N - 7); placeFinder(N - 7, 0);
    if (cfg.align.length > 0) { const ac = cfg.align[1]; for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) setFunc(ac + r, ac + c, Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)); }
    for (let i = 8; i < N - 8; i++) { setFunc(6, i, i % 2 === 0); setFunc(i, 6, i % 2 === 0); }
    setFunc(N - 8, 8, true);
    for (let i = 0; i < 9; i++) { if (!isFunc[8][i]) setFunc(8, i, false); if (!isFunc[i][8]) setFunc(i, 8, false); }
    for (let i = 0; i < 8; i++) { setFunc(8, N - 1 - i, false); setFunc(N - 1 - i, 8, false); }

    let bitIdx = 0, dirUp = true;
    for (let col = N - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < N; step++) {
        const r = dirUp ? (N - 1 - step) : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!isFunc[r][c]) {
            const raw = bitIdx < codeBits.length ? codeBits[bitIdx++] : 0;
            mod[r][c] = (raw ^ (((r + c) % 2 === 0) ? 1 : 0)) ? 1 : -1;
          }
        }
      }
      dirUp = !dirUp;
    }
    const fmt = 0b111011111000100, fmtBits = [];
    for (let i = 14; i >= 0; i--) fmtBits.push((fmt >>> i) & 1);
    const c1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    const c2 = [[N-1,8],[N-2,8],[N-3,8],[N-4,8],[N-5,8],[N-6,8],[N-7,8],[8,N-8],[8,N-7],[8,N-6],[8,N-5],[8,N-4],[8,N-3],[8,N-2],[8,N-1]];
    for (let i = 0; i < 15; i++) { mod[c1[i][0]][c1[i][1]] = fmtBits[i] ? 1 : -1; mod[c2[i][0]][c2[i][1]] = fmtBits[i] ? 1 : -1; }
    return mod;
  }
  return { buildMatrix };
})();

function generateRealQrSvg(text) {
  const matrix = QR_CORE.buildMatrix(text);
  const N = matrix.length, quiet = 3, total = N + quiet * 2;
  let rects = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (matrix[r][c] === 1) rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#000"/>`;
  return `<svg viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fff"/>${rects}</svg>`;
}

const SEDUC_BRAND_BADGE_SVG = `
  <svg width="78" height="16" viewBox="0 0 156 32" xmlns="http://www.w3.org/2000/svg" style="display:block; flex-shrink:0;">
    <rect x="0" y="2" width="28" height="28" rx="4" fill="#0f172a"/>
    <rect x="3" y="5" width="22" height="4" fill="#dc2626"/>
    <rect x="3" y="11" width="22" height="4" fill="#ffffff"/>
    <rect x="3" y="17" width="22" height="4" fill="#0f172a"/>
    <rect x="3" y="23" width="22" height="4" fill="#ffffff"/>
    <text x="33" y="14" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="10.5" fill="#0f172a">SECRETARIA DA</text>
    <text x="33" y="26" font-family="Segoe UI, Arial, sans-serif" font-weight="900" font-size="11.5" fill="#0f3d68">EDUCAÇÃO • SP</text>
  </svg>
`;

const SALA_FUTURO_BADGE_SVG = `
  <svg width="84" height="16" viewBox="0 0 168 32" xmlns="http://www.w3.org/2000/svg" style="display:block; flex-shrink:0;">
    <defs>
      <linearGradient id="sfGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#0284c7"/>
        <stop offset="100%" stop-color="#7c3aed"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="164" height="28" rx="14" fill="url(#sfGrad)"/>
    <circle cx="18" cy="16" r="7" fill="#fbbf24"/>
    <path d="M15 16 L17.5 18.5 L22 13.5" stroke="#0f172a" stroke-width="2" fill="none" stroke-linecap="round"/>
    <text x="31" y="20" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="11.5" fill="#ffffff" letter-spacing="0.4">SALA DO FUTURO</text>
  </svg>
`;

(function injectCardPrintStyles() {
  if (document.getElementById('cardDuplexPrintCss')) return;
  const st = document.createElement('style');
  st.id = 'cardDuplexPrintCss';
  st.textContent = `
    .card-duplex-pair {
      display: flex;
      gap: 6mm;
      align-items: center;
      justify-content: center;
      page-break-inside: avoid;
    }
    .student-id-card-back {
      width: 85.6mm;
      height: 54mm;
      border: 1.5px solid #0f3d68;
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #ffffff;
      page-break-inside: avoid;
    }
    .id-card-back-header {
      background: #0f3d68;
      color: #ffffff;
      padding: 1.8mm 3mm;
      font-size: 6.6pt;
      font-weight: 800;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .id-card-back-rules {
      padding: 1.8mm 3mm;
      font-size: 6.2pt;
      line-height: 1.28;
      color: #0f172a;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 0.8mm;
    }
    .id-card-back-rules ul {
      margin: 0;
      padding-left: 3.4mm;
    }
    .id-card-back-rules li {
      margin-bottom: 0.5mm;
    }
    @media (max-width: 768px) {
      .card-duplex-pair {
        flex-direction: column;
      }
    }
    @media print {
      body.print-single-card #cardsContainer .card-duplex-pair:not(.is-printing-single) {
        display: none !important;
      }
      body.print-single-card #cardsContainer {
        display: flex !important;
        flex-direction: column !important;
        gap: 6mm !important;
        align-items: flex-start !important;
      }
      body.print-single-card #cardsContainer .card-duplex-pair.is-printing-single {
        margin: 0 !important;
      }
    }
  `;
  document.head.appendChild(st);
})();

function getCardPrintMode() {
  const sel = document.getElementById('cardPrintSideSelect');
  return sel ? sel.value : 'duplex';
}

function printSingleStudentCard(pairDomId) {
  const target = document.getElementById(pairDomId);
  if (!target) return;
  document.body.classList.remove('print-monthly-pdf');
  document.querySelectorAll('#cardsContainer .card-duplex-pair').forEach(el => el.classList.remove('is-printing-single'));
  target.classList.add('is-printing-single');
  document.body.classList.add('print-single-card');

  const cleanup = () => {
    document.body.classList.remove('print-single-card');
    target.classList.remove('is-printing-single');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  setTimeout(() => {
    window.print();
    setTimeout(cleanup, 1000);
  }, 100);
}

function compressImageDataUrl(file, maxW = 180, maxH = 220, quality = 0.75) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(null);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function uploadSchoolLogo(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const compressed = await compressImageDataUrl(f, 200, 140, 0.82);
  if (!compressed) return;
  const s = getSchool();
  s.logoDataUrl = compressed;
  saveStateLocalOnly();
  applySchoolBranding();
  if (activeTabName === 'labels') renderLabels();
  if (activeTabName === 'cards') renderStudentCards();
  await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: s.de, logo_data_url: s.logoDataUrl }]);
  notify('Logo da escola atualizado!', 'success');
}

async function removeSchoolLogo() {
  const s = getSchool();
  s.logoDataUrl = '';
  saveStateLocalOnly();
  applySchoolBranding();
  const inp = document.getElementById('schoolLogoInput');
  if (inp) inp.value = '';
  if (activeTabName === 'labels') renderLabels();
  if (activeTabName === 'cards') renderStudentCards();
  await sbUpsert('schools', [{ id: s.id, name: s.name, cie: s.cie, de: s.de, logo_data_url: '' }]);
  const statusEl = document.getElementById('folderPhotosStatus');
  if (statusEl) statusEl.textContent = '✔ Logo da escola removido!';
  notify('Logo da escola removido!', 'success');
}

function initLabelsTab() {
  const school = getSchool();
  document.getElementById('lblBrandFilter').innerHTML = `<option value="ALL">Todas as Marcas / Equipamentos</option>` + getUniqueBrands(school, false).map(b => `<option value="${b}">${b}</option>`).join('');
  const depts = [...new Set(school.equipments.map(e => e.department || 'ACESSA'))];
  document.getElementById('lblDeptFilter').innerHTML = `<option value="ALL">Todos os Setores / Deptos</option>` + depts.map(d => `<option value="${d}">${d}</option>`).join('');
  renderLabels();
}

function renderLabels() {
  const school = getSchool();
  const tpl = document.getElementById('lblTemplateSelect').value;
  const brand = document.getElementById('lblBrandFilter').value;
  const dept = document.getElementById('lblDeptFilter').value;
  const nS = parseInt(document.getElementById('lblNumStart').value, 10) || 1;
  const nE = parseInt(document.getElementById('lblNumEnd').value, 10) || 1000;
  const skipSlots = Math.max(0, parseInt(document.getElementById('lblSkipSlots').value, 10) || 0);
  const qSer = document.getElementById('lblSerialSearch').value.trim().toLowerCase();
  const perPage = ({ pimaco21: 21, pimaco30: 30, pimaco14: 14, thermal: 1 })[tpl] || 21;

  const items = school.equipments.filter(e =>
    (brand === 'ALL' || e.brand === brand) &&
    (dept === 'ALL' || (e.department || 'ACESSA') === dept) &&
    e.num >= nS && e.num <= nE &&
    (!qSer || `${e.serial} ${e.patrimonio} ${e.id}`.toLowerCase().includes(qSer))
  );

  document.getElementById('labelsCountInfo').textContent = `Exibindo ${items.length} etiqueta(s) • ${Math.ceil((items.length + skipSlots) / perPage)} folha(s).`;
  const container = document.getElementById('labelsContainer');
  container.className = `labels-grid tpl-${tpl}`;
  const logoHtml = school.logoDataUrl ? `<img src="${school.logoDataUrl}" alt="Logo" />` : `<span>${school.name}</span>`;
  let html = '';
  for (let i = 0; i < skipSlots; i++) html += `<div class="label-item blank-slot"></div>`;
  html += items.map(eq => `
    <div class="label-item">
      <div class="label-top-logo">${logoHtml}</div>
      <div class="label-body">
        <div class="label-info">
          <div><strong>EQUIP.:</strong> ${eq.brand}</div>
          <div><strong>Nº SÉRIE:</strong> ${eq.serial}</div>
          <div><strong>PATRIM.:</strong> ${eq.patrimonio}</div>
          ${tpl === 'pimaco14' ? `<div><strong>SETOR:</strong> ${eq.department || 'ACESSA'}</div>` : ''}
          <div class="label-num">Nº: ${String(eq.num).padStart(2, '0')} (${eq.id})</div>
        </div>
        <div class="label-qr">${generateRealQrSvg(`SIGE|${eq.id}|${eq.serial}`)}</div>
      </div>
    </div>`).join('');
  container.innerHTML = html;
}

function ensureCardSideSelector() {
  const yrInput = document.getElementById('cardSchoolYear');
  if (!yrInput || document.getElementById('cardPrintSideSelect')) return;
  const parentCol = yrInput.parentElement;
  if (!parentCol) return;

  const wrap = document.createElement('div');
  wrap.style.marginTop = '8px';
  wrap.innerHTML = `
    <label style="margin-bottom:3px;">Modo de Impressão</label>
    <select id="cardPrintSideSelect" onchange="renderStudentCards()">
      <option value="duplex">Frente e Verso (Com Regras de Uso)</option>
      <option value="front">Somente Frente</option>
    </select>
  `;
  parentCol.appendChild(wrap);
}

function initCardsTab() {
  ensureCardSideSelector();
  document.getElementById('cardClassSelect').innerHTML = getSchool().classes.map(c => `<option value="${c.id}">${c.name} (${c.students.length} alunos)</option>`).join('');
  renderStudentCards();
}

function renderStudentCards() {
  ensureCardSideSelector();
  const school = getSchool();
  const cid = document.getElementById('cardClassSelect').value;
  const q = document.getElementById('cardStudentSearch').value.trim().toLowerCase();
  const yr = document.getElementById('cardSchoolYear').value.trim() || '2026';
  const mode = getCardPrintMode();
  const cls = school.classes.find(c => c.id === cid) || school.classes[0];
  if (!cls) return;

  const filtered = cls.students.filter(st => !q || st.name.toLowerCase().includes(q) || st.ra.includes(q));
  document.getElementById('cardsCountInfo').textContent = `Exibindo ${filtered.length} carteirinha(s) (${mode === 'duplex' ? 'Frente + Verso' : 'Somente Frente'}).`;

  const container = document.getElementById('cardsContainer');
  container.className = 'cards-grid';
  container.style.gridTemplateColumns = mode === 'duplex' ? 'repeat(auto-fit, minmax(175mm, 1fr))' : 'repeat(2, 85.6mm)';

  const logoImg = school.logoDataUrl
    ? `<img src="${school.logoDataUrl}" alt="Logo" title="Clique no logo para remover" style="cursor:pointer;" onclick="if(confirm('Deseja remover o logo da escola das carteirinhas?')) removeSchoolLogo();" />`
    : '';

  container.innerHTML = filtered.map((st, idx) => {
    const raClean = String(st.ra || '').replace(/^0+/, '').toUpperCase();
    const raRaw = String(st.ra || '').toUpperCase();
    const pairDomId = `studentCardPair_${raClean || raRaw}_${idx}`;
    const savedPhoto = localStorage.getItem('sige_foto_' + raClean) || localStorage.getItem('sige_foto_' + raRaw) || '';

    const photoHtml = savedPhoto
      ? `<img src="${savedPhoto}" class="sige-student-photo" title="Clique na foto para remover" style="width:17mm; height:21.5mm; object-fit:cover; border-radius:4px; border:1px solid #cbd5e1; flex-shrink:0; cursor:pointer;" onclick="if(confirm('Deseja remover a foto deste aluno?')) removeStudentCardPhoto('${raClean}', '${raRaw}');" />`
      : '';

    const frontHtml = `
      <div class="student-id-card" style="position:relative;">
        <div class="no-print" style="position:absolute; top:3px; right:4px; z-index:12; display:flex; gap:3px;">
          <button type="button" title="Escolher foto individual para este aluno" onclick="pickSingleStudentPhoto('${raClean || raRaw}')" style="background:#0f172a; color:#fff; border:1px solid rgba(255,255,255,0.35); border-radius:5px; padding:1px 5px; font-size:0.62rem; font-weight:700; cursor:pointer;">📷 Foto</button>
          <button type="button" title="Imprimir frente e verso deste aluno" onclick="printSingleStudentCard('${pairDomId}')" style="background:#16a34a; color:#fff; border:1px solid rgba(255,255,255,0.35); border-radius:5px; padding:1px 6px; font-size:0.62rem; font-weight:700; cursor:pointer;">🖨️ Unitário</button>
        </div>
        <div class="id-card-header">
          <div style="max-width:74%;">
            <div class="id-card-school">${school.name}</div>
            <div class="id-card-subtitle">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${school.cie} • ${yr}</div>
          </div>
          ${logoImg}
        </div>
        <div class="id-card-body" style="padding:1.8mm 2.8mm;">
          ${photoHtml}
          <div class="id-card-details">
            <div class="id-card-name">${st.name}</div>
            <div><strong>Turma:</strong> ${cls.name} • <strong>Nº:</strong> ${st.callNum || (idx + 1)}</div>
            <div><strong>RA:</strong> ${st.ra}-${st.dg} / ${st.uf || 'SP'}</div>
          </div>
          <div class="id-card-qr" style="width:21.5mm; height:21.5mm;">${generateRealQrSvg(`ALUNO|${school.cie}|${st.ra}`)}</div>
        </div>
        <div class="id-card-footer" style="display:flex; align-items:center; justify-content:space-between; padding:1mm 2.8mm; background:#f8fafc;">
          ${SEDUC_BRAND_BADGE_SVG}
          ${SALA_FUTURO_BADGE_SVG}
        </div>
      </div>
    `;

    const backHtml = mode === 'duplex' ? `
      <div class="student-id-card-back">
        <div class="id-card-back-header">
          <span>REGRAS DE USO DO EQUIPAMENTO</span>
          <span>${yr}</span>
        </div>
        <div class="id-card-back-rules">
          <ul>
            <li><strong>Uso pedagógico:</strong> utilizar o equipamento exclusivamente para atividades escolares orientadas pelo professor.</li>
            <li><strong>Cuidado e conservação:</strong> não remover etiquetas patrimoniais, não apoiar objetos pesados e manter as mãos limpas.</li>
            <li><strong>Devolução obrigatória:</strong> devolver o aparelho ao final da aula no estado em que recebeu.</li>
            <li><strong>Avaria ou extravio:</strong> comunicar imediatamente o professor, a Gestão ou o PROATI.</li>
          </ul>
        </div>
        <div class="id-card-footer" style="display:flex; align-items:center; justify-content:space-between; padding:1mm 2.8mm; background:#f8fafc;">
          ${SEDUC_BRAND_BADGE_SVG}
          ${SALA_FUTURO_BADGE_SVG}
        </div>
      </div>
    ` : '';

    return `<div id="${pairDomId}" class="card-duplex-pair">${frontHtml}${backHtml}</div>`;
  }).join('');
}

function removeStudentCardPhoto(raClean, raRaw) {
  if (raClean) localStorage.removeItem('sige_foto_' + raClean);
  if (raRaw) localStorage.removeItem('sige_foto_' + raRaw);
  renderStudentCards();
  const statusEl = document.getElementById('folderPhotosStatus');
  if (statusEl) statusEl.textContent = '✔ Foto do aluno removida!';
}

let pendingSingleCardRa = null;
const directCardPhotoPicker = document.createElement('input');
directCardPhotoPicker.type = 'file';
directCardPhotoPicker.accept = 'image/*';
directCardPhotoPicker.style.display = 'none';
document.body.appendChild(directCardPhotoPicker);

function pickSingleStudentPhoto(ra) {
  pendingSingleCardRa = ra;
  directCardPhotoPicker.value = '';
  directCardPhotoPicker.click();
}

directCardPhotoPicker.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !pendingSingleCardRa) return;
  const compressed = await compressImageDataUrl(file, 180, 220, 0.75);
  if (compressed) {
    try {
      localStorage.setItem('sige_foto_' + pendingSingleCardRa, compressed);
      renderStudentCards();
      const statusEl = document.getElementById('folderPhotosStatus');
      if (statusEl) statusEl.textContent = '✔ Foto salva na carteirinha!';
    } catch (_) {
      notify('Limite de armazenamento do navegador atingido.', 'error');
    }
  }
});

async function handleBatchOrSingleRaPhotos(fileList) {
  const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
  const statusEl = document.getElementById('folderPhotosStatus');
  if (!files.length) return;
  if (statusEl) statusEl.textContent = `Processando ${files.length} foto(s)...`;
  let count = 0;
  for (const file of files) {
    const rawName = file.name.replace(/\.[^/.]+$/, '').trim();
    const ra = rawName.split(/[\s_-]+/)[0].replace(/^0+/, '').toUpperCase();
    if (!ra) continue;
    const compressed = await compressImageDataUrl(file, 180, 220, 0.75);
    if (compressed) {
      try {
        localStorage.setItem('sige_foto_' + ra, compressed);
        count++;
      } catch (_) { break; }
    }
  }
  if (statusEl) statusEl.textContent = `✔ ${count} foto(s) vinculada(s) por RA!`;
  renderStudentCards();
}
