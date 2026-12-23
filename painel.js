let month = new Date().toLocaleDateString('sv').slice(0, 7), who = '';
const today = () => new Date().toLocaleDateString('sv');
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const day = d => d.split('-').reverse().join('/');
const total = l => l.reduce((t, i) => t + (+i.value || 0), 0);
const TYPES = {entrada:'Entrada', conta:'Conta a pagar', gasto:'Gasto do dia a dia', parcela:'Cartão, dívida ou parcelamento', meta:'Dinheiro reservado / meta'};

function addMonths(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1 + n, Math.min(d, new Date(y, m + n, 0).getDate())).toLocaleDateString('sv');
}
const add = (kind, label) => `<p class="bar"><button data-new="${kind}">+ ${label}</button></p>`;
function list(title, rows) {
  const li = rows.map(i => {
    const late = i.kind === 'conta' && !i.done && i.date < today();
    const pay = ['conta','entrada'].includes(i.kind) ? `<button class="ghost" data-pay="${i.id}">${i.done ? 'Desfazer' : i.kind === 'conta' ? 'Pagar' : 'Receber'}</button>` : '';
    return `<li><span>${esc(i.desc)} ${i.parc || ''}<small class="${late ? 'late' : ''}">${day(i.date)} · ${esc(family.names[i.uid])}${i.card ? ' · ' + esc(i.card) : ''}${late ? ' · atrasada' : ''}</small></span><b>${brl(+i.value)}</b>
      <span class="bar">${pay}<button class="ghost" data-edit="${i.id}">Editar</button><button class="ghost" data-del="${i.id}">Excluir</button></span></li>`;
  }).join('');
  return `<h3>${title}</h3><ul>${li || '<li>Nada por aqui.</li>'}</ul>`;
}

function render() {
  const all = items.filter(i => !who || i.uid === who).sort((a, b) => a.date.localeCompare(b.date));
  const of = k => all.filter(i => i.kind === k), inMonth = l => l.filter(i => i.date.startsWith(month));
  const ent = of('entrada'), bills = of('conta'), spend = of('gasto'), goals = of('meta');
  const open = bills.filter(i => !i.done), paid = bills.filter(i => i.done);
  const late = open.filter(i => i.date < today()), next = open.filter(i => i.date >= today()).slice(0, 5);
  const coming = ent.filter(i => !i.done).slice(0, 5);
  const parc = open.filter(i => i.parc), early = paid.filter(i => i.paidAt < i.date);
  const available = total(ent.filter(i => i.done)) - total(paid) - total(spend) - total(goals);
  const card = (t, v) => `<div>${t}<b>${brl(v)}</b></div>`;
  const panel = (k, html) => $(`[data-panel="${k}"]`).innerHTML = html;

  $('#month').textContent = new Date(month + '-15').toLocaleDateString('pt-BR', {month:'long', year:'numeric'});
  $('#who').innerHTML = [['', 'Juntos'], ...family.members.map(u => [u, family.names[u]])]
    .map(([u, n]) => `<button class="${u === who ? '' : 'ghost'}" data-who="${u}">${esc(n)}</button>`).join('');

  panel('painel', `<h2>Painel financeiro da família</h2>
    <div class="balance">Saldo disponível<b>${brl(available)}</b></div>
    <div class="grid">${card('Entradas do mês', total(inMonth(ent)))}${card('Saídas do mês', total(inMonth(bills)) + total(inMonth(spend)))}
    ${card('Contas a pagar', total(open))}${card('Despesas extras do mês', total(inMonth(spend)))}${card('Dinheiro reservado', total(goals))}</div>
    <h3>Entradas do mês por pessoa</h3><div class="grid">${family.members.map(u => card(esc(family.names[u]), total(inMonth(items.filter(i => i.kind === 'entrada' && i.uid === u))))).join('')}</div>
    ${list('Contas atrasadas', late)}${list('Próximas contas', next)}${list('Próximos recebimentos', coming)}${list('Parcelas em andamento', parc.slice(0, 8))}${list('Pagas antecipadamente', early)}`);
  panel('lanc', `<h2>Lançamentos</h2>${add('entrada','Entrada')}${add('gasto','Gasto')}${list('Entradas', inMonth(ent))}${list('Gastos do dia a dia', inMonth(spend))}`);
  panel('contas', `<h2>Contas</h2>${add('conta','Conta')}${add('parcela','Cartão, dívida ou parcelas')}${list('A pagar', open)}${list('Pagamentos realizados', inMonth(paid))}`);

  const [y, m] = month.split('-').map(Number);
  const marks = new Set(inMonth(all).filter(i => i.kind !== 'meta').map(i => +i.date.slice(8)));
  let cal = '<span></span>'.repeat(new Date(y, m - 1, 1).getDay());
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) cal += `<span class="${marks.has(d) ? 'has' : ''}">${d}</span>`;
  panel('agenda', `<h2>Calendário financeiro</h2><div class="cal">${[...'DSTQQSS'].map(x => `<b>${x}</b>`).join('')}${cal}</div>${list('Movimentos do mês', inMonth(all).filter(i => i.kind !== 'meta'))}`);
  panel('metas', `<h2>Metas</h2>${add('meta','Meta')}${list('Valores guardados', goals)}<div class="grid">${goals.map(g => `<div>${esc(g.desc)}<b>${g.target ? Math.round(g.value / g.target * 100) + '%' : brl(+g.value)}</b><progress max="${+g.target || 1}" value="${+g.value}"></progress></div>`).join('')}</div>`);
  $('#members').textContent = 'Participantes: ' + family.members.map(u => family.names[u]).join(' e ');
  remind();
}

