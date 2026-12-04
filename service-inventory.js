async function processImportedStudents(rawText) {
  const rows = parseDelimitedText(rawText);
  if (!rows.length) return;
  const s = getSchool();
  const defaultClass = document.getElementById('csvDefaultClassName').value.trim();
  const defaultPeriod = document.getElementById('csvDefaultClassPeriod')?.value || '';

  const detectPeriod = (txt, fallback) => {
    if (fallback) return fallback;
    if (/noturno|noite/i.test(txt)) return 'Noite';
    if (/vespertino|tarde/i.test(txt)) return 'Tarde';
    return 'Manhã';
  };

  const sedHeaderIdx = rows.findIndex(r => r.some(c => c.toUpperCase().includes('NOME DO ALUNO')) && r.some(c => c.toUpperCase() === 'RA'));
  if (sedHeaderIdx >= 0) {
    let className = defaultClass;
    let rawMetaText = defaultClass;
    for (let i = 0; i < sedHeaderIdx; i++) {
      const line = rows[i].join(' ');
      rawMetaText += ' ' + line;
      const m = line.match(/Turma:\s*([^;]+)/i);
      if (m && !className) className = m[1].trim();
    }
    if (!className) className = 'Turma SED Importada';
    const period = detectPeriod(`${className} ${rawMetaText}`, defaultPeriod);
    className = className.replace(/\s*-\s*(Manhã|Manha|Tarde|Noite|Matutino|Vespertino|Noturno)\s*$/i, '').trim() || className;

    const headers = rows[sedHeaderIdx].map(h => h.toUpperCase());
    const colNum = headers.findIndex(h => h.includes('CHAMADA'));
    const colName = headers.findIndex(h => h.includes('NOME'));
    const colRa = headers.findIndex(h => h === 'RA');
    const colDg = headers.findIndex(h => h.includes('DÍG') || h.includes('DIG'));
    const colUf = headers.findIndex(h => h === 'UF');
    const colSit = headers.findIndex(h => h.includes('SITUA'));

    let cls = s.classes.find(c => c.name.toLowerCase() === className.toLowerCase() && (c.period || 'Manhã') === period);
    if (!cls) {
      cls = { id: 'c-' + Date.now(), name: className, period, students: [] };
      s.classes.push(cls);
      await sbUpsert('classes', [{ id: cls.id, school_id: s.id, name: `${cls.name} (${cls.period})` }]);
    }

    let added = 0;
    const studentUpserts = [];
    for (let i = sedHeaderIdx + 1; i < rows.length; i++) {
      const cols = rows[i];
      const name = (cols[colName] || '').trim();
      const ra = (cols[colRa] || '').trim();
      const sit = colSit >= 0 ? (cols[colSit] || '').trim().toUpperCase() : 'ATIVO';
      if (!name || !ra || (sit && sit !== 'ATIVO')) continue;
      if (!cls.students.some(st => st.ra === ra)) {
        const callNum = colNum >= 0 ? (parseInt(cols[colNum], 10) || (cls.students.length + 1)) : (cls.students.length + 1);
        const dg = (cols[colDg] || '0').trim();
        const uf = (cols[colUf] || 'SP').trim();
        cls.students.push({ callNum, name, ra, dg, uf });
        studentUpserts.push({ id: `${cls.id}_${ra}`, school_id: s.id, class_id: cls.id, call_num: callNum, name, ra, dg, uf });
        added++;
      }
    }
    saveStateLocalOnly();
    renderClassesAdmin();
    populateClassSelect();
    if (studentUpserts.length) await sbUpsert('students', studentUpserts);
    notify(`Turma "${className}" (${period}): ${added} aluno(s) ativo(s) importado(s)!`, 'success');
    return;
  }

  let added = 0;
  const studentUpserts = [];
  for (let i = 0; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.length < 3) continue;
    const cName = cols[0] || defaultClass;
    const stName = cols[1];
    const ra = cols[2];
    if (i === 0 && (stName.toLowerCase().includes('aluno') || ra.toLowerCase() === 'ra')) continue;
    const period = detectPeriod(cName, defaultPeriod);
    const cleanCName = cName.replace(/\s*-\s*(Manhã|Manha|Tarde|Noite|Matutino|Vespertino|Noturno)\s*$/i, '').trim() || cName;
    let cls = s.classes.find(c => c.name.toLowerCase() === cleanCName.toLowerCase() && (c.period || 'Manhã') === period);
    if (!cls) {
      cls = { id: 'c-' + Date.now() + Math.random().toString(36).slice(2, 5), name: cleanCName, period, students: [] };
      s.classes.push(cls);
      await sbUpsert('classes', [{ id: cls.id, school_id: s.id, name: `${cls.name} (${cls.period})` }]);
    }
    if (!cls.students.some(st => st.ra === ra)) {
      const callNum = cls.students.length + 1;
      const dg = cols[3] || '0', uf = cols[4] || 'SP';
      cls.students.push({ callNum, name: stName, ra, dg, uf });
      studentUpserts.push({ id: `${cls.id}_${ra}`, school_id: s.id, class_id: cls.id, call_num: callNum, name: stName, ra, dg, uf });
      added++;
    }
  }
  saveStateLocalOnly();
  renderClassesAdmin();
  populateClassSelect();
  if (studentUpserts.length) await sbUpsert('students', studentUpserts);
  notify(`${added} aluno(s) importado(s)!`, 'success');
}

