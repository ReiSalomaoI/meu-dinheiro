import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_CHAVE);
const $ = id => document.getElementById(id);
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const curto = v => Math.abs(v) >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(v);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const diasNo = (a, m) => new Date(a, m + 1, 0).getDate();
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const FORMAS = { pix: 'Pix', debito: 'Débito', credito: 'Crédito', dinheiro: 'Dinheiro', boleto: 'Boleto', vale_refeicao: 'Vale-refeição', vale_alimentacao: 'Vale-alimentação', outro: 'Outro' };
const ORIGEM = { whatsapp_texto: 'WhatsApp, texto', whatsapp_audio: 'WhatsApp, áudio', whatsapp_foto: 'WhatsApp, foto da nota', fatura: 'Fatura importada', painel: 'Pelo painel' };

const hoje = new Date();
let ano = hoje.getFullYear(), mes = hoje.getMonth();
let cats = [], doMes = [], doAnt = [], futuros = [], novoId = null, verTodos = false;

// ---------- login ----------
sb.auth.onAuthStateChange((_e, sessao) => {
  $('tela-login').hidden = !!sessao; $('tela-app').hidden = !sessao;
  if (sessao) { if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname); iniciar(); }
});
$('form-login').onsubmit = async e => {
  e.preventDefault(); $('l-msg').textContent = 'Enviando...';
  const { error } = await sb.auth.signInWithOtp({ email: $('l-email').value.trim(),
    options: { emailRedirectTo: location.origin + location.pathname } });
  $('l-msg').textContent = !error ? 'Pronto. Abra o link que chegou no seu e-mail, neste mesmo aparelho.'
    : /saving new user|Cadastro fechado/i.test(error.message) ? 'Este painel já tem dono. Use o e-mail que foi cadastrado.'
    : 'Não deu certo: ' + error.message;
};
$('sair').onclick = () => sb.auth.signOut();

// ---------- dados ----------
let iniciado = false;
function iniciar() {
  if (iniciado) return; iniciado = true; carregar();
  if (['#memoria', '#ponto'].includes(location.hash)) mostrarVista(location.hash.slice(1));
  sb.channel('lancamentos').on('postgres_changes', { event: '*', schema: 'public', table: 'lancamentos' },
    p => { if (p.eventType === 'INSERT') novoId = p.new.id; carregar(); })
    .subscribe(s => $('vivo').style.opacity = s === 'SUBSCRIBED' ? 1 : 0.4);
}
async function carregar() {
  const ini = ymd(new Date(ano, mes, 1)), fim = ymd(new Date(ano, mes + 1, 0));
  const [l, c, f] = await Promise.all([
    sb.from('lancamentos').select('*').gte('data', ymd(new Date(ano, mes - 1, 1))).lte('data', fim)
      .order('data', { ascending: false }).order('criado_em', { ascending: false }),
    sb.from('categorias').select('*').order('ordem'),
    sb.from('lancamentos').select('data,valor').eq('tipo', 'despesa').eq('forma', 'credito')
      .gt('data', fim).lte('data', ymd(new Date(ano, mes + 7, 0))),
  ]);
  const erro = l.error || c.error || f.error;
  if (erro) { $('gasto').textContent = 'Erro ao carregar'; console.error(erro); return; }
  cats = c.data; futuros = f.data;
  doMes = l.data.filter(x => x.data >= ini); doAnt = l.data.filter(x => x.data < ini);
  desenhar();
}
function desenhar() { if ($('vista-dinheiro').hidden) return; topo(); linha(); categorias(); lista(); cartao(); }

$('mes-ant').onclick = () => { if (--mes < 0) { mes = 11; ano--; } carregar(); };
$('mes-prox').onclick = () => { if (++mes > 11) { mes = 0; ano++; } carregar(); };
const ehMesAtual = () => ano === hoje.getFullYear() && mes === hoje.getMonth();
const ehFuturo = () => ano > hoje.getFullYear() || (ano === hoje.getFullYear() && mes > hoje.getMonth());
const soma = (arr, tipo) => arr.filter(x => x.tipo === tipo).reduce((t, x) => t + +x.valor, 0);

