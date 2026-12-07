<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>SIGE-Tech v20 | Banco Relacional Supabase + Tempo Real</title>

  <!-- PWA: Manifesto, Ícones e Meta Tags para Android / iOS / Desktop -->
  <link rel="manifest" href="manifest.json" />
  <meta name="theme-color" content="#0f3d68" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="SIGE-Tech" />
  <link rel="icon" type="image/svg+xml" href="icon-app.svg" />
  <link rel="apple-touch-icon" href="icon-app.svg" />

  <script src="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js"></script>
  <style>
    :root {
      --primary: #0f3d68; --primary-light: #1e5b94; --accent: #0284c7;
      --bg: #f1f5f9; --card: #ffffff; --text: #0f172a; --muted: #64748b; --border: #cbd5e1;
      --success: #16a34a; --success-bg: #dcfce7; --warning: #d97706; --warning-bg: #fef3c7;
      --danger: #dc2626; --danger-bg: #fee2e2; --purple: #7c3aed; --purple-bg: #ede9fe; --dark: #1e293b;
    }
    * { box-sizing: border-box; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    body { margin: 0; background: var(--bg); color: var(--text); }
    .hidden { display: none !important; }
    #toastContainer { position: fixed; top: 16px; right: 16px; z-index: 9999; display: flex; flex-direction: column; gap: 8px; max-width: 390px; }
    .toast { background: #0f172a; color: #fff; padding: 12px 16px; border-radius: 10px; font-size: 0.88rem; font-weight: 600; box-shadow: 0 10px 25px rgba(0,0,0,0.25); border-left: 5px solid var(--accent); }
    .toast.success { border-left-color: var(--success); background: #064e3b; }
    .toast.error { border-left-color: var(--danger); background: #7f1d1d; }
    .toast.warning { border-left-color: var(--warning); background: #78350f; }
    .toast.info { border-left-color: var(--accent); background: #0f3d68; }
    header { background: linear-gradient(135deg, var(--primary), var(--primary-light)); color: #fff; padding: 12px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand-badge { background: rgba(255,255,255,0.16); padding: 8px 12px; border-radius: 8px; font-weight: 800; }
    .header-school-logo { max-height: 40px; max-width: 56px; object-fit: contain; background: #fff; border-radius: 6px; padding: 2px 4px; }
    .login-school-logo { max-height: 64px; max-width: 110px; object-fit: contain; margin: 0 auto 8px; display: block; border-radius: 8px; }
    .header-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .user-profile-pill { display: flex; align-items: center; gap: 10px; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.28); padding: 6px 12px; border-radius: 10px; max-width: 100%; }
    .user-avatar-circle { width: 34px; height: 34px; border-radius: 50%; background: #fbbf24; color: #0f172a; font-weight: 800; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .user-profile-text { line-height: 1.25; overflow: hidden; }
    .user-profile-name { font-weight: 800; font-size: 0.88rem; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .user-profile-meta { font-size: 0.74rem; color: #e2e8f0; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 2px; }
    .user-role-chip { background: rgba(255,255,255,0.22); color: #fef08a; padding: 1px 7px; border-radius: 999px; font-weight: 700; font-size: 0.7rem; }
    .status-pill { padding: 4px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .status-online { background: #dcfce7; color: #166534; }
    .status-offline { background: #fef3c7; color: #92400e; }
    nav { background: #fff; border-bottom: 1px solid var(--border); padding: 4px 16px; display: flex; flex-wrap: wrap; gap: 4px; }
    nav button { background: none; border: none; border-bottom: 3px solid transparent; padding: 10px 11px; font-size: 0.85rem; font-weight: 600; color: var(--muted); cursor: pointer; }
    nav button.active { color: var(--primary); border-bottom-color: var(--primary); }
    .container { max-width: 1400px; margin: 20px auto; padding: 0 16px; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 18px; margin-bottom: 18px; }
    .card h2, .card h3, .card h4 { margin-top: 0; color: var(--primary); }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 16px; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px; }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
    .grid-5 { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; }
    .kpi { background: #fff; border: 1px solid var(--border); border-left: 5px solid var(--primary); border-radius: 10px; padding: 14px 16px; }
    .kpi.green { border-left-color: var(--success); } .kpi.amber { border-left-color: var(--warning); }
    .kpi.red { border-left-color: var(--danger); } .kpi.purple { border-left-color: var(--purple); } .kpi.dark { border-left-color: var(--dark); }
    .kpi-label { font-size: 0.78rem; color: var(--muted); font-weight: 700; text-transform: uppercase; }
    .kpi-val { font-size: 1.7rem; font-weight: 800; margin-top: 4px; }
    label { display: block; font-size: 0.82rem; font-weight: 600; margin-bottom: 4px; color: #334155; }
    input, select, textarea { width: 100%; padding: 9px 11px; border: 1px solid var(--border); border-radius: 8px; font-size: 0.92rem; background: #fff; }
    select:disabled { background: #f1f5f9; color: #0f172a; font-weight: 600; cursor: not-allowed; opacity: 0.92; }
    .btn { padding: 9px 15px; border: none; border-radius: 8px; font-weight: 600; font-size: 0.88rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
    .btn-primary { background: var(--primary); color: #fff; } .btn-accent { background: var(--accent); color: #fff; }
    .btn-success { background: var(--success); color: #fff; } .btn-warning { background: var(--warning); color: #fff; }
    .btn-danger { background: var(--danger); color: #fff; } .btn-dark { background: var(--dark); color: #fff; }
    .btn-purple { background: var(--purple); color: #fff; } .btn-outline { background: #fff; border: 1px solid var(--border); color: #0f172a; }
    .btn-sm { padding: 5px 9px; font-size: 0.78rem; }
    .btn-link-subtle { background: none; border: none; color: var(--accent); font-size: 0.8rem; font-weight: 600; cursor: pointer; padding: 2px 4px; text-decoration: underline; }
    .btn-pwa-install { background: #fbbf24; color: #0f172a; font-weight: 800; }
    .btn-pwa-install:hover { background: #f59e0b; }
    .import-box { background: #f8fafc; border: 1.5px dashed #94a3b8; border-radius: 10px; padding: 14px; margin-top: 12px; }
    .assoc-panel { background: #eff6ff; border: 1.5px solid #93c5fd; border-left: 5px solid var(--primary); border-radius: 10px; padding: 16px; margin-top: 16px; }
    .table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
    table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    th, td { padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { background: #f8fafc; color: #334155; font-weight: 700; }
    .badge { padding: 3px 9px; border-radius: 999px; font-size: 0.75rem; font-weight: 700; display: inline-block; }
    .b-green { background: var(--success-bg); color: #166534; } .b-amber { background: var(--warning-bg); color: #92400e; }
    .b-red { background: var(--danger-bg); color: #991b1b; } .b-purple { background: var(--purple-bg); color: #5b21b6; }
    .b-dark { background: #1e293b; color: #fff; } .b-gray { background: #e2e8f0; color: #334155; }
    .live-banner { background: #fffbeb; border: 1px solid #fcd34d; border-left: 5px solid var(--warning); border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; }
    .live-banner.blocked-alert { background: #fef2f2; border-color: #fca5a5; border-left-color: var(--danger); color: #991b1b; }
    .equip-status-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; background: #f8fafc; border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; margin-bottom: 14px; }
    .equip-status-pills { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .lesson-chip-box { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
    .lesson-chip { display: inline-flex; align-items: center; gap: 5px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 5px 10px; font-size: 0.8rem; font-weight: 700; cursor: pointer; margin: 0; user-select: none; color: #334155; transition: all 0.15s; }
    .lesson-chip input { width: auto; margin: 0; }
    .lesson-chip.selected { background: #dbeafe; border-color: var(--primary); color: var(--primary); }
    .auth-wrapper { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: linear-gradient(135deg, #0f3d68 0%, #1e40af 100%); }
    .auth-box { background: #fff; width: 100%; max-width: 490px; border-radius: 16px; padding: 28px; box-shadow: 0 20px 40px rgba(0,0,0,0.25); }
    .modal-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.65); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 999; }
    .modal-box { background: #fff; width: 100%; max-width: 540px; border-radius: 14px; padding: 22px; max-height: 90vh; overflow-y: auto; }
    .pwd-rules { font-size: 0.8rem; margin: 8px 0 14px; padding-left: 18px; }
    .pwd-rules li.ok { color: var(--success); font-weight: 600; } .pwd-rules li.no { color: var(--danger); }
    .bar-row { margin-bottom: 10px; }
    .bar-head { display: flex; justify-content: space-between; font-size: 0.84rem; font-weight: 600; margin-bottom: 4px; }
    .bar-track { background: #e2e8f0; height: 12px; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; background: var(--primary); border-radius: 999px; }
    .monthly-group-block { border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 14px; overflow: hidden; page-break-inside: avoid; }
    .monthly-group-head { background: #0f3d68; color: #fff; padding: 8px 12px; font-size: 0.86rem; font-weight: 700; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px; }
    .monthly-group-table th { background: #f1f5f9; font-size: 0.78rem; padding: 6px 8px; }
    .monthly-group-table td { font-size: 0.8rem; padding: 6px 8px; }
    .labels-grid { display: grid; justify-content: center; margin-top: 14px; }
    .labels-grid.tpl-pimaco21 { grid-template-columns: repeat(3, 63.5mm); column-gap: 2.5mm; row-gap: 0mm; }
    .labels-grid.tpl-pimaco21 .label-item { width: 63.5mm; height: 38.1mm; }
    .labels-grid.tpl-pimaco30 { grid-template-columns: repeat(3, 66.7mm); column-gap: 2.5mm; row-gap: 0mm; }
    .labels-grid.tpl-pimaco30 .label-item { width: 66.7mm; height: 25.4mm; padding: 1mm 1.8mm; }
    .labels-grid.tpl-pimaco30 .label-top-logo { height: 6mm; }
    .labels-grid.tpl-pimaco30 .label-body { height: 16.5mm; }
    .labels-grid.tpl-pimaco30 .label-qr { width: 15.5mm; height: 15.5mm; }
    .labels-grid.tpl-pimaco14 { grid-template-columns: repeat(2, 99.1mm); column-gap: 4mm; row-gap: 0mm; }
    .labels-grid.tpl-pimaco14 .label-item { width: 99.1mm; height: 38.1mm; }
    .labels-grid.tpl-thermal { grid-template-columns: repeat(3, 60mm); gap: 4mm; }
    .labels-grid.tpl-thermal .label-item { width: 60mm; height: 40mm; }
    .label-item { border: 1px dashed #94a3b8; border-radius: 3px; padding: 1.8mm 2.2mm; display: flex; flex-direction: column; justify-content: space-between; background: #fff; overflow: hidden; page-break-inside: avoid; }
    .label-top-logo { width: 100%; height: 10.5mm; background: #071e46; display: flex; align-items: center; justify-content: center; border-radius: 2px; overflow: hidden; }
    .label-top-logo img { max-height: 9.8mm; max-width: 96%; object-fit: contain; }
    .label-top-logo span { color: #fbbf24; font-weight: 800; font-size: 7.5pt; }
    .label-body { display: flex; align-items: center; justify-content: space-between; gap: 2mm; height: 23mm; }
    .label-info { font-size: 6.8pt; line-height: 1.24; color: #000; flex: 1; overflow: hidden; white-space: nowrap; }
    .label-info div { text-overflow: ellipsis; overflow: hidden; }
    .label-num { font-weight: 900; font-size: 8.6pt; margin-top: 1px; }
    .label-qr { width: 21mm; height: 21mm; padding: 1mm; background: #fff; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
    .label-qr svg { width: 100%; height: 100%; display: block; }
    .cards-grid { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 14px; }
    .student-card-pair { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1.5px solid transparent; border-radius: 10px; background: #f8fafc; transition: border-color 0.15s, background 0.15s; page-break-inside: avoid; break-inside: avoid; }
    .student-card-pair.is-selected { border-color: var(--accent); background: #eff6ff; }
    .student-card-pair-grid { display: grid; grid-template-columns: repeat(2, 85.6mm); gap: 6mm; justify-content: center; }
    .card-select-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 2px 4px; font-size: 0.8rem; color: #334155; }
    .card-select-label { display: inline-flex; align-items: center; gap: 6px; margin: 0; cursor: pointer; font-weight: 700; color: var(--primary); user-select: none; }
    .card-select-label input { width: auto; margin: 0; }
    .student-id-card { width: 85.6mm; height: 54mm; border: 1.5px solid #071e46; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; background: linear-gradient(135deg, #0f3d68 0%, #1d4ed8 100%); color: #ffffff; page-break-inside: avoid; position: relative; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .id-card-header { background: linear-gradient(135deg, #071e46, #0f3d68); color: #fff; padding: 2.2mm 3mm; display: flex; align-items: center; justify-content: space-between; height: 12mm; border-bottom: 1px solid rgba(255,255,255,0.2); }
    .id-card-header img { max-height: 8.5mm; max-width: 28mm; object-fit: contain; }
    .id-card-school { font-size: 6.8pt; font-weight: 800; text-transform: uppercase; line-height: 1.15; color: #fbbf24; }
    .id-card-subtitle { font-size: 6.5pt; color: #e2e8f0; }
    .id-card-body { flex: 1; padding: 2.5mm 3mm; display: flex; align-items: center; justify-content: space-between; gap: 2.5mm; }
    .id-card-photo-wrap { width: 16mm; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 1mm; position: relative; }
    .id-card-photo { width: 16mm; height: 21mm; object-fit: cover; border-radius: 4px; border: 1.5px solid rgba(255,255,255,0.85); flex-shrink: 0; display: block; background: #fff; cursor: pointer; }
    .id-card-photo-empty { width: 16mm; height: 21mm; border-radius: 4px; border: 1px dashed #93c5fd; background: rgba(255,255,255,0.92); display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 6pt; color: #0f3d68; text-align: center; cursor: pointer; transition: background 0.15s, border-color 0.15s; }
    .id-card-photo-empty:hover { background: #e0f2fe; border-color: #0284c7; color: #0f3d68; }
    .id-card-photo-actions { display: flex; gap: 2px; width: 100%; justify-content: center; }
    .id-card-photo-btn { border: none; border-radius: 3px; padding: 1.5px 4px; font-size: 6pt; font-weight: 700; cursor: pointer; line-height: 1.2; color: #fff; }
    .id-card-photo-btn.add { background: #0284c7; flex: 1; }
    .id-card-photo-btn.del { background: #dc2626; }
    .id-card-details { flex: 1; overflow: hidden; font-size: 8.2pt; line-height: 1.34; color: #f8fafc; }
    .id-card-details b { color: #fde047; }
    .id-card-name { font-weight: 800; font-size: 8pt; color: #ffffff; margin-bottom: 2px; }
    .id-card-qr { width: 24mm; height: 24mm; flex-shrink: 0; border: 1.5px solid rgba(255,255,255,0.9); padding: 1.2mm; border-radius: 4px; background: #fff; display: flex; align-items: center; justify-content: center; }
    .id-card-qr svg { width: 100%; height: 100%; display: block; }
    .id-card-footer { background: rgba(7, 30, 70, 0.78); border-top: 1px solid rgba(255,255,255,0.2); font-size: 6.4pt; color: #f1f5f9; padding: 1.2mm 2.5mm; font-weight: 600; display: flex; align-items: center; justify-content: space-between; gap: 2mm; min-height: 7.5mm; }
    .id-card-footer-logos { display: inline-flex; align-items: center; gap: 2mm; flex-shrink: 0; }
    .id-card-footer-logos img { max-height: 5.5mm; max-width: 16mm; object-fit: contain; background: #fff; border-radius: 2px; padding: 0.5px 1.5px; }
    .student-id-card-back { width: 85.6mm; height: 54mm; border: 1.5px solid #071e46; border-radius: 8px; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(135deg, #0f3d68 0%, #1d4ed8 100%); color: #ffffff; page-break-inside: avoid; padding: 2.5mm 3mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .id-card-back-title { font-size: 7.8pt; font-weight: 800; color: #fbbf24; text-transform: uppercase; border-bottom: 1px solid rgba(255,255,255,0.25); padding-bottom: 1.2mm; margin-bottom: 1.5mm; }
    .id-card-back-rules { font-size: 6.9pt; line-height: 1.34; color: #f8fafc; margin: 0; padding-left: 3.4mm; flex: 1; }
    .id-card-back-rules li { margin-bottom: 0.8mm; }
    .id-card-back-footer { border-top: 1px solid rgba(255,255,255,0.25); padding-top: 1mm; font-size: 6.5pt; color: #e2e8f0; display: flex; align-items: center; justify-content: space-between; gap: 2mm; }
    .class-chip-box { display: flex; flex-wrap: wrap; gap: 8px; }
    .class-chip { display: inline-flex; align-items: center; gap: 6px; background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 10px; font-size: 0.82rem; font-weight: 600; cursor: pointer; margin: 0; user-select: none; transition: border-color 0.15s, background 0.15s; }
    .class-chip:hover { border-color: var(--accent); background: #f0f9ff; }
    .class-chip input { width: auto; margin: 0; }
    footer.app-footer { margin-top: 28px; padding: 14px 20px; background: #fff; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.8rem; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }
    @media (max-width: 768px) {
      .labels-grid, .student-card-pair-grid { grid-template-columns: 1fr !important; justify-items: center; }
      header { padding: 10px 14px; }
      .user-profile-pill { width: 100%; }
      .container { padding: 0 10px; margin: 12px auto; }
      .card { padding: 14px; }
      nav { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; padding: 4px 10px; }
      nav button { white-space: nowrap; flex-shrink: 0; padding: 11px 12px; }
    }
    @media print {
      @page { size: A4 portrait; margin: 12mm 7.2mm; }
      body { background: #fff; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      header, nav, footer.app-footer, .no-print, #toastContainer { display: none !important; }
      .container { max-width: 100%; margin: 0; padding: 0; }
      .card { border: none; padding: 0; margin: 0 0 10px 0; }
      .labels-grid { display: grid !important; margin-top: 0; }
      .labels-grid.tpl-pimaco21 { grid-template-columns: repeat(3, 63.5mm) !important; column-gap: 2.5mm !important; }
      .labels-grid.tpl-pimaco30 { grid-template-columns: repeat(3, 66.7mm) !important; column-gap: 2.5mm !important; }
      .labels-grid.tpl-pimaco14 { grid-template-columns: repeat(2, 99.1mm) !important; column-gap: 4mm !important; }
      .cards-grid { display: flex !important; flex-direction: column !important; align-items: center !important; gap: 6mm !important; margin-top: 0 !important; }
      .student-card-pair { padding: 0 !important; border: none !important; background: transparent !important; page-break-inside: avoid !important; break-inside: avoid !important; }
      .student-card-pair.print-excluded { display: none !important; }
      .student-card-pair-grid { display: grid !important; grid-template-columns: repeat(2, 85.6mm) !important; gap: 6mm !important; }
      .label-item { border: none; }
      .print-header { display: block !important; margin-bottom: 12px; border-bottom: 2px solid #000; padding-bottom: 6px; }
      body.print-monthly-pdf #tabReports > *:not(#monthlyPdfPrintSection) { display: none !important; }
      body.print-monthly-pdf #monthlyPdfPrintSection { display: block !important; }
    }
    .print-header { display: none; }
  </style>
</head>
<body>
  <div id="toastContainer"></div>

  <div id="authScreen" class="auth-wrapper">
    <div class="auth-box">
      <div style="text-align:center; margin-bottom:18px;">
        <img id="loginSchoolLogo" class="login-school-logo hidden" alt="Logo da Escola" />
        <span class="badge b-purple" style="margin-bottom:6px;">REDE ESTADUAL • VERSÃO 20</span>
        <h2 style="margin:4px 0; color:var(--primary);">Controle de Equipamentos</h2>
        <p style="margin:0; font-size:0.84rem; color:var(--muted);">
          Docentes / Apoio Tech: <strong>@prof.educacao.sp.gov.br</strong><br/>
          Administrativo / Gestão: <strong>@educacao.sp.gov.br</strong>
        </p>
      </div>
      <div style="margin-bottom:12px;">
        <label>Unidade Escolar</label>
        <select id="loginSchoolSelect"></select>
      </div>
      <form id="loginForm" onsubmit="handleLogin(event)">
        <div style="margin-bottom:12px;">
          <label>E-mail Institucional</label>
          <input type="email" id="loginEmail" placeholder="nome@prof.educacao.sp.gov.br ou @educacao.sp.gov.br" required />
        </div>
        <div style="margin-bottom:14px;">
          <label>Senha</label>
          <input type="password" id="loginPassword" placeholder="Digite sua senha" required />
        </div>
        <div id="loginError" style="color:var(--danger); font-size:0.83rem; font-weight:600; margin-bottom:10px;"></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Entrar no Sistema</button>
      </form>
      <div id="pwaLoginInstallWrap" class="hidden" style="margin-top:10px;">
        <button type="button" class="btn btn-pwa-install" style="width:100%;" onclick="triggerPwaInstall()">📲 Instalar App SIGE-Tech no Celular</button>
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid #e2e8f0; font-size:0.78rem; color:var(--muted); text-align:center; line-height:1.5;">
        Acesso restrito a servidores cadastrados na unidade escolar.<br/>
        <button type="button" class="btn-link-subtle" onclick="openLoginHelpModal()">❓ Precisa de ajuda para acessar?</button>
      </div>
    </div>
  </div>

  <div id="iosInstallModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 style="margin-top:0; color:var(--primary);">📲 Instalar SIGE-Tech no iPhone / iPad</h3>
      <div style="font-size:0.88rem; color:#334155; line-height:1.6;">
        <p style="margin-top:0;">No <strong>Safari</strong> (iOS), siga estes 3 passos rápidos:</p>
        <ol style="padding-left:20px; margin:0 0 12px 0;">
          <li>Toque no botão <strong>Compartilhar</strong> (ícone de quadrado com seta para cima ⬆️) na barra inferior do Safari.</li>
          <li>Role a lista para baixo e toque em <strong>Adicionar à Tela de Início</strong>.</li>
          <li>Toque em <strong>Adicionar</strong> no canto superior direito.</li>
        </ol>
        <p style="margin-bottom:0; font-size:0.82rem; color:var(--muted);">O ícone do <strong>SIGE-Tech</strong> aparecerá junto aos seus aplicativos e abrirá em tela cheia!</p>
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:16px;">
        <button type="button" class="btn btn-primary" onclick="closeModal('iosInstallModal')">Entendi</button>
      </div>
    </div>
  </div>

  <div id="loginHelpModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 style="margin-top:0; color:var(--primary);">❓ Ajuda e Suporte de Acesso</h3>
      <div style="font-size:0.86rem; color:#334155; line-height:1.55;">
        <p style="margin-top:0;"><strong>1. Primeiro Acesso:</strong><br/>
          Selecione a sua <strong>Unidade Escolar</strong>, digite o seu <strong>e-mail institucional</strong> e a <strong>senha provisória</strong> entregue pela Gestão Escolar ou Apoio Tech. Ao entrar, o sistema pedirá que você cadastre sua senha pessoal definitiva.
        </p>
        <p><strong>2. Esqueceu sua senha ou ainda não tem cadastro?</strong><br/>
          Procure a <strong>Gestão Escolar</strong> ou o <strong>Apoio Tech / Coordenação Tech</strong> da sua unidade para realizar o cadastro ou solicitar o reset de senha.
        </p>
        <p style="margin-bottom:0;"><strong>3. Acesso de Implantação / Administração:</strong><br/>
          O acesso administrativo inicial é entregue exclusivamente ao responsável pela implantação da unidade escolar e não fica exibido na tela de login por segurança.
        </p>
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:16px;">
        <button type="button" class="btn btn-primary" onclick="closeModal('loginHelpModal')">Entendi</button>
      </div>
    </div>
  </div>

  <div id="forcePwdModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 style="margin-top:0; color:var(--primary);">🔒 Primeiro Acesso: Defina sua Nova Senha</h3>
      <div style="margin-bottom:10px;"><label>Nova Senha</label><input type="password" id="newPwdInput" oninput="validatePwdUI()" /></div>
      <div style="margin-bottom:10px;"><label>Confirmar Nova Senha</label><input type="password" id="confirmPwdInput" oninput="validatePwdUI()" /></div>
      <ul class="pwd-rules">
        <li id="ruleLen" class="no">Mínimo de 8 caracteres</li>
        <li id="ruleCase" class="no">Letras maiúsculas e minúsculas</li>
        <li id="ruleNum" class="no">Pelo menos 1 número (0-9)</li>
        <li id="ruleSpec" class="no">Pelo menos 1 caractere especial (!@#$%&*)</li>
        <li id="ruleMatch" class="no">As senhas coincidem</li>
      </ul>
      <button type="button" id="saveNewPwdBtn" class="btn btn-success" style="width:100%;" disabled onclick="confirmNewPassword()">Salvar Senha e Acessar</button>
    </div>
  </div>

  <div id="newSchoolModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3>Cadastrar Nova Unidade Escolar</h3>
      <div style="margin-bottom:10px;"><label>Nome Oficial da Escola *</label><input type="text" id="nsName" placeholder="Ex: E.E. Prof. João da Silva" /></div>
      <div class="grid-2">
        <div><label>Código CIE *</label><input type="text" id="nsCie" placeholder="Ex: 012345" /></div>
        <div><label>Diretoria / Regional de Ensino</label><input type="text" id="nsDe" placeholder="Ex: Taboão da Serra" /></div>
      </div>
      <div style="margin:12px 0;"><label>E-mail do Gestor / Apoio Tech *</label><input type="email" id="nsAdminEmail" placeholder="gestao.nome@educacao.sp.gov.br" /></div>
      <div id="nsErrorMsg" style="color:var(--danger); font-size:0.83rem; font-weight:600; margin-bottom:8px;"></div>
      <p style="font-size:0.8rem; color:var(--muted);">Senha aleatória gerada automaticamente (troca obrigatória no 1º acesso).</p>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-outline" onclick="closeModal('newSchoolModal')">Cancelar</button>
        <button type="button" class="btn btn-primary" onclick="createSchool()">Criar Escola</button>
      </div>
    </div>
  </div>

  <div id="incidentModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 id="incidentModalTitle" style="margin-top:0;">Registrar Ocorrência / Avaria</h3>
      <p id="incidentModalDesc" style="font-size:0.85rem; color:var(--muted);"></p>
      <div style="margin-bottom:12px;">
        <label>Situação do Equipamento após a Ocorrência</label>
        <select id="incidentStatusSelect">
          <option value="danificado">🔴 Danificado</option>
          <option value="manutencao">🟣 Enviar para Manutenção</option>
          <option value="desaparecido">⚫ Desaparecido / Extraviado</option>
        </select>
      </div>
      <div style="margin-bottom:12px;"><label>Descrição / Observação da Intercorrência *</label><textarea id="incidentNoteInput" rows="3" placeholder="Descreva o ocorrido com o equipamento ou aluno..."></textarea></div>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-outline" onclick="closeModal('incidentModal')">Cancelar</button>
        <button type="button" class="btn btn-danger" onclick="confirmIncidentModal()">Confirmar</button>
      </div>
    </div>
  </div>

  <div id="replaceEquipModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 id="replaceModalTitle" style="margin-top:0; color:var(--primary);">🔄 Substituir Equipamento com Falha</h3>
      <p id="replaceModalDesc" style="font-size:0.85rem; color:var(--muted);"></p>
      <div style="margin-bottom:10px;">
        <label>1. Situação do Equipamento Atual ao Desvincular *</label>
        <select id="replaceOldStatusSelect">
          <option value="danificado">🔴 Danificado / Com Falha</option>
          <option value="manutencao">🟣 Enviar para Manutenção</option>
          <option value="disponivel">🟢 Devolver como Disponível (sem avaria)</option>
        </select>
      </div>
      <div style="margin-bottom:10px;">
        <label>2. Motivo / Observação da Substituição *</label>
        <input type="text" id="replaceReasonInput" placeholder="Ex: Bateria descarregada, tela travada, teclado sem funcionar..." />
      </div>
      <div style="margin-bottom:14px;">
        <label>3. Selecionar Novo Equipamento Disponível *</label>
        <select id="replaceNewEquipSelect"></select>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-outline" onclick="closeModal('replaceEquipModal')">Cancelar</button>
        <button type="button" class="btn btn-accent" onclick="confirmReplaceEquipment()">🔄 Desvincular e Substituir</button>
      </div>
    </div>
  </div>

  <div id="obsModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 id="obsModalTitle" style="margin-top:0; color:var(--primary);">📝 Observação / Intercorrência na Aula</h3>
      <p id="obsModalDesc" style="font-size:0.85rem; color:var(--muted);"></p>
      <div style="margin-bottom:12px;">
        <label>Observação / Intercorrência com o Aluno *</label>
        <textarea id="obsNoteInput" rows="3" placeholder="Ex: Aluno saiu mais cedo, uso compartilhado, aparelho apresentou lentidão..."></textarea>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-outline" onclick="closeModal('obsModal')">Cancelar</button>
        <button type="button" class="btn btn-primary" onclick="confirmObservationModal()">💾 Salvar Observação</button>
      </div>
    </div>
  </div>

  <div id="unavailableModal" class="modal-backdrop hidden">
    <div class="modal-box" style="max-width:660px;">
      <h3 style="margin-top:0; color:var(--primary);">📊 Situação Detalhada dos Equipamentos de Sala</h3>
      <div id="unavailableModalBody" style="max-height:55vh; overflow-y:auto;"></div>
      <div style="display:flex; justify-content:flex-end; margin-top:12px;">
        <button type="button" class="btn btn-outline" onclick="closeModal('unavailableModal')">Fechar</button>
      </div>
    </div>
  </div>

  <div id="cleanupOldRecordsModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 style="margin-top:0; color:var(--warning);">🧹 Limpar Registros (+12 meses) no Supabase</h3>
      <p id="cleanupModalDesc" style="font-size:0.86rem; color:#334155; line-height:1.45;"></p>
      <div id="cleanupPwdWrap" class="hidden" style="margin-bottom:12px;">
        <label>🔒 Senha de Permissão de Alteração *</label>
        <input type="password" id="cleanupPwdInput" placeholder="Digite a senha de alteração configurada" />
      </div>
      <p style="font-size:0.8rem; color:var(--muted); margin-top:0;">
        Recomendação: gere o <strong>Backup Completo (.JSON)</strong> ou <strong>Backup Mensal em PDF</strong> antes de executar a limpeza definitiva.
      </p>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button type="button" class="btn btn-outline" onclick="closeModal('cleanupOldRecordsModal')">Cancelar</button>
        <button type="button" id="confirmCleanupBtn" class="btn btn-danger" onclick="confirmCleanupOldRecordsSupabase()">🧹 Confirmar Limpeza no Banco</button>
      </div>
    </div>
  </div>

  <div id="batchDeleteEquipModal" class="modal-backdrop hidden">
    <div class="modal-box">
      <h3 style="margin-top:0; color:var(--danger);">🗑️ Excluir Equipamentos em Lote</h3>
      <p id="batchDeleteEquipDesc" style="font-size:0.86rem; color:#334155; line-height:1.45;"></p>
      <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:14px;">
        <button type="button" class="btn btn-outline" onclick="closeModal('batchDeleteEquipModal')">Cancelar</button>
        <button type="button" id="confirmBatchDeleteEquipBtn" class="btn btn-danger" onclick="confirmBatchDeleteEquips()">🗑️ Confirmar Exclusão</button>
      </div>
    </div>
  </div>

  <div id="tempPwdPopupModal" class="modal-backdrop hidden">
    <div class="modal-box" style="max-width:600px;">
      <h3 id="tempPwdPopupTitle" style="margin-top:0; color:var(--primary);">🔑 Senha Provisória de 1º Acesso Gerada</h3>
      <p id="tempPwdPopupSubtitle" style="font-size:0.84rem; color:var(--muted); margin-top:0;"></p>
      <div id="tempPwdPopupBody" style="margin:12px 0;"></div>
      <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; margin-bottom:12px;">
        <label style="display:inline-flex; align-items:center; gap:6px; margin-bottom:6px; cursor:pointer; font-size:0.82rem; color:var(--primary);">
          <input type="checkbox" id="includeLoginUrlChk" checked style="width:auto;" />
          🔗 Enviar / copiar junto o site de login
        </label>
        <input type="url" id="tempPwdLoginUrlInput" placeholder="https://seu-usuario.github.io/seu-repositorio/" style="font-size:0.82rem; padding:6px 9px;" />
      </div>
      <p style="font-size:0.78rem; color:var(--muted); margin-bottom:14px;">
        No primeiro acesso, o sistema solicitará automaticamente a definição de uma nova senha pessoal. A senha provisória também permanece visível na coluna <strong>1º Acesso</strong> até a troca.
      </p>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
        <button type="button" id="btnDownloadTempPwdCsv" class="btn btn-outline btn-sm hidden" onclick="downloadTempPwdPopupCsv()">⬇️ Baixar CSV</button>
        <button type="button" id="btnSendTempPwdEmail" class="btn btn-outline btn-sm" onclick="sendTempPwdViaEmail()">✉️ E-mail</button>
        <button type="button" class="btn btn-success btn-sm" onclick="sendTempPwdViaWhatsApp()">💬 WhatsApp</button>
        <button type="button" class="btn btn-accent" onclick="copyTempPwdPopupAll()">📋 Copiar Acesso</button>
        <button type="button" class="btn btn-primary" onclick="closeModal('tempPwdPopupModal')">Fechar</button>
      </div>
    </div>
  </div>

  <div id="qrCameraModal" class="modal-backdrop hidden">
    <div class="modal-box" style="text-align:center;">
      <h3 id="qrCameraTitle">📷 Leitor de QR Code / Código de Barras (EAN)</h3>
      <video id="qrVideo" autoplay playsinline muted style="width:100%; max-height:280px; background:#000; border-radius:10px;"></video>
      <canvas id="qrCanvas" class="hidden"></canvas>
      <div id="qrScanStatus" style="margin:10px 0; font-weight:700; color:var(--primary);">Aguardando leitura...</div>
      <button type="button" class="btn btn-danger" onclick="stopQrCamera()">Fechar Câmera</button>
    </div>
  </div>

  <div id="appShell" class="hidden">
    <header>
      <div class="brand">
        <img id="hdrSchoolLogo" class="header-school-logo hidden" alt="Logo da Escola" />
        <div class="brand-badge">SIGE-TECH • v20</div>
        <div>
          <div id="hdrSchoolName" style="font-weight:800; font-size:1.05rem;">Unidade Escolar</div>
          <div id="hdrUserInfo" style="font-size:0.78rem; opacity:0.88;">Controle de Equipamentos</div>
        </div>
      </div>
      <div class="header-meta">
        <div id="hdrUserProfile" class="user-profile-pill">
          <div id="hdrUserAvatar" class="user-avatar-circle">US</div>
          <div class="user-profile-text">
            <div id="hdrUserName" class="user-profile-name">Usuário Logado</div>
            <div class="user-profile-meta">
              <span id="hdrUserRoleBadge" class="user-role-chip">Perfil</span>
              <span id="hdrUserEmail">email@educacao.sp.gov.br</span>
            </div>
          </div>
        </div>
        <button type="button" id="pwaHeaderInstallBtn" class="btn btn-sm btn-pwa-install hidden" onclick="triggerPwaInstall()">📲 Instalar App</button>
        <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.18); color:#fff;" onclick="syncFromSupabase(true)">🔄 Sincronizar Banco</button>
        <span id="connStatus" class="status-pill status-online">● Conectado</span>
        <button type="button" class="btn btn-sm" style="background:rgba(255,255,255,0.25); color:#fff;" onclick="logout()">Sair</button>
      </div>
    </header>

    <nav id="mainNav">
      <button type="button" id="tabBtnClassroom" class="active" onclick="switchTab('classroom')">📋 Controle em Sala</button>
      <button type="button" id="tabBtnLive" onclick="switchTab('live')">📡 Posse Atual (Tempo Real)</button>
      <button type="button" id="tabBtnCustody" class="hidden" onclick="switchTab('custody')">🔑 Custódia & Retirada Direta</button>
      <button type="button" id="tabBtnInventory" class="hidden" onclick="switchTab('inventory')">📦 Inventário Geral</button>
      <button type="button" id="tabBtnReports" class="hidden" onclick="switchTab('reports')">📊 Relatórios & Backup PDF</button>
      <button type="button" id="tabBtnLabels" class="hidden" onclick="switchTab('labels')">🏷️ Etiquetas & QR Code</button>
      <button type="button" id="tabBtnCards" class="hidden" onclick="switchTab('cards')">🪪 Carteirinhas</button>
      <button type="button" id="tabBtnLogs" class="hidden" onclick="switchTab('logs')">🛡️ Log de Auditoria (12m)</button>
      <button type="button" id="tabBtnAdmin" class="hidden" onclick="switchTab('admin')">⚙️ Administração (Gestão / Apoio Tech)</button>
    </nav>

    <div class="container">
      <section id="tabClassroom">
        <div class="print-header"><strong id="printSchoolTitle">ESCOLA</strong><br/><span id="printMetaLine"></span></div>
        <div id="otherTeachersAlert" class="live-banner hidden no-print"></div>
        <div id="teacherCustodyBanner" class="live-banner hidden no-print" style="background:#eff6ff; border-color:#93c5fd; border-left-color:var(--primary); color:#0f3d68;"></div>

        <div class="equip-status-bar no-print">
          <div class="equip-status-pills">
            <strong style="font-size:0.82rem; color:var(--primary);">Status dos Equipamentos (Sala):</strong>
            <span class="badge b-green" id="pillEqAvail">🟢 Disponíveis: 0</span>
            <span class="badge b-amber" id="pillEqInUse">🟡 Em Uso: 0</span>
            <span class="badge b-purple" id="pillEqMaint">🟣 Manutenção: 0</span>
            <span class="badge b-red" id="pillEqDamaged">🔴 Danificados: 0</span>
            <span class="badge b-dark" id="pillEqMissing">⚫ Desaparecidos: 0</span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="openUnavailableDetailsModal()">🔍 Ver Detalhes</button>
        </div>

        <div class="card no-print">
          <div class="grid-3">
            <div><label>Turma</label><select id="clsSelect" onchange="onClassroomClassChange()"></select></div>
            <div><label>Data da Aula</label><input type="date" id="clsDate" onchange="renderClassroom()" /></div>
            <div><label id="clsTeacherLabel">Professor(a) da Aula</label><select id="clsTeacherSelect" onchange="renderClassroom()"></select></div>
          </div>
          <div style="margin-top:12px;">
            <label>Aulas em que os Equipamentos serão Utilizados (selecione uma ou mais aulas):</label>
            <div id="clsPeriodsContainer" class="lesson-chip-box">
              <label class="lesson-chip selected"><input type="checkbox" class="cls-period-chk" value="1ª Aula" checked onchange="onLessonChipChange()" /> 1ª Aula</label>
              <label class="lesson-chip"><input type="checkbox" class="cls-period-chk" value="2ª Aula" onchange="onLessonChipChange()" /> 2ª Aula</label>
              <label class="lesson-chip"><input type="checkbox" class="cls-period-chk" value="3ª Aula" onchange="onLessonChipChange()" /> 3ª Aula</label>
              <label class="lesson-chip"><input type="checkbox" class="cls-period-chk" value="4ª Aula" onchange="onLessonChipChange()" /> 4ª Aula</label>
              <label class="lesson-chip"><input type="checkbox" class="cls-period-chk" value="5ª Aula" onchange="onLessonChipChange()" /> 5ª Aula</label>
              <label class="lesson-chip"><input type="checkbox" class="cls-period-chk" value="6ª Aula" onchange="onLessonChipChange()" /> 6ª Aula</label>
              <label class="lesson-chip"><input type="checkbox" class="cls-period-chk" value="7ª Aula" onchange="onLessonChipChange()" /> 7ª Aula</label>
            </div>
          </div>
          <div style="margin-top:14px; padding-top:14px; border-top:1px dashed var(--border); display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end;">
            <div style="flex:1; min-width:190px;">
              <label>1. QR Code / Código / Nº Série / EAN</label>
              <div style="display:flex; gap:5px;">
                <input type="text" id="quickEqCode" placeholder="Bipe QR, EAN ou digite Código / Série" onkeydown="if(event.key==='Enter') handleQuickScan()" />
                <button type="button" class="btn btn-purple btn-sm" onclick="startQrCamera('equip')" title="Ler QR Code ou Código de Barras (EAN)">📷</button>
              </div>
            </div>
            <div style="flex:1; min-width:190px;">
              <label>2. Carteirinha QR ou Nº Chamada / RA</label>
              <div style="display:flex; gap:5px;">
                <input type="text" id="quickStudentInput" placeholder="Bipe carteirinha OU digite Nº / RA" onkeydown="if(event.key==='Enter') handleQuickScan()" />
                <button type="button" class="btn btn-purple btn-sm" onclick="startQrCamera('student')">🪪📷</button>
              </div>
            </div>
            <div style="flex:1; min-width:190px;">
              <label>3. Observação / Intercorrência (opcional)</label>
              <input type="text" id="quickObsInput" placeholder="Ex: Carregador emprestado, obs. da aula..." onkeydown="if(event.key==='Enter') handleQuickScan()" />
            </div>
            <button type="button" class="btn btn-accent" onclick="handleQuickScan()">⚡ Registrar / Devolver</button>
            <button type="button" class="btn btn-success" onclick="returnAllPending()">✔ Devolver Todos</button>
            <button type="button" class="btn btn-outline" onclick="printSimpleView()">🖨️ Imprimir</button>
          </div>
          <div id="classroomEanFilterBar" class="hidden" style="margin-top:10px; padding:8px 12px; background:#eff6ff; border:1px solid #93c5fd; border-radius:8px; display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:0.82rem; color:var(--primary); font-weight:600;"></div>
        </div>
        <div class="grid-4" style="margin-bottom:16px;">
          <div class="kpi"><div class="kpi-label">Alunos na Turma</div><div class="kpi-val" id="kpiTotalStudents">0</div></div>
          <div class="kpi amber"><div class="kpi-label">Em Uso Nesta Aula</div><div class="kpi-val" id="kpiInUse">0</div></div>
          <div class="kpi green"><div class="kpi-label">Devolvidos OK</div><div class="kpi-val" id="kpiReturned">0</div></div>
          <div class="kpi red"><div class="kpi-label">Indisponíveis (Manut./Danif./Desap.)</div><div class="kpi-val" id="kpiUnavailableGlobal">0</div></div>
        </div>
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <h3 style="margin:0;">Mapa de Equipamentos da Turma</h3>
            <input type="text" id="studentFilter" placeholder="Filtrar aluno..." style="max-width:260px;" oninput="renderClassroom()" class="no-print" />
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th style="width:45px;">Nº</th><th>Aluno</th><th>RA</th><th>Equipamento(s) na Aula</th><th class="no-print">Equipamento Livre</th><th>Status & Observação</th><th class="no-print">Ações</th></tr></thead>
              <tbody id="classroomTbody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="tabLive" class="hidden">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <h2 style="margin:0;">📡 Posse Atual de Equipamentos (Tempo Real)</h2>
            <div style="display:flex; gap:8px;"><select id="liveBrandFilter" onchange="renderLivePosse()" style="width:240px;"></select><button type="button" class="btn btn-primary" onclick="syncFromSupabase(true)">🔄 Sincronizar</button></div>
          </div>
          <div class="grid-2" style="margin-bottom:18px;">
            <div class="card" style="margin:0; background:#f8fafc;"><h3 style="font-size:1rem;">Professores em Sala Agora</h3><div id="liveByTeacherSummary"></div></div>
            <div class="card" style="margin:0; background:#f8fafc;"><h3 style="font-size:1rem;">Saldo Livre (Equipamentos de Sala)</h3><div id="liveAvailabilitySummary"></div></div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Marca / Modelo</th><th>Nº</th><th>Código</th><th>Professor(a)</th><th>Turma</th><th>Aulas</th><th>Data</th><th>Aluno</th><th>Situação</th></tr></thead>
              <tbody id="livePosseTbody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="tabCustody" class="hidden">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <div>
              <h2 style="margin:0;">🔑 Custódia de Equipamentos — Entrega de Kits aos Professores(as)</h2>
              <p style="margin:4px 0 0; font-size:0.84rem; color:var(--muted);">
                Selecione um(a) professor(a) e vincule os equipamentos entregues (de qualquer marca/tipo). Os aparelhos vinculados aparecem em destaque para esse(a) docente e ficam protegidos contra uso por outros colegas.
              </p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" onclick="initCustodyTab()">🔄 Atualizar Painel</button>
          </div>

          <div class="grid-4" style="margin-bottom:12px;">
            <div>
              <label>1. Professor(a) Responsável *</label>
              <select id="custodyTeacherSelect" onchange="renderCustodyTeacherPanel()"></select>
            </div>
            <div>
              <label>Filtrar por Tipo</label>
              <select id="custodyTypeFilter" onchange="renderCustodyTeacherPanel()"><option value="ALL">Todos os Tipos</option></select>
            </div>
            <div>
              <label>Filtrar por Marca / Modelo</label>
              <select id="custodyBrandFilter" onchange="renderCustodyTeacherPanel()"><option value="ALL">Todas as Marcas</option></select>
            </div>
            <div>
              <label>Bipar QR / Série / EAN (Auto-seleciona)</label>
              <div style="display:flex; gap:5px;">
                <input type="text" id="custodyEqScanInput" placeholder="Bipe QR, Série ou EAN..." onkeydown="if(event.key==='Enter') handleCustodyQuickScan()" />
                <button type="button" class="btn btn-purple btn-sm" onclick="startQrCamera('custodyTeacher')" title="Ler QR ou Código de Barras (EAN)">📷</button>
                <button type="button" class="btn btn-accent btn-sm" onclick="handleCustodyQuickScan()">+</button>
              </div>
            </div>
          </div>

          <div class="grid-2">
            <div style="background:#f8fafc; border:1px solid var(--border); border-radius:10px; padding:14px;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <div>
                  <strong style="color:var(--primary);">Equipamentos Livres no Estoque Geral</strong>
                  <span id="custodySelectedBadge" class="badge b-gray" style="margin-left:6px;">0 selecionado(s)</span>
                </div>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm" onclick="toggleAllCustodyEquips(true)">✔ Marcar Todos</button>
                  <button type="button" class="btn btn-outline btn-sm" onclick="toggleAllCustodyEquips(false)">✖ Limpar</button>
                  <button type="button" class="btn btn-success btn-sm" onclick="assignSelectedEquipsToTeacher()">🔑 Vincular ao Professor(a)</button>
                </div>
              </div>
              <div id="custodyAvailEqList" class="class-chip-box" style="max-height:280px; overflow-y:auto; padding:8px; background:#fff; border:1px solid #cbd5e1; border-radius:8px;"></div>
            </div>

            <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; padding:14px;">
              <h4 style="margin:0 0 10px 0; color:var(--primary);">👨‍🏫 Equipamentos Atualmente Vinculados aos Professores(as)</h4>
              <div id="custodyActiveTeachersBox" style="max-height:310px; overflow-y:auto;"></div>
            </div>
          </div>
        </div>

        <div class="card" style="border-left:5px solid var(--accent);">
          <h2 style="margin:0 0 4px 0;">🎓 Retirada Direta por Aluno (Gestão — Falta do(a) Professor(a))</h2>
          <p style="margin:0 0 14px 0; font-size:0.84rem; color:var(--muted);">
            Permite à Gestão / Apoio Tech selecionar a turma e o aluno para registrar retirada e devolução direta de equipamento quando o(a) docente estiver ausente.
          </p>
          <div class="grid-4" style="margin-bottom:12px;">
            <div>
              <label>1. Turma *</label>
              <select id="directClassSelect" onchange="onDirectClassChange()"></select>
            </div>
            <div>
              <label>2. Aluno *</label>
              <select id="directStudentSelect"></select>
            </div>
            <div>
              <label>3. Aula / Período</label>
              <select id="directPeriodSelect">
                <option value="1ª Aula">1ª Aula</option>
                <option value="2ª Aula">2ª Aula</option>
                <option value="3ª Aula">3ª Aula</option>
                <option value="4ª Aula">4ª Aula</option>
                <option value="5ª Aula">5ª Aula</option>
                <option value="6ª Aula">6ª Aula</option>
                <option value="7ª Aula">7ª Aula</option>
                <option value="Período Integral / Apoio">Período Integral / Apoio</option>
              </select>
            </div>
            <div>
              <label>4. Observação</label>
              <input type="text" id="directObsInput" value="Falta do(a) Professor(a)" placeholder="Ex: Falta do(a) Professor(a)" />
            </div>
          </div>
          <div class="grid-3" style="margin-bottom:14px; align-items:end;">
            <div>
              <label>5. Bipar QR / Série / EAN (EAN filtra o modelo)</label>
              <div style="display:flex; gap:5px;">
                <input type="text" id="directEqScanInput" placeholder="Bipe QR, Série ou EAN..." onkeydown="if(event.key==='Enter') handleDirectEquipScan()" />
                <button type="button" class="btn btn-purple btn-sm" onclick="startQrCamera('custodyStudentEquip')" title="Ler QR ou Código de Barras (EAN)">📷</button>
                <button type="button" class="btn btn-outline btn-sm" onclick="handleDirectEquipScan()">🔍</button>
              </div>
            </div>
            <div>
              <label>6. Selecionar Equipamento Disponível *</label>
              <select id="directEquipSelect"></select>
            </div>
            <div>
              <button type="button" class="btn btn-primary" style="width:100%;" onclick="registerDirectStudentWithdrawal()">📤 Registrar Retirada Direta</button>
            </div>
          </div>

          <h4 style="margin:12px 0 8px 0; color:var(--primary);">📋 Equipamentos Retirados Atualmente (Devolução Rápida pela Gestão)</h4>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Data / Aula</th><th>Turma</th><th>Aluno (RA)</th><th>Equipamento</th><th>Responsável / Origem</th><th>Observação</th><th>Ação</th></tr></thead>
              <tbody id="directActiveLoansTbody"></tbody>
            </table>
          </div>
        </div>
      </section>

      <section id="tabInventory" class="hidden">
        <div class="card no-print">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <h2 style="margin:0;">📦 Inventário Geral (5 Situações Patrimoniais)</h2>
            <div style="display:flex; gap:8px;"><button type="button" class="btn btn-success" onclick="exportInventoryCSV()">📥 CSV</button><button type="button" class="btn btn-primary" onclick="printSimpleView()">🖨️ PDF</button></div>
          </div>
          <div class="grid-4" style="margin-top:12px;">
            <div><label>Situação</label><select id="invStatusFilter" onchange="renderGeneralInventory()"><option value="ALL">Todas</option><option value="disponivel">🟢 Disponível</option><option value="em_uso">🟡 Em Uso</option><option value="manutencao">🟣 Manutenção</option><option value="danificado">🔴 Danificado</option><option value="desaparecido">⚫ Desaparecido</option></select></div>
            <div><label>Destino</label><select id="invUsageFilter" onchange="renderGeneralInventory()"><option value="ALL">Todos</option><option value="CLASSROOM">Somente Sala de Aula</option><option value="FIXED">Somente Fixos / Adm</option></select></div>
            <div><label>Marca / Modelo</label><select id="invBrandFilter" onchange="renderGeneralInventory()"></select></div>
            <div><label>Buscar</label><input type="text" id="invGeneralSearch" placeholder="Código, série, depto..." oninput="renderGeneralInventory()" /></div>
          </div>
        </div>
        <div class="grid-5" style="margin-bottom:16px;">
          <div class="kpi green"><div class="kpi-label">Disponíveis</div><div class="kpi-val" id="cntInvAvail">0</div></div>
          <div class="kpi amber"><div class="kpi-label">Em Uso</div><div class="kpi-val" id="cntInvInUse">0</div></div>
          <div class="kpi purple"><div class="kpi-label">Manutenção</div><div class="kpi-val" id="cntInvMaint">0</div></div>
          <div class="kpi red"><div class="kpi-label">Danificados</div><div class="kpi-val" id="cntInvDamaged">0</div></div>
          <div class="kpi dark"><div class="kpi-label">Desaparecidos</div><div class="kpi-val" id="cntInvMissing">0</div></div>
        </div>
        <div class="card"><div class="table-wrap"><table><thead><tr><th>Código</th><th>Nº</th><th>Equipamento</th><th>Depto</th><th>Patrimônio / Série</th><th>Situação</th><th>Observação / Portador</th><th class="no-print">Alterar</th></tr></thead><tbody id="invGeneralTbody"></tbody></table></div></div>
      </section>

      <section id="tabReports" class="hidden">
        <div class="card no-print" style="border-left: 5px solid var(--purple); background: #faf5ff;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h2 style="margin:0; color:var(--purple);">📑 Backup Mensal em PDF — Utilização por Turma, Aula, Professor e Aluno</h2>
              <p style="margin:4px 0 0; font-size:0.84rem; color:#475569;">
                Histórico armazenado por <strong>12 meses</strong> (<span id="retentionStatsBadge">0 registros ativos</span>). Consta todos os equipamentos utilizados por cada aluno na aula (incluindo substituições e observações).
              </p>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-purple" onclick="generateMonthlyPdfBackup()">📄 Gerar Backup Mensal em PDF</button>
              <button type="button" class="btn btn-success" onclick="exportMonthlyCSV()">📥 Exportar Mês (.CSV)</button>
            </div>
          </div>
          <div class="grid-4" style="margin-top:12px;">
            <div><label>Mês / Ano</label><input type="month" id="repMonthPicker" onchange="onMonthPickerChange()" /></div>
            <div><label>Turma</label><select id="repClassFilter" onchange="renderReports()"><option value="ALL">Todas</option></select></div>
            <div><label>Professor(a)</label><select id="repTeacherFilter" onchange="renderReports()"><option value="ALL">Todos</option></select></div>
            <div><label>Marca</label><select id="repBrandFilter" onchange="renderReports()"><option value="ALL">Todas</option></select></div>
          </div>
        </div>

        <div class="grid-4 no-print" style="margin-bottom:16px;">
          <div class="kpi"><div class="kpi-label">Retiradas no Mês</div><div class="kpi-val" id="repTotalLoans">0</div></div>
          <div class="kpi purple"><div class="kpi-label">Mais Utilizado</div><div class="kpi-val" id="repTopBrand" style="font-size:1.15rem;">-</div></div>
          <div class="kpi green"><div class="kpi-label">Taxa Devolução OK</div><div class="kpi-val" id="repOkRate">100%</div></div>
          <div class="kpi amber"><div class="kpi-label">Aulas Atendidas</div><div class="kpi-val" id="repTotalSessions">0</div></div>
        </div>

        <div class="grid-2 no-print">
          <div class="card"><h3>Uso por Marca / Modelo no Mês</h3><div id="chartBrands"></div></div>
          <div class="card"><h3>Uso por Professor(a) no Mês</h3><div id="chartTeachers"></div></div>
        </div>

        <div id="monthlyPdfPrintSection" class="card">
          <div id="monthlyPdfHeader" style="border-bottom:2px solid #0f3d68; padding-bottom:10px; margin-bottom:14px;">
            <strong style="font-size:1.05rem; color:#0f3d68;" id="monthlyPdfSchoolTitle">UNIDADE ESCOLAR</strong><br/>
            <span style="font-size:0.86rem; color:#334155;" id="monthlyPdfSubtitle">Relatório Mensal de Utilização de Equipamentos</span>
          </div>
          <div id="monthlyGroupedContainer"></div>
          <div id="monthlyPaginationBar" class="no-print" style="display:flex; justify-content:space-between; align-items:center; margin-top:12px;"></div>
        </div>
      </section>

      <section id="tabLabels" class="hidden">
        <div class="card no-print">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h2 style="margin:0;">🏷️ Gerador de Etiquetas Patrimoniais com Nº de Série e QR Code</h2>
              <p style="margin:4px 0 0; font-size:0.84rem; color:var(--muted);">QR Code real e legível com Código + Número de Série.</p>
            </div>
            <button type="button" class="btn btn-primary" onclick="printSimpleView()">🖨️ Imprimir Etiquetas</button>
          </div>
          <div class="grid-4" style="margin-top:14px;">
            <div>
              <label>Modelo de Folha</label>
              <select id="lblTemplateSelect" onchange="renderLabels()">
                <option value="pimaco21">Pimaco 21/folha (3×7 • 63,5×38,1mm)</option>
                <option value="pimaco30">Pimaco 30/folha (3×10 • 66,7×25,4mm)</option>
                <option value="pimaco14">Pimaco 14/folha Larga (2×7 • 99,1×38,1mm)</option>
                <option value="thermal">Etiqueta Térmica / Individual (60×40mm)</option>
              </select>
            </div>
            <div><label>Marca / Equipamento</label><select id="lblBrandFilter" onchange="renderLabels()"></select></div>
            <div><label>Departamento / Setor</label><select id="lblDeptFilter" onchange="renderLabels()"></select></div>
            <div><label>Logo da Escola</label><input type="file" accept="image/*" onchange="uploadSchoolLogo(event)" /></div>
          </div>
          <div class="grid-4" style="margin-top:10px;">
            <div><label>Nº Inicial (1-1000)</label><input type="number" id="lblNumStart" min="1" max="1000" value="1" onchange="renderLabels()" /></div>
            <div><label>Nº Final (1-1000)</label><input type="number" id="lblNumEnd" min="1" max="1000" value="42" onchange="renderLabels()" /></div>
            <div><label>Pular Etiquetas Usadas</label><input type="number" id="lblSkipSlots" min="0" max="29" value="0" onchange="renderLabels()" /></div>
            <div><label>Buscar Série / Patrimônio</label><input type="text" id="lblSerialSearch" placeholder="Ex: 09X09QCW..." oninput="renderLabels()" /></div>
          </div>
        </div>
        <div class="card">
          <div id="labelsCountInfo" class="no-print" style="font-size:0.85rem; font-weight:600; color:var(--muted);"></div>
          <div id="labelsContainer" class="labels-grid tpl-pimaco21"></div>
        </div>
      </section>

      <section id="tabCards" class="hidden">
        <div class="card no-print">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <h2 style="margin:0;">🪪 Carteirinha de Estudante com QR Code</h2>
            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:10px;">
              <label style="display:inline-flex; align-items:center; gap:6px; background:#0284c7; color:#fff; padding:8px 14px; border-radius:8px; font-weight:600; font-size:0.85rem; cursor:pointer; margin:0;">
                📁 Carregar Pasta de Fotos (por RA)
                <input type="file" id="folderPhotosInput" webkitdirectory directory multiple accept="image/*" style="display:none;" onchange="handleBatchOrSingleRaPhotos(this.files); this.value='';" />
              </label>
              <label style="display:inline-flex; align-items:center; gap:6px; background:#0f172a; color:#fff; padding:8px 14px; border-radius:8px; font-weight:600; font-size:0.85rem; cursor:pointer; margin:0;">
                📷 Foto Individual (por RA)
                <input type="file" id="singlePhotoInput" accept="image/*" multiple style="display:none;" onchange="handleBatchOrSingleRaPhotos(this.files); this.value='';" />
              </label>
              <input type="file" id="directStudentPhotoInput" accept="image/*" class="hidden" onchange="handleDirectStudentPhotoChange(event)" />
              <button type="button" class="btn btn-outline btn-sm" onclick="clearAllStudentPhotos()">🗑️ Limpar Fotos</button>
              <span id="folderPhotosStatus" style="font-size:0.8rem; color:#475569; font-weight:600;"></span>
              <button type="button" id="btnPrintSelectedCards" class="btn btn-accent" disabled onclick="printSelectedStudentCards()">🖨️ Imprimir Selecionadas (0)</button>
              <button type="button" class="btn btn-primary" onclick="printAllStudentCards()">🖨️ Imprimir Todas</button>
            </div>
          </div>
          <div class="grid-4" style="margin-top:14px;">
            <div><label>Turma</label><select id="cardClassSelect" onchange="renderStudentCards()"></select></div>
            <div><label>Filtrar Aluno</label><input type="text" id="cardStudentSearch" placeholder="Nome ou RA..." oninput="renderStudentCards()" /></div>
            <div><label>Ano Letivo</label><input type="text" id="cardSchoolYear" value="2026" oninput="renderStudentCards()" /></div>
            <div>
              <label>Logo da Escola</label>
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <input type="file" id="schoolLogoInput" accept="image/*" onchange="uploadSchoolLogo(event)" />
                <button type="button" id="btnRemoveSchoolLogo" style="background:#dc2626; color:#fff; border:none; border-radius:6px; padding:5px 10px; font-size:0.78rem; font-weight:600; cursor:pointer;" onclick="if(confirm('Deseja remover o logo da escola?')) removeSchoolLogo();">
                  🗑️ Remover Logo
                </button>
              </div>
            </div>
          </div>
          <div class="grid-2" style="margin-top:12px; padding-top:12px; border-top:1px dashed var(--border);">
            <div>
              <label>🏛️ Logo Secretaria da Educação (Rodapé)</label>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <input type="file" id="seducLogoInput" accept="image/*" onchange="uploadInstitutionalLogo(event, 'seduc')" />
                <button type="button" class="btn btn-outline btn-sm" onclick="removeInstitutionalLogo('seduc')">🗑️ Remover SEDUC</button>
                <span id="seducLogoStatus" style="font-size:0.78rem; color:var(--muted);"></span>
              </div>
            </div>
            <div>
              <label>🚀 Logo Sala do Futuro (Rodapé)</label>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <input type="file" id="salaFuturoLogoInput" accept="image/*" onchange="uploadInstitutionalLogo(event, 'sala_futuro')" />
                <button type="button" class="btn btn-outline btn-sm" onclick="removeInstitutionalLogo('sala_futuro')">🗑️ Remover Sala do Futuro</button>
                <span id="salaFuturoLogoStatus" style="font-size:0.78rem; color:var(--muted);"></span>
              </div>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="no-print" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
            <div id="cardsCountInfo" style="font-size:0.85rem; font-weight:600; color:var(--muted);"></div>
            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
              <span id="cardsSelectedBadge" class="badge b-gray">0 selecionada(s)</span>
              <button type="button" class="btn btn-outline btn-sm" onclick="toggleSelectAllStudentCards(true)">✔ Selecionar Todas</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="toggleSelectAllStudentCards(false)">✖ Limpar Seleção</button>
            </div>
          </div>
          <div id="cardsContainer" class="cards-grid"></div>
        </div>
      </section>

      <section id="tabLogs" class="hidden">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <h2 style="margin:0;">🛡️ Log de Auditoria (Retenção de 12 Meses)</h2>
            <div style="display:flex; gap:8px;" class="no-print"><input type="text" id="logSearchInput" placeholder="Buscar..." oninput="renderLogs()" style="width:240px;" /><button type="button" class="btn btn-success" onclick="exportLogsCSV()">📥 CSV</button></div>
          </div>
          <div class="table-wrap"><table><thead><tr><th>Data/Hora</th><th>Ação</th><th>Equipamento</th><th>Aluno</th><th>Turma/Aula</th><th>Responsável</th><th>Detalhes</th></tr></thead><tbody id="logsTbody"></tbody></table></div>
        </div>
      </section>

      <section id="tabAdmin" class="hidden">
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
          <button type="button" class="btn btn-primary btn-sm" onclick="showAdminSub('users')">👤 Professores(as) & Usuários (CSV)</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="showAdminSub('equipments')">💻 Equipamentos (CSV / 1-1000)</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="showAdminSub('classes')">🎓 Turmas & Alunos (CSV SED)</button>
          <button type="button" class="btn btn-outline btn-sm" onclick="showAdminSub('sync')">🗄️ Banco Supabase, Escolas & Backup</button>
        </div>

        <div id="adminSubUsers" class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
            <h3 style="margin:0;">Professores(as) & Usuários (@prof.educacao.sp.gov.br e @educacao.sp.gov.br)</h3>
            <button type="button" class="btn btn-outline btn-sm" onclick="downloadUsersTemplateCSV()">⬇️ Modelo CSV</button>
          </div>
          <div class="grid-4" style="margin-bottom:12px;">
            <div><label>Nome Completo *</label><input type="text" id="usrName" placeholder="Ex: Prof. Maria Oliveira" /></div>
            <div><label>E-mail Institucional *</label><input type="email" id="usrEmail" placeholder="maria@prof.educacao.sp.gov.br" /></div>
            <div>
              <label>Função</label>
              <select id="usrRole" onchange="toggleNewUserClassPicker()">
                <option value="professor">Professor(a) (@prof)</option>
                <option value="proati">Apoio Tech / Coord. Tech</option>
                <option value="gestao">Gestão Escolar (@educacao)</option>
                <option value="administrativo">Administrativo (@educacao)</option>
              </select>
            </div>
            <div id="newUserSubjectWrap">
              <label>Cargo / Disciplina</label>
              <select id="usrSubject">
                <option value="">-- Selecionar Disciplina / Cargo --</option>
                <option value="Língua Portuguesa">Língua Portuguesa</option>
                <option value="Matemática">Matemática</option>
                <option value="História">História</option>
                <option value="Geografia">Geografia</option>
                <option value="Ciências">Ciências</option>
                <option value="Biologia">Biologia</option>
                <option value="Física">Física</option>
                <option value="Química">Química</option>
                <option value="Língua Inglesa">Língua Inglesa</option>
                <option value="Arte">Arte</option>
                <option value="Educação Física">Educação Física</option>
                <option value="Filosofia">Filosofia</option>
                <option value="Sociologia">Sociologia</option>
                <option value="Tecnologia e Inovação">Tecnologia e Inovação</option>
                <option value="Projeto de Vida">Projeto de Vida</option>
                <option value="Redação e Leitura">Redação e Leitura</option>
                <option value="Educação Financeira">Educação Financeira</option>
                <option value="Anos Iniciais (PEB I)">Anos Iniciais (PEB I)</option>
                <option value="Educação Especial / AEE">Educação Especial / AEE</option>
                <option value="Sala de Leitura">Sala de Leitura</option>
                <option value="Professor(a) Eventual / Substituto(a)">Professor(a) Eventual / Substituto(a)</option>
                <option value="Itinerário Formativo / Eletiva">Itinerário Formativo / Eletiva</option>
              </select>
            </div>
          </div>

          <div id="newUserClassesWrap" style="margin-bottom:12px; padding:10px 12px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px;">
            <label style="margin-bottom:6px; color:var(--primary);">🎓 Turmas autorizadas para este(a) professor(a) (obrigatório vincular ao menos 1 turma para liberar acesso em sala):</label>
            <div id="newUserClassesCheckboxes" class="class-chip-box"></div>
          </div>

          <button type="button" class="btn btn-primary" onclick="addUser()">+ Incluir Professor(a) / Usuário</button>

          <div id="teacherAssociationPanel" class="assoc-panel">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
              <div>
                <h4 style="margin:0; color:var(--primary);">🎓 Associar Professores(as) às Turmas (Múltiplos(as) Professores(as) por Turma)</h4>
                <p style="margin:3px 0 0; font-size:0.8rem; color:#475569;">Selecione o(a) professor(a), informe a disciplina e marque todas as turmas em que leciona. Uma mesma turma pode ter vários(as) professores(as).</p>
              </div>
              <button type="button" class="btn btn-success" onclick="saveTeacherClassAssociation()">💾 Salvar Associação</button>
            </div>
            <div class="grid-2" style="margin-bottom:10px;">
              <div>
                <label>1. Selecionar Professor(a)</label>
                <select id="assocTeacherSelect" onchange="onAssocTeacherChange()"></select>
              </div>
              <div>
                <label>2. Cargo / Disciplina do(a) Professor(a)</label>
                <select id="assocTeacherSubject">
                  <option value="">-- Selecionar Disciplina / Cargo --</option>
                  <option value="Língua Portuguesa">Língua Portuguesa</option>
                  <option value="Matemática">Matemática</option>
                  <option value="História">História</option>
                  <option value="Geografia">Geografia</option>
                  <option value="Ciências">Ciências</option>
                  <option value="Biologia">Biologia</option>
                  <option value="Física">Física</option>
                  <option value="Química">Química</option>
                  <option value="Língua Inglesa">Língua Inglesa</option>
                  <option value="Arte">Arte</option>
                  <option value="Educação Física">Educação Física</option>
                  <option value="Filosofia">Filosofia</option>
                  <option value="Sociologia">Sociologia</option>
                  <option value="Tecnologia e Inovação">Tecnologia e Inovação</option>
                  <option value="Projeto de Vida">Projeto de Vida</option>
                  <option value="Redação e Leitura">Redação e Leitura</option>
                  <option value="Educação Financeira">Educação Financeira</option>
                  <option value="Anos Iniciais (PEB I)">Anos Iniciais (PEB I)</option>
                  <option value="Educação Especial / AEE">Educação Especial / AEE</option>
                  <option value="Sala de Leitura">Sala de Leitura</option>
                  <option value="Professor(a) Eventual / Substituto(a)">Professor(a) Eventual / Substituto(a)</option>
                  <option value="Itinerário Formativo / Eletiva">Itinerário Formativo / Eletiva</option>
                </select>
              </div>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; margin-bottom:8px;">
              <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                <select id="assocPeriodFilter" onchange="renderAssocClassCheckboxes()" style="width:auto; min-width:140px; padding:6px 10px; font-size:0.82rem;">
                  <option value="ALL">Todos os Períodos</option>
                  <option value="Manhã">Manhã</option>
                  <option value="Tarde">Tarde</option>
                  <option value="Noite">Noite</option>
                </select>
                <input type="text" id="assocClassSearch" placeholder="Filtrar turma..." oninput="renderAssocClassCheckboxes()" style="width:200px; padding:6px 10px; font-size:0.82rem;" />
              </div>
              <div style="display:flex; gap:6px; align-items:center;">
                <span id="assocSelectedCount" class="badge b-purple">0 selecionada(s)</span>
                <button type="button" class="btn btn-outline btn-sm" onclick="toggleAllAssocClasses(true)">✔ Marcar Todas</button>
                <button type="button" class="btn btn-outline btn-sm" onclick="toggleAllAssocClasses(false)">✖ Desmarcar Todas</button>
              </div>
            </div>
            <div id="assocClassesCheckboxes" class="class-chip-box" style="padding:10px; background:#fff; border:1px solid #bfdbfe; border-radius:8px; min-height:48px;"></div>
          </div>

          <div class="import-box">
            <h4>📥 Importar CSV ou Planilha Google (Professores(as), Gestão e Administrativo)</h4>
            <div class="grid-2">
              <div>
                <label>Arquivo .CSV</label><input type="file" accept=".csv,.txt" onchange="handleUsersCsvUpload(event)" />
                <label style="margin-top:8px;">Link CSV Planilha Google</label>
                <div style="display:flex; gap:6px;"><input type="url" id="googleSheetUsersUrl" /><button type="button" class="btn btn-accent btn-sm" onclick="importUsersFromGoogleUrl()">Importar</button></div>
              </div>
              <div>
                <label>Colar da Planilha (Nome | E-mail | Função | Disciplina)</label>
                <textarea id="bulkUsersText" rows="3"></textarea>
                <button type="button" class="btn btn-success btn-sm" style="margin-top:6px;" onclick="importUsersFromPaste()">Processar Colagem</button>
              </div>
            </div>
          </div>

          <div class="table-wrap" style="margin-top:16px;">
            <table>
              <thead><tr><th>Nome, Disciplina e Turmas Vinculadas</th><th>E-mail</th><th>Função</th><th>Situação / Acesso</th><th>1º Acesso</th><th>Ações (Turmas • Resetar • Bloquear • Excluir)</th></tr></thead>
              <tbody id="usersTbody"></tbody>
            </table>
          </div>
        </div>

        <div id="adminSubEquipments" class="card hidden">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <h3 style="margin:0;">Equipamentos — Importar CSV, Incluir Individual, Gerar Lote (1-1000) e Excluir</h3>
            <button type="button" class="btn btn-outline btn-sm" onclick="downloadEquipmentsTemplateCSV()">⬇️ Modelo CSV (com Tipo, Série, Patrimônio e IMEI)</button>
          </div>
          <div class="import-box" style="margin-bottom:16px;">
            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
              <div>
                <h4 style="margin:0;">📥 Importar Planilha de Equipamentos da Escola (.CSV)</h4>
                <p style="margin:4px 0 0; font-size:0.78rem; color:var(--muted);">Colunas reconhecidas: <strong>Código, Nº, Tipo, Marca/Modelo, Departamento, Sala, Patrimônio, Nº de Série, IMEI (Celular), EAN (Cód. Barras), Status, Observação</strong>. Cada marca pode ter sua própria numeração (1, 2, 3...).</p>
              </div>
              <label style="display:inline-flex; align-items:center; gap:6px; margin:0;"><input type="checkbox" id="impOnlyClassroom" style="width:auto;" /> Somente sala de aula</label>
            </div>
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:8px;">
              <input type="file" accept=".csv,.txt" onchange="handleEquipmentsCsvUpload(event)" style="max-width:400px;" />
              <label style="display:inline-flex; align-items:center; gap:6px; margin:0;"><input type="checkbox" id="impReplaceAllEquips" style="width:auto;" /> Substituir inventário atual</label>
            </div>
          </div>

          <div class="assoc-panel" style="margin-top:0; margin-bottom:16px;">
            <h4 style="margin:0 0 10px 0; color:var(--primary);">➕ Incluir Equipamento Individual</h4>
            <div class="grid-4" style="margin-bottom:10px;">
              <div>
                <label>Tipo / Categoria *</label>
                <select id="singleEqCategory" onchange="toggleSingleEquipImeiField()">
                  <option value="CHROMEBOOK">Chromebook</option>
                  <option value="NETBOOK">Netbook</option>
                  <option value="NOTEBOOK">Notebook</option>
                  <option value="TABLETE">Tablete</option>
                  <option value="CELULAR">Celular</option>
                  <option value="COMPUTADOR">Computador Fixo</option>
                  <option value="PROJETOR">Projetor / DataShow</option>
                  <option value="OUTRO">Outro Equipamento</option>
                </select>
              </div>
              <div><label>Marca / Modelo *</label><input type="text" id="singleEqBrand" placeholder="Ex: SAMSUNG GALAXY A15 / XE310XBA" /></div>
              <div><label>Código (opcional — auto por marca)</label><input type="text" id="singleEqCode" placeholder="Auto (ex: SAM-001)" /></div>
              <div><label>Nº do Equipamento (por marca)</label><input type="number" id="singleEqNum" min="1" max="9999" placeholder="Auto por marca" /></div>
            </div>
            <div class="grid-4" style="margin-bottom:10px;">
              <div><label>Número de Série</label><input type="text" id="singleEqSerial" placeholder="Ex: 09X09QATC00694J" /></div>
              <div><label>Patrimônio</label><input type="text" id="singleEqPat" placeholder="Ex: PAT-00123" /></div>
              <div>
                <label>📊 Código de Barras EAN (do Modelo)</label>
                <div style="display:flex; gap:5px;">
                  <input type="text" id="singleEqEan" placeholder="Bipe ou digite o EAN-13" oninput="onEanInputAutoFill('single')" />
                  <button type="button" class="btn btn-purple btn-sm" onclick="startQrCamera('singleEan')" title="Ler Código de Barras EAN pela câmera">📷</button>
                </div>
              </div>
              <div><label>Departamento / Setor</label><input type="text" id="singleEqDept" value="SALA DE AULA" placeholder="Ex: SALA DE AULA / SECRETARIA" /></div>
            </div>
            <div id="singleEqImeiWrap" class="hidden" style="margin-bottom:10px; max-width:340px;">
              <label style="color:var(--primary);">📱 IMEI do Aparelho (Celular) *</label>
              <input type="text" id="singleEqImei" placeholder="Ex: 356789012345678" />
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <label style="display:inline-flex; align-items:center; gap:6px; margin:0; cursor:pointer;">
                <input type="checkbox" id="singleEqClassroomOnly" checked style="width:auto;" /> Disponível para uso em Sala de Aula
              </label>
              <button type="button" class="btn btn-primary" onclick="addSingleEquipment()">+ Incluir Equipamento</button>
            </div>
          </div>

          <h4 style="margin:0 0 8px 0; color:var(--primary);">⚡ Gerar Equipamentos em Lote (1-1000 — Numeração Independente por Marca)</h4>
          <div class="grid-4" style="margin-bottom:10px;">
            <div><label>Tipo / Categoria</label><select id="eqCategory"><option value="CHROMEBOOK">Chromebook</option><option value="NETBOOK">Netbook</option><option value="NOTEBOOK">Notebook</option><option value="TABLETE">Tablete</option><option value="CELULAR">Celular</option><option value="COMPUTADOR">Computador Fixo</option></select></div>
            <div><label>Marca / Modelo</label><input type="text" id="eqBrand" placeholder="Ex: CHROMEBOOK SAMSUNG XE310XBA" /></div>
            <div><label>Prefixo (auto pela marca se vazio)</label><input type="text" id="eqPrefix" placeholder="Ex: SAM / MUL / POS" /></div>
            <div>
              <label>📊 EAN do Modelo (opcional)</label>
              <div style="display:flex; gap:5px;">
                <input type="text" id="eqEan" placeholder="EAN comum do lote" oninput="onEanInputAutoFill('batch')" />
                <button type="button" class="btn btn-purple btn-sm" onclick="startQrCamera('batchEan')" title="Ler Código de Barras EAN pela câmera">📷</button>
              </div>
            </div>
          </div>
          <div class="grid-4" style="margin-bottom:12px;">
            <div><label>Nº Inicial (1-1000)</label><input type="number" id="eqStartNum" min="1" max="1000" value="1" /></div>
            <div><label>Nº Final (1-1000)</label><input type="number" id="eqEndNum" min="1" max="1000" value="20" /></div>
            <div><label>Prefixo Patrimônio / Série</label><div style="display:flex; gap:6px;"><input type="text" id="eqPatPrefix" placeholder="PAT-" /><input type="text" id="eqSerialPrefix" placeholder="SN-" /></div></div>
            <div style="display:flex; align-items:flex-end;"><button type="button" class="btn btn-success" style="width:100%;" onclick="batchCreateEquipments()">⚡ Gerar Lote</button></div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin:14px 0 8px; padding-top:12px; border-top:1px solid var(--border);">
            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
              <strong>Total: <span id="invTotalCount">0</span></strong>
              <span id="invSelectedCount" class="badge b-gray">0 selecionado(s)</span>
              <button type="button" id="btnBatchDeleteEquips" class="btn btn-danger btn-sm" disabled onclick="openBatchDeleteEquipsModal()">🗑️ Excluir Selecionados</button>
              <button type="button" id="btnToggleExpandEquips" class="btn btn-outline btn-sm" onclick="toggleExpandAllAdminEquips()">📋 Exibir Todos os Equipamentos</button>
            </div>
            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
              <select id="invAdminTypeFilter" onchange="renderInventoryAdmin()" style="width:auto; min-width:150px; padding:6px 10px; font-size:0.84rem;">
                <option value="ALL">Todos os Tipos</option>
              </select>
              <input type="text" id="invSearchInput" placeholder="Buscar código, série, IMEI..." oninput="renderInventoryAdmin()" style="width:230px; padding:6px 10px; font-size:0.84rem;" />
            </div>
          </div>
          <div id="invAdminTableWrap" class="table-wrap" style="max-height:400px;">
            <table>
              <thead>
                <tr>
                  <th style="width:36px;"><input type="checkbox" id="invSelectAllChk" style="width:auto;" onchange="toggleSelectAllAdminEquips(this.checked)" title="Selecionar todos os exibidos" /></th>
                  <th>Código</th>
                  <th>Nº</th>
                  <th>Tipo</th>
                  <th>Marca/Modelo</th>
                  <th>Depto</th>
                  <th>Sala?</th>
                  <th>Patrimônio / Série / IMEI / EAN</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody id="invAdminTbody"></tbody>
            </table>
          </div>
        </div>

        <div id="adminSubClasses" class="card hidden">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <h3 style="margin:0;">Turmas & Alunos (Importar CSV SED / Planilha Google)</h3>
            <button type="button" class="btn btn-outline btn-sm" onclick="downloadStudentsTemplateCSV()">⬇️ Modelo CSV</button>
          </div>
          <div class="import-box" style="margin-bottom:16px;">
            <div class="grid-2">
              <div>
                <label>Nome da Turma (para arquivo SED)</label><input type="text" id="csvDefaultClassName" placeholder="Ex: 1ª Série A" />
                <label style="margin-top:8px;">Período da Turma (para arquivo SED)</label>
                <select id="csvDefaultClassPeriod">
                  <option value="">Detectar automático / Padrão</option>
                  <option value="Manhã">Manhã</option>
                  <option value="Tarde">Tarde</option>
                  <option value="Noite">Noite</option>
                </select>
                <label style="margin-top:8px;">Arquivo .CSV SED</label><input type="file" accept=".csv,.txt" onchange="handleStudentsCsvUpload(event)" />
              </div>
              <div>
                <label>Link CSV Planilha Google</label>
                <div style="display:flex; gap:6px;"><input type="url" id="googleSheetStudentsUrl" /><button type="button" class="btn btn-accent btn-sm" onclick="importStudentsFromGoogleUrl()">Importar</button></div>
              </div>
            </div>
          </div>
          <div class="grid-2">
            <div>
              <div class="grid-2">
                <div><label>Nome Nova Turma *</label><input type="text" id="newClassName" placeholder="Ex: 1ª Série A" /></div>
                <div>
                  <label>Período *</label>
                  <select id="newClassPeriod">
                    <option value="Manhã">Manhã</option>
                    <option value="Tarde">Tarde</option>
                    <option value="Noite">Noite</option>
                  </select>
                </div>
              </div>
              <label style="margin-top:8px;">Colar Lista (Nome | RA | DG | UF)</label><textarea id="bulkStudentsText" rows="5"></textarea>
              <button type="button" class="btn btn-primary" style="margin-top:8px;" onclick="importClassStudents()">Salvar Turma</button>
            </div>
            <div><h4>Turmas Ativas e Professores Vinculados</h4><div id="adminClassesList"></div></div>
          </div>
        </div>

        <div id="adminSubSync" class="card hidden">
          <div style="padding:14px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:10px; margin-bottom:18px;">
            <h3 style="margin:0 0 6px 0; color:var(--primary);">🏫 Gestão de Unidades Escolares (Exclusivo Administrador)</h3>
            <p style="margin:0 0 10px 0; font-size:0.83rem; color:#475569;">Somente administradores logados podem incluir novas escolas ou excluir a unidade escolar selecionada.</p>
            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
              <select id="adminSchoolManageSelect" style="max-width:340px;"></select>
              <button type="button" class="btn btn-primary btn-sm" onclick="openNewSchoolModal()">+ Incluir Nova Escola</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="deleteSelectedSchool()">🗑️ Excluir Escola Selecionada</button>
            </div>
          </div>

          <h3>🗄️ Conexão Banco de Dados Relacional (Supabase PostgreSQL), Senha de Alteração & Backup</h3>
          <p style="font-size:0.84rem; color:var(--muted);">
            Configure a <strong>Project URL</strong> e a <strong>anon public key</strong> do seu projeto Supabase, além da <strong>Senha de Permissão para Alterações Críticas</strong>.
          </p>
          <div class="grid-2" style="margin-bottom:12px;">
            <div>
              <label>Supabase Project URL</label>
              <input type="url" id="sbUrlInput" placeholder="https://seu-projeto.supabase.co" />
            </div>
            <div>
              <label>Supabase Anon Public Key</label>
              <input type="text" id="sbKeyInput" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." />
            </div>
          </div>
          <div class="grid-2" style="margin-bottom:12px;">
            <div>
              <label>🔒 Senha de Permissão de Alteração</label>
              <input type="password" id="editLockPwdInput" placeholder="Defina uma senha para bloquear alterações críticas" />
            </div>
            <div style="display:flex; align-items:flex-end; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-dark btn-sm" onclick="saveEditLockPassword()">🔐 Salvar Senha de Alteração</button>
              <span id="editLockStatusBadge" class="badge b-green">Proteção Ativa</span>
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" onclick="saveSupabaseConfig()">💾 Salvar Chaves e Conectar</button>
            <button type="button" class="btn btn-accent" onclick="pushFullSchoolToSupabase()">⬆️ Enviar Dados Locais para o Supabase</button>
            <button type="button" class="btn btn-warning" onclick="openCleanupOldRecordsModal()">🧹 Limpar Registros (+12 meses) no Supabase</button>
            <button type="button" class="btn btn-success" onclick="exportBackupJSON()">⬇️ Backup Completo (.JSON)</button>
            <label class="btn btn-outline" style="margin:0; cursor:pointer;">⬆️ Restaurar JSON<input type="file" accept=".json" class="hidden" onchange="importBackupJSON(event)" /></label>
          </div>
        </div>
      </section>
    </div>

    <footer class="app-footer no-print">
      <div><strong>SIGE-Tech</strong> • <strong>Versão 20</strong> (<code>v20</code>) • Controle de Equipamentos</div>
      <div id="footerSchoolInfo">Supabase PostgreSQL • Sincronização em Tempo Real</div>
    </footer>
  </div>

  <script src="service-db.js?v=37"></script>
  <script src="service-auth.js?v=37"></script>
  <script src="service-classroom.js?v=37"></script>
  <script src="service-inventory.js?v=37"></script>
  <script src="service-media.js?v=37"></script>
  <script>
    /* ==================== PWA: REGISTRO DO SERVICE WORKER E INSTALAÇÃO ==================== */
    let deferredPwaPrompt = null;

    function isRunningStandalonePwa() {
      return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    }

    function isIosDevice() {
      return /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');
    }

    function updatePwaInstallButtons(show) {
      const loginWrap = document.getElementById('pwaLoginInstallWrap');
      const hdrBtn = document.getElementById('pwaHeaderInstallBtn');
      const shouldShow = Boolean(show && !isRunningStandalonePwa());
      if (loginWrap) loginWrap.classList.toggle('hidden', !shouldShow);
      if (hdrBtn) hdrBtn.classList.toggle('hidden', !shouldShow);
    }

    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault();
      deferredPwaPrompt = event;
      updatePwaInstallButtons(true);
    });

    window.addEventListener('appinstalled', () => {
      deferredPwaPrompt = null;
      updatePwaInstallButtons(false);
      if (typeof notify === 'function') {
        notify('Aplicativo SIGE-Tech instalado com sucesso!', 'success');
      }
    });

    async function triggerPwaInstall() {
      if (deferredPwaPrompt) {
        deferredPwaPrompt.prompt();
        const choice = await deferredPwaPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          updatePwaInstallButtons(false);
        }
        deferredPwaPrompt = null;
        return;
      }
      if (isIosDevice()) {
        const modal = document.getElementById('iosInstallModal');
        if (modal) modal.classList.remove('hidden');
        return;
      }
      if (typeof notify === 'function') {
        notify('Use o menu do navegador (⋮) → "Instalar aplicativo" ou "Adicionar à tela inicial".', 'info');
      }
    }

    if ('serviceWorker' in navigator && /^https?:$/i.test(window.location.protocol)) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
          .then(reg => {
            reg.addEventListener('updatefound', () => {
              const newWorker = reg.installing;
              if (!newWorker) return;
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  newWorker.postMessage({ type: 'SKIP_WAITING' });
                }
              });
            });
          })
          .catch(() => {});
      });
    }

    window.addEventListener('DOMContentLoaded', async () => {
      if (isIosDevice() && !isRunningStandalonePwa()) {
        updatePwaInstallButtons(true);
      }

      if (typeof loadState !== 'function') {
        const err = document.getElementById('loginError');
        if (err) {
          err.style.color = '#0f3d68';
          err.textContent = 'Modo pré-visualização: coloque os 5 arquivos service-*.js na mesma pasta (ou no GitHub Pages) para ativar o sistema completo.';
        }
        return;
      }
      loadState();
      renderSchoolSelector();
      restoreSavedSessionIfValid();
      setConnectionStatusUI(false, '● Modo Local');
      if (hasSupabase()) await syncFromSupabase(false);
    });
  </script>
</body>
</html>
