let pendingSinglePhotoRaKey = '';

function buildStudentQrSvg(payloadText, sizePx = 72) {
  const txt = String(payloadText || 'SIGE-TECH').trim();
  const N = 21;
  const grid = Array.from({ length: N }, () => Array(N).fill(0));
  const reserved = Array.from({ length: N }, () => Array(N).fill(false));

  function placeFinder(r0, c0) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue;
        reserved[rr][cc] = true;
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const isQuiet = r === -1 || r === 7 || c === -1 || c === 7;
        grid[rr][cc] = (!isQuiet && (isBorder || isCenter)) ? 1 : 0;
      }
    }
  }
  placeFinder(0, 0);
  placeFinder(0, N - 7);
  placeFinder(N - 7, 0);

  for (let i = 8; i < N - 8; i++) {
    reserved[6][i] = true;
    reserved[i][6] = true;
    grid[6][i] = i % 2 === 0 ? 1 : 0;
    grid[i][6] = i % 2 === 0 ? 1 : 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < txt.length; i++) {
    hash ^= txt.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  let bitIdx = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (reserved[r][c]) continue;
      const charCode = txt.charCodeAt(bitIdx % txt.length) || 65;
      grid[r][c] = ((hash >>> (bitIdx % 24)) ^ (charCode * (r + 3) + c * 17)) & 1;
      bitIdx++;
    }
  }

  let rects = '';
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (grid[r][c]) rects += `<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#0f172a"/>`;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${N + 2} ${N + 2}" shape-rendering="crispEdges" style="background:#fff; border:1px solid #cbd5e1; border-radius:6px; padding:2px;">
    <rect x="0" y="0" width="${N + 2}" height="${N + 2}" fill="#ffffff"/>
    ${rects}
  </svg>`;
}

function normalizeRaKey(raOrName) {
  return String(raOrName || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function getStudentPhotoUrl(school, st) {
  const photos = school?.studentPhotos || {};
  const k1 = normalizeRaKey(st.ra);
  const k2 = normalizeRaKey(st.name);
  return (k1 && photos[k1]) || (k2 && photos[k2]) || '';
}

function compressImageToDataUrl(file, maxW = 240, maxH = 300) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleBatchStudentPhotosFolder(event) {
  const files = Array.from(event.target?.files || []).filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  const s = getSchool();
  if (!s.studentPhotos) s.studentPhotos = {};

  let matched = 0;
  const allStudents = (s.classes || []).flatMap(c => c.students || []);

  for (const file of files) {
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const fileKey = normalizeRaKey(baseName);
    if (!fileKey) continue;

    const foundSt = allStudents.find(st => {
      const raK = normalizeRaKey(st.ra);
      return raK && (fileKey === raK || fileKey.includes(raK) || raK.includes(fileKey));
    });

    const targetKey = foundSt ? normalizeRaKey(foundSt.ra) : fileKey;
    s.studentPhotos[targetKey] = await compressImageToDataUrl(file);
    matched++;
  }

  saveStateLocalOnly();
  event.target.value = '';
  renderStudentCardsPreview();
  notify(`${matched} foto(s) vinculada(s) pelo número de RA!`, 'success');
}

function triggerSingleStudentPhotoUpload(raKey = '') {
  pendingSinglePhotoRaKey = raKey;
  if (!pendingSinglePhotoRaKey) {
    const typedRa = prompt('Informe o número do RA do estudante para vincular a foto:');
    if (!typedRa) return;
    pendingSinglePhotoRaKey = normalizeRaKey(typedRa);
  }
  document.getElementById('singleStudentPhotoInput')?.click();
}

async function handleSingleStudentPhotoSelected(event) {
  const file = event.target?.files?.[0];
  if (!file || !pendingSinglePhotoRaKey) return;
  const s = getSchool();
  if (!s.studentPhotos) s.studentPhotos = {};
  s.studentPhotos[pendingSinglePhotoRaKey] = await compressImageToDataUrl(file);
  pendingSinglePhotoRaKey = '';
  event.target.value = '';
  saveStateLocalOnly();
  renderStudentCardsPreview();
  notify('Foto do estudante atualizada na carteirinha!', 'success');
}

function clearAllStudentPhotos() {
  if (!confirm('Remover todas as fotos de estudantes carregadas neste navegador?')) return;
  const s = getSchool();
  s.studentPhotos = {};
  saveStateLocalOnly();
  renderStudentCardsPreview();
  notify('Fotos de estudantes removidas.', 'info');
}

function removeSchoolBrandLogo(type) {
  const s = getSchool();
  if (type === 'school') s.logoDataUrl = '';
  if (type === 'seduc') s.seducLogoDataUrl = '';
  if (type === 'salafuturo') s.salaFuturoLogoDataUrl = '';
  saveStateLocalOnly();
  if (typeof renderSchoolSelector === 'function') renderSchoolSelector();
  renderStudentCardsPreview();
  notify('Logotipo removido.', 'info');
}

function getFilteredStudentsForCards() {
  const classId = document.getElementById('cardClassSelect')?.value || 'ALL';
  const searchTxt = (document.getElementById('cardSearchInput')?.value || '').trim().toLowerCase();
  const allowedClasses = getAllowedClassesForCurrentUser();

  const targetClasses = classId === 'ALL'
    ? allowedClasses
    : allowedClasses.filter(c => c.id === classId);

  const items = [];
  targetClasses.forEach(cls => {
    const sortedSt = [...(cls.students || [])].sort((a, b) => (Number(a.callNum) || 999) - (Number(b.callNum) || 999));
    sortedSt.forEach(st => {
      if (searchTxt) {
        const hay = `${st.name} ${st.ra} ${st.callNum} ${cls.name}`.toLowerCase();
        if (!hay.includes(searchTxt)) return;
      }
      items.push({ cls, st });
    });
  });
  return items;
}

function renderStudentCardsView() {
  const classSel = document.getElementById('cardClassSelect');
  if (!classSel) return;
  const allowedClasses = getAllowedClassesForCurrentUser();
  const prev = classSel.value || 'ALL';

  classSel.innerHTML = '<option value="ALL">Todas as Turmas</option>' +
    allowedClasses.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || 'Manhã')})</option>`).join('');

  if (prev === 'ALL' || allowedClasses.some(c => c.id === prev)) {
    classSel.value = prev;
  }
  renderStudentCardsPreview();
}