// ---------- topo ----------
function topo() {
  $('mes-nome').textContent = MESES[mes][0].toUpperCase() + MESES[mes].slice(1) + ' de ' + ano;
  const g = soma(doMes, 'despesa'), entrou = soma(doMes, 'receita');
  const orc = cats.reduce((t, c) => t + (+c.meta || 0), 0), pct = orc ? g / orc : 0;
  $('gasto').textContent = brl(g);
  $('barra-orc').style.width = Math.min(pct, 1) * 100 + '%';
  $('barra-orc').style.background = pct > 1 ? 'var(--critical)' : '';
  $('orc-txt').textContent = orc ? 'Meta do mês: ' + brl(orc) : 'Sem metas ainda: defina nas categorias';
  $('orc-pct').textContent = orc ? Math.round(pct * 100) + '% usado' : '';
  $('entrou').textContent = curto(entrou);
  $('sobra').textContent = curto(entrou - g);
  $('sobra').className = entrou - g >= 0 ? 'positivo' : '';
  $('sobra').style.color = entrou - g < 0 ? 'var(--critical)' : '';
  const resta = diasNo(ano, mes) - hoje.getDate() + 1;
  $('pordia').textContent = ehMesAtual() && orc ? curto(Math.max(orc - g, 0) / resta) : '–';
}

