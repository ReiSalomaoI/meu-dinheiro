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
    rpc(nome, a) { const m = banco.memorias.find(x => x.id === a.p_id); if (m) m.painel_pediu = a.p_acao; return Promise.resolve({ data: null, error: m ? null : { message: 'não achei' } }); },
    channel() { const ch = { on(_t, _f, fn) { ouvintes.push(fn); return ch; }, subscribe(fn) { fn?.('SUBSCRIBED'); return ch; } }; return ch; },
  };
}