function edit(kind, item = {}) {
  const f = $('#itemForm'), field = (label, name, type, value, extra = '') =>
    `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  f.innerHTML = `<h2>${TYPES[kind]}</h2>${field('Descrição','desc','text',item.desc,'required')}
    ${field(kind === 'meta' ? 'Valor guardado' : kind === 'parcela' ? 'Valor de cada parcela' : 'Valor','value','number',item.value,'step="0.01" min="0" required')}
    ${field(kind === 'conta' ? 'Vencimento' : kind === 'parcela' ? '1º vencimento' : 'Data','date','date',item.date || today(),'required')}
    <label>Responsável<select name="uid">${family.members.map(u => `<option value="${u}" ${u === (item.uid || me) ? 'selected' : ''}>${esc(family.names[u])}</option>`).join('')}</select></label>
    ${kind === 'meta' ? field('Objetivo (R$)','target','number',item.target,'step="0.01" min="0"') : ''}
    ${kind === 'parcela' ? field('Cartão ou credor','card','text','') + field('Número de parcelas','n','number',2,'min="1" max="72" required') : ''}
    <button>Salvar</button><button type="button" class="ghost" onclick="dlg.close()">Cancelar</button>`;
  f.onsubmit = e => {
    e.preventDefault();
    const {n, ...d} = Object.fromEntries(new FormData(f));
    d.value = +d.value; if (d.target) d.target = +d.target;
    if (kind === 'parcela') for (let p = 0; p < +n; p++)
      store.save(null, {...d, kind:'conta', done:false, date: addMonths(d.date, p), parc: `${p + 1}/${n}`});
    else store.save(item.id, item.id ? d : {...d, kind, done:false});
    dlg.close();
  };
  dlg.showModal();
}

$('#app').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset, find = id => items.find(i => i.id === id);
  if (d.month) { month = addMonths(month + '-01', +d.month).slice(0, 7); render(); }
  if (d.who !== undefined) { who = d.who; render(); }
  if (d.new) edit(d.new);
  if (d.edit) edit(find(d.edit).kind, find(d.edit));
  if (d.del && confirm('Excluir este lançamento?')) store.del(d.del);
  if (d.pay) { const done = !find(d.pay).done; store.save(d.pay, {done, paidAt: done ? today() : ''}); }
});

async function remind() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const limit = new Date(Date.now() + 3 * 864e5).toLocaleDateString('sv');
  const due = items.filter(i => i.kind === 'conta' && !i.done && i.date <= limit);
  if (!due.length || sessionStorage.getItem('avisado')) return;
  sessionStorage.setItem('avisado', '1');
  const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready;
  reg.showNotification('Contas a vencer ou atrasadas', {body: due.slice(0, 4).map(i => `${i.desc}: ${day(i.date)}`).join('\n')});
}
$('#notify').onclick = async () => {
  if (!('Notification' in window)) return say('Este navegador não permite notificações.');
  const p = await Notification.requestPermission();
  say(p === 'granted' ? 'Notificações ativadas.' : 'Notificações bloqueadas.'); if (p === 'granted') remind();
};