// ---------- gráfico do mês ----------
function passoBonito(v) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1))));
  return [1, 1.5, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= v);
}
function acumuladoPorDia(lista, dias, ate) {
  const d = Array(dias).fill(0); lista.filter(x => x.tipo === 'despesa').forEach(x => d[+x.data.slice(8) - 1] += +x.valor);
  let t = 0; return d.slice(0, ate).map(v => (t += v));
}
function linha() {
  const caixa = $('graf-dia'), svg = caixa.querySelector('svg'), dica = caixa.querySelector('.dica');
  const diasA = diasNo(ano, mes), diasP = diasNo(ano, mes - 1), DIAS = Math.max(diasA, diasP);
  const ate = ehFuturo() ? 0 : ehMesAtual() ? hoje.getDate() : diasA;
  const atual = acumuladoPorDia(doMes, diasA, ate), ant = acumuladoPorDia(doAnt, diasP, diasP);
  const nomeA = MESES[mes], nomeP = MESES[(mes + 11) % 12];
  $('graf-sub').textContent = `${nomeA[0].toUpperCase() + nomeA.slice(1)} comparado com ${nomeP}`;
  const orc = cats.reduce((t, c) => t + (+c.meta || 0), 0);
  const W = caixa.clientWidth, H = 210, m = { l: 48, r: 76, t: 10, b: 24 };
  const passo = passoBonito(Math.max(ant.at(-1) || 0, atual.at(-1) || 0, orc, 100) / 4), topoY = passo * 4;
  const x = d => m.l + (d - 1) / (DIAS - 1) * (W - m.l - m.r);
  const y = v => m.t + (1 - v / topoY) * (H - m.t - m.b);
  const caminho = arr => arr.map((v, i) => (i ? 'L' : 'M') + x(i + 1).toFixed(1) + ',' + y(v).toFixed(1)).join('');
  let h = '';
  for (let v = 0; v <= topoY; v += passo) {
    h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? 'var(--grid)' : 'var(--axis)'}"/>`;
    h += `<text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink-2)">${curto(v)}</text>`;
  }
  [1, 8, 15, 22, 29].forEach(d => h += `<text x="${x(d)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--ink-2)">dia ${d}</text>`);
  if (orc) {
    h += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(orc)}" y2="${y(orc)}" stroke="var(--ink-2)" stroke-dasharray="4 4"/>`;
    h += `<text x="${W - m.r + 6}" y="${y(orc) + 4}" font-size="11" fill="var(--ink-2)">Meta</text>`;
  }
  h += `<path d="${caminho(ant)}" fill="none" stroke="var(--ref)" stroke-width="2" stroke-linejoin="round"/>`;
  h += `<text x="${W - m.r + 6}" y="${y(ant.at(-1)) + 16}" font-size="11" fill="var(--ink-2)">${nomeP}</text>`;
  if (ate) {
    h += `<path d="${caminho(atual)}L${x(ate)},${y(0)}L${x(1)},${y(0)}Z" fill="var(--series-1-soft)"/>`;
    h += `<path d="${caminho(atual)}" fill="none" stroke="var(--series-1)" stroke-width="2" stroke-linejoin="round"/>`;
    h += `<circle cx="${x(ate)}" cy="${y(atual.at(-1))}" r="4.5" fill="var(--series-1)" stroke="var(--surface)" stroke-width="2"/>`;
    h += `<text x="${Math.min(x(ate) + 8, W - m.r - 50)}" y="${y(atual.at(-1)) - 8}" font-size="11" font-weight="600" fill="var(--ink)">${nomeA}</text>`;
  }
  h += `<g id="mira" visibility="hidden"><line y1="${m.t}" y2="${H - m.b}" stroke="var(--axis)"/>
        <circle r="4.5" fill="var(--ref)" stroke="var(--surface)" stroke-width="2"/><circle r="4.5" fill="var(--series-1)" stroke="var(--surface)" stroke-width="2"/></g>`;
  h += `<rect x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent" id="alvo"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = h;

  const mira = svg.querySelector('#mira'), [ln, cP, cA] = mira.children;
  const mover = ev => {
    const r = svg.getBoundingClientRect();
    const d = Math.max(1, Math.min(DIAS, Math.round((ev.clientX - r.left - m.l) / (W - m.l - m.r) * (DIAS - 1) + 1)));
    const X = x(d), temA = d <= ate, temP = d <= diasP; mira.setAttribute('visibility', 'visible');
    ln.setAttribute('x1', X); ln.setAttribute('x2', X);
    cP.setAttribute('visibility', temP ? 'visible' : 'hidden'); if (temP) { cP.setAttribute('cx', X); cP.setAttribute('cy', y(ant[d - 1])); }
    cA.setAttribute('visibility', temA ? 'visible' : 'hidden'); if (temA) { cA.setAttribute('cx', X); cA.setAttribute('cy', y(atual[d - 1])); }
    dica.innerHTML = `<strong>Dia ${d}</strong>` +
      (temA ? `<div class="linha"><span class="marca" style="background:var(--series-1)"></span>${nomeA}: ${brl(atual[d - 1])}</div>` : '') +
      (temP ? `<div class="linha"><span class="marca" style="background:var(--ref)"></span>${nomeP}: ${brl(ant[d - 1])}</div>` : '');
    dica.style.opacity = 1;
    const dw = dica.offsetWidth; dica.style.left = Math.min(Math.max(X - dw / 2, 0), W - dw) + 'px'; dica.style.top = '-6px';
  };
  const alvo = svg.querySelector('#alvo');
  alvo.addEventListener('pointermove', mover); alvo.addEventListener('pointerdown', mover);
  alvo.addEventListener('pointerleave', () => { mira.setAttribute('visibility', 'hidden'); dica.style.opacity = 0; });

  $('tabela-dia').innerHTML = `<div class="rolagem"><table class="dados"><tr><th>Dia</th><th>${nomeA}</th><th>${nomeP}</th></tr>` +
    Array.from({ length: DIAS }, (_, i) => `<tr><td>${i + 1}</td><td>${i < ate ? brl(atual[i]) : '–'}</td><td>${i < diasP ? brl(ant[i]) : '–'}</td></tr>`).join('') + '</table></div>';
}
$('ver-tabela').onclick = e => {
  const t = $('tabela-dia'); t.hidden = !t.hidden;
  e.target.textContent = t.hidden ? 'Ver como tabela' : 'Esconder tabela';
};

// ---------- metas por categoria ----------
const ICONE_ALERTA = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/></svg>';
const ICONE_OK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12l5 5 9-10"/></svg>';
function categorias() {
  const gasto = {}; doMes.filter(x => x.tipo === 'despesa').forEach(x => gasto[x.categoria_id] = (gasto[x.categoria_id] || 0) + +x.valor);
  const maior = Math.max(1, ...Object.values(gasto));
  const linhas = cats.map(c => ({ id: c.id, nome: c.nome, meta: c.meta === null ? null : +c.meta, g: gasto[c.id] || 0 }));
  if (gasto[null] || gasto.null) linhas.push({ id: '', nome: 'Sem categoria', meta: null, g: gasto[null] || gasto.null });
  linhas.sort((a, b) => (b.meta ? b.g / b.meta : -1) - (a.meta ? a.g / a.meta : -1) || b.g - a.g);
  $('categorias').innerHTML = linhas.map(({ id, nome, meta, g }) => {
    if (!meta) return `<div class="categoria" data-id="${id}" data-nome="${esc(nome)}" style="cursor:pointer">
      <div class="topo"><span>${esc(nome)}</span><span class="num">${brl(g)} · sem meta</span></div>
      <div class="trilho"><b style="width:${g / maior * 100}%;opacity:.5"></b></div></div>`;
    const p = g / meta;
    const cor = p > 1.005 ? 'var(--critical)' : p >= 0.85 ? 'var(--warning)' : 'var(--series-1)';
    const estado = Math.abs(p - 1) < 0.005 ? `<div class="estado" style="color:var(--ink-2)"><span style="color:var(--warning)">${ICONE_ALERTA}</span>Chegou na meta</div>`
      : p > 1 ? `<div class="estado" style="color:var(--critical)">${ICONE_ALERTA}Passou ${brl(g - meta)} da meta</div>`
      : p >= 0.85 ? `<div class="estado" style="color:var(--ink-2)"><span style="color:var(--warning)">${ICONE_ALERTA}</span>Perto do limite: faltam ${brl(meta - g)}</div>`
      : p < 0.4 ? `<div class="estado" style="color:var(--ink-2)"><span style="color:var(--good)">${ICONE_OK}</span>Tranquilo</div>` : '';
    return `<div class="categoria" data-id="${id}" data-nome="${esc(nome)}" style="cursor:pointer">
      <div class="topo"><span>${esc(nome)}</span><span class="num">${brl(g)} de ${curto(meta)} · ${Math.round(p * 100)}%</span></div>
      <div class="trilho"><b style="width:${Math.min(p, 1) * 100}%;background:${cor}"></b></div>${estado}</div>`;
  }).join('');
}
$('categorias').onclick = async e => {
  const el = e.target.closest('.categoria'); if (!el || !el.dataset.id) return;
  const r = prompt(`Meta mensal para ${el.dataset.nome}, em reais. Deixe vazio para tirar a meta.`);
  if (r === null) return;
  const meta = r.trim() ? parseValor(r) : null;
  if (r.trim() && !(meta >= 0)) return alert('Valor inválido.');
  const { error } = await sb.from('categorias').update({ meta }).eq('id', el.dataset.id);
  if (error) alert('Não deu certo: ' + error.message); else carregar();
};

// ---------- lista ----------
function lista() {
  const itens = verTodos ? doMes : doMes.slice(0, 10);
  const nomeCat = id => cats.find(c => c.id === id)?.nome || 'Sem categoria';
  $('ver-todos').hidden = doMes.length <= 10;
  $('ver-todos').textContent = verTodos ? 'Ver menos' : `Ver todos (${doMes.length})`;
  $('lista').innerHTML = !itens.length ? '<li class="sub">Nenhum lançamento neste mês. Toque no + para lançar.</li>' : itens.map(l => {
    const receita = l.tipo === 'receita', dia = +l.data.slice(8), ehHoje = l.data === ymd(hoje);
    const desc = esc(l.descricao) + (l.parcelas > 1 ? ` (${l.parcela}/${l.parcelas})` : '');
    const det = receita ? 'Entrada' : `${esc(nomeCat(l.categoria_id))} · ${FORMAS[l.forma]}`;
    return `<li class="${l.id === novoId ? 'novo' : ''}">
      <div class="inicial">${receita ? '+' : esc(nomeCat(l.categoria_id)[0])}</div>
      <div class="meio"><div class="desc">${desc}${l.id === novoId ? '<span class="selo">agora</span>' : ''}</div>
        <div class="det">${ehHoje ? 'Hoje' : 'Dia ' + dia} · ${det} · ${ORIGEM[l.origem]}</div></div>
      <div class="preco"${receita ? ' style="color:var(--good-text)"' : ''}>${receita ? '+ ' : ''}${brl(+l.valor)}</div>
      <button class="apagar" data-id="${l.id}" data-grupo="${l.grupo_parcela || ''}" data-desc="${desc}" aria-label="Apagar">×</button>
    </li>`;
  }).join('');
  novoId = null;
}
$('ver-todos').onclick = () => { verTodos = !verTodos; lista(); };
$('lista').onclick = async e => {
  const b = e.target.closest('.apagar'); if (!b) return;
  const grupo = b.dataset.grupo;
  if (!confirm(`Apagar "${b.dataset.desc}"?` + (grupo ? '\nTodas as parcelas dessa compra serão apagadas.' : ''))) return;
  const q = sb.from('lancamentos').delete();
  const { error } = await (grupo ? q.eq('grupo_parcela', grupo) : q.eq('id', b.dataset.id));
  if (error) alert('Não deu certo: ' + error.message); else carregar();
};

// ---------- cartão e parcelas ----------
function cartao() {
  $('fatura').textContent = brl(doMes.filter(x => x.tipo === 'despesa' && x.forma === 'credito').reduce((t, x) => t + +x.valor, 0));
  const meses = Array.from({ length: 6 }, (_, i) => { const d = new Date(ano, mes + 1 + i, 1); return [ymd(d).slice(0, 7), MESES[d.getMonth()].slice(0, 3), d.getFullYear(), 0]; });
  futuros.forEach(f => { const m = meses.find(x => x[0] === f.data.slice(0, 7)); if (m) m[3] += +f.valor; });
  const caixa = $('graf-parc'), svg = caixa.querySelector('svg'), dica = caixa.querySelector('.dica');
  const max = Math.max(...meses.map(x => x[3]));
  if (!max) { svg.innerHTML = ''; svg.removeAttribute('height'); svg.setAttribute('viewBox', '0 0 1 1'); svg.style.height = '0';
    caixa.querySelector('.dica').style.opacity = 0; caixa.dataset.vazio = 'Nenhuma parcela marcada.'; return; }
  svg.style.height = ''; delete caixa.dataset.vazio;
  const W = caixa.clientWidth, H = 150, m = { l: 8, r: 8, t: 22, b: 22 }, n = meses.length;
  const passo = (W - m.l - m.r) / n, larg = Math.min(44, passo * 0.6);
  const y = v => m.t + (1 - v / max) * (H - m.t - m.b);
  let h = `<line x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}" stroke="var(--axis)"/>`;
  meses.forEach(([, nome, , v], i) => {
    const cx = m.l + passo * (i + 0.5), x0 = cx - larg / 2, y0 = y(v), r = Math.min(4, (y(0) - y0) / 2);
    if (v) h += `<path d="M${x0},${y(0)}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + larg - r}Q${x0 + larg},${y0} ${x0 + larg},${y0 + r}V${y(0)}Z" fill="var(--series-1)"/>`;
    if (v === max) h += `<text x="${cx}" y="${y0 - 6}" text-anchor="middle" font-size="11" fill="var(--ink)">${curto(v)}</text>`;
    h += `<text x="${cx}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--ink-2)">${nome}</text>`;
    h += `<rect x="${cx - passo / 2}" y="0" width="${passo}" height="${H}" fill="transparent" data-i="${i}"/>`;
  });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.innerHTML = h;
  svg.querySelectorAll('rect[data-i]').forEach(r => {
    const mostrar = () => {
      const [, nome, a, v] = meses[r.dataset.i]; dica.innerHTML = `<strong>${nome}/${a}</strong><br>Parcelas: ${brl(v)}`;
      dica.style.opacity = 1; const cx = m.l + passo * (+r.dataset.i + 0.5), dw = dica.offsetWidth;
      dica.style.left = Math.min(Math.max(cx - dw / 2, 0), W - dw) + 'px'; dica.style.top = '-30px';
    };
    r.addEventListener('pointerenter', mostrar); r.addEventListener('pointerdown', mostrar);
    r.addEventListener('pointerleave', () => dica.style.opacity = 0);
  });
}

