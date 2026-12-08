// service-db.js — SIGE-Tech v46
const DB_KEY = 'SIGE_TECH_V46_DATA';

const DEFAULT_DATA = {
  school: {
    name: 'E.E. Prof. Antônio Carlos — Sala do Futuro',
    periods: [
      { id: 'p-m1', shift: 'Manhã', name: '1ª Aula', start: '07:00', end: '07:45' },
      { id: 'p-m2', shift: 'Manhã', name: '2ª Aula', start: '07:45', end: '08:30' },
      { id: 'p-m3', shift: 'Manhã', name: '3ª Aula', start: '08:30', end: '09:15' },
      { id: 'p-m4', shift: 'Manhã', name: '4ª Aula', start: '09:35', end: '10:20' },
      { id: 'p-m5', shift: 'Manhã', name: '5ª Aula', start: '10:20', end: '11:05' },
      { id: 'p-m6', shift: 'Manhã', name: '6ª Aula', start: '11:05', end: '11:50' },
      { id: 'p-t1', shift: 'Tarde', name: '1ª Aula', start: '13:00', end: '13:45' },
      { id: 'p-t2', shift: 'Tarde', name: '2ª Aula', start: '13:45', end: '14:30' },
      { id: 'p-t3', shift: 'Tarde', name: '3ª Aula', start: '14:30', end: '15:15' },
      { id: 'p-t4', shift: 'Tarde', name: '4ª Aula', start: '15:35', end: '16:20' },
      { id: 'p-n1', shift: 'Noturno', name: '1ª Aula', start: '19:00', end: '19:45' },
      { id: 'p-n2', shift: 'Noturno', name: '2ª Aula', start: '19:45', end: '20:30' },
      { id: 'p-n3', shift: 'Noturno', name: '3ª Aula', start: '20:45', end: '21:30' },
      { id: 'p-n4', shift: 'Noturno', name: '4ª Aula', start: '21:30', end: '22:15' }
    ],
    subjects: [
      'Tecnologia & Inovação',
      'Matemática',
      'Língua Portuguesa',
      'Ciências da Natureza',
      'História / Geografia',
      'Língua Inglesa',
      'Polivalente / Eventual'
    ],
    classes: [
      { id: 'c1', name: '6º Ano A', shift: 'Manhã' },
      { id: 'c2', name: '7º Ano B', shift: 'Manhã' },
      { id: 'c3', name: '8º Ano A', shift: 'Tarde' },
      { id: 'c4', name: '9º Ano C', shift: 'Tarde' },
      { id: 'c5', name: '1ª Série EM - A', shift: 'Noturno' },
      { id: 'c6', name: '2ª Série EM - B', shift: 'Noturno' }
    ]
  },
  users: [
    {
      id: 'u-master',
      name: 'Coord. Marcos Silva (PROATI)',
      email: 'master@escola.sp.gov.br',
      password: '123456',
      role: 'Master',
      subject: 'Tecnologia & Inovação',
      blocked: false,
      vacationStart: '',
      vacationEnd: '',
      vacationReason: ''
    },
    {
      id: 'u-prof1',
      name: 'Profa. Ana Beatriz Lima',
      email: 'prof.ana@escola.sp.gov.br',
      password: '123456',
      role: 'Professor(a)',
      subject: 'Matemática',
      blocked: false,
      vacationStart: '',
      vacationEnd: '',
      vacationReason: ''
    },
    {
      id: 'u-prof2',
      name: 'Prof. Ricardo Mendes (Eventual)',
      email: 'eventual@escola.sp.gov.br',
      password: '123456',
      role: 'Professor(a) Eventual',
      subject: 'Polivalente / Eventual',
      blocked: false,
      vacationStart: '',
      vacationEnd: '',
      vacationReason: ''
    }
  ],
  equipments: [
    { id: 'eq-1', num: 1, type: 'Tablet', brand: 'Tablet Positivo T810', patrimony: 'PAT-1001', sn: 'POS810001', imei: '351900112233441', ean: '7896904610011', status: 'Disponível' },
    { id: 'eq-2', num: 2, type: 'Tablet', brand: 'Tablet Positivo T810', patrimony: 'PAT-1002', sn: 'POS810002', imei: '351900112233442', ean: '7896904610011', status: 'Disponível' },
    { id: 'eq-3', num: 3, type: 'Tablet', brand: 'Tablet Lenovo Tab M9', patrimony: 'PAT-1003', sn: 'LEN900301', imei: '358811009988771', ean: '0196804123456', status: 'Disponível' },
    { id: 'eq-4', num: 4, type: 'Tablet', brand: 'Tablet Lenovo Tab M9', patrimony: 'PAT-1004', sn: 'LEN900302', imei: '358811009988772', ean: '0196804123456', status: 'Disponível' },
    { id: 'eq-5', num: 5, type: 'Chromebook', brand: 'Chromebook Samsung XE310', patrimony: 'PAT-2001', sn: 'SAM310901', imei: '', ean: '8806092112233', status: 'Disponível' },
    { id: 'eq-6', num: 6, type: 'Chromebook', brand: 'Chromebook Samsung XE310', patrimony: 'PAT-2002', sn: 'SAM310902', imei: '', ean: '8806092112233', status: 'Disponível' }
  ],
  bookings: [],
  loans: [
    {
      id: 'ln-demo-1',
      equipmentId: 'eq-1',
      equipmentLabel: '#01 Tablet Positivo T810 (PAT-1001)',
      studentName: 'Lucas Oliveira - Nº 08',
      classNames: ['6º Ano A'],
      shift: 'Manhã',
      periodLabels: ['1ª Aula (07:00 - 07:45)', '2ª Aula (07:45 - 08:30)'],
      durationMinutes: 90,
      teacherId: 'u-prof1',
      teacherName: 'Profa. Ana Beatriz Lima',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      returnedAt: new Date(Date.now() - 86400000 + 5400000).toISOString(),
      status: 'Devolvido'
    }
  ],
  logs: [
    {
      id: 'lg-1',
      timestamp: new Date().toISOString(),
      user: 'Sistema',
      category: 'Inicialização',
      description: 'Base SIGE-Tech v46 inicializada com Grade Horária, Agendamentos, Garantia e Etiquetas.'
    }
  ]
};

function getDB() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) {
    localStorage.setItem(DB_KEY, JSON.stringify(DEFAULT_DATA));
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
  return JSON.parse(raw);
}

function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function addAuditLog(user, category, description) {
  const db = getDB();
  db.logs.unshift({
    id: 'lg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    timestamp: new Date().toISOString(),
    user: user || 'Sistema',
    category,
    description
  });
  saveDB(db);
}

function calcPeriodMinutes(startStr, endStr) {
  if (!startStr || !endStr) return 45;
  const [sh, sm] = startStr.split(':').map(Number);
  const [eh, em] = endStr.split(':').map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  return diff > 0 ? diff : 45;
}

function isUserOnVacation(user, refDateStr) {
  if (!user || !user.vacationStart || !user.vacationEnd) return false;
  const today = refDateStr || new Date().toISOString().slice(0, 10);
  return today >= user.vacationStart && today <= user.vacationEnd;
}
