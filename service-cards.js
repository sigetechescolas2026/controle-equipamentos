// service-cards.js — SIGE-Tech v51 (Carteirinhas Estudantis QR + Exclusão Individual e em Lote de Fotos)

function renderStudentCardsView() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const classSel = document.getElementById('cardsClassFilter');
  const grid = document.getElementById('studentCardsPreviewGrid');
  if (!grid || !s) return;

  const allowedClasses = typeof getAllowedClassesForCurrentUser === 'function'
    ? getAllowedClassesForCurrentUser()
    : (s.classes || []);

  if (classSel) {
    const prev = classSel.value;
    classSel.innerHTML = '<option value="">-- Selecione a Turma --</option>' +
      allowedClasses.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.period || '-')})</option>`).join('');
    if (prev && allowedClasses.some(c => c.id === prev)) {
      classSel.value = prev;
    } else if (allowedClasses.length > 0 && !prev) {
      classSel.value = allowedClasses[0].id;
    }
  }

  const selectedClassId = classSel?.value || '';
  const search = (document.getElementById('cardsStudentSearch')?.value || '').trim().toLowerCase();
  const includeLogo = !!document.getElementById('cardsIncludeSchoolLogoChk')?.checked;

  if (!selectedClassId) {
    grid.innerHTML = '<p class="muted-hint">Selecione uma turma acima para visualizar e gerenciar as carteirinhas estudantis.</p>';
    return;
  }

  const cls = (s.classes || []).find(c => c.id === selectedClassId);
  if (!cls) return;

  let students = (cls.students || []).map((st, idx) => ({ ...st, callNumber: idx + 1 }));
  if (search) {
    students = students.filter(st =>
      String(st.name || '').toLowerCase().includes(search) ||
      String(st.ra || '').toLowerCase().includes(search)
    );
  }

  if (!students.length) {
    grid.innerHTML = '<p class="muted-hint">Nenhum aluno encontrado nesta turma.</p>';
    return;
  }

  const isAdmin = typeof isCurrentUserSchoolAdmin === 'function' ? isCurrentUserSchoolAdmin() : true;

  grid.innerHTML = students.map(st => {
    const qrText = encodeURIComponent(st.ra || st.id || st.name);
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${qrText}`;
    const hasPhoto = !!(st.photoDataUrl && st.photoDataUrl.trim());

    return `
      <div class="student-card-preview" style="border:1.5px solid #092544;border-radius:10px;padding:12px;background:#fff;display:flex;flex-direction:column;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:8px;border-bottom:2px solid #f59e0b;padding-bottom:6px;margin-bottom:8px;">
          ${includeLogo && s.logoDataUrl ? `<img src="${s.logoDataUrl}" alt="Brasão" style="width:28px;height:28px;object-fit:contain;" />` : '<span>🏫</span>'}
          <div style="overflow:hidden;">
            <strong style="display:block;font-size:11px;color:#092544;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.name)}</strong>
            <small style="font-size:10px;color:#475569;">CIE: ${escapeHtml(s.cie || '-')} • Carteirinha Tech</small>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="width:54px;height:68px;border:1px solid #cbd5e1;border-radius:6px;overflow:hidden;background:#f8fafc;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            ${hasPhoto
              ? `<img src="${st.photoDataUrl}" alt="Foto" style="width:100%;height:100%;object-fit:cover;" />`
              : `<span style="font-size:22px;color:#94a3b8;">👤</span>`}
          </div>

          <div style="flex:1;min-width:0;">
            <strong style="display:block;font-size:12px;color:#0f172a;line-height:1.25;">${escapeHtml(st.name)}</strong>
            <span style="display:block;font-size:11px;color:#334155;margin-top:3px;">Turma: <strong>${escapeHtml(cls.name)}</strong></span>
            <span style="display:block;font-size:11px;color:#334155;">Nº Chamada: <strong>${st.callNumber}</strong></span>
            <span style="display:block;font-size:11px;color:#0d3b6e;font-weight:700;">RA: ${escapeHtml(st.ra || '-')}</span>
          </div>

          <img src="${qrUrl}" alt="QR Code" style="width:62px;height:62px;border:1px solid #e2e8f0;padding:2px;border-radius:4px;flex-shrink:0;" />
        </div>

        ${isAdmin ? `
          <div style="display:flex;gap:6px;margin-top:10px;padding-top:8px;border-top:1px dashed #e2e8f0;">
            <label class="btn btn-outline btn-xs" style="flex:1;margin:0;cursor:pointer;">
              📷 ${hasPhoto ? 'Trocar Foto' : 'Adicionar Foto'}
              <input type="file" accept="image/*" class="hidden" onchange="uploadSingleStudentCardPhoto(event, '${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')" />
            </label>
            ${hasPhoto ? `
              <button type="button" class="btn btn-danger btn-xs" onclick="deleteSingleStudentCardPhoto('${escapeHtml(cls.id)}', '${escapeHtml(st.id)}')" title="Excluir foto desta carteirinha">
                🗑️ Excluir Foto
              </button>
            ` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function compressImageToDataUrl(file, maxSize = 240, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxSize) {
          h = Math.round((h * maxSize) / w);
          w = maxSize;
        } else if (h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function uploadSingleStudentCardPhoto(event, classId, studentId) {
  const file = event.target.files?.[0];
  if (!file) return;
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const cls = (s.classes || []).find(c => c.id === classId);
  const st = (cls?.students || []).find(item => item.id === studentId);
  if (!st) return;

  try {
    const compressed = await compressImageToDataUrl(file, 240, 0.78);
    st.photoDataUrl = compressed;
    if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

    if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
      await sbUpsert('students', [{
        id: st.id,
        school_id: s.id,
        class_id: cls.id,
        name: st.name,
        ra: st.ra || '',
        photo_data_url: st.photoDataUrl
      }]);
    }

    appendAuditLog('FOTO_CARTEIRINHA_ATUALIZADA', st.ra || st.name, appState?.currentUser?.name || 'Sistema', s.name, `Foto atualizada para ${st.name} (${cls.name})`);
    renderStudentCardsView();
    notify(`Foto de ${st.name} salva na carteirinha e no banco!`, 'success');
  } catch (err) {
    notify('Erro ao processar a foto do aluno.', 'error');
  }
}

async function deleteSingleStudentCardPhoto(classId, studentId) {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const cls = (s.classes || []).find(c => c.id === classId);
  const st = (cls?.students || []).find(item => item.id === studentId);
  if (!st) return;

  if (!confirm(`Deseja excluir a foto da carteirinha de "${st.name}"?`)) return;

  st.photoDataUrl = '';
  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();

  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('students', [{
      id: st.id,
      school_id: s.id,
      class_id: cls.id,
      name: st.name,
      ra: st.ra || '',
      photo_data_url: ''
    }]);
  }

  appendAuditLog('FOTO_CARTEIRINHA_EXCLUIDA', st.ra || st.name, appState?.currentUser?.name || 'Sistema', s.name, `Foto removida de ${st.name} (${cls.name})`);
  renderStudentCardsView();
  notify(`Foto de ${st.name} excluída com sucesso!`, 'success');
}