let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => doMes && desenhar(), 150); });
$('tema').onclick = () => {
  const r = document.documentElement, escuro = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = escuro ? 'light' : 'dark'; desenhar();
};

// ---------- formulário ----------
function parseValor(s) {
  s = String(s).replace(/[^\d,.]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return Math.round(parseFloat(s) * 100) / 100;
}
const area = $('form-area');
let tipo = 'despesa', forma = 'pix';
$('f-forma').innerHTML = ['pix', 'debito', 'credito', 'dinheiro', 'vale_refeicao', 'vale_alimentacao'].map(f => `<button type="button" data-f="${f}" class="${f === forma ? 'on' : ''}">${FORMAS[f]}</button>`).join('');
$('f-parc').innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i ? (i + 1) + 'x' : 'À vista'}</option>`).join('');
$('f-forma').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; forma = b.dataset.f;
  [...$('f-forma').children].forEach(x => x.classList.toggle('on', x === b));
  $('f-parc-area').hidden = forma !== 'credito';
};
$('f-tipo').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; tipo = b.dataset.t;
  [...$('f-tipo').children].forEach(x => x.classList.toggle('on', x === b));
  $('f-gasto').hidden = tipo === 'receita';
};
$('abrir').onclick = () => {
  $('f-cat').innerHTML = cats.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('');
  $('f-data').value = ymd(hoje); $('f-msg').textContent = '';
  area.classList.add('aberta'); $('f-valor').focus();
};
$('fundo').onclick = () => area.classList.remove('aberta');
$('folha').onsubmit = async e => {
  e.preventDefault();
  const valor = parseValor($('f-valor').value), descricao = $('f-desc').value.trim(), data = $('f-data').value;
  if (!(valor > 0)) return $('f-msg').textContent = 'Digite um valor maior que zero.';
  let linhas;
  if (tipo === 'receita') linhas = [{ descricao, valor, data, tipo, forma: 'pix', origem: 'painel' }];
  else {
    const n = forma === 'credito' ? +$('f-parc').value : 1, grupo = n > 1 ? crypto.randomUUID() : null;
    const parte = Math.floor(valor / n * 100) / 100, [a, m, d] = data.split('-').map(Number);
    linhas = Array.from({ length: n }, (_, i) => ({
      descricao, tipo, forma, origem: 'painel', categoria_id: $('f-cat').value || null,
      valor: i === n - 1 ? Math.round((valor - parte * (n - 1)) * 100) / 100 : parte,
      data: ymd(new Date(a, m - 1 + i, Math.min(d, diasNo(a, m - 1 + i)))),
      parcela: n > 1 ? i + 1 : null, parcelas: n > 1 ? n : null, grupo_parcela: grupo,
    }));
  }
  $('f-msg').textContent = 'Salvando...';
  const { data: criadas, error } = await sb.from('lancamentos').insert(linhas).select('id');
  if (error) return $('f-msg').textContent = 'Não deu certo: ' + error.message;
  novoId = criadas[0].id; e.target.reset(); area.classList.remove('aberta'); carregar();
};

// ---------- memória do assistente ----------
// O painel só pede (apagar, resolver); quem muda é o bot, que confirma em até 1 minuto.
const TIPOS = { todas: 'Todas', pendencia: 'Pendências', preferencia: 'Preferências', decisao: 'Decisões', anotacao: 'Anotações', arquivadas: 'Arquivadas' };
const NOME_TIPO = { pendencia: 'Pendência', preferencia: 'Preferência', decisao: 'Decisão', anotacao: 'Anotação' };
let memorias = [], filtro = 'todas', memIniciada = false;
$('mem-tipos').innerHTML = Object.entries(TIPOS).map(([k, v]) => `<button type="button" data-t="${k}" class="${k === filtro ? 'on' : ''}">${v}</button>`).join('');
$('mem-tipos').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; filtro = b.dataset.t;
  [...$('mem-tipos').children].forEach(x => x.classList.toggle('on', x === b)); desenharMemoria();
};
$('mem-busca').oninput = () => desenharMemoria();
async function carregarMemoria() {
  const { data, error } = await sb.from('memorias').select('*').order('id', { ascending: false });
  if (error) { $('mem-lista').innerHTML = `<li class="sub">Não carregou: ${esc(error.message)}</li>`; return; }
  memorias = data; desenharMemoria();
}
function desenharMemoria() {
  const q = $('mem-busca').value.trim().toLowerCase();
  const ativas = memorias.filter(m => !m.arquivada);
  $('mem-total').textContent = `${ativas.length} ativa${ativas.length === 1 ? '' : 's'}`;
  const vis = memorias.filter(m => (filtro === 'arquivadas' ? m.arquivada : !m.arquivada && (filtro === 'todas' || m.tipo === filtro)))
    .filter(m => !q || m.texto.toLowerCase().includes(q));
  const data = s => s ? new Date(s).toLocaleDateString('pt-BR') : '';
  $('mem-lista').innerHTML = vis.length ? vis.map(m => `<li>
    <div class="meio"><div style="white-space:normal"><span class="tag ${esc(m.tipo)}">${esc(NOME_TIPO[m.tipo] ?? m.tipo)}</span>${esc(m.texto)}</div>
      <div class="det">${m.painel_pediu ? 'Esperando o bot...' : m.concluida_em ? 'Resolvida em ' + data(m.concluida_em) : m.criada_em ? 'Desde ' + data(m.criada_em) : ''}</div></div>
    <div class="mem-acoes">${m.arquivada ? '' : `${m.tipo === 'pendencia' ? `<button data-id="${m.id}" data-a="resolver" ${m.painel_pediu ? 'disabled' : ''}>Resolvi</button>` : ''}
      <button data-id="${m.id}" data-a="apagar" ${m.painel_pediu ? 'disabled' : ''} aria-label="Apagar">Apagar</button>`}</div></li>`).join('')
    : `<li class="sub">${memorias.length ? 'Nada aqui.' : 'O assistente ainda não guardou nada. Peça no WhatsApp: "lembra que..."'}</li>`;
}
$('mem-lista').onclick = async e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const m = memorias.find(x => x.id === +b.dataset.id);
  if (b.dataset.a === 'apagar' && !confirm(`Apagar da memória do assistente?\n\n${m.texto}`)) return;
  b.disabled = true;
  const { error } = await sb.rpc('painel_memoria', { p_id: m.id, p_acao: b.dataset.a });
  if (error) { alert('Não deu certo: ' + error.message); b.disabled = false; return; }
  m.painel_pediu = b.dataset.a; desenharMemoria();
};
function mostrarVista(v, link) {
  for (const x of ['dinheiro', 'memoria', 'ponto']) $('vista-' + x).hidden = x !== v;
  $('abrir').hidden = v !== 'dinheiro';
  if (v === 'dinheiro' && cats.length) desenhar(); // os gráficos precisam da largura da tela visível
  const alvo = link ?? (v === 'dinheiro' ? document.querySelector('nav.baixo a') : document.querySelector(`nav.baixo a[data-vista="${v}"]`));
  document.querySelectorAll('nav.baixo a').forEach(a => a.classList.toggle('ativo', a === alvo));
  if (v === 'memoria' && !memIniciada) {
    memIniciada = true; carregarMemoria();
    sb.channel('memorias').on('postgres_changes', { event: '*', schema: 'public', table: 'memorias' }, () => carregarMemoria()).subscribe();
  }
  if (v === 'ponto' && !pontoIniciado) {
    pontoIniciado = true; carregarPonto();
    for (const tabela of ['ponto', 'ponto_dias']) sb.channel(tabela).on('postgres_changes', { event: '*', schema: 'public', table: tabela }, () => carregarPonto()).subscribe();
  }
}
document.querySelector('nav.baixo').addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  if (a.dataset.vista) { e.preventDefault(); history.replaceState(null, '', '#' + a.dataset.vista); mostrarVista(a.dataset.vista, a); window.scrollTo(0, 0); }
  else { if (location.hash === '#memoria' || location.hash === '#ponto') history.replaceState(null, '', location.pathname); mostrarVista('dinheiro', a); }
});

// ---------- ponto do trabalho ----------
// O banco calcula tudo (função painel_ponto); a tela só mostra. Quem registra é o bot, pelo WhatsApp.
let pAno = hoje.getFullYear(), pMes = hoje.getMonth(), pontoIniciado = false;
const SEMANA = ['', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const NOME_DIA = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const dur = m => { m = Math.abs(Math.round(m)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${pad(m % 60)}`; };
const saldoTxt = m => !m ? 'no horário' : (m > 0 ? '+' : '−') + dur(m);
const SITUACAO = { falta: 'Falta', incompleto: 'Falta entrada ou saída', em_andamento: 'Em andamento', hoje: 'Ainda sem batida hoje',
  folga: 'Folga', feriado: 'Feriado', ferias: 'Férias', atestado: 'Atestado', sem_expediente: 'Sem expediente' };