function buildFrontAndBackCardPairHtml(school, cls, st, yearLabel, isPrint = false) {
  const raKey = normalizeRaKey(st.ra || st.name);
  const photoUrl = getStudentPhotoUrl(school, st);
  const qrPayload = `SIGE|${school.cie || '0'}|${st.ra || st.name}|${cls.name}`;
  const qrSvg = buildStudentQrSvg(qrPayload, 78);

  const photoHtml = photoUrl
    ? `<img src="${photoUrl}" alt="Foto" class="sid-photo-img" />`
    : `<div class="sid-photo-empty" ${!isPrint ? `onclick="triggerSingleStudentPhotoUpload('${escapeHtml(raKey)}')"` : ''}>
         <span>SEM FOTO</span>
         ${!isPrint ? '<small>+ Incluir</small>' : ''}
       </div>`;

  const actionBtnsHtml = !isPrint ? `
    <div class="sid-top-actions">
      <button type="button" class="sid-mini-btn dark" onclick="triggerSingleStudentPhotoUpload('${escapeHtml(raKey)}')">📷 Foto</button>
      <button type="button" class="sid-mini-btn green" onclick="printSingleStudentCardA4('${escapeHtml(cls.id)}', '${escapeHtml(raKey)}')">🖨️ Unitário</button>
    </div>` : '';

  const seducFooterHtml = school.seducLogoDataUrl
    ? `<img src="${school.seducLogoDataUrl}" alt="SEDUC" style="height:20px; object-fit:contain;" />`
    : `<span style="font-size:8px; color:#64748b; font-weight:700;">GOVERNO DO ESTADO • SECRETARIA DA EDUCAÇÃO</span>`;

  const salaFuturoFooterHtml = school.salaFuturoLogoDataUrl
    ? `<img src="${school.salaFuturoLogoDataUrl}" alt="Sala do Futuro" style="height:22px; object-fit:contain;" />`
    : `<span style="font-size:8px; color:#0b3b6e; font-weight:800;">SALA DO FUTURO</span>`;

  return `
    <div class="sid-pair-row">
      <!-- FRENTE -->
      <div class="sid-card-box">
        <div class="sid-card-header">
          <div>
            <div class="sid-school-title">${escapeHtml(school.name)}</div>
            <div class="sid-school-sub">IDENTIFICAÇÃO ESTUDANTIL • CIE: ${escapeHtml(school.cie || '-')} • ${escapeHtml(yearLabel)}</div>
          </div>
          ${actionBtnsHtml}
        </div>
        <div class="sid-card-body">
          <div class="sid-photo-col">${photoHtml}</div>
          <div class="sid-info-col">
            <div class="sid-student-name">${escapeHtml(st.name)}</div>
            <div class="sid-student-meta"><strong>Turma:</strong> ${escapeHtml(cls.name)}-${escapeHtml(cls.period || 'Manhã')} • <strong>Nº:</strong> ${st.callNum || '-'}</div>
            <div class="sid-student-meta"><strong>RA:</strong> ${escapeHtml(st.ra || 'Não informado')}</div>
          </div>
          <div class="sid-qr-col">${qrSvg}</div>
        </div>
        <div class="sid-card-footer">
          <div>${seducFooterHtml}</div>
          <div>${salaFuturoFooterHtml}</div>
        </div>
      </div>

      <!-- VERSO -->
      <div class="sid-card-box">
        <div class="sid-card-header">
          <div class="sid-back-title">REGRAS DE USO DO EQUIPAMENTO</div>
          <div class="sid-back-year">${escapeHtml(yearLabel)}</div>
        </div>
        <div class="sid-card-back-body">
          <ul>
            <li><strong>Uso pedagógico:</strong> utilizar o equipamento exclusivamente para atividades escolares orientadas pelo professor.</li>
            <li><strong>Cuidado e conservação:</strong> não remover etiquetas patrimoniais, não apoiar objetos pesados e manter as mãos limpas.</li>
            <li><strong>Devolução obrigatória:</strong> devolver o aparelho ao final da aula no estado em que recebeu.</li>
            <li><strong>Avaria ou extravio:</strong> comunicar imediatamente o professor, a Gestão ou o PROATI.</li>
          </ul>
        </div>
        <div class="sid-card-footer">
          <div>${seducFooterHtml}</div>
          <div>${salaFuturoFooterHtml}</div>
        </div>
      </div>
    </div>
  `;
}

