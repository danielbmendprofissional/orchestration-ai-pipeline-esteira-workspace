// Peças comuns aos três protótipos da Entrega. Só a parte de baixo das Etapas: o topo da tela não muda. Dados fictícios.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ic = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;

const PROJ = [{ n: 'apresentacao-api', v: '1.4.0', ant: '1.3.2' }, { n: 'apresentacao-frontend', v: '1.2.0', ant: '1.1.0' }];
const ENV = { qa: 'QA', hml: 'HML', prd: 'PRD' };
const ANALISES = [
  ['Testes', 'Build e testes', '812 testes passaram'],
  ['BetterLeaks', 'Segredos no código', 'Nenhum segredo'],
  ['Opengrep', 'Código (SAST)', '2 achados médios'],
  ['Trivy', 'Dependências e imagem', '3 achados baixos'],
  ['Checkov', 'Dockerfile e manifestos', 'Nenhum achado'],
  ['Smoke', 'Aplicação no ar', '14 de 14 rotas'],
];
const EXTRA = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-undo" viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></symbol><symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14m-7-7 7 7-7 7"/></symbol><symbol id="i-history" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/></symbol><symbol id="i-chevr" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol></svg>';
const ST = { cenario: 'concluida', alvo: { tipo: 'prd', p: 0 }, aba: {} };

/* ---------- estado por situação ---------- */
function estadoDaEtapa(env) {
  if (ST.cenario === 'hml') return env === 'qa' ? 'ok' : env === 'hml' ? 'espera' : 'nao';
  return 'ok';
}
const PILL = { ok: ['ok', 'ok', 'Concluído'], espera: ['run', 'wait', 'Aguardando aprovação'], nao: ['', 'none', 'Não iniciado'] };
const pill = (tom, icone, texto) => `<span class="pill ${tom}">${icone ? ic(icone) : ''}${texto}</span>`;
const pillEtapa = env => pill(...PILL[estadoDaEtapa(env)]);
const flagLigado = () => ST.cenario === 'concluida';

/* ---------- peças ---------- */
const SEVS = [['Crítica', 0, 'alert'], ['Alta', 0, 'alert'], ['Média', 2, 'shield'], ['Baixa', 3, 'shield']];
const COR = ['var(--bad-tx)', 'var(--run-tx)', 'var(--blue-tx)', 'var(--mu)'];
const quadrados = (attr = 'data-ir="analises"') => `<div class="sev">${SEVS.map(([n, q, i], k) =>
  `<button type="button" class="sv" style="--c:${COR[k]}" ${attr}><span class="top">${n}${ic(i)}</span><b>${q}</b><small>${q ? 'não bloqueia' : 'nenhum achado'}</small></button>`).join('')}</div>`;

const tabela = (cab, linhas) => `<div class="tb"><table><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((c, i) => `<td data-l="${cab[i]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

const listaDeAnalises = () => tabela(['Análise', 'O que olha', 'Resultado', ''],
  ANALISES.map(([n, o, r]) => [`<strong>${n}</strong>`, `<span class="mu">${o}</span>`, r, `<button class="lk" data-analise="${n}">Ver</button>`]));

const deploys = env => estadoDaEtapa(env) === 'nao' ? '<p class="txt">Ainda não houve deploy neste ambiente.</p>'
  : tabela(['Destino', 'Situação', 'Quando'], [['nao-prod-k3d', pill('ok', 'ok', 'Deploy concluído'), '31/12 09:42']])
    + `<p class="mu pe-nota">Imagem <span class="mono">sha 3f9c2ab</span></p>`;

const decisao = env => {
  const e = estadoDaEtapa(env);
  if (e === 'nao') return 'Ainda não chegou nesta etapa.';
  if (e === 'espera') return 'Aguardando a sua decisão.';
  return env === 'prd' ? 'Produção confirmada por Daniel · 31/12 09:58 <span class="mu">(autoaprovação)</span>'
    : env === 'hml' ? 'Aprovada por Daniel · 31/12 09:50 <span class="mu">(autoaprovação)</span>' : 'QA não pede aprovação.';
};
const gate = env => estadoDaEtapa(env) === 'nao' ? 'Sem decisão ainda' : 'Liberado · 31/12 09:40';

