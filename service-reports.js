// service-reports.js — Relatórios Pedagógicos & Infográfico Gerencial (SIGE-Tech v46)

function renderReportsAndInfographic() {
  const db = getDB();
  const startFilter = document.getElementById('rep-date-start').value;
  const endFilter = document.getElementById('rep-date-end').value;

  const filteredLoans = db.loans.filter(ln => {
    const d = ln.createdAt.slice(0, 10);
    if (startFilter && d < startFilter) return false;
    if (endFilter && d > endFilter) return false;
    return true;
  });

  // 1. Tempo total acumulado em minutos
  const totalMinutes = filteredLoans.reduce((acc, ln) => acc + (ln.durationMinutes || 45), 0);
  const totalHoursText = `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}min`;

  // 2. Ranking de professores por tempo de uso com alunos
  const teacherStats = {};
  filteredLoans.forEach(ln => {
    if (!teacherStats[ln.teacherName]) {
      teacherStats[ln.teacherName] = { minutes: 0, sessions: 0 };
    }
    teacherStats[ln.teacherName].minutes += (ln.durationMinutes || 45);
    teacherStats[ln.teacherName].sessions += 1;
  });
  const sortedTeachers = Object.entries(teacherStats).sort((a, b) => b[1].minutes - a[1].minutes);
  const topTeacher = sortedTeachers[0];

  // 3. Equipamentos mais utilizados na semana atual e no mês
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString();
  const monthPrefix = now.toISOString().slice(0, 7);

  const machineStats = {};
  db.equipments.forEach(eq => {
    machineStats[eq.id] = { label: `#${String(eq.num).padStart(2, '0')} ${eq.brand}`, weekMin: 0, monthMin: 0 };
  });

  db.loans.forEach(ln => {
    if (!machineStats[ln.equipmentId]) return;
    const min = ln.durationMinutes || 45;
    if (ln.createdAt >= weekAgo) machineStats[ln.equipmentId].weekMin += min;
    if (ln.createdAt.startsWith(monthPrefix)) machineStats[ln.equipmentId].monthMin += min;
  });

  const sortedMachines = Object.values(machineStats).sort((a, b) => b.monthMin - a.monthMin);
  const topMachine = sortedMachines[0];
  const usedMachinesCount = sortedMachines.filter(m => m.monthMin > 0).length;
  const fleetOccupancy = db.equipments.length ? Math.round((usedMachinesCount / db.equipments.length) * 100) : 0;

  // Render KPI Cards
  document.getElementById('rep-kpi-cards').innerHTML = `
    <div class="p-4 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 text-white shadow">
      <div class="text-[11px] uppercase font-bold opacity-80">Tempo Total de Uso Pedagógico</div>
      <div class="text-2xl font-extrabold mt-1">${totalHoursText}</div>
      <div class="text-xs opacity-90 mt-1">${filteredLoans.length} atendimentos a alunos</div>
    </div>
    <div class="p-4 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 text-white shadow">
      <div class="text-[11px] uppercase font-bold opacity-80">Professor(a) Líder de Uso</div>
      <div class="text-base font-extrabold mt-1 truncate">${topTeacher ? topTeacher[0] : 'Sem registros'}</div>
      <div class="text-xs opacity-90 mt-1">${topTeacher ? `${Math.floor(topTeacher[1].minutes / 60)}h ${topTeacher[1].minutes % 60}min (${topTeacher[1].sessions} usos)` : '-'}</div>
    </div>
    <div class="p-4 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow">
      <div class="text-[11px] uppercase font-bold opacity-80">Equipamento Mais Usado (Mês)</div>
      <div class="text-base font-extrabold mt-1 truncate">${topMachine && topMachine.monthMin > 0 ? topMachine.label : 'Sem registros'}</div>
      <div class="text-xs opacity-90 mt-1">${topMachine ? `Semana: ${topMachine.weekMin} min • Mês: ${topMachine.monthMin} min` : '-'}</div>
    </div>
    <div class="p-4 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 text-white shadow">
      <div class="text-[11px] uppercase font-bold opacity-80">Índice de Ocupação da Frota</div>
      <div class="text-2xl font-extrabold mt-1">${fleetOccupancy}%</div>
      <div class="text-xs opacity-90 mt-1">${usedMachinesCount} de ${db.equipments.length} máquinas ativas</div>
    </div>
  `;

  // Render Gráfico Top Professores
  const maxTeacherMin = sortedTeachers.length ? sortedTeachers[0][1].minutes : 1;
  document.getElementById('rep-chart-teachers').innerHTML = sortedTeachers.length
    ? sortedTeachers.slice(0, 5).map(([name, st]) => {
        const pct = Math.max(8, Math.round((st.minutes / maxTeacherMin) * 100));
        return `
          <div>
            <div class="flex justify-between text-xs font-semibold mb-1">
              <span>${name}</span>
              <span class="text-blue-700">${Math.floor(st.minutes / 60)}h ${st.minutes % 60}min (${st.sessions} alunos)</span>
            </div>
            <div class="w-full bg-slate-200 rounded-full h-2.5">
              <div class="bg-blue-600 h-2.5 rounded-full" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      }).join('')
    : '<p class="text-xs text-slate-400">Nenhum dado no período filtrado.</p>';

  // Render Gráfico Máquinas (Semana vs Mês)
  const maxMachMin = sortedMachines.length && sortedMachines[0].monthMin > 0 ? sortedMachines[0].monthMin : 1;
  document.getElementById('rep-chart-machines').innerHTML = sortedMachines.slice(0, 6).map(m => {
    const pctMonth = Math.max(5, Math.round((m.monthMin / maxMachMin) * 100));
    const pctWeek = Math.max(3, Math.round((m.weekMin / maxMachMin) * 100));
    return `
      <div>
        <div class="flex justify-between text-xs font-semibold mb-1">
          <span>${m.label}</span>
          <span class="text-slate-600">Sem: <strong>${m.weekMin}m</strong> | Mês: <strong>${m.monthMin}m</strong></span>
        </div>
        <div class="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden flex">
          <div class="bg-amber-500 h-2.5" title="Semana" style="width: ${pctWeek}%"></div>
          <div class="bg-emerald-600 h-2.5" title="Restante do Mês" style="width: ${Math.max(0, pctMonth - pctWeek)}%"></div>
        </div>
      </div>
    `;
  }).join('');

  // Render Tabela Detalhada
  const tbody = document.getElementById('rep-history-tbody');
  tbody.innerHTML = filteredLoans.map(ln => `
    <tr>
      <td class="p-2.5">${ln.createdAt.slice(0, 10)} <span class="text-slate-500">(${ln.periodLabels.join(', ')})</span></td>
      <td class="p-2.5 font-semibold">${ln.equipmentLabel}</td>
      <td class="p-2.5">${ln.studentName}</td>
      <td class="p-2.5">${ln.classNames.join(', ')}</td>
      <td class="p-2.5">${ln.teacherName}</td>
      <td class="p-2.5 font-bold text-blue-700">${ln.durationMinutes || 45} min</td>
      <td class="p-2.5"><span class="px-2 py-0.5 rounded text-[11px] font-semibold ${ln.status === 'Devolvido' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${ln.status}</span></td>
    </tr>
  `).join('');
}