function renderStudentCardsPreview() {
  const s = getSchool();
  const grid = document.getElementById('studentCardsPreviewGrid');
  const countBadge = document.getElementById('studentCardsCountBadge');
  const photoStatus = document.getElementById('studentPhotosStatusLabel');
  const seducStatus = document.getElementById('seducLogoStatusLabel');
  const sfStatus = document.getElementById('salaFuturoLogoStatusLabel');
  if (!grid) return;

  const photoCount = Object.keys(s.studentPhotos || {}).length;
  if (photoStatus) {
    photoStatus.textContent = photoCount ? `${photoCount} foto(s) carregada(s)` : 'Nenhuma foto de aluno carregada';
  }
  if (seducStatus) seducStatus.textContent = s.seducLogoDataUrl ? '✅ Logo SEDUC carregado' : 'Não carregado';
  if (sfStatus) sfStatus.textContent = s.salaFuturoLogoDataUrl ? '✅ Logo Sala do Futuro carregado' : 'Não carregado';

  const yearLabel = (document.getElementById('cardAcademicYear')?.value || String(new Date().getFullYear())).trim();
  const items = getFilteredStudentsForCards();

  if (countBadge) {
    countBadge.textContent = `${items.length} carteirinha(s) (frente e verso) exibida(s)`;
  }

  if (!items.length) {
    grid.innerHTML = '<div style="text-align:center; color:var(--muted); padding:24px;">Nenhum estudante encontrado para os filtros selecionados.</div>';
    return;
  }

  grid.innerHTML = items.map(({ cls, st }) => buildFrontAndBackCardPairHtml(s, cls, st, yearLabel, false)).join('');
}

