# Meu Dinheiro

Painel financeiro pessoal, com login só do dono e atualização ao vivo.

- `index.html`, `app.js` e `config.js`: o painel de verdade.
- `demo.html`: a primeira tela, com dados inventados.
- `teste/`: abre o painel com um banco de mentira, para testar sem login.

Banco: Supabase, projeto `meu-dinheiro`, em São Paulo, plano grátis.
- Tabelas: `lancamentos`, `categorias` (com a meta do mês), `cartoes` e `importacoes`.
- Cada pessoa só vê o que é dela. Sem login, o banco recusa ler e gravar.
- Só a primeira conta pode ser criada. Depois dela, o cadastro fecha.
- Parcela é uma linha por mês, ligadas pelo mesmo `grupo_parcela`.
- Ponto do trabalho: tabelas `ponto` (batidas), `ponto_dias` (folga, feriado, férias, atestado) e `ponto_config` (jornada em minutos por dia da semana, almoço de 30 min, tolerância de 10 min e o dia em que o controle começou). Quem registra é o bot, pelo WhatsApp. As contas ficam no banco (`painel_ponto`), para o painel e o bot mostrarem os mesmos números.

Para testar no computador, sirva a pasta por um endereço local (por exemplo `python -m http.server 8765`) e abra `/teste/`.
O plano grátis pausa o projeto depois de 7 dias sem uso. Para religar, abra o painel do Supabase.