async function importClassStudents() {
  const name = document.getElementById('newClassName').value.trim();
  const period = document.getElementById('newClassPeriod')?.value || 'Manhã';
  const lines = document.getElementById('bulkStudentsText').value.trim().split('\n').filter(l => l.trim());
  if (!name || !lines.length) { notify('Preencha o nome da turma e a lista de alunos.', 'warning'); return; }
  const s = getSchool();
  const students = lines.map((l, idx) => {
    const p = l.split('|').map(x => x.trim());
    return { callNum: idx + 1, name: p[0], ra: p[1] || String(100000 + idx), dg: p[2] || '0', uf: p[3] || 'SP' };
  });
  const cls = { id: 'c-' + Date.now(), name, period, students };
  s.classes.push(cls);
  saveStateLocalOnly();
  renderClassesAdmin();
  populateClassSelect();
  await sbUpsert('classes', [{ id: cls.id, school_id: s.id, name: `${cls.name} (${cls.period})` }]);
  await sbUpsert('students', students.map(st => ({ id: `${cls.id}_${st.ra}`, school_id: s.id, class_id: cls.id, call_num: st.callNum, name: st.name, ra: st.ra, dg: st.dg, uf: st.uf })));
  document.getElementById('newClassName').value = '';
  document.getElementById('bulkStudentsText').value = '';
  notify(`Turma "${name}" (${period}) salva!`, 'success');
}

function renderClassesAdmin() {
  document.getElementById('adminClassesList').innerHTML = getSchool().classes.map(c => {
    const periodBadge = `<span class="badge b-gray">${c.period || 'Manhã'}</span>`;
    return `<div style="display:flex; justify-content:space-between; align-items:center; padding:8px; border:1px solid var(--border); border-radius:8px; margin-bottom:6px;"><div><strong>${c.name}</strong> ${periodBadge} (${c.students.length} alunos)</div><button type="button" class="btn btn-danger btn-sm" onclick="deleteClass('${c.id}')">Excluir</button></div>`;
  }).join('');
}

async function deleteClass(cid) {
  if (!requireEditPermission('excluir esta turma')) return;
  const s = getSchool();
  s.classes = s.classes.filter(c => c.id !== cid);
  saveStateLocalOnly();
  renderClassesAdmin();
  populateClassSelect();
  await sbDelete('students', `class_id=eq.${encodeURIComponent(cid)}`);
  await sbDelete('classes', `id=eq.${encodeURIComponent(cid)}`);
}