async function bulkDeleteStudentCardPhotos(scope = 'class') {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  if (!s || !s.id) return;

  const selectedClassId = document.getElementById('cardsClassFilter')?.value || '';
  let targetClasses = [];

  if (scope === 'class') {
    if (!selectedClassId) {
      notify('Selecione uma turma primeiro para excluir as fotos em lote.', 'warning');
      return;
    }
    const cls = (s.classes || []).find(c => c.id === selectedClassId);
    if (cls) targetClasses = [cls];
  } else {
    targetClasses = s.classes || [];
  }

  const affectedStudents = [];
  for (const cls of targetClasses) {
    for (const st of (cls.students || [])) {
      if (st.photoDataUrl && st.photoDataUrl.trim()) {
        affectedStudents.push({ student: st, classId: cls.id });
      }
    }
  }

  if (!affectedStudents.length) {
    notify('Nenhuma foto encontrada no escopo selecionado para excluir.', 'info');
    return;
  }

  const scopeDesc = scope === 'class'
    ? `da turma "${targetClasses[0].name}"`
    : `de TODAS as turmas da escola "${s.name}"`;

  if (!confirm(`Tem certeza que deseja excluir ${affectedStudents.length} foto(s) ${scopeDesc}? Esta ação atualizará diretamente o banco de dados.`)) {
    return;
  }

  const sbRows = [];
  for (const item of affectedStudents) {
    item.student.photoDataUrl = '';
    sbRows.push({
      id: item.student.id,
      school_id: s.id,
      class_id: item.classId,
      name: item.student.name,
      ra: item.student.ra || '',
      photo_data_url: ''
    });
  }

  if (typeof saveStateLocalOnly === 'function') saveStateLocalOnly();
  if (typeof hasSupabase === 'function' && hasSupabase() && typeof sbUpsert === 'function') {
    await sbUpsert('students', sbRows);
  }

  appendAuditLog('EXCLUSAO_LOTE_FOTOS', `${affectedStudents.length} fotos`, appState?.currentUser?.name || 'Sistema', s.name, `Exclusão em lote de fotos ${scopeDesc}`);
  renderStudentCardsView();
  notify(`✅ ${affectedStudents.length} foto(s) excluída(s) com sucesso do banco!`, 'success');
}

