function buildQrUrl(raOnly) {
    const clean = cleanRaOnly(raOnly) || '000000000-0';
    if (typeof window.generateOfflineQrDataUrl === 'function') {
      return window.generateOfflineQrDataUrl(clean, 240);
    }
    try {
      if (typeof window.QRCode === 'function') {
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
        document.body.appendChild(box);
        new window.QRCode(box, {
          text: clean,
          width: 240,
          height: 240,
          colorDark: '#000000',
          colorLight: '#ffffff',
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
        });
        const canvas = box.querySelector('canvas');
        const img = box.querySelector('img');
        const url = canvas ? canvas.toDataURL('image/png') : (img?.src || '');
        box.remove();
        if (url && url.startsWith('data:')) return url;
      }
    } catch (e) {}
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#fff"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-size="18" fill="#000">${clean}</text></svg>`
    );
  }