const notas = () => PROJ.map(p => `<h4 class="proj-h">${p.n} <span class="mono mu">${p.v}</span></h4><ul class="notas"><li><strong>B5</strong> ${p.n.endsWith('api') ? 'Endpoint de resumo do painel, atrás de flag.' : 'Cartão de resumo na tela inicial, atrás de flag.'}</li></ul>`).join('');

function flags() {
  if (ST.cenario === 'hml') return '<p class="txt">Nada desta Entrega está em produção ainda.</p>';
  return tabela(['Fatia', 'Projeto', 'Flag em produção', 'Pipeline', ''], PROJ.map(p => [
    '<span class="mono">B5</span>', p.n, flagLigado() ? pill('ok', 'ok', 'Ligado') : pill('', 'none', 'Desligado'),
    flagLigado() ? `<a class="lk" href="#">Abrir no GitLab ${ic('ext')}</a>` : '<span class="mu">—</span>',
    flagLigado() ? '<button class="btn d sm" data-acao="desligar">Desligar o flag</button>' : '']));
}

function fatias() {
  if (ST.cenario === 'hml') return '<p class="txt">A Liberação abre depois que a produção for confirmada.</p>';
  if (ST.cenario === 'concluida') return tabela(['Fatia', 'Situação', 'QA', 'HML', 'PRD'],
    [['<span class="mono">B5</span>', pill('ok', 'ok', 'Liberada'), 'Ligado', 'Ligado', 'Ligado']]);
  return tabela(['Liberar', 'Fatia', 'Situação', 'QA', 'HML', 'PRD'],
    [['<input type="checkbox" data-marca checked aria-label="Selecionar B5">', '<span class="mono">B5</span>', pill('run', 'wait', 'Aguardando'), 'Ligado', 'Ligado', 'Desligado']])
    + `<div class="pe-acao"><button class="btn d esq" data-acao="excluir">Excluir Fatias não liberadas</button><button class="btn p" data-acao="liberar">Liberar em produção</button></div>`;
}

const ordem = () => `<div class="ordem"><span class="chip">1 · apresentacao-api</span>${ic('arrow')}<span class="chip">2 · apresentacao-frontend</span></div>
  <p class="txt pe-nota">A Esteira liga a API e depois o front.</p>`;

const links = env => estadoDaEtapa(env) === 'nao' ? '' :
  `<a class="btn g sm" href="#">${ic('monitor')}Abrir a aplicação</a><a class="btn g sm" href="#">${ic('ext')}Abrir a pipeline</a>`;

/* ações da etapa: sempre com o objeto no nome, embaixo do bloco */
function acoesDaEtapa(env, p) {
  const e = estadoDaEtapa(env), curto = p ? 'do front' : 'da API';
  if (e === 'espera') return `<button class="btn d esq" data-acao="cancelar-fluxo" data-p="${p}">Cancelar o Fluxo ${curto}</button><button class="btn d" data-acao="reprovar">Reprovar ${ENV[env]}</button><button class="btn p" data-acao="aprovar">${ic('ok')}Aprovar ${ENV[env]}</button>`;
  if (env === 'prd' && e === 'ok') return `<button class="btn d" data-acao="rollback" data-p="${p}">${ic('undo')}Rollback ${curto} para ${PROJ[p].ant}</button>`;
  return '';
}

const abertura = () => `<section class="panel"><div class="ph"><h3>Abertura</h3></div>
  <dl class="resumo-curto"><dt>Aberta por</dt><dd>Daniel · 31/12/2026 10:00</dd><dt>Tipo</dt><dd>Normal</dd><dt>Fatia</dt><dd><span class="mono">B5</span>, com flag</dd>
  <dt>API</dt><dd>feature → 1.4.0</dd><dt>Front</dt><dd>feature → 1.2.0</dd></dl></section>`;

const cabEtapa = (env, p) => `<div class="ph"><h3>${ENV[env]} · ${PROJ[p].n} ${pillEtapa(env)}</h3><div class="ph-dir">${links(env)}</div></div>`;