$('ponto-ant').onclick = () => { if (--pMes < 0) { pMes = 11; pAno--; } carregarPonto(); };
$('ponto-prox').onclick = () => { if (++pMes > 11) { pMes = 0; pAno++; } carregarPonto(); };
async function carregarPonto() {
  $('ponto-mes-nome').textContent = `${MESES[pMes]} de ${pAno}`;
  const { data, error } = await sb.rpc('painel_ponto', { p_mes: ymd(new Date(pAno, pMes, 1)) });
  if (error) { $('ponto-lista').innerHTML = `<li class="sub">Não carregou: ${esc(error.message)}</li>`; return; }
  desenharPonto(data);
}
function desenharPonto(m) {
  const s = $('ponto-saldo');
  s.textContent = saldoTxt(m.saldo); s.className = 'valor' + (m.saldo > 0 ? ' positivo' : m.saldo < 0 ? ' negativo' : '');
  $('ponto-trab').textContent = dur(m.trabalhado); $('ponto-prev').textContent = dur(m.previsto);
  $('ponto-pend').textContent = m.incompletos; $('ponto-pend').className = m.incompletos ? 'negativo' : '';
  const h = m.horario, hm = (t) => t.replace(':', 'h');
  if (h) { // horário da empresa: entrada até X conta como completa; saída perto do horário também
    const sq = h.dias['1'], sx = h.dias['5'];
    $('ponto-jornada').innerHTML = `<span>Seg a qui</span><b>${hm(sq[0])} às ${hm(sq[1])}</b><span>Sexta</span><b>${hm(sx[0])} às ${hm(sx[1])}</b>`
      + `<span>Almoço</span><b>${m.almoco} min (descontado)</b><span>Entrada</span><b>até ${hm(h.entrada_ate)} conta como jornada completa</b>`
      + `<span>Saída</span><b>de ${h.saida_antes} min antes a ${h.saida_depois} min depois conta como no horário</b>`;
  } else {
    const j = m.jornada ?? {}, dias = Object.keys(j).sort();
    $('ponto-jornada').innerHTML = dias.map(k => `<span>${NOME_DIA[k]}</span><b>${dur(j[k])}</b>`).join('')
      + `<span>Almoço</span><b>${m.almoco} min (descontado)</b><span>Tolerância</span><b>até ${m.tolerancia} min por dia</b>`;
  }
  const vis = m.dias.filter(d => d.situacao !== 'futuro' && d.situacao !== 'antes_do_controle' && !(d.situacao === 'sem_expediente' && !d.batidas.length)).reverse();
  $('ponto-lista').innerHTML = vis.length ? vis.map(d => {
    const horas = d.batidas.map(b => esc(b.hora) + (b.corrigido ? '<span class="corr" title="Horário corrigido">*</span>' : '')).join(' → ');
    const detalhe = d.trabalhado != null ? `${dur(d.trabalhado)} trabalhadas${d.motivo ? ' · ' + SITUACAO[d.motivo] : ''}` : SITUACAO[d.situacao] ?? '';
    const chip = d.saldo == null ? '' : `<span class="chip ${d.saldo > 0 ? 'mais-tempo' : d.saldo < 0 ? 'menos-tempo' : ''}">${saldoTxt(d.saldo)}</span>`;
    return `<li class="ponto-dia"><div class="quando"><b>${d.dia.slice(8, 10)}/${d.dia.slice(5, 7)}</b><span>${SEMANA[d.semana]}</span></div>
      <div class="meio"><div class="horas">${horas || '<span class="sub" style="margin:0">sem batidas</span>'}</div><div class="det">${esc(detalhe)}</div></div>${chip}</li>`;
  }).join('') : '<li class="sub">Nenhuma batida neste mês. No WhatsApp: "batendo ponto de entrada".</li>';
}