function printSelectedStudentCards() {
  const s = typeof getSchool === 'function' ? getSchool() : null;
  const selectedClassId = document.getElementById('cardsClassFilter')?.value || '';
  const includeLogo = !!document.getElementById('cardsIncludeSchoolLogoChk')?.checked;
  if (!s || !selectedClassId) {
    notify('Selecione uma turma para imprimir as carteirinhas.', 'warning');
    return;
  }

  const cls = (s.classes || []).find(c => c.id === selectedClassId);
  const students = cls?.students || [];
  if (!students.length) {
    notify('Esta turma não possui alunos cadastrados.', 'warning');
    return;
  }

  const win = window.open('', '_blank');
  if (!win) {
    notify('Permita pop-ups no navegador para gerar a impressão.', 'warning');
    return;
  }

  const cardsHtml = students.map((st, idx) => {
    const qrText = encodeURIComponent(st.ra || st.id || st.name);
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${qrText}`;
    return `
      <div class="card-item">
        <div class="card-top">
          ${includeLogo && s.logoDataUrl ? `<img src="${s.logoDataUrl}" class="logo" />` : ''}
          <div>
            <div class="school-name">${escapeHtml(s.name)}</div>
            <div class="school-sub">CIE: ${escapeHtml(s.cie || '-')} • Carteirinha de Acesso Tecnológico</div>
          </div>
        </div>
        <div class="card-mid">
          ${st.photoDataUrl ? `<img src="${st.photoDataUrl}" class="photo" />` : `<div class="photo-empty">FOTO</div>`}
          <div class="info">
            <div class="st-name">${escapeHtml(st.name)}</div>
            <div>Turma: <strong>${escapeHtml(cls.name)}</strong> (${escapeHtml(cls.period || '-')})</div>
            <div>Nº Chamada: <strong>${idx + 1}</strong></div>
            <div class="ra">RA: ${escapeHtml(st.ra || '-')}</div>
          </div>
          <img src="${qrUrl}" class="qr" />
        </div>
      </div>
    `;
  }).join('');

  win.document.write(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
      <meta charset="UTF-8" />
      <title>Carteirinhas - ${escapeHtml(cls.name)}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 12mm; color: #111; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8mm; }
        .card-item { border: 1.5px solid #092544; border-radius: 8px; padding: 8px; page-break-inside: avoid; height: 52mm; display: flex; flex-direction: column; justify-content: space-between; }
        .card-top { display: flex; align-items: center; gap: 6px; border-bottom: 2px solid #f59e0b; padding-bottom: 4px; }
        .logo { width: 24px; height: 24px; object-fit: contain; }
        .school-name { font-size: 10px; font-weight: bold; color: #092544; }
        .school-sub { font-size: 8.5px; color: #555; }
        .card-mid { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 4px; }
        .photo, .photo-empty { width: 46px; height: 58px; border: 1px solid #ccc; border-radius: 4px; object-fit: cover; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #999; }
        .info { flex: 1; font-size: 9.5px; line-height: 1.3; }
        .st-name { font-size: 10.5px; font-weight: bold; margin-bottom: 2px; }
        .ra { font-weight: bold; color: #092544; margin-top: 2px; }
        .qr { width: 58px; height: 58px; }
      </style>
    </head>
    <body>
      <div class="grid">${cardsHtml}</div>
      <script>window.onload = function() { setTimeout(function(){ window.print(); }, 400); };<\/script>
    </body>
    </html>
  `);
  win.document.close();
}
