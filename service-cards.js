// ==========================================================================
// service-cards.js — SIGE-Tech v53 (Carteirinhas Estudantis com QR Code)
// ==========================================================================

window.renderCardsView = function () {
  const s = getSchool();
  if (!s) return;
  const sel = document.getElementById('cardsClassSelect');
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = '<option value="">Selecione a turma para gerar carteirinhas...</option>' +
    (s.classes || []).map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  if (prev) sel.value = prev;
  renderStudentCardsPreview();
};

window.renderStudentCardsPreview = function () {
  const s = getSchool();
  const grid = document.getElementById('studentCardsPreviewGrid');
  const classId = document.getElementById('cardsClassSelect')?.value || '';
  if (!grid) return;

  if (!s || !classId) {
    grid.innerHTML = '<p class="muted-hint">Selecione uma turma acima para visualizar e imprimir as carteirinhas estudantis.</p>';
    return;
  }

  const cls = (s.classes || []).find(c => String(c.id) === String(classId));
  const students = cls?.students || [];
  if (!students.length) {
    grid.innerHTML = '<p class="muted-hint">Esta turma ainda não possui alunos cadastrados.</p>';
    return;
  }

  grid.innerHTML = students.map(st => {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(st.ra)}`;
    return `
      <div style="border:1.5px solid #092544;border-radius:10px;padding:12px;background:#fff;display:flex;align-items:center;gap:12px;">
        <img src="${qrUrl}" alt="QR ${escapeHtml(st.ra)}" style="width:74px;height:74px;border:1px solid #e2e8f0;border-radius:6px;" />
        <div style="font-size:12px;line-height:1.4;">
          <div style="font-size:10px;font-weight:700;color:#2563eb;text-transform:uppercase;">${escapeHtml(s.name)}</div>
          <strong style="font-size:13px;color:#0f172a;">${escapeHtml(st.name)}</strong><br/>
          <span>Turma: <strong>${escapeHtml(cls.name)}</strong></span><br/>
          <span>RA: <code>${escapeHtml(st.ra)}</code></span>
        </div>
      </div>
    `;
  }).join('');
};
