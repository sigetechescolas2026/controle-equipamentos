<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Definir Nova Senha - SIGE-Tech v53</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <div class="auth-overlay">
    <div class="auth-card">
      <div class="auth-brand">
        <img src="./icon-app.svg" alt="SIGE-Tech" class="auth-logo" />
        <div>
          <h1>Nova Senha</h1>
          <p>SIGE-Tech v53 • Redefinição Segura</p>
        </div>
      </div>

      <form id="form-nova-senha">
        <div class="form-group">
          <label for="nova-senha">Nova senha (mínimo 8 caracteres)</label>
          <input type="password" id="nova-senha" placeholder="Ex: Sige@2026" required minlength="8" />
        </div>
        <div class="form-group">
          <label for="confirmar-senha">Confirmar nova senha</label>
          <input type="password" id="confirmar-senha" placeholder="Repita a nova senha" required minlength="8" />
        </div>
        <button type="submit" id="btn-salvar" class="btn btn-primary btn-block">Salvar Nova Senha</button>
      </form>

      <div class="auth-footer-links">
        <a href="./index.html" class="btn-link">Voltar para o login</a>
      </div>

      <div id="mensagem" class="auth-feedback hidden" style="margin-top:14px;"></div>
    </div>
  </div>

  <script src="./service-db.js"></script>
  <script>
    loadState();
    const form = document.getElementById('form-nova-senha');
    const btn = document.getElementById('btn-salvar');
    const msg = document.getElementById('mensagem');

    function exibirMensagem(texto, isSuccess = false) {
      msg.textContent = texto;
      msg.classList.remove('hidden');
      msg.style.background = isSuccess ? '#ecfdf5' : '#fef2f2';
      msg.style.color = isSuccess ? '#065f46' : '#991b1b';
      msg.style.borderColor = isSuccess ? '#a7f3d0' : '#fecaca';
    }

    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const queryParams = new URLSearchParams(window.location.search);
    const urlError = hashParams.get('error_description') || queryParams.get('error_description');
    const accessToken = hashParams.get('access_token') || queryParams.get('access_token');

    if (urlError) {
      exibirMensagem('Link inválido ou expirado: ' + decodeURIComponent(urlError).replace(/\+/g, ' '), false);
      btn.disabled = true;
    } else if (!accessToken) {
      exibirMensagem('Token de recuperação não encontrado na URL. Solicite um novo e-mail na tela de login.', false);
      btn.disabled = true;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPwd = document.getElementById('nova-senha').value.trim();
      const confPwd = document.getElementById('confirmar-senha').value.trim();

      if (newPwd !== confPwd) {
        exibirMensagem('As senhas não coincidem.', false);
        return;
      }

      if (!appState?.supabase?.url || !appState?.supabase?.anonKey) {
        exibirMensagem('Supabase não configurado neste navegador.', false);
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Salvando...';

      try {
        const baseUrl = String(appState.supabase.url).replace(/\/+$/, '');
        const res = await fetch(`${baseUrl}/auth/v1/user`, {
          method: 'PUT',
          headers: {
            'apikey': appState.supabase.anonKey,
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ password: newPwd })
        });
        const updated = await res.json();
        if (!res.ok) throw new Error(updated?.msg || updated?.message || 'Falha ao atualizar no Supabase Auth');

        const recoveredEmail = String(updated?.email || updated?.user?.email || '').trim().toLowerCase();
        const hashed = await hashPasswordSha256(newPwd);

        await syncFromSupabase(false);
        const sa = appState.superAdmin || {};
        if (recoveredEmail && recoveredEmail === String(sa.email || '').toLowerCase()) {
          sa.passwordHash = hashed;
          sa.mustChangePassword = false;
          appState.superAdmin = sa;
          saveStateLocalOnly();
        } else if (recoveredEmail) {
          for (const s of (appState.schools || [])) {
            const u = (s.users || []).find(x => String(x.email || '').trim().toLowerCase() === recoveredEmail);
            if (u) {
              u.passwordHash = hashed;
              u.mustChangePassword = false;
              saveStateLocalOnly();
            }
          }
        }

        exibirMensagem('Senha alterada com sucesso! Redirecionando para o login...', true);
        setTimeout(() => { window.location.href = './index.html'; }, 2000);
      } catch (err) {
        exibirMensagem('Erro ao atualizar senha: ' + err.message, false);
        btn.disabled = false;
        btn.textContent = 'Salvar Nova Senha';
      }
    });
  </script>
</body>
</html>