function abas(chave, lista) {
  const atual = lista.some(a => a[0] === ST.aba[chave]) ? ST.aba[chave] : lista[0][0];
  return `<hlm-tabs-list class="tabs" role="tablist">${lista.map(a => `<button type="button" class="tab" role="tab" aria-selected="${a[0] === atual}" data-aba="${chave}:${a[0]}">${a[1]}</button>`).join('')}</hlm-tabs-list><div role="tabpanel">${lista.find(a => a[0] === atual)[2]()}</div>`;
}

/* ---------- gavetas ---------- */
const fechar = () => $('[data-gv]')?.remove();
function gaveta(titulo, corpo, pe = '<button class="btn g" data-fecha>Fechar</button>') {
  fechar();
  document.body.insertAdjacentHTML('beforeend', `<div data-gv><div class="veu" data-fecha></div><aside class="gv-lado" role="dialog" aria-modal="true" aria-label="${titulo}">
    <div class="gv-corpo"><div class="gv-tit"><h2>${titulo}</h2><button class="x" data-fecha aria-label="Fechar">${ic('x')}</button></div>${corpo}</div><div class="gv-pe">${pe}</div></aside></div>`);
  $('[data-gv] .x').focus();
  ligar($('[data-gv]'));
}

/* cada ação diz o que muda e o que continua igual */
function confirmar(acao, p = 0) {
  const curto = p ? 'do front' : 'da API';
  const [titulo, muda, igual, perigo] = {
    'cancelar-entrega': ['Cancelar a Entrega', 'As pipelines em andamento param e a fila fica livre, nos dois Projetos.', 'Nada muda em produção.', true],
    'voltar-entrega': ['Voltar a Entrega', 'A produção dos dois Projetos volta à versão anterior, front antes da API.', 'O banco não volta. O código continua na main.', true],
    'rollback': [`Rollback ${curto}`, `A produção de ${PROJ[p].n} volta de ${PROJ[p].v} para ${PROJ[p].ant}.`, 'O outro Projeto e o banco não mudam.', true],
    'cancelar-fluxo': [`Cancelar o Fluxo ${curto}`, `A pipeline de ${PROJ[p].n} para e a fila fica livre.`, 'Nada muda em produção.', true],
    'desligar': ['Desligar o flag B5 em produção', 'A funcionalidade some para quem usa, sem novo deploy.', 'A versão publicada continua a mesma.', true],
    'excluir': ['Excluir Fatias não liberadas', 'B5 vira Excluída e a limpeza do código vira uma Fatia nova. Não dá para desfazer.', 'A Entrega continua e o flag segue desligado.', true],
    'liberar': ['Liberar B5 em produção', 'O flag liga na API e depois no front. Smoke e ZAP passivo rodam em seguida.', 'Não há deploy novo.', false],
    'aprovar': ['Aprovar HML', 'A mesma imagem segue para PRD, onde ainda falta a confirmação.', 'Nada muda em produção agora.', false],
    'reprovar': ['Reprovar HML', 'A Entrega para nesta etapa.', 'Nada muda em produção.', true],
  }[acao];
  gaveta(titulo, `<dl class="efeito"><dt>O que muda</dt><dd>${muda}</dd><dt>O que continua igual</dt><dd>${igual}</dd></dl>
    <label class="rot-c" for="mot">Motivo</label><textarea id="mot" class="campo2" data-motivo></textarea>`,
    `<button class="btn g" data-fecha>Voltar</button><button class="btn ${perigo ? 'd' : 'p'}" data-ok disabled title="Escreva o motivo">${titulo}</button>`);
  const t = $('[data-motivo]'), ok = $('[data-ok]');
  t.oninput = () => { ok.disabled = !t.value.trim(); ok.title = ok.disabled ? 'Escreva o motivo' : ''; };
  ok.onclick = () => gaveta(titulo, '<p class="txt">Pedido enviado (protótipo: nada foi executado).</p>');
}
const verAnalise = n => { const a = ANALISES.find(x => x[0] === n); gaveta(n, `<p class="txt">${a[1]}</p><dl class="efeito"><dt>Resultado</dt><dd>${a[2]}</dd><dt>Gate</dt><dd>Não bloqueia</dd></dl>`); };