function printSingleStudentCardA4(classId, raKey) {
  const s = getSchool();
  const cls = (s.classes || []).find(c => c.id === classId);
  if (!cls) return;
  const st = (cls.students || []).find(x => normalizeRaKey(x.ra || x.name) === raKey);
  if (!st) return;
  const yearLabel = (document.getElementById('cardAcademicYear')?.value || String(new Date().getFullYear())).trim();
  openCardsPrintWindow(s, [{ cls, st }], yearLabel);
}

function printStudentCardsA4() {
  const s = getSchool();
  const yearLabel = (document.getElementById('cardAcademicYear')?.value || String(new Date().getFullYear())).trim();
  const items = getFilteredStudentsForCards();
  if (!items.length) {
    notify('Nenhuma carteirinha exibida para impressão.', 'warning');
    return;
  }
  openCardsPrintWindow(s, items, yearLabel);
}

function openCardsPrintWindow(school, items, yearLabel) {
  const pairsHtml = items.map(({ cls, st }) => buildFrontAndBackCardPairHtml(school, cls, st, yearLabel, true)).join('');
  const win = window.open('', '_blank', 'width=1050,height=780');
  if (!win) {
    notify('Permita pop-ups no navegador para imprimir as carteirinhas.', 'warning');
    return;
  }

  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<title>Carteirinhas Estudantis - ${escapeHtml(school.name)}</title>
<style>
  @page { size: A4 portrait; margin: 8mm; }
  * { box-sizing: border-box; font-family: 'Segoe UI', Arial, sans-serif; }
  body { margin: 0; background: #fff; }
  .sid-pair-row {
    display: grid; grid-template-columns: 1fr 1fr; gap: 6mm;
    margin-bottom: 6mm; page-break-inside: avoid; break-inside: avoid;
  }
  .sid-card-box {
    border: 1.5px solid #0b3b6e; border-radius: 10px; overflow: hidden;
    background: #fff; display: flex; flex-direction: column; justify-content: space-between;
    height: 56mm;
  }
  .sid-card-header {
    background: #0b3b6e; color: #fff; padding: 6px 10px;
    display: flex; justify-content: space-between; align-items: center;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .sid-school-title { color: #fbbf24; font-weight: 800; font-size: 10px; text-transform: uppercase; }
  .sid-school-sub { color: #e2e8f0; font-size: 7.5px; }
  .sid-back-title, .sid-back-year { color: #fff; font-weight: 800; font-size: 10px; }
  .sid-card-body { padding: 7px 10px; display: flex; align-items: center; gap: 9px; flex: 1; }
  .sid-photo-img { width: 54px; height: 68px; object-fit: cover; border-radius: 6px; border: 1px solid #cbd5e1; }
  .sid-photo-empty {
    width: 54px; height: 68px; border: 1px dashed #94a3b8; border-radius: 6px;
    display: flex; align-items: center; justify-content: center; font-size: 7px; color: #64748b; text-align: center;
  }
  .sid-info-col { flex: 1; min-width: 0; }
  .sid-student-name { font-size: 11px; font-weight: 800; color: #0b3b6e; margin-bottom: 4px; text-transform: uppercase; }
  .sid-student-meta { font-size: 8.5px; color: #1e293b; margin-bottom: 2px; }
  .sid-card-back-body { padding: 6px 12px; flex: 1; display: flex; align-items: center; }
  .sid-card-back-body ul { margin: 0; padding-left: 14px; font-size: 8px; line-height: 1.38; color: #1e293b; }
  .sid-card-back-body li { margin-bottom: 2px; }
  .sid-card-footer {
    border-top: 1px solid #e2e8f0; padding: 3px 10px; background: #f8fafc;
    display: flex; justify-content: space-between; align-items: center;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
</style>
</head>
<body>
  ${pairsHtml}
  <script>window.onload = function(){ window.print(); };<\/script>
</body>
</html>`);
  win.document.close();
}
