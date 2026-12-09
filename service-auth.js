async function handleLoginSubmit(event) {
  if (event) event.preventDefault();
  showAuthFeedback('');

  try {
    const mode = document.getElementById('loginSchoolSelect')?.value || 'super_admin';
    const emailOrUser = (document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
    const pwd = (document.getElementById('loginPassword')?.value || '').trim();

    if (!emailOrUser || !pwd) {
      showAuthFeedback('Informe seu usuário/e-mail e sua senha.');
      return;
    }

    if (typeof sha256Hex !== 'function') {
      showAuthFeedback('Erro interno: service-db.js não carregado. Atualize a página com Ctrl+Shift+R.');
      return;
    }

    const pwdHash = await sha256Hex(pwd);

    // 1. Login do Super Admin
    if (mode === 'super_admin') {
      if (!appState.superAdmin) {
        appState.superAdmin = {
          email: 'admin@sige-tech.educacao.local',
          passwordHash: '',
          mustChangePassword: true,
          recoveryKey: 'SIGE-2026-ADMIN-9981'
        };
      }

      const sa = appState.superAdmin;
      const validUser = emailOrUser === 'admin' || emailOrUser === String(sa.email || '').toLowerCase();
      const defaultAdminHash = await sha256Hex('admin123');
      const storedHash = sa.passwordHash || defaultAdminHash;

      if (!validUser || pwdHash !== storedHash) {
        showAuthFeedback('Credenciais do Administrador Geral inválidas. Use usuário "admin" e senha "admin123" (ou sua senha forte cadastrada).');
        return;
      }

      if (pwd === 'admin123' || sa.mustChangePassword) {
        pendingFirstAccessContext = { type: 'super_admin' };
        clearAllAuthInputs();
        openModal('firstAccessModal');
        return;
      }

      appState.currentUser = {
        id: 'super_admin',
        name: 'Administrador Geral do Sistema',
        email: sa.email || 'admin@sige-tech.educacao.local',
        role: 'super_admin',
        schoolId: null
      };

      if (!appState.activeSchoolId && Array.isArray(appState.schools) && appState.schools.length > 0) {
        appState.activeSchoolId = appState.schools[0].id;
      }

      persistSession();
      clearAllAuthInputs();
      enterAuthenticatedApp();
      if (typeof appendAuditLog === 'function') {
        appendAuditLog('LOGIN_SUPER_ADMIN', '-', appState.currentUser.name, 'Central', 'Acesso ao painel central');
      }
      return;
    }

    // 2. Login de Usuário da Unidade Escolar
    const school = (appState.schools || []).find(s => s.id === mode);
    if (!school) {
      showAuthFeedback('Unidade Escolar não encontrada.');
      return;
    }

    const user = (school.users || []).find(u => String(u.email || '').toLowerCase() === emailOrUser);
    if (!user) {
      showAuthFeedback('E-mail não cadastrado nesta Unidade Escolar.');
      return;
    }

    if (user.blocked) {
      showAuthFeedback('Seu acesso está bloqueado pelo Administrador da Escola. Procure a direção ou o PROATI.');
      return;
    }

    if (isUserOnScheduledVacation(user)) {
      showAuthFeedback(`Acesso suspenso temporariamente por férias programadas (${user.vacationStart} até ${user.vacationEnd}).`);
      return;
    }

    const fallbackHash = await sha256Hex('Sige@2026');
    const userHash = user.passwordHash || fallbackHash;
    if (pwdHash !== userHash) {
      showAuthFeedback('Senha incorreta. Verifique e tente novamente.');
      return;
    }

    if (user.mustChangePassword) {
      pendingFirstAccessContext = { type: 'school_user', schoolId: school.id, userId: user.id };
      clearAllAuthInputs();
      openModal('firstAccessModal');
      return;
    }

    appState.activeSchoolId = school.id;
    appState.currentUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      subject: user.subject || '',
      allowedClassIds: Array.isArray(user.allowedClassIds) ? user.allowedClassIds : [],
      schoolId: school.id
    };

    persistSession();
    clearAllAuthInputs();
    enterAuthenticatedApp();
    if (typeof appendAuditLog === 'function') {
      appendAuditLog('LOGIN_ESCOLA', '-', user.name, school.name, `Perfil: ${getRoleDisplayName(user.role)}`);
    }
  } catch (err) {
    console.error('Erro no login:', err);
    showAuthFeedback(`Falha ao processar login: ${err?.message || err}`);
  }
}