/* ---------- montagem ---------- */
function ligar(raiz) {
  $$('[data-fecha]', raiz).forEach(b => b.onclick = fechar);
  $$('[data-acao]', raiz).forEach(b => b.onclick = () => confirmar(b.dataset.acao, +b.dataset.p || 0));
  $$('[data-analise]', raiz).forEach(b => b.onclick = () => verAnalise(b.dataset.analise));
  $$('[data-aba]', raiz).forEach(b => b.onclick = () => { const [k, v] = b.dataset.aba.split(':'); ST.aba[k] = v; desenha(); });
  $$('[data-ir]', raiz).forEach(b => b.onclick = () => { ST.aba.etapa = b.dataset.ir; desenha(); });
  $$('[data-marca]', raiz).forEach(c => c.onchange = () => $$('[data-acao="liberar"],[data-acao="excluir"]', raiz).forEach(b => { b.disabled = !c.checked; b.title = c.checked ? '' : 'Selecione ao menos uma Fatia'; }));
  $$('a[href="#"]', raiz).forEach(a => a.onclick = e => e.preventDefault());
}

/* a escolha vai no endereço: trocar de proposta ou dar F5 mantém o que está na tela */
const guardar = () => history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify(ST)));
const recuperar = () => { try { Object.assign(ST, JSON.parse(decodeURIComponent(location.hash.slice(1)))); } catch {} };

/* proposta C: o cartão escolhido leva ao assunto dele */
function assuntoDe(tipo) {
  if (tipo === 'liberacao') ST.aba.assunto = 'lib';
  else if (tipo === 'abertura') ST.aba.assunto = 'abre';
  else if (['lib', 'abre', 'prod'].includes(ST.aba.assunto)) ST.aba.assunto = 'seg';
}

const SITUACOES = { concluida: 'Concluída', hml: 'HML aguardando aprovação', liberar: 'Aguardando liberação' };
const CARTOES = { abertura: 'Abertura', qa: 'QA', hml: 'HML', prd: 'PRD', liberacao: 'Liberação' };
const grupo = (nome, dado, opcoes, atual) => `<span class="grupo" role="group" aria-label="${nome}"><span>${nome}</span>${Object.entries(opcoes).map(([k, t]) => `<button type="button" data-${dado}="${k}" aria-pressed="${String(k) === String(atual)}">${t}</button>`).join('')}</span>`;

function barra() {
  const b = $('.demo'), etapa = !!ENV[ST.alvo.tipo];
  b.innerHTML = `<span class="grupo">${['a', 'b', 'c'].map(l => `<a href="entrega-${l}.html" class="${l === ST.letra ? 'on' : ''}">Proposta ${l.toUpperCase()}</a>`).join('')}</span>
    ${grupo('Cartão', 'cartao', CARTOES, ST.alvo.tipo)}${etapa ? grupo('Projeto', 'proj', { 0: 'API', 1: 'Front' }, ST.alvo.p ?? 0) : ''}${grupo('Situação', 'cen', SITUACOES, ST.cenario)}`;
  $$('a', b).forEach(a => a.onclick = () => { a.href = a.getAttribute('href').split('#')[0] + location.hash; });
  $$('[data-cartao]', b).forEach(x => x.onclick = () => { ST.alvo = { tipo: x.dataset.cartao, p: ST.alvo.p ?? 0 }; assuntoDe(ST.alvo.tipo); desenha(); });
  $$('[data-proj]', b).forEach(x => x.onclick = () => { ST.alvo.p = +x.dataset.proj; desenha(); });
  $$('[data-cen]', b).forEach(x => x.onclick = () => {
    ST.cenario = x.dataset.cen; ST.aba = {};
    ST.alvo = { tipo: { concluida: 'prd', hml: 'hml', liberar: 'liberacao' }[ST.cenario], p: 0 };
    assuntoDe(ST.alvo.tipo); desenha();
  });
}

function desenha() {
  barra(); guardar();
  const alvo = $('#abaixo');
  alvo.innerHTML = render(ST.alvo) + `<a href="#" class="link-aud" style="display:flex;width:fit-content">${ic('history')}ver na auditoria</a>`;
  ligar(alvo);
}

function iniciar(letra) {
  recuperar(); ST.letra = letra;
  document.body.insertAdjacentHTML('afterbegin', SPRITE + EXTRA);
  addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
  desenha();
}
