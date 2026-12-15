// Banco de mentira, só para testar a tela sem login. Não é usado no site.
const hoje = new Date(), pad = n => String(n).padStart(2, '0');
const dia = (dm, d) => { const x = new Date(hoje.getFullYear(), hoje.getMonth() + dm, d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
let n = 0; const id = () => 'id' + (++n);
const cats = [['Mercado', 900], ['Casa e contas', 1250], ['Comer fora', 400], ['Transporte', 380], ['Igreja', 520], ['Saúde', null], ['Lazer', 250], ['Assinaturas', 130], ['Outros', null]]
  .map(([nome, meta], i) => ({ id: id(), nome, meta, ordem: i }));
const c = nome => cats.find(x => x.nome === nome).id;
const L = (dm, d, descricao, cat, valor, forma, origem, extra = {}) => ({ id: id(), data: dia(dm, d), descricao, categoria_id: cat && c(cat), valor, forma, origem, tipo: 'despesa', criado_em: new Date(Date.now() - n * 1000).toISOString(), ...extra });
const memorias = [
  { id: 3, tipo: 'pendencia', texto: 'Ver o orçamento do carro', criada_em: new Date().toISOString(), arquivada: false, painel_pediu: null },
  { id: 2, tipo: 'preferencia', texto: 'Prefere visual escuro <b>teste</b>', criada_em: new Date().toISOString(), arquivada: false, painel_pediu: null },
  { id: 1, tipo: 'anotacao', texto: 'Mínimo da guitarra é 920', criada_em: new Date().toISOString(), concluida_em: new Date().toISOString(), arquivada: true, painel_pediu: null },
];
const banco = { memorias, categorias: cats, lancamentos: [
  { ...L(0, 5, 'Salário', null, 5150, 'pix', 'painel'), tipo: 'receita', categoria_id: null },
  L(0, 1, 'Aluguel', 'Casa e contas', 850, 'pix', 'painel'), L(0, 2, 'Mercado do mês', 'Mercado', 412.35, 'credito', 'whatsapp_foto'),
  L(0, 3, 'Dízimo', 'Igreja', 520, 'pix', 'whatsapp_texto'), L(0, 5, 'Gasolina', 'Transporte', 150, 'credito', 'whatsapp_audio'),
  L(0, 7, 'Pizza <b>teste</b>', 'Comer fora', 89.9, 'credito', 'whatsapp_audio'), L(0, 9, 'Netflix', 'Assinaturas', 44.9, 'credito', 'fatura'),
  L(0, 11, 'Hortifruti', 'Mercado', 57.3, 'pix', 'whatsapp_foto'), L(0, 13, 'Farmácia', 'Saúde', 64.8, 'debito', 'whatsapp_texto'),
  ...[0, 1, 2, 3, 4].map(i => L(i, 10, 'Tênis', 'Lazer', 119.8, 'credito', 'fatura', { parcela: i + 1, parcelas: 5, grupo_parcela: 'g1' })),
  L(-1, 1, 'Aluguel', 'Casa e contas', 850, 'pix', 'painel'), L(-1, 3, 'Dízimo', 'Igreja', 480, 'pix', 'painel'),
  L(-1, 8, 'Mercado', 'Mercado', 610, 'credito', 'painel'), L(-1, 20, 'Viagem', 'Lazer', 700, 'credito', 'painel'),
] };
let ouvintes = [];
// Mês de ponto inventado, no formato da função painel_ponto do banco.
function pontoFalso(mes) {
  const [a, m] = mes.split('-').map(Number), fim = new Date(a, m, 0).getDate(), hj = dia(0, hoje.getDate());
  const jornada = { 1: 558, 2: 558, 3: 558, 4: 558, 5: 408 }, b = (tipo, hora, corrigido = false) => ({ id: id(), tipo, hora, corrigido });
  const dias = []; let trab = 0, prev = 0, saldo = 0, incompletos = 0;
  for (let d = 1; d <= fim; d++) {
    const dt = new Date(a, m - 1, d), iso = `${a}-${pad(m)}-${pad(d)}`, semana = dt.getDay() || 7, previsto = d === 9 ? 0 : jornada[semana] ?? 0;
    let x = { dia: iso, semana, batidas: [], motivo: d === 9 ? 'feriado' : null, trabalhado: null, previsto, saldo: null, situacao: 'futuro' };
    if (iso <= hj) {
      if (d === 9) x = { ...x, situacao: 'feriado', saldo: 0 };
      else if (!previsto) x.situacao = 'sem_expediente';
      else if (iso === hj) x = { ...x, batidas: [b('entrada', '07:42')], situacao: 'em_andamento' };
      else if (d === 4) x = { ...x, situacao: 'falta', saldo: -previsto };
      else if (d === 8) x = { ...x, batidas: [b('entrada', '07:40')], situacao: 'incompleto' };
      else {
        const extra = d % 5 === 0 ? 62 : d % 7 === 0 ? -25 : 3, saida = previsto + 30 + 460 + extra;
        x = { ...x, batidas: [b('entrada', '07:40'), b('saida', `${pad(Math.floor(saida / 60))}:${pad(saida % 60)}`, d % 6 === 0)], trabalhado: previsto + extra, saldo: Math.abs(extra) <= 10 ? 0 : extra, situacao: 'ok' };
      }
      if (x.situacao === 'incompleto') incompletos++;
      if (x.saldo != null) { saldo += x.saldo; prev += x.previsto; trab += x.trabalhado ?? 0; }
    }
    dias.push(x);
  }
  return { inicio: mes, dias, trabalhado: trab, previsto: prev, saldo, incompletos, jornada, almoco: 30, tolerancia: 10 };
}
function consulta(tabela) {
  const f = []; let op = 'select', carga = null, ordem = null;
  const q = {
    select() { return q; }, order(k) { ordem = ordem || k; return q; },
    eq(k, v) { f.push(r => r[k] === v); return q; }, gt(k, v) { f.push(r => r[k] > v); return q; },
    gte(k, v) { f.push(r => r[k] >= v); return q; }, lte(k, v) { f.push(r => r[k] <= v); return q; },
    insert(rows) { op = 'insert'; carga = rows; return q; }, update(v) { op = 'update'; carga = v; return q; },
    delete() { op = 'delete'; return q; },
    then(ok, erro) {
      let t = banco[tabela], data = null;
      if (op === 'insert') { data = carga.map(r => ({ id: id(), criado_em: new Date().toISOString(), ...r })); t.push(...data);
        setTimeout(() => ouvintes.forEach(fn => fn({ eventType: 'INSERT', new: data[0] })), 300); }
      else if (op === 'update') t.filter(r => f.every(fn => fn(r))).forEach(r => Object.assign(r, carga));
      else if (op === 'delete') banco[tabela] = t.filter(r => !f.every(fn => fn(r)));
      else { data = t.filter(r => f.every(fn => fn(r))).map(r => ({ ...r }));
        if (ordem === 'data') data.sort((a, b) => b.data.localeCompare(a.data) || b.criado_em.localeCompare(a.criado_em)); }
      return Promise.resolve({ data, error: null }).then(ok, erro);
    },
  };
  return q;
}
export function createClient() {
  window.__banco = banco; window.__chegar = r => { banco.lancamentos.push(r); ouvintes.forEach(fn => fn({ eventType: 'INSERT', new: r })); };
  return {
    auth: { onAuthStateChange(fn) { setTimeout(() => fn('SIGNED_IN', { user: { id: 'u' } })); }, signOut() {}, signInWithOtp() {} },
    from: consulta,
    rpc(nome, a) { if (nome === 'painel_ponto') return Promise.resolve({ data: pontoFalso(a.p_mes), error: null }); const m = banco.memorias.find(x => x.id === a.p_id); if (m) m.painel_pediu = a.p_acao; return Promise.resolve({ data: null, error: m ? null : { message: 'não achei' } }); },
    channel() { const ch = { on(_t, _f, fn) { ouvintes.push(fn); return ch; }, subscribe(fn) { fn?.('SUBSCRIBED'); return ch; } }; return ch; },
  };
}
