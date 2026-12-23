const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const brl = v => v.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const demo = firebaseConfig.apiKey === 'COLE_AQUI';
const show = id => $$('.screen').forEach(e => e.hidden = e.id !== id);
const say = t => { $('#msg').textContent = t; setTimeout(() => $('#msg').textContent = '', 5000); };
let family = {members:[], names:{}}, items = [], me = '';

$$('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));
$$('[data-view]').forEach(b => b.onclick = () => {
  $$('[data-view]').forEach(x => x.classList.toggle('on', x === b));
  $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== b.dataset.view);
});

function el(tag, text) { const e = document.createElement(tag); e.textContent = text; return e; }

function render() {
  const d = new Date(), month = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  const list = items.filter(i => i.date.startsWith(month));
  const sum = f => list.filter(f).reduce((t, i) => t + i.value, 0);
  const income = sum(i => i.type === 'in'), out = sum(i => i.type === 'out');
  $('#hello').textContent = 'Olá, ' + (family.names[me] || '');
  $('#balance').textContent = brl(income - out);
  $('#in').textContent = brl(income); $('#out').textContent = brl(out);
  $('#split').replaceChildren(); $('#legend').replaceChildren();
  family.members.forEach((uid, n) => {
    const v = sum(i => i.type === 'out' && i.uid === uid), color = n ? 'var(--b)' : 'var(--a)';
    const bar = el('i', ''); bar.style.cssText = `width:${out ? v/out*100 : 0}%;background:${color}`;
    const tag = el('span', `● ${family.names[uid]}: ${brl(v)}`); tag.style.color = color;
    $('#split').append(bar); $('#legend').append(tag);
  });
  const rows = list.slice(0, 5).map(i => {
    const li = el('li', '');
    li.append(el('span', i.desc), el('b', (i.type === 'in' ? '+ ' : '− ') + brl(i.value)));
    return li;
  });
  $('#recent').replaceChildren(...(rows.length ? rows : [el('li', 'Nenhum lançamento neste mês.')]));
  $('#members').textContent = 'Participantes: ' + family.members.map(u => family.names[u]).join(' e ');
}

function startDemo() {
  const date = new Date().toLocaleDateString('sv');
  me = 'a'; family = {members:['a','b'], names:{a:'Ana', b:'Bruno'}};
  items = [['Salário','in',5200,'a'],['Aluguel','out',1400,'b'],['Mercado','out',820,'a'],['Energia','out',190,'b']]
    .map(([desc,type,value,uid]) => ({desc,type,value,uid,date}));
  $('#demo').hidden = false; $('#code').textContent = 'EXEMPLO'; render(); show('app');
}

async function startFirebase() {
  const url = 'https://www.gstatic.com/firebasejs/13.4.0/firebase-';
  const [A, Au, F] = await Promise.all(['app','auth','firestore'].map(m => import(url + m + '.js')));
  const app = A.initializeApp(firebaseConfig), auth = Au.getAuth(app), db = F.getFirestore(app);
  let registering = false, stops = [];

  async function setupFamily(user, name, code) {
    const ref = code ? F.doc(db, 'families', code) : F.doc(F.collection(db, 'families'));
    if (code) await F.updateDoc(ref, {members: F.arrayUnion(user.uid), [`names.${user.uid}`]: name});
    else await F.setDoc(ref, {members: [user.uid], names: {[user.uid]: name}});
    await F.setDoc(F.doc(db, 'users', user.uid), {name, familyId: ref.id});
  }

  auth.languageCode = 'pt-BR';
  const form = $('#loginForm'), field = form.elements.user;
  let confirmation, verifier;

  const resetPhone = () => { confirmation = null; $('#smsBox').hidden = true; $('#enter').textContent = isPhone() ? 'Receber código por SMS' : 'Entrar'; };
  const isPhone = () => /^\+?[\d\s()-]{8,}$/.test(field.value.trim());
  field.oninput = () => { $('#passBox').hidden = isPhone(); resetPhone(); };

  $$('.google').forEach(b => b.onclick = async () => {
    try { await Au.signInWithPopup(auth, new Au.GoogleAuthProvider()); }
    catch (e) { say('Não foi possível entrar com Google (' + e.code + ').'); }
  });

  form.onsubmit = async e => {
    e.preventDefault();
    try {
      if (!isPhone()) await Au.signInWithEmailAndPassword(auth, field.value.trim(), form.pass.value);
      else if (confirmation) await confirmation.confirm(form.sms.value.trim());
      else {
        const raw = field.value.trim(), digits = raw.replace(/\D/g, '');
        const phone = raw.startsWith('+') ? '+' + digits : '+55' + digits;
        verifier ||= new Au.RecaptchaVerifier(auth, 'recaptcha', {size: 'invisible'});
        confirmation = await Au.signInWithPhoneNumber(auth, phone, verifier);
        $('#smsBox').hidden = false; $('#enter').textContent = 'Confirmar código';
        say('Código enviado por SMS.');
      }
    } catch (err) {
      if (isPhone() && !confirmation) { verifier?.clear(); verifier = null; $('#recaptcha').replaceChildren(); }
      say('Não foi possível entrar. Confira os dados (' + err.code + ').');
    }
  };

  $('#profileForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    try {
      await setupFamily(auth.currentUser, f.elements.name.value.trim(), f.code.value.trim());
      await open(auth.currentUser);
    } catch { say('Não foi possível salvar. Confira o código da família.'); }
  };

  async function open(user) {
    stops.forEach(s => s()); stops = []; family = {members:[], names:{}}; items = [];
    if (!user) return show('home');
    me = user.uid;
    let profile = await F.getDoc(F.doc(db, 'users', me));
    if (!profile.exists()) {
      $('#profileForm').elements.name.value = user.displayName || '';
      return show('perfil');
    }
    const id = profile.data().familyId;
    $('#code').textContent = id;
    const fail = () => say('Não foi possível sincronizar. Confira as regras do Firestore.');
    stops = [
      F.onSnapshot(F.doc(db, 'families', id), s => { family = s.data(); render(); }, fail),
      F.onSnapshot(F.query(F.collection(db, 'families', id, 'transactions'), F.orderBy('date', 'desc')),
        s => { items = s.docs.map(d => d.data()); render(); }, fail)
    ];
    show('app');
  }

  Au.onAuthStateChanged(auth, u => { if (!registering) open(u).catch(() => say('Erro ao carregar seus dados.')); });

  $('#signupForm').onsubmit = async e => {
    e.preventDefault(); const f = e.target; let user; registering = true;
    try {
      user = (await Au.createUserWithEmailAndPassword(auth, f.email.value, f.pass.value)).user;
      await setupFamily(user, f.elements.name.value.trim(), f.code.value.trim());
      await open(user);
    } catch {
      if (user) await Au.deleteUser(user);
      say('Não foi possível criar a conta. Confira o e-mail e o código da família.');
    } finally { registering = false; }
  };
  $('#logout').onclick = () => { form.reset(); $('#passBox').hidden = false; resetPhone(); Au.signOut(auth); };
}

if (demo) {
  $('#loginForm').onsubmit = $('#signupForm').onsubmit = e => { e.preventDefault(); startDemo(); };
  $('#logout').onclick = () => show('home');
  $$('.google').forEach(b => b.onclick = startDemo);
} else startFirebase().catch(() => say('Falha ao conectar ao Firebase.'));
