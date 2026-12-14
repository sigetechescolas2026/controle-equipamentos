// ==========================================================================
// service-custody.js — SIGE-Tech v67 (Termo de Posse: Tipo, SN, Patrimônio,
//                      Pré-visualização em Modal e Impressão Definitiva)
// ==========================================================================

(function () {
  function getFullEquipIdentification(eq, custodyRecord) {
    if (!eq && !custodyRecord) {
      return {
        numLabel: '-',
        category: 'Equipamento',
        brandModel: '-',
        patrimony: '',
        serial: '',
        fullInline: 'Equipamento não identificado'
      };
    }

    const num = eq?.num != null ? `#${String(eq.num).padStart(2, '0')}` : (custodyRecord?.equipNum != null ? `#${String(custodyRecord.equipNum).padStart(2, '0')}` : '');
    const category = String(eq?.category || custodyRecord?.equipCategory || 'Equipamento').trim();
    const brand = String(eq?.brand || custodyRecord?.equipBrand || '').trim();
    const model = String(eq?.model || custodyRecord?.equipModel || '').trim();
    const brandModel = [brand, model].filter(Boolean).join(' ');
    const patrimony = String(eq?.patrimony || eq?.patrimonio || custodyRecord?.patrimony || '').trim();
    const serial = String(eq?.serial || eq?.serie || custodyRecord?.serial || '').trim();

    const parts = [];
    if (num) parts.push(num);
    parts.push(`[${category}]`);
    if (brandModel) parts.push(brandModel);
    if (patrimony) parts.push(`Patrimônio: ${patrimony}`);
    if (serial) parts.push(`S/N: ${serial}`);

    return {
      numLabel: num || '-',
      category,
      brandModel: brandModel || '-',
      patrimony,
      serial,
      fullInline: parts.join(' • ')
    };
  }

  function buildTermDocumentHtml(custody, eq, school) {
    const info = getFullEquipIdentification(eq, custody);
    const schoolName = escapeHtml(school?.name || 'UNIDADE ESCOLAR ESTADUAL');
    const schoolCie = escapeHtml(school?.cie || '-');
    const schoolDe = escapeHtml(school?.de || 'Diretoria de Ensino');
    const schoolCity = escapeHtml(school?.city || 'São Paulo');
    const schoolAddress = escapeHtml(school?.address || '');
    const schoolPhone = escapeHtml(school?.phone || '');
    const schoolEmail = escapeHtml(school?.email || '');

    const respName = escapeHtml(custody?.responsibleName || 'Servidor(a)');
    const respEmail = escapeHtml(custody?.responsibleEmail || '-');
    const respRole = escapeHtml(String(custody?.responsibleRole || 'Servidor').toUpperCase());
    const startDate = formatDateBr(custody?.startDate);
    const endDate = custody?.endDate ? formatDateBr(custody.endDate) : 'Em vigência (Indeterminado)';
    const notes = escapeHtml(custody?.notes || 'Nenhuma observação adicional registrada.');
    const statusText = custody?.status === 'ativo' ? 'SOB POSSE ATIVA' : 'DEVOLVIDO / ENCERRADO';
    const currentYear = new Date().getFullYear();

    // Brasão da escola (usa o mesmo brasão salvo em school.branding ou padrão oficial)
    const brasaoUrl = school?.branding?.brasaoUrl || school?.brasaoUrl || '';
    const brasaoImgHtml = brasaoUrl
      ? `<img src="${brasaoUrl}" alt="Brasão" style="width:54px;height:58px;object-fit:contain;flex-shrink:0;" />`
      : '';

    return `
      <div id="printableCustodyTermSheet" style="background:#ffffff;color:#0f172a;font-family:Arial,Helvetica,sans-serif;padding:24px 28px;border:1px solid #cbd5e1;border-radius:8px;max-width:780px;margin:0 auto;line-height:1.45;">
        
        <!-- Cabeçalho Institucional -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;border-bottom:2px solid #092544;padding-bottom:12px;margin-bottom:16px;">
          <div style="display:flex;align-items:center;gap:12px;">
            ${brasaoImgHtml}
            <div>
              <div style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;">Governo do Estado de São Paulo • Secretaria da Educação</div>
              <div style="font-size:15px;font-weight:900;color:#092544;text-transform:uppercase;margin:2px 0;">${schoolName}</div>
              <div style="font-size:11px;color:#334155;">
                <strong>CIE:</strong> ${schoolCie} &nbsp;|&nbsp; <strong>Diretoria de Ensino:</strong> ${schoolDe}
              </div>
              ${schoolAddress || schoolPhone || schoolEmail ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">${[schoolAddress, schoolPhone, schoolEmail].filter(Boolean).join(' • ')}</div>` : ''}
            </div>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <div style="font-size:10px;font-weight:700;color:#64748b;">CONTROLE PATRIMONIAL</div>
            <div style="font-size:12px;font-weight:900;color:#092544;">ANO LETIVO ${currentYear}</div>
            <div style="display:inline-block;margin-top:4px;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:800;background:${custody?.status === 'ativo' ? '#fef3c7' : '#dcfce7'};color:${custody?.status === 'ativo' ? '#92400e' : '#166534'};border:1px solid ${custody?.status === 'ativo' ? '#f59e0b' : '#22c55e'};">
              ${statusText}
            </div>
          </div>
        </div>

        <!-- Título -->
        <div style="text-align:center;margin-bottom:16px;">
          <h2 style="margin:0;font-size:16px;font-weight:900;color:#092544;letter-spacing:0.4px;text-transform:uppercase;">TERMO DE POSSE, GUARDA E RESPONSABILIDADE DE EQUIPAMENTO</h2>
          <div style="font-size:11px;color:#64748b;margin-top:2px;">Registro Nº ${escapeHtml(String(custody?.id || '-'))}</div>
        </div>

        <!-- Quadro 1: Identificação do Servidor Responsável -->
        <div style="margin-bottom:14px;">
          <div style="background:#092544;color:#ffffff;font-size:11px;font-weight:800;padding:5px 10px;border-radius:4px 4px 0 0;text-transform:uppercase;">1. Identificação do Servidor / Responsável</div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <tr>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;width:65%;"><strong>Nome Completo:</strong> ${respName}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;width:35%;"><strong>Cargo / Perfil:</strong> ${respRole}</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;"><strong>E-mail Institucional:</strong> ${respEmail}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;"><strong>Data de Retirada:</strong> ${startDate}</td>
            </tr>
          </table>
        </div>

        <!-- Quadro 2: Especificação Completa do Equipamento -->
        <div style="margin-bottom:14px;">
          <div style="background:#092544;color:#ffffff;font-size:11px;font-weight:800;padding:5px 10px;border-radius:4px 4px 0 0;text-transform:uppercase;">2. Especificação do Equipamento Cedido</div>
          <table style="width:100%;border-collapse:collapse;font-size:12px;">
            <tr>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;width:35%;"><strong>Nº Identificação:</strong> ${escapeHtml(info.numLabel)}</td>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;width:65%;"><strong>Tipo de Equipamento:</strong> ${escapeHtml(info.category)}</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;" colspan="2"><strong>Marca / Modelo:</strong> ${escapeHtml(info.brandModel)}</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;width:50%;"><strong>Número de Patrimônio:</strong> <span style="font-family:Consolas,monospace;font-weight:700;">${escapeHtml(info.patrimony || 'Não informado')}</span></td>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;width:50%;"><strong>Número de Série (S/N):</strong> <span style="font-family:Consolas,monospace;font-weight:700;">${escapeHtml(info.serial || 'Não informado')}</span></td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;" colspan="2"><strong>Acessórios / Observações:</strong> ${notes}</td>
            </tr>
            <tr>
              <td style="border:1px solid #cbd5e1;padding:6px 10px;" colspan="2"><strong>Situação / Devolução:</strong> ${endDate}</td>
            </tr>
          </table>
        </div>

        <!-- Quadro 3: Cláusulas de Guarda e Responsabilidade -->
        <div style="margin-bottom:18px;border:1px solid #cbd5e1;border-radius:4px;padding:10px 12px;background:#f8fafc;font-size:11.5px;color:#1e293b;">
          <strong style="display:block;color:#092544;margin-bottom:6px;text-transform:uppercase;">3. Declaração e Compromisso de Guarda</strong>
          <p style="margin:0 0 6px 0;">Declaro ter recebido da Unidade Escolar acima identificada o equipamento descrito no item 2, em perfeito estado de funcionamento e conservação, assumindo total responsabilidade pela sua guarda, zelo e utilização exclusivamente para fins pedagógicos e administrativos institucionais.</p>
          <p style="margin:0 0 6px 0;">Comprometo-me a não remover etiquetas patrimoniais, não instalar softwares não autorizados, não emprestar o aparelho a terceiros sem ciência da Gestão/PROATI e comunicar imediatamente qualquer defeito técnico, avaria, furto ou extravio.</p>
          <p style="margin:0;">O equipamento deverá ser restituído à Unidade Escolar quando solicitado pela Direção, ao término do vínculo funcional ou ao final do ano letivo, nas mesmas condições em que foi entregue.</p>
        </div>

        <!-- Data e Assinaturas -->
        <div style="text-align:right;font-size:12px;margin-bottom:32px;color:#334155;">
          ${schoolCity}, ${startDate}.
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:28px;text-align:center;font-size:11.5px;margin-top:16px;">
          <div>
            <div style="border-top:1px solid #0f172a;padding-top:5px;font-weight:700;">${respName}</div>
            <div style="color:#64748b;font-size:10.5px;">Recebedor(a) / Responsável pela Guarda</div>
          </div>
          <div>
            <div style="border-top:1px solid #0f172a;padding-top:5px;font-weight:700;">Direção Escolar / PROATI</div>
            <div style="color:#64748b;font-size:10.5px;">${schoolName}</div>
          </div>
        </div>

      </div>
    `;
  }

  function ensureCustodyPreviewModal() {
    let modal = document.getElementById('custodyPreviewModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'custodyPreviewModal';
    modal.className = 'modal-backdrop hidden';
    modal.style.zIndex = '1200';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:860px;width:95vw;max-height:92vh;display:flex;flex-direction:column;padding:0;overflow:hidden;">
        <div style="background:#092544;color:#ffffff;padding:12px 18px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
          <strong style="font-size:14px;">📄 Pré-visualização do Termo de Posse e Guarda</strong>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" id="btnPrintCustodyPreview" class="btn btn-warning btn-sm" style="font-weight:800;">🖨️ Imprimir Termo</button>
            <button type="button" id="btnCloseCustodyPreview" class="btn btn-secondary btn-sm">✖ Fechar</button>
          </div>
        </div>
        <div id="custodyPreviewModalBody" style="padding:18px;overflow-y:auto;background:#e2e8f0;flex:1;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('btnCloseCustodyPreview').addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      modal.classList.add('hidden');
    });

    document.getElementById('btnPrintCustodyPreview').addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      window.printCurrentCustodyPreview();
    });

    return modal;
  }

  let activePreviewHtml = '';
  let activePreviewTitle = 'Termo de Posse';

  window.printCurrentCustodyPreview = function () {
    if (!activePreviewHtml) return;

    // Cria iframe oculto dedicado à impressão (funciona mesmo quando pop-ups estão bloqueados)
    let printFrame = document.getElementById('sigeCustodyPrintFrame');
    if (printFrame) printFrame.remove();

    printFrame = document.createElement('iframe');
    printFrame.id = 'sigeCustodyPrintFrame';
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    document.body.appendChild(printFrame);

    const doc = printFrame.contentWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <title>${escapeHtml(activePreviewTitle)}</title>
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          body {
            margin: 0;
            padding: 0;
            background: #ffffff;
            font-family: Arial, Helvetica, sans-serif;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #printableCustodyTermSheet {
            border: none !important;
            max-width: 100% !important;
            padding: 0 !important;
          }
        </style>
      </head>
      <body>
        ${activePreviewHtml}
      </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      try {
        printFrame.contentWindow.focus();
        printFrame.contentWindow.print();
      } catch (err) {
        // Fallback para nova aba caso o navegador restrinja print via iframe
        const win = window.open('', '_blank', 'width=900,height=780');
        if (win) {
          win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${escapeHtml(activePreviewTitle)}</title></head><body onload="window.print()">${activePreviewHtml}</body></html>`);
          win.document.close();
        } else {
          alert('Não foi possível abrir a janela de impressão. Verifique as permissões do navegador.');
        }
      }
    }, 250);
  };

  window.openCustodyTermPreview = function (custodyId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    const custody = (s.custodies || []).find(c => String(c.id) === String(custodyId));
    if (!custody) {
      if (typeof notify === 'function') notify('Registro do termo não encontrado.', 'error');
      return;
    }

    const eq = (s.equipments || []).find(e => String(e.id) === String(custody.equipId)) || null;
    activePreviewHtml = buildTermDocumentHtml(custody, eq, s);
    activePreviewTitle = `Termo de Posse - ${custody.responsibleName || 'Servidor'}`;

    const modal = ensureCustodyPreviewModal();
    const body = document.getElementById('custodyPreviewModalBody');
    if (body) body.innerHTML = activePreviewHtml;
    modal.classList.remove('hidden');
  };

  window.createCustodyTerm = function (event) {
    if (event) event.preventDefault();
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;

    const equipId = document.getElementById('custodyEquipSelect')?.value;
    const userId = document.getElementById('custodyUserSelect')?.value;
    const startDate = document.getElementById('custodyStartDateInput')?.value || todayIsoDate();
    const notes = (document.getElementById('custodyNotesInput')?.value || '').trim();

    if (!equipId || !userId) {
      alert('Selecione o equipamento disponível e o servidor responsável.');
      return;
    }

    const eq = (s.equipments || []).find(e => String(e.id) === String(equipId));
    const usr = (s.users || []).find(u => String(u.id) === String(userId));
    if (!eq || !usr) return;

    if (!Array.isArray(s.custodies)) s.custodies = [];
    const newTerm = {
      id: 'term_' + Date.now(),
      equipId: eq.id,
      equipNum: eq.num,
      equipCategory: eq.category || 'Equipamento',
      equipBrand: eq.brand || '',
      equipModel: eq.model || '',
      patrimony: eq.patrimony || '',
      serial: eq.serial || '',
      userId: usr.id,
      responsibleName: usr.name,
      responsibleEmail: usr.email || '',
      responsibleRole: usr.role || '',
      startDate,
      endDate: null,
      notes,
      status: 'ativo'
    };

    s.custodies.unshift(newTerm);
    eq.status = 'posse';

    if (typeof appendAuditLog === 'function') {
      appendAuditLog('TERMO_POSSE_EMITIDO', eq.patrimony || eq.serial || `#${eq.num}`, usr.name, s.name, `${eq.category} ${eq.brand} ${eq.model}`);
    }
    if (typeof saveAppState === 'function') saveAppState();

    document.getElementById('custodyNotesInput').value = '';
    window.renderCustodyView();
    if (typeof notify === 'function') notify('Termo de Posse emitido com sucesso!', 'success');

    // Abre automaticamente a pré-visualização do termo recém-emitido
    window.openCustodyTermPreview(newTerm.id);
  };

  window.returnCustodyTerm = function (custodyId) {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    if (!s) return;
    const c = (s.custodies || []).find(item => String(item.id) === String(custodyId));
    if (!c) return;

    if (!confirm(`Confirmar a devolução do equipamento sob posse de ${c.responsibleName}?`)) return;

    c.status = 'devolvido';
    c.endDate = todayIsoDate();

    const eq = (s.equipments || []).find(e => String(e.id) === String(c.equipId));
    if (eq && eq.status === 'posse') {
      eq.status = 'disponivel';
    }

    if (typeof appendAuditLog === 'function') {
      appendAuditLog('TERMO_POSSE_DEVOLVIDO', c.patrimony || c.serial || '-', c.responsibleName, s.name, 'Equipamento devolvido à escola');
    }
    if (typeof saveAppState === 'function') saveAppState();

    window.renderCustodyView();
    if (typeof notify === 'function') notify('Devolução registrada com sucesso!', 'success');
  };

  window.renderCustodyView = function () {
    const s = typeof getSchool === 'function' ? getSchool() : null;
    const equipSel = document.getElementById('custodyEquipSelect');
    const userSel = document.getElementById('custodyUserSelect');
    const dateInput = document.getElementById('custodyStartDateInput');
    const tbody = document.getElementById('custodyTableBody');
    if (!s || !tbody) return;

    if (dateInput && !dateInput.value) {
      dateInput.value = todayIsoDate();
    }

    // Preenche equipamentos disponíveis com Tipo, Marca/Modelo, Patrimônio e S/N
    if (equipSel) {
      const availEquips = (s.equipments || []).filter(e => {
        const st = String(e.status || 'disponivel').toLowerCase();
        return st === 'disponivel' && !isEquipInActiveCustody(s, e.id);
      });
      equipSel.innerHTML = availEquips.length
        ? availEquips.map(eq => {
            const info = getFullEquipIdentification(eq);
            return `<option value="${eq.id}">${escapeHtml(info.fullInline)}</option>`;
          }).join('')
        : '<option value="">Nenhum equipamento disponível</option>';
    }

    // Preenche servidores/usuários ativos
    if (userSel) {
      const activeUsers = (s.users || []).filter(u => !u.blocked);
      userSel.innerHTML = activeUsers.length
        ? activeUsers.map(u => `<option value="${u.id}">${escapeHtml(u.name)} (${escapeHtml(u.role || 'servidor')})</option>`).join('')
        : '<option value="">Nenhum servidor cadastrado</option>';
    }

    const statusFilter = document.getElementById('custodyStatusFilter')?.value || 'ativo';
    const searchQ = (document.getElementById('custodySearchInput')?.value || '').trim().toLowerCase();

    const list = (s.custodies || []).filter(c => {
      if (statusFilter !== 'todos' && c.status !== statusFilter) return false;
      if (searchQ) {
        const eq = (s.equipments || []).find(e => String(e.id) === String(c.equipId));
        const info = getFullEquipIdentification(eq, c);
        const hay = `${info.fullInline} ${c.responsibleName || ''} ${c.notes || ''}`.toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    });

    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:16px;">Nenhum termo de posse encontrado para o filtro selecionado.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(c => {
      const eq = (s.equipments || []).find(e => String(e.id) === String(c.equipId));
      const info = getFullEquipIdentification(eq, c);
      const isAtivo = c.status === 'ativo';

      return `
        <tr>
          <td>
            <div style="font-weight:800;color:#0f172a;">${escapeHtml(info.numLabel)} [${escapeHtml(info.category)}] ${escapeHtml(info.brandModel)}</div>
            <div style="font-size:11.5px;color:#334155;margin-top:2px;">
              ${info.patrimony ? `<span><strong>Patrimônio:</strong> <code>${escapeHtml(info.patrimony)}</code></span>` : ''}
              ${info.patrimony && info.serial ? ' &nbsp;•&nbsp; ' : ''}
              ${info.serial ? `<span><strong>S/N:</strong> <code>${escapeHtml(info.serial)}</code></span>` : ''}
              ${!info.patrimony && !info.serial ? '<span style="color:#94a3b8;">Sem Patrimônio/SN cadastrado</span>' : ''}
            </div>
          </td>
          <td>
            <strong>${escapeHtml(c.responsibleName || '-')}</strong>
            ${c.notes ? `<div style="font-size:11px;color:#64748b;">Obs: ${escapeHtml(c.notes)}</div>` : ''}
          </td>
          <td>${formatDateBr(c.startDate)}</td>
          <td>${c.endDate ? formatDateBr(c.endDate) : '<span style="color:#64748b;">Em vigência</span>'}</td>
          <td>
            <span class="badge" style="background:${isAtivo ? '#fef3c7' : '#dcfce7'};color:${isAtivo ? '#92400e' : '#166534'};padding:4px 8px;border-radius:99px;font-size:11px;font-weight:700;">
              ${isAtivo ? 'Sob Posse Ativa' : 'Devolvido'}
            </span>
          </td>
          <td>
            <div style="display:flex;flex-direction:column;gap:5px;align-items:flex-start;">
              <button type="button" class="btn btn-secondary btn-sm sige-custody-preview-btn" data-custody-id="${c.id}" style="width:100%;justify-content:center;cursor:pointer;position:relative;z-index:20;">
                <span style="pointer-events:none;">👁️ Visualizar / Imprimir</span>
              </button>
              ${isAtivo ? `<button type="button" class="btn btn-success btn-sm sige-custody-return-btn" data-custody-id="${c.id}" style="width:100%;justify-content:center;cursor:pointer;position:relative;z-index:20;"><span style="pointer-events:none;">↩️ Devolver</span></button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  };

  // Delegação em fase de captura (capture: true) para funcionar perfeitamente dentro das janelas flutuantes
  document.addEventListener('mousedown', function (e) {
    const target = e.target;
    if (!target || !target.closest) return;
    if (target.closest('.sige-custody-preview-btn') || target.closest('.sige-custody-return-btn')) {
      e.stopPropagation();
    }
  }, true);

  document.addEventListener('click', function (e) {
    const target = e.target;
    if (!target || !target.closest) return;

    const previewBtn = target.closest('.sige-custody-preview-btn');
    if (previewBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = previewBtn.getAttribute('data-custody-id');
      if (id) window.openCustodyTermPreview(id);
      return;
    }

    const returnBtn = target.closest('.sige-custody-return-btn');
    if (returnBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = returnBtn.getAttribute('data-custody-id');
      if (id) window.returnCustodyTerm(id);
      return;
    }
  }, true);
})();
