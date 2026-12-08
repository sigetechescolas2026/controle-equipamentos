// service-labels.js — Etiquetas & QR Code (5 Formatos: Pimaco 21, 33, 14 + Térmica 50x30 e 40x25)
let selectedLabelIds = new Set();

function toggleSkipStartInput() {
  const fmt = document.getElementById('lbl-format').value;
  const skipBox = document.getElementById('lbl-skip-box');
  if (fmt.startsWith('thermal')) {
    skipBox.classList.add('opacity-40', 'pointer-events-none');
  } else {
    skipBox.classList.remove('opacity-40', 'pointer-events-none');
  }
}

function renderLabelsSelectionGrid() {
  const db = getDB();
  const filter = (document.getElementById('lbl-filter-text').value || '').toLowerCase();
  const grid = document.getElementById('lbl-selection-grid');

  const items = db.equipments.filter(eq =>
    eq.brand.toLowerCase().includes(filter) ||
    eq.type.toLowerCase().includes(filter) ||
    eq.patrimony.toLowerCase().includes(filter) ||
    eq.sn.toLowerCase().includes(filter)
  );

  if (selectedLabelIds.size === 0 && items.length > 0 && !grid.dataset.initialized) {
    items.forEach(i => selectedLabelIds.add(i.id));
    grid.dataset.initialized = 'true';
  }

  grid.innerHTML = items.map(eq => {
    const checked = selectedLabelIds.has(eq.id) ? 'checked' : '';
    return `
      <label class="flex items-start gap-2.5 p-3 rounded-xl border ${checked ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200 bg-white'} cursor-pointer transition">
        <input type="checkbox" ${checked} onchange="toggleLabelItem('${eq.id}', this.checked)" class="mt-1 rounded text-blue-600" />
        <div class="text-xs leading-tight">
          <div class="font-bold text-slate-900">#${String(eq.num).padStart(2, '0')} • ${eq.patrimony}</div>
          <div class="text-slate-600 font-medium">${eq.brand}</div>
          <div class="text-[11px] text-slate-400 font-mono mt-0.5">S/N: ${eq.sn}</div>
        </div>
      </label>
    `;
  }).join('');
}

function toggleLabelItem(id, isChecked) {
  if (isChecked) selectedLabelIds.add(id);
  else selectedLabelIds.delete(id);
  renderLabelsSelectionGrid();
}

function selectAllLabels(state) {
  const db = getDB();
  selectedLabelIds.clear();
  if (state) db.equipments.forEach(eq => selectedLabelIds.add(eq.id));
  renderLabelsSelectionGrid();
}

function printSelectedLabels() {
  const db = getDB();
  const selected = db.equipments.filter(eq => selectedLabelIds.has(eq.id));
  if (!selected.length) {
    alert('Selecione pelo menos uma etiqueta para imprimir.');
    return;
  }

  const format = document.getElementById('lbl-format').value;
  const skipStart = Math.max(1, parseInt(document.getElementById('lbl-skip-start').value || '1', 10));

  let pageCss = '';
  let gridCss = '';
  let itemsHtml = '';

  const buildLabelInner = (eq) => `
    <div class="qr-box" id="qr-${eq.id}"></div>
    <div class="info-box">
      <div class="school-title">${db.school.name}</div>
      <div class="pat-num">#${String(eq.num).padStart(2, '0')} • ${eq.patrimony}</div>
      <div class="brand">${eq.brand}</div>
      <div class="sn">S/N: ${eq.sn}</div>
    </div>
  `;

  if (format === 'pimaco21' || format === 'pimaco33' || format === 'pimaco14') {
    const configs = {
      pimaco21: { cols: 3, rows: 7, w: '63.5mm', h: '38.1mm', mt: '15.1mm', ml: '7.2mm', gapX: '2.5mm', gapY: '0mm', qr: 54 },
      pimaco33: { cols: 3, rows: 11, w: '63.5mm', h: '25.4mm', mt: '10.7mm', ml: '7.2mm', gapX: '2.5mm', gapY: '0mm', qr: 40 },
      pimaco14: { cols: 2, rows: 7, w: '99.1mm', h: '38.1mm', mt: '15.1mm', ml: '4.6mm', gapX: '2.5mm', gapY: '0mm', qr: 58 }
    };
    const cfg = configs[format];
    pageCss = `@page { size: A4 portrait; margin: ${cfg.mt} ${cfg.ml}; }`;
    gridCss = `
      .sheet { display: grid; grid-template-columns: repeat(${cfg.cols}, ${cfg.w}); column-gap: ${cfg.gapX}; row-gap: ${cfg.gapY}; }
      .label-cell { width: ${cfg.w}; height: ${cfg.h}; box-sizing: border-box; padding: 2mm; display: flex; align-items: center; gap: 2.5mm; overflow: hidden; border: 0.1mm dashed #ddd; }
      .label-cell.empty { border: none; }
    `;

    // Pular etiquetas já destacadas na folha
    for (let i = 1; i < skipStart; i++) {
      itemsHtml += `<div class="label-cell empty"></div>`;
    }
    selected.forEach(eq => {
      itemsHtml += `<div class="label-cell">${buildLabelInner(eq)}</div>`;
    });
  } else {
    // Térmica 50x30mm ou 40x25mm
    const is50 = format === 'thermal50x30';
    const w = is50 ? '50mm' : '40mm';
    const h = is50 ? '30mm' : '25mm';
    pageCss = `@page { size: ${w} ${h}; margin: 1mm; }`;
    gridCss = `
      .sheet { display: block; }
      .label-cell { width: calc(${w} - 2mm); height: calc(${h} - 2mm); page-break-after: always; display: flex; align-items: center; gap: 2mm; box-sizing: border-box; overflow: hidden; color: #000; }
    `;
    selected.forEach(eq => {
      itemsHtml += `<div class="label-cell">${buildLabelInner(eq)}</div>`;
    });
  }

  const win = window.open('', '_blank', 'width=900,height=700');
  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Impressão de Etiquetas — SIGE-Tech v46</title>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>
      <style>
        ${pageCss}
        body { margin: 0; font-family: Arial, sans-serif; color: #000; }
        ${gridCss}
        .school-title { font-size: 6pt; font-weight: bold; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 36mm; }
        .pat-num { font-size: 9pt; font-weight: 900; margin: 1px 0; }
        .brand { font-size: 7pt; font-weight: 600; }
        .sn { font-size: 6.5pt; font-family: monospace; }
        @media print { .label-cell { border: none !important; } }
      </style>
    </head>
    <body>
      <div class="sheet">${itemsHtml}</div>
      <script>
        const eqs = ${JSON.stringify(selected.map(e => ({ id: e.id, text: `${e.patrimony}|${e.sn}` })))};
        const qrSize = ${format === 'pimaco33' || format === 'thermal40x25' ? 40 : 52};
        eqs.forEach(item => {
          const el = document.getElementById('qr-' + item.id);
          if (el) new QRCode(el, { text: item.text, width: qrSize, height: qrSize, correctLevel: QRCode.CorrectLevel.M });
        });
        setTimeout(() => { window.print(); }, 450);
      <\/script>
    </body>
    </html>
  `);
  win.document.close();
}
