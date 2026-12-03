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
  return `<svg viewBox="0 0 ${total} ${total}" xmlns="[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fff"/>${rects}</svg>`;
}

function getInstitutionalBadgesHtml(school) {
  const seducSrc = school?.seducLogoDataUrl || localStorage.getItem(`sige_seduc_logo_${school?.id || ''}`) || '';
  const sfSrc = school?.salaFuturoLogoDataUrl || localStorage.getItem(`sige_sf_logo_${school?.id || ''}`) || '';

  const seducHtml = seducSrc
    ? `<img src="${seducSrc}" alt="Secretaria da Educação" style="max-height:4.2mm; max-width:26mm; object-fit:contain; display:block;" />`
    : `<span style="font-size:5.4pt; color:#0f3d68; font-weight:700;">SEDUC-SP</span>`;

  const sfHtml = sfSrc
    ? `<img src="${sfSrc}" alt="Sala do Futuro" style="max-height:4.2mm; max-width:26mm; object-fit:contain; display:block;" />`
    : `<span style="font-size:5.4pt; color:#0284c7; font-weight:800;">SALA DO FUTURO</span>`;

  return `${seducHtml}${sfHtml}`;
}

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
    .student-id-card.blue-theme {
      background: linear-gradient(160deg, #0f3d68 0%, #174e82 55%, #1e5b94 100%) !important;
      border: 1.5px solid #071e46 !important;
      color: #ffffff !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .student-id-card.blue-theme .id-card-header {
      background: #071e46 !important;
      border-bottom: 1.5px solid #fbbf24 !important;
      height: 12.6mm !important;
      padding: 1.8mm 2.8mm !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .student-id-card.blue-theme .id-card-school {
      color: #fbbf24 !important;
      font-size: 8.4pt !important;
      font-weight: 900 !important;
      line-height: 1.12 !important;
      letter-spacing: 0.2px !important;
    }
    .student-id-card.blue-theme .id-card-subtitle {
      color: #e0f2fe !important;
      font-size: 5.5pt !important;
      margin-top: 1px !important;
    }
    .student-id-card.blue-theme .id-card-body {
      color: #ffffff !important;
    }
    .student-id-card.blue-theme .id-card-details {
      color: #f8fafc !important;
    }
    .student-id-card.blue-theme .id-card-name {
      color: #fde047 !important;
      font-size: 8pt !important;
      font-weight: 800 !important;
    }
    .student-id-card.blue-theme .id-card-qr {
      background: #ffffff !important;
      border: 1.5px solid #bae6fd !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .student-id-card.blue-theme .id-card-footer {
      background: rgba(255, 255, 255, 0.96) !important;
      border-top: 1px solid #93c5fd !important;
      color: #0f3d68 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .student-id-card-back {
      width: 85.6mm;
      height: 54mm;
      border: 1.5px solid #071e46;
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: linear-gradient(160deg, #0f3d68 0%, #174e82 55%, #1e5b94 100%);
      color: #ffffff;
      page-break-inside: avoid;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .id-card-back-header {
      background: #071e46;
      color: #fbbf24;
      border-bottom: 1.5px solid #fbbf24;
      padding: 1.8mm 3mm;
      font-size: 7.6pt;
      font-weight: 900;
      letter-spacing: 0.3px;
      text-transform: uppercase;
      display: flex;
      justify-content: space-between;
      align-items: center;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .id-card-back-rules {
      padding: 1.5mm 2.8mm;
      font-size: 7.3pt;
      line-height: 1.24;
      color: #ffffff;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .id-card-back-rules strong {
      color: #fde047;
      font-weight: 800;
    }
    .id-card-back-rules ul {
      margin: 0;
      padding-left: 3.4mm;
    }
    .id-card-back-rules li {
      margin-bottom: 0.65mm;
    }
    .id-card-back-rules li:last-child {
      margin-bottom: 0;
    }
    @media (max-width: 768px) {
      .card-duplex-pair {
        flex-direction: column;
      }
    }
    @media print {
      * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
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

function compressImageDataUrl(file, maxW = 240, maxH = 140) {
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
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(null);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

async function uploadSeducOfficialLogo(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const imgData = await compressImageDataUrl(f, 240, 90);
  if (!imgData) return;
  const s = getSchool();
  s.seducLogoDataUrl = imgData;
  try { localStorage.setItem(`sige_seduc_logo_${s.id}`, imgData); } catch (_) {}
  saveStateLocalOnly();
  renderStudentCards();
  notify('Logo da Secretaria da Educação atualizado!', 'success');
}

function removeSeducOfficialLogo() {
  const s = getSchool();
  s.seducLogoDataUrl = '';
  localStorage.removeItem(`sige_seduc_logo_${s.id}`);
  const inp = document.getElementById('seducLogoInput');
  if (inp) inp.value = '';
  saveStateLocalOnly();
  renderStudentCards();
  notify('Logo da Secretaria da Educação removido!', 'success');
}

async function uploadSalaFuturoOfficialLogo(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const imgData = await compressImageDataUrl(f, 240, 90);
  if (!imgData) return;
  const s = getSchool();
  s.salaFuturoLogoDataUrl = imgData;
  try { localStorage.setItem(`sige_sf_logo_${s.id}`, imgData); } catch (_) {}
  saveStateLocalOnly();
  renderStudentCards();
  notify('Logo da Sala do Futuro atualizado!', 'success');
}

function removeSalaFuturoOfficialLogo() {
  const s = getSchool();
  s.salaFuturoLogoDataUrl = '';
  localStorage.removeItem(`sige_sf_logo_${s.id}`);
  const inp = document.getElementById('salaFuturoLogoInput');
  if (inp) inp.value = '';
  saveStateLocalOnly();
  renderStudentCards();
  notify('Logo da Sala do Futuro removido!', 'success');
}

async function uploadSchoolLogo(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const compressed = await compressImageDataUrl(f, 200, 140);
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

function ensureCardControls() {
  const yrInput = document.getElementById('cardSchoolYear');
  if (!yrInput) return;

  if (!document.getElementById('cardPrintSideSelect')) {
    const parentCol = yrInput.parentElement;
    if (parentCol) {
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
  }

  if (!document.getElementById('officialLogosUploaderBox')) {
    const cardsCard = document.getElementById('cardsContainer')?.parentElement?.previousElementSibling;
    if (cardsCard) {
      const box = document.createElement('div');
      box.id = 'officialLogosUploaderBox';
      box.className = 'import-box no-print';
      box.style.marginTop = '12px';
      box.innerHTML = `
        <h4 style="margin:0 0 8px; color:var(--primary);">🏛️ Logos Institucionais nas Carteirinhas (Arquivos do Computador)</h4>
        <div class="grid-2">
          <div>
            <label>Secretaria da Educação (Arquivo do PC)</label>
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
              <input type="file" id="seducLogoInput" accept="image/*" onchange="uploadSeducOfficialLogo(event)" />
              <button type="button" class="btn btn-danger btn-sm" onclick="removeSeducOfficialLogo()">🗑️ Remover</button>
            </div>
          </div>
          <div>
            <label>Sala do Futuro (Arquivo do PC)</label>
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
              <input type="file" id="salaFuturoLogoInput" accept="image/*" onchange="uploadSalaFuturoOfficialLogo(event)" />
              <button type="button" class="btn btn-danger btn-sm" onclick="removeSalaFuturoOfficialLogo()">🗑️ Remover</button>
            </div>
          </div>
        </div>
      `;
      cardsCard.appendChild(box);
    }
  }
}

function initCardsTab() {
  ensureCardControls();
  document.getElementById('cardClassSelect').innerHTML = getSchool().classes.map(c => `<option value="${c.id}">${c.name} (${c.students.length} alunos)</option>`).join('');
  renderStudentCards();
}

function renderStudentCards() {
  ensureCardControls();
  const school = getSchool();
  const cid = document.getElementById('cardClassSelect').value;
  const q = document.getElementById('cardStudentSearch').value.trim().toLowerCase();
  const yr = document.getElementById('cardSchoolYear').value.trim() || '2026';
  const mode = getCardPrintMode();
  const cls = school.classes.find(c => c.id === cid) || school.classes[0];
  if (!cls) return;

  const filtered = cls.students.filter(st => !q || st.name.toLowerCase().includes(q) || st.ra.includes(q));
  document.getElementById('cardsCountInfo').textContent = `Exibindo ${filtered.length} carteirinha(s) (${mode === 'duplex' ? 'Frente + Verso' : 'Somente Frente'}) • Tema Azul Institucional.`;

  const container = document.getElementById('cardsContainer');
  container.className = 'cards-grid';
  container.style.gridTemplateColumns = mode === 'duplex' ? 'repeat(auto-fit, minmax(175mm, 1fr))' : 'repeat(2, 85.6mm)';

  const logoImg = school.logoDataUrl
    ? `<img src="${school.logoDataUrl}" alt="Logo" title="Clique no logo para remover" style="cursor:pointer;" onclick="if(confirm('Deseja remover o logo da escola das carteirinhas?')) removeSchoolLogo();" />`
    : '';

  const badgesHtml = getInstitutionalBadgesHtml(school);

  container.innerHTML = filtered.map((st, idx) => {
    const raClean = String(st.ra || '').replace(/^0+/, '').toUpperCase();
    const raRaw = String(st.ra || '').toUpperCase();
    const pairDomId = `studentCardPair_${raClean || raRaw}_${idx}`;
    const savedPhoto = localStorage.getItem('sige_foto_' + raClean) || localStorage.getItem('sige_foto_' + raRaw) || '';

    const photoHtml = savedPhoto
      ? `<img src="${savedPhoto}" class="sige-student-photo" title="Clique na foto para remover" style="width:17mm; height:21.5mm; object-fit:cover; border-radius:4px; border:1.5px solid #bae6fd; flex-shrink:0; cursor:pointer;" onclick="if(confirm('Deseja remover a foto deste aluno?')) removeStudentCardPhoto('${raClean}', '${raRaw}');" />`
      : '';

    const frontHtml = `
      <div class="student-id-card blue-theme" style="position:relative;">
        <div class="no-print" style="position:absolute; top:3px; right:4px; z-index:12; display:flex; gap:3px;">
          <button type="button" title="Escolher foto individual para este aluno" onclick="pickSingleStudentPhoto('${raClean || raRaw}')" style="background:#0f172a; color:#ffffff; border:1px solid #93c5fd; border-radius:5px; padding:1px 5px; font-size:0.62rem; font-weight:700; cursor:pointer;">📷 Foto</button>
          <button type="button" title="Imprimir frente e verso deste aluno" onclick="printSingleStudentCard('${pairDomId}')" style="background:#0284c7; color:#ffffff; border:1px solid #e0f2fe; border-radius:5px; padding:1px 6px; font-size:0.62rem; font-weight:700; cursor:pointer;">🖨️ Unitário</button>
        </div>
        <div class="id-card-header">
          <div style="max-width:75%;">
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
        <div class="id-card-footer" style="display:flex; align-items:center; justify-content:space-between; padding:1mm 2.8mm;">
          ${badgesHtml}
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
            <li><strong>Uso pedagógico:</strong> usar apenas em atividades orientadas pelo professor.</li>
            <li><strong>Conservação:</strong> não remover etiquetas e manter mãos limpas.</li>
            <li><strong>Devolução:</strong> devolver ao fim da aula no mesmo estado.</li>
            <li><strong>Avaria / extravio:</strong> avisar de imediato professor, Gestão ou PROATI.</li>
          </ul>
        </div>
        <div class="id-card-footer" style="display:flex; align-items:center; justify-content:space-between; padding:1mm 2.8mm;">
          ${badgesHtml}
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
  const compressed = await compressImageDataUrl(file, 180, 220);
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
    const compressed = await compressImageDataUrl(file, 180, 220);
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
