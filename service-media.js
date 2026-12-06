// ... existing code ...
const STUDENT_PHOTOS_STORAGE_PREFIX = 'SIGE_TECH_STUDENT_PHOTOS_V1_';
let studentPhotoCache = {};
let pendingDirectPhotoTarget = null;

function getStudentPhotosKey(schoolId) {
// ... existing code ...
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
  const s = getSchool();
  studentPhotoCache = {};
  saveStudentPhotosForSchool(s.id);
  updateFolderPhotosStatus();
  renderStudentCards();
  if (typeof notify === 'function') {
    notify('Todas as fotos de alunos foram removidas.', 'info');
  }
}
// ... existing code ...
function updateFolderPhotosStatus() {
  const el = document.getElementById('folderPhotosStatus');
  if (!el) return;
  const uniquePhotos = new Set(Object.values(studentPhotoCache || {}).filter(Boolean)).size;
  el.textContent = uniquePhotos > 0 ? `✅ ${uniquePhotos} foto(s) carregada(s)` : 'Nenhuma foto de aluno carregada';
}
// ... existing code ...
  cardsEl.innerHTML = list.map(st => {
    const photoUrl = findStudentPhotoByRa(st.ra, st.name, st.className);
    const encRa = encodeURIComponent(String(st.ra || '')).replace(/'/g, '%27');
    const encName = encodeURIComponent(String(st.name || '')).replace(/'/g, '%27');
    const encClass = encodeURIComponent(String(st.className || '')).replace(/'/g, '%27');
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
// ... existing code ...
