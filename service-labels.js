// ==========================================================================
// service-labels.js — SIGE-Tech v57 (Etiquetas PIMACO 21/folha & Térmica + QR Offline)
// ==========================================================================

(function () {
  const LABEL_PRESETS = {
    pimaco_21: {
      name: 'PIMACO A4 — 21 etiquetas por folha (3×7 • 63,5 × 38,1 mm)',
      hint: 'Padrão principal: <strong>PIMACO A4 — 21 etiquetas por folha (3 colunas × 7 linhas • 63,5 mm × 38,1 mm)</strong>, compatível com Pimaco 6180 / A4255 / A4355.',
      isThermal: false,
      cols: 3,
      rows: 7,
      perPage: 21,
      pageW: '210mm',
      pageH: '297mm',
      marginTop: '15.1mm',
      marginLeft: '7.2mm',
      colGap: '2.5mm',
      rowGap: '0mm',
      labelW: '63.5mm',
      labelH: '38.1mm',
      qrPx: 84
    },
    pimaco_30: {
      name: 'PIMACO A4 — 30 etiquetas por folha (3×10 • 66,7 × 25,4 mm)',
      hint: 'Formato compacto: <strong>PIMACO A4 — 30 etiquetas por folha (3 colunas × 10 linhas • 66,7 mm × 25,4 mm)</strong>, compatível com Pimaco 6187 / A4260.',
      isThermal: false,
      cols: 3,
      rows: 10,
      perPage: 30,
      pageW: '210mm',
      pageH: '297mm',
      marginTop: '12.7mm',
      marginLeft: '4.8mm',
      colGap: '3.2mm',
      rowGap: '0mm',
      labelW: '66.7mm',
      labelH: '25.4mm',
      qrPx: 62
    },
    pimaco_14: {
      name: 'PIMACO A4 — 14 etiquetas por folha (2×7 • 99,1 × 38,1 mm)',
      hint: 'Formato largo: <strong>PIMACO A4 — 14 etiquetas por folha (2 colunas × 7 linhas • 99,1 mm × 38,1 mm)</strong>, compatível com Pimaco 6181 / A4256.',
      isThermal: false,
      cols: 2,
      rows: 7,
      perPage: 14,
      pageW: '210mm',
      pageH: '297mm',
      marginTop: '15.1mm',
      marginLeft: '4.7mm',
      colGap: '2.5mm',
      rowGap: '0mm',
      labelW: '99.1mm',
      labelH: '38.1mm',
      qrPx: 88
    },
    thermal_50x30: {
      name: 'Impressora Térmica — Rolo 50 × 30 mm (1 coluna)',
      hint: 'Etiqueta térmica adesiva: <strong>50 mm × 30 mm (1 coluna)</strong> para Elgin L42, Argox, Zebra e Bematech.',
      isThermal: true,
      cols: 1,
      rows: 1,
      perPage: 1,
      pageW: '50mm',
      pageH: '30mm',
      marginTop: '0mm',
      marginLeft: '0mm',
      colGap: '0mm',
      rowGap: '0mm',
      labelW: '50mm',
      labelH: '30mm',
      qrPx: 72
    },
    thermal_80x40: {
      name: 'Impressora Térmica — Rolo 80 × 40 mm (1 coluna)',
      hint: 'Etiqueta térmica adesiva: <strong>80 mm × 40 mm (1 coluna)</strong> com identificação ampliada.',
      isThermal: true,
      cols: 1,
      rows: 1,
      perPage: 1,
      pageW: '80mm',
      pageH: '40mm',
      marginTop: '0mm',
      marginLeft: '0mm',
      colGap: '0mm',
      rowGap: '0mm',
      labelW: '80mm',
      labelH: '40mm',
      qrPx: 96
    }
  };

  const qrDataUrlCache = new Map();

  window.generateOfflineQrDataUrl = function (payloadText, sizePx = 120) {
    const cleanText = String(payloadText || 'SIGE-TECH').trim() || 'SIGE-TECH';
    const cacheKey = `${sizePx}::${cleanText}`;
    if (qrDataUrlCache.has(cacheKey)) return qrDataUrlCache.get(cacheKey);

    try {
      if (typeof window.QRCode === 'function') {
        const tempDiv = document.createElement('div');
        tempDiv.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:256px;height:256px;';
        document.body.appendChild(tempDiv);

        new window.QRCode(tempDiv, {
          text: cleanText,
          width: sizePx,
          height: sizePx,
          colorDark: '#000000',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
        });

        const canvas = tempDiv.querySelector('canvas');
        const img = tempDiv.querySelector('img');
        let dataUrl = '';
        if (canvas && typeof canvas.toDataURL === 'function') {
          dataUrl = canvas.toDataURL('image/png');
        } else if (img && img.src && img.src.startsWith('data:')) {
          dataUrl = img.src;
        }
        tempDiv.remove();

        if (dataUrl) {
          qrDataUrlCache.set(cacheKey, dataUrl);
          return dataUrl;
        }
      }
    } catch (e) {
      console.warn('[SIGE-Tech] Fallback SVG QR ativado:', e);
    }

    // Fallback SVG local nítido caso QRCode.js ainda não tenha carregado
    const fallbackSvg = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 100 100">
        <rect width="100" height="100" fill="#ffffff" stroke="#0f172a" stroke-width="4"/>
        <rect x="12" y="12" width="24" height="24" fill="none" stroke="#000" stroke-width="6"/>
        <rect x="18" y="18" width="12" height="12" fill="#000"/>
        <rect x="64" y="12" width="24" height="24" fill="none" stroke="#000" stroke-width="6"/>
        <rect x="70" y="18" width="12" height="12" fill="#000"/>
        <rect x="12" y="64" width="24" height="24" fill="none" stroke="#000" stroke-width="6"/>
        <rect x="18" y="70" width="12" height="12" fill="#000"/>
        <rect x="46" y="16" width="8" height="8" fill="#000"/>
        <rect x="46" y="46" width="12" height="12" fill="#000"/>
        <rect x="66" y="66" width="18" height="18" fill="#000"/>
        <text x="50" y="96" font-family="monospace" font-size="9" text-anchor="middle" fill="#000">${cleanText.slice(0, 14)}</text>
      </svg>`
    );
    return fallbackSvg;
  };

  function getActiveLabelFormat() {
    const sel = document.getElementById('labelFormatSelect');
    const key = sel && LABEL_PRESETS[sel.value] ? sel.value : 'pimaco_21';
    return { key, preset: LABEL_PRESETS[key] };
  }

  function getEquipmentsList(school) {
    if (!school) return [];
    const list = Array.isArray(school.equipments) && school.equipments.length
      ? school.equipments
      : (Array.isArray(school.inventory) ? school.inventory : []);
    return list;
  }

  function getEquipmentQrCodeValue(eq) {
    const pat = String(eq.patrimony || '').trim();
    if (pat && pat !== '-' && pat.toLowerCase() !== 's/p') return pat;
    const serial = String(eq.serial || eq.serialNumber || '').trim();
    if (serial && serial !== '-') return serial;
    const num = Number(eq.num || eq.number || 0);
    return num > 0 ? `EQUIP-${String(num).padStart(2, '0')}` : 'SIGE-EQUIP';
  }

  function buildSingleLabelInnerHtml(eq, school, preset, isPrintSheet) {
    const numStr = String(eq.num || eq.number || 0).padStart(2, '0');
    const patRaw = String(eq.patrimony || '').trim();
    const serialRaw = String(eq.serial || eq.serialNumber || '').trim();
    const qrPayload = getEquipmentQrCodeValue(eq);
    const qrSrc = window.generateOfflineQrDataUrl(qrPayload, 180);

    const patDisplay = (patRaw && patRaw !== '-')
      ? escapeHtml(patRaw)
      : (serialRaw ? `S/N: ${escapeHtml(serialRaw)}` : 'S/P');

    const brandModel = escapeHtml([eq.brand, eq.model].filter(Boolean).join(' ') || eq.category || 'EQUIPAMENTO');
    const schoolName = escapeHtml((school?.name || 'UNIDADE ESCOLAR').toUpperCase());

    const isCompact = preset.labelH === '25.4mm' || preset.labelH === '30mm';
    const qrDim = isCompact ? '19mm' : '24mm';
    const titleSize = isCompact ? '8.5pt' : '10pt';
    const textSize = isCompact ? '6.8pt' : '7.6pt';
    const schoolSize = isCompact ? '5.6pt' : '6.2pt';

    return `
      <div style="display:flex;align-items:center;gap:2.5mm;width:100%;height:100%;padding:1.8mm 2.2mm;box-sizing:border-box;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#0f172a;background:#ffffff;">
        <img src="${qrSrc}" alt="QR #${numStr}" style="width:${qrDim};height:${qrDim};flex-shrink:0;display:block;object-fit:contain;" />
        <div style="min-width:0;flex:1;line-height:1.22;overflow:hidden;">
          <div style="font-size:${titleSize};font-weight:900;color:#06223b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            EQUIPAMENTO #${numStr}
          </div>
          <div style="font-size:${textSize};font-weight:700;color:#1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            Patrimônio: <span style="font-family:monospace;">${patDisplay}</span>
          </div>
          <div style="font-size:${textSize};color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${brandModel}
          </div>
          <div style="font-size:${schoolSize};font-weight:700;color:#475569;margin-top:0.5mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${schoolName}
          </div>
        </div>
      </div>
    `;
  }

  function getFilteredEquipments() {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const all = getEquipmentsList(s);
    const q = (document.getElementById('labelFilterInput')?.value || '').trim().toLowerCase();
    if (!q) return { school: s, items: all };
    const filtered = all.filter(eq => {
      const hay = [
        eq.num, eq.number, eq.patrimony, eq.serial, eq.serialNumber,
        eq.brand, eq.model, eq.category
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
    return { school: s, items: filtered };
  }

  window.renderLabelsView = function () {
    const grid = document.getElementById('qrLabelsPreviewGrid');
    if (!grid) return;

    const { preset } = getActiveLabelFormat();
    const hintEl = document.getElementById('labelFormatInfoHint');
    if (hintEl) hintEl.innerHTML = preset.hint;

    const { school: s, items } = getFilteredEquipments();
    if (!s || !items.length) {
      grid.innerHTML = '<div class="card-box"><p class="muted-hint">Nenhum equipamento encontrado para gerar etiquetas. Cadastre itens no módulo <strong>Equipamentos</strong>.</p></div>';
      return;
    }

    const skip = Math.max(0, Math.min(29, Number(document.getElementById('labelSkipSlotsInput')?.value || 0)));

    // Pré-visualização organizada em grade fiel ao padrão selecionado (ex: 3 colunas na PIMACO 21)
    const previewCols = preset.isThermal ? 'repeat(auto-fill, minmax(230px, 1fr))' : `repeat(${preset.cols}, minmax(220px, 1fr))`;

    let slotsHtml = '';
    if (!preset.isThermal && skip > 0) {
      for (let i = 0; i < skip; i++) {
        slotsHtml += `
          <div style="border:1px dashed #cbd5e1;border-radius:6px;background:#f8fafc;min-height:92px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:11px;">
            Posição #${i + 1} (Pulada)
          </div>
        `;
      }
    }

    slotsHtml += items.map(eq => `
      <div style="border:1.5px dashed #334155;border-radius:6px;background:#ffffff;overflow:hidden;min-height:92px;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        ${buildSingleLabelInnerHtml(eq, s, preset, false)}
      </div>
    `).join('');

    grid.innerHTML = `
      <div style="margin-bottom:8px;font-size:12px;color:#475569;font-weight:700;">
        Prontas para impressão: <strong>${items.length}</strong> etiqueta(s) • Formato: <strong>${escapeHtml(preset.name)}</strong>
      </div>
      <div style="display:grid;grid-template-columns:${previewCols};gap:10px;">
        ${slotsHtml}
      </div>
    `;
  };

  window.printLabelsSheet = function () {
    const { preset } = getActiveLabelFormat();
    const { school: s, items } = getFilteredEquipments();
    if (!s || !items.length) {
      alert('Não há etiquetas para imprimir.');
      return;
    }

    const win = window.open('', '_blank', 'width=980,height=780');
    if (!win) {
      alert('Permita pop-ups no navegador para abrir a folha de impressão das etiquetas.');
      return;
    }

    let pagesHtml = '';

    if (preset.isThermal) {
      // Impressão térmica contínua (1 etiqueta por página do rolo térmico)
      pagesHtml = items.map(eq => `
        <div class="thermal-page">
          ${buildSingleLabelInnerHtml(eq, s, preset, true)}
        </div>
      `).join('');
    } else {
      // Impressão em folha A4 PIMACO (Padrão principal: 21 etiquetas por folha - 3x7 - 63,5mm x 38,1mm)
      const skip = Math.max(0, Math.min(preset.perPage - 1, Number(document.getElementById('labelSkipSlotsInput')?.value || 0)));
      const allCells = [
        ...Array.from({ length: skip }, () => null),
        ...items
      ];

      for (let i = 0; i < allCells.length; i += preset.perPage) {
        const chunk = allCells.slice(i, i + preset.perPage);
        while (chunk.length < preset.perPage) chunk.push(null);

        const cellsHtml = chunk.map(eq => `
          <div class="pimaco-cell">
            ${eq ? buildSingleLabelInnerHtml(eq, s, preset, true) : ''}
          </div>
        `).join('');

        pagesHtml += `<div class="pimaco-sheet">${cellsHtml}</div>`;
      }
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>Impressão de Etiquetas — ${escapeHtml(preset.name)}</title>
        <style>
          @page {
            size: ${preset.isThermal ? `${preset.pageW} ${preset.pageH}` : 'A4 portrait'};
            margin: 0;
          }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: Arial, Helvetica, sans-serif;
            background: #e2e8f0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-toolbar {
            position: sticky;
            top: 0;
            z-index: 99;
            background: #06223b;
            color: #facc15;
            padding: 12px 18px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 3px solid #facc15;
          }
          .pimaco-sheet {
            width: ${preset.pageW};
            height: ${preset.pageH};
            background: #ffffff;
            margin: 12px auto;
            padding-top: ${preset.marginTop};
            padding-left: ${preset.marginLeft};
            display: grid;
            grid-template-columns: repeat(${preset.cols}, ${preset.labelW});
            grid-template-rows: repeat(${preset.rows}, ${preset.labelH});
            column-gap: ${preset.colGap};
            row-gap: ${preset.rowGap};
            page-break-after: always;
            box-shadow: 0 4px 16px rgba(0,0,0,0.18);
          }
          .pimaco-cell {
            width: ${preset.labelW};
            height: ${preset.labelH};
            border: 0.2mm dashed #cbd5e1;
            overflow: hidden;
          }
          .thermal-page {
            width: ${preset.pageW};
            height: ${preset.pageH};
            background: #ffffff;
            margin: 10px auto;
            overflow: hidden;
            page-break-after: always;
            box-shadow: 0 2px 8px rgba(0,0,0,0.15);
          }
          @media print {
            body { background: #ffffff; }
            .print-toolbar { display: none !important; }
            .pimaco-sheet, .thermal-page {
              margin: 0 !important;
              box-shadow: none !important;
            }
            .pimaco-cell {
              border: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="print-toolbar">
          <div>
            <strong>🏷️ ${escapeHtml(preset.name)}</strong>
            <div style="font-size:12px;color:#e2e8f0;margin-top:2px;">
              Na janela de impressão, mantenha <strong>Escala: 100% (Tamanho real)</strong> e <strong>Margens: Nenhuma</strong>.
            </div>
          </div>
          <button onclick="window.print()" style="padding:9px 18px;background:#facc15;color:#06223b;border:none;border-radius:6px;font-weight:900;cursor:pointer;">
            🖨️ Imprimir Agora
          </button>
        </div>
        ${pagesHtml}
      </body>
      </html>
    `);
    win.document.close();
  };
})();
