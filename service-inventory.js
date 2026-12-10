window.importEquipmentsSpreadsheet = function (event) {
  const file = event.target?.files?.[0];
  const s = getSchool();
  if (!file || !s) {
    if (!s) alert('Selecione ou cadastre uma Unidade Escolar antes de importar.');
    if (event.target) event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    try {
      const matrix = readSpreadsheetToMatrix(file, e.target.result);
      const equipKeys = [
        'patrimonio', 'nopatrimonio', 'numpatrimonio', 'numeropatrimonio',
        'identificador', 'identificacao', 'etiqueta', 'chapa', 'plaqueta',
        'bem', 'nobem', 'numbem', 'ativo', 'tombo', 'tombamento', 'registro',
        'codigo', 'cod', 'qr', 'qrcode', 'id',
        'numero', 'num', 'n', 'categoria', 'tipo', 'equipamento',
        'marca', 'fabricante', 'modelo', 'serie', 'serial', 'numeroserie', 'sn'
      ];
      const rows = matrixToNormalizedObjects(matrix, equipKeys);

      if (!Array.isArray(s.equipments)) s.equipments = [];
      let added = 0;
      let duplicated = 0;
      let emptyRows = 0;
      let nextNum = s.equipments.reduce((m, x) => Math.max(m, Number(x.num) || 0), 0) + 1;

      rows.forEach((r, idx) => {
        // Ignora linhas totalmente em branco
        const allValues = Object.values(r).map(v => String(v || '').trim()).filter(Boolean);
        if (!allValues.length) {
          emptyRows++;
          return;
        }

        const serialVal = (
          r.serie || r.serial || r.numeroserie || r.noserie || r.numserie || r.sn || r.servicetag || ''
        ).trim();

        let pat = (
          r.patrimonio || r.nopatrimonio || r.numpatrimonio || r.numeropatrimonio ||
          r.identificador || r.identificacao || r.etiqueta || r.chapa || r.plaqueta ||
          r.bem || r.nobem || r.numbem || r.ativo || r.tombo || r.tombamento || r.registro ||
          r.codigo || r.cod || r.qr || r.qrcode || r.id || ''
        ).trim();

        // Fallback: se não achou pelo nome do cabeçalho, usa o Serial ou a primeira célula não-vazia que não seja apenas o número sequencial
        if (!pat) {
          if (serialVal) {
            pat = serialVal;
          } else {
            const firstTextCell = allValues.find(v => v.length >= 2) || allValues[0] || '';
            pat = firstTextCell;
          }
        }

        if (!pat) {
          emptyRows++;
          return;
        }

        if (s.equipments.some(x => String(x.patrimony).toLowerCase() === pat.toLowerCase())) {
          duplicated++;
          return;
        }

        const parsedNum = Number(String(r.numero || r.num || r.n || r.item || '').replace(/\D/g, ''));
        s.equipments.push({
          id: 'eq_' + Date.now() + '_' + idx + '_' + added,
          num: parsedNum > 0 ? parsedNum : nextNum++,
          patrimony: pat,
          category: (r.categoria || r.tipo || r.equipamento || r.descricao || 'Chromebook').trim(),
          brand: (r.marca || r.fabricante || '').trim(),
          model: (r.modelo || '').trim(),
          serial: serialVal,
          status: 'disponivel',
          notes: (r.observacao || r.observacoes || r.obs || r.local || r.sala || '').trim(),
          createdAt: new Date().toISOString()
        });
        added++;
      });

      saveAppState();
      if (typeof refreshAllTablesAndViews === 'function') refreshAllTablesAndViews();

      if (added === 0 && rows.length > 0) {
        const detectedCols = Object.keys(rows[0]).join(', ');
        alert(
          `Nenhum equipamento foi importado.\n` +
          `• Duplicados já existentes no inventário: ${duplicated}\n` +
          `• Linhas vazias: ${emptyRows}\n` +
          `• Colunas lidas na planilha: [${detectedCols}]`
        );
      } else {
        const msg = `${added} equipamento(s) importado(s)${duplicated ? ` (${duplicated} já existiam no inventário)` : ''}!`;
        if (typeof notify === 'function') notify(msg, added > 0 ? 'success' : 'warning');
        else alert(msg);
      }
    } catch (err) {
      console.error('Erro na importação de equipamentos:', err);
      alert('Erro ao ler planilha de equipamentos: ' + err.message);
    }
    event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
};
