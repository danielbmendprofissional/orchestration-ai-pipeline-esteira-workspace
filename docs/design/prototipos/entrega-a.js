// Proposta A escolhida: o que aparece embaixo das Etapas. O topo da tela não muda. Dados fictícios.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ic = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const EXTRA = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-eye" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></symbol><symbol id="i-undo" viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></symbol><symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14m-7-7 7 7-7 7"/></symbol><symbol id="i-back" viewBox="0 0 24 24"><path d="M19 12H5m7 7-7-7 7-7"/></symbol><symbol id="i-history" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/></symbol></svg>';

const PROJ = [{ n: 'apresentacao-api', v: '1.4.0', ant: '1.3.2' }, { n: 'apresentacao-frontend', v: '1.2.0', ant: '1.1.0' }];
const ENV = { qa: 'QA', hml: 'HML', prd: 'PRD' };
const FATIAS = Array.from({ length: 12 }, (_, i) => 'B' + (i + 1));
const DESTINOS = ['nao-prod-k3d', 'prd-sa-east-1', 'prd-sa-east-2', 'prd-us-east-1', 'prd-us-west-1', 'prd-eu-west-1', 'prd-eu-central-1'];

/* achados fictícios: quantos de cada severidade por ferramenta */
const MODELOS = {
  Trivy: [['Biblioteca libssl3 desatualizada na imagem', 'CVE-2026-28802', 'Dockerfile'], ['Pacote zlib com estouro de memória', 'CVE-2026-19311', 'Dockerfile'], ['Dependência NuGet com negação de serviço', 'GHSA-7xq2-9mfh', 'src/Api/Api.csproj']],
  Opengrep: [['SQL montado com interpolação', 'csharp-sqli', 'src/Infra/Relatorios.cs'], ['Regex sem limite de tempo', 'csharp-redos', 'src/Dominio/Validadores.cs'], ['Log com dado vindo do usuário', 'csharp-log-injection', 'src/Api/Middlewares.cs']],
};
const gerar = (nome, medias, baixas) => Array.from({ length: medias + baixas }, (_, i) => {
  const [titulo, regra, arquivo] = MODELOS[nome][i % MODELOS[nome].length];
  return { sev: i < medias ? 'media' : 'baixa', titulo, regra, arquivo: `${arquivo}:${12 + i * 7}`, coberto: i % 9 === 2 };
});
const ACHADOS = { Trivy: gerar('Trivy', 18, 27), Opengrep: gerar('Opengrep', 5, 7), BetterLeaks: [], Checkov: [] };
const ANALISES = [
  ['Testes', 'Build e testes', '812 testes passaram'],
  ['BetterLeaks', 'Segredos no código', 'Nenhum segredo'],
  ['Opengrep', 'Código (SAST)', '12 achados'],
  ['Trivy', 'Dependências e imagem', '45 achados'],
  ['Checkov', 'Dockerfile e manifestos', 'Nenhum achado'],
  ['Smoke', 'Aplicação no ar', '14 de 14 rotas'],
];
const SEV = { critica: ['Crítica', 'bad'], alta: ['Alta', 'run'], media: ['Média', 'blue'], baixa: ['Baixa', ''] };

const NOVO = () => ({ cenario: 'concluida', alvo: { tipo: 'prd', p: 0 }, aba: {}, pag: {}, abre: 'dialogo', achados: null, sev: '', sel: [] });
const ST = NOVO();

/* ---------- estado ---------- */
const estadoDaEtapa = env => ST.cenario === 'hml' ? (env === 'qa' ? 'ok' : env === 'hml' ? 'espera' : 'nao') : 'ok';
const PILL = { ok: ['ok', 'ok', 'Concluído'], espera: ['run', 'wait', 'Aguardando aprovação'], nao: ['', 'none', 'Não iniciado'] };
const pill = (tom, icone, texto) => `<span class="pill ${tom}">${icone ? ic(icone) : ''}${texto}</span>`;

/* ---------- tabela paginada: o mesmo padrão do sistema (5, 10, 20; 5 de início) ---------- */
function janela(p, n) {
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
  const meio = [p - 1, p, p + 1].filter(x => x > 1 && x < n);
  return [1, ...(meio[0] > 2 ? ['…'] : []), ...meio, ...(meio.at(-1) < n - 1 ? ['…'] : []), n];
}
function tabela(chave, cab, itens, linha, vazio = 'Nada por aqui.') {
  const st = ST.pag[chave] ??= { p: 1, t: 5 };
  const total = itens.length, paginas = Math.max(1, Math.ceil(total / st.t));
  st.p = Math.min(st.p, paginas);
  const ini = (st.p - 1) * st.t;
  const corpo = itens.slice(ini, ini + st.t).map(item => `<tr>${linha(item).map((c, i) => `<td data-l="${cab[i].replace(/<[^>]*>/g, '')}">${c}</td>`).join('')}</tr>`).join('');
  const nav = (rotulo, destino, texto, fora) => `<button type="button" aria-label="${rotulo}" data-pag="${chave}:${destino}" ${fora ? 'disabled' : ''}>${texto}</button>`;
  return `<div class="tb ${total ? '' : 'vazia'}"><table><thead><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${corpo || `<tr><td colspan="${cab.length}">${vazio}</td></tr>`}</tbody></table></div>
  <nav aria-label="Paginação" class="est-pag"><div class="esq"><label>Por página <select aria-label="Itens por página" data-tam="${chave}">${[5, 10, 20].map(t => `<option ${t === st.t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><span aria-live="polite">${total ? ini + 1 : 0}–${Math.min(total, ini + st.t)} de ${total}</span></div>
  ${paginas > 1 ? `<div class="nums">${nav('Primeira página', 1, '«', st.p === 1)}${nav('Página anterior', st.p - 1, '‹', st.p === 1)}${janela(st.p, paginas).map(x => x === '…' ? '<span>…</span>' : `<button type="button" class="${x === st.p ? 'on' : ''}" data-pag="${chave}:${x}">${x}</button>`).join('')}${nav('Próxima página', st.p + 1, '›', st.p === paginas)}${nav('Última página', paginas, '»', st.p === paginas)}</div>` : ''}</nav>`;
}

/* ---------- visão geral ---------- */
const contar = s => Object.values(ACHADOS).flat().filter(a => a.sev === s).length;
const COR = { critica: 'var(--bad-tx)', alta: 'var(--run-tx)', media: 'var(--blue-tx)', baixa: 'var(--mu)' };
const quadrados = () => `<div class="sev">${Object.entries(SEV).map(([k, [n]]) =>
  `<button type="button" class="sv" style="--c:${COR[k]}" data-ir="analises"><span class="top">${n}${ic(k === 'critica' || k === 'alta' ? 'alert' : 'shield')}</span><b>${contar(k)}</b><small>${contar(k) ? 'não bloqueia' : 'nenhum achado'}</small></button>`).join('')}</div>`;
const decisao = env => {
  const e = estadoDaEtapa(env);
  if (e === 'espera') return 'Aguardando a sua decisão.';
  return env === 'prd' ? 'Produção confirmada por Daniel · 31/12 09:58 <span class="mu">(autoaprovação)</span>'
    : env === 'hml' ? 'Aprovada por Daniel · 31/12 09:50 <span class="mu">(autoaprovação)</span>' : 'QA não pede aprovação.';
};
const geral = env => estadoDaEtapa(env) === 'nao' ? '<p class="txt">Esta etapa ainda não começou.</p>'
  : `${quadrados()}<dl class="resumo-curto"><dt>Gate</dt><dd>Liberado · 31/12 09:40</dd><dt>Decisão</dt><dd>${decisao(env)}</dd><dt>Fatias</dt><dd>${FATIAS.length} Fatias${ST.cenario === 'concluida' ? ', flags ligados' : ', com flag'}</dd></dl>`;

/* ---------- análises e achados ---------- */
const analises = () => `<div class="tb"><table><thead><tr><th>Análise</th><th>O que olha</th><th>Resultado</th><th><span class="sr-only">Achados</span></th></tr></thead><tbody>${ANALISES.map(([n, o, r]) => {
  const l = ACHADOS[n];
  const olho = !l ? '' : `<button type="button" class="olho" data-ver="${n}" aria-label="Ver os achados do ${n}" ${l.length ? `title="Ver os achados" aria-expanded="${ST.achados === n}"` : 'disabled title="Nenhum achado"'}>${ic('eye')}</button>`;
  return `<tr class="${ST.achados === n ? 'aberta' : ''}"><td data-l="Análise"><strong>${n}</strong></td><td data-l="O que olha" class="mu">${o}</td><td data-l="Resultado">${r}</td><td data-l="Achados">${olho}</td></tr>`;
}).join('')}</tbody></table></div>`;

function achados() {
  const todos = ACHADOS[ST.achados], lista = todos.filter(a => !ST.sev || a.sev === ST.sev);
  const chips = `<div class="chips" role="group" aria-label="Filtrar achados por severidade">${[['', 'Todas'], ...Object.entries(SEV).map(([k, [n]]) => [k, n])].map(([k, n]) => `<button type="button" data-sev="${k}" aria-pressed="${ST.sev === k}">${n}</button>`).join('')}</div>`;
  return chips + tabela('achados', ['Severidade', 'Achado', 'Arquivo', 'Exceção'], lista, a => [
    pill(SEV[a.sev][1], '', SEV[a.sev][0]), `<strong>${a.titulo}</strong><br><span class="mono mu">${a.regra}</span>`, `<span class="mono arq">${a.arquivo}</span>`,
    a.coberto ? `${pill('ok', 'ok', 'Coberto')} <a href="#" class="lk">ver a exceção</a>` : '<button type="button" class="btn g sm" data-excecao>Pedir exceção</button>',
  ], 'Nenhum achado com essa severidade.');
}
const tituloAchados = () => `Achados do ${ST.achados} <span class="mu">${ACHADOS[ST.achados].length}</span>`;

/* ---------- demais abas ---------- */
const deploys = env => estadoDaEtapa(env) === 'nao' ? '<p class="txt">Ainda não houve deploy neste ambiente.</p>'
  : tabela('deploys', ['Destino', 'Situação', 'Imagem', 'Quando'], env === 'prd' ? DESTINOS : DESTINOS.slice(0, 1),
    d => [`<span class="mono">${d}</span>`, pill('ok', 'ok', 'Deploy concluído'), '<span class="mono">3f9c2ab</span>', '31/12 09:42']);

const flags = () => ST.cenario === 'hml' ? '<p class="txt">Nada desta Entrega está em produção ainda.</p>'
  : tabela('flags', ['Fatia', 'Projeto', 'Flag em produção', 'Pipeline', 'Ação'], FATIAS.flatMap(f => PROJ.map(p => [f, p.n])), ([f, p]) => {
    const ligado = ST.cenario === 'concluida';
    return [`<span class="mono">${f}</span>`, p, ligado ? pill('ok', 'ok', 'Ligado') : pill('', 'none', 'Desligado'),
      ligado ? `<a class="lk" href="#">Abrir no GitLab ${ic('ext')}</a>` : '<span class="mu">—</span>',
      ligado ? `<button type="button" class="btn d sm" data-acao="desligar" data-alvo="${f} do ${p}">Desligar o flag</button>` : ''];
  });

function fatias() {
  if (ST.cenario === 'hml') return '<p class="txt">A Liberação abre depois que a produção for confirmada.</p>';
  if (ST.cenario === 'concluida') return tabela('fatias', ['Fatia', 'Situação', 'QA', 'HML', 'PRD'], FATIAS, f => [`<span class="mono">${f}</span>`, pill('ok', 'ok', 'Liberada'), 'Ligado', 'Ligado', 'Ligado']);
  const n = ST.sel.length, d = n ? '' : 'disabled title="Selecione ao menos uma Fatia"';
  return tabela('fatias', [`<input type="checkbox" data-todas ${n === FATIAS.length ? 'checked' : ''} aria-label="Selecionar todas as Fatias">`, 'Fatia', 'Situação', 'QA', 'HML', 'PRD'], FATIAS,
    f => [`<input type="checkbox" data-marca="${f}" ${ST.sel.includes(f) ? 'checked' : ''} aria-label="Selecionar ${f}">`, `<span class="mono">${f}</span>`, pill('run', 'wait', 'Aguardando'), 'Ligado', 'Ligado', 'Desligado'])
    + `<div class="pe-acao"><span class="mu esq">${n} selecionada${n === 1 ? '' : 's'}</span><button type="button" class="btn d" data-acao="excluir" ${d}>Excluir Fatias não liberadas</button><button type="button" class="btn p" data-acao="liberar" ${d}>Liberar em produção</button></div>`;
}
const notas = () => PROJ.map(p => `<h4 class="proj-h">${p.n} <span class="mono mu">${p.v}</span></h4><ul class="notas"><li><strong>B5</strong> ${p.n.endsWith('api') ? 'Endpoint de resumo do painel, atrás de flag.' : 'Cartão de resumo na tela inicial, atrás de flag.'}</li></ul>`).join('');
const ordem = () => `<div class="ordem"><span class="chip">1 · apresentacao-api</span>${ic('arrow')}<span class="chip">2 · apresentacao-frontend</span></div><p class="txt pe-nota">A Esteira liga a API e depois o front.</p>`;
const abertura = () => `<section class="panel"><div class="ph"><h3>Abertura</h3></div><dl class="resumo-curto"><dt>Aberta por</dt><dd>Daniel · 31/12/2026 10:00</dd><dt>Tipo</dt><dd>Normal</dd><dt>Fatias</dt><dd>${FATIAS.length}, com flag</dd><dt>API</dt><dd>feature → 1.4.0</dd><dt>Front</dt><dd>feature → 1.2.0</dd></dl></section>`;

/* ---------- painel ---------- */
function abas(chave, lista) {
  const atual = lista.find(a => a[0] === ST.aba[chave]) ?? lista[0];
  return `<hlm-tabs-list class="tabs" role="tablist">${lista.map(a => `<button type="button" class="tab" role="tab" aria-selected="${a === atual}" data-aba="${chave}:${a[0]}">${a[1]}</button>`).join('')}</hlm-tabs-list><div role="tabpanel">${atual[2]()}</div>`;
}
function acoesDaEtapa(env, p) {
  const e = estadoDaEtapa(env), curto = p ? 'do front' : 'da API';
  if (e === 'espera') return `<button type="button" class="btn d esq" data-acao="cancelar-fluxo" data-p="${p}">Cancelar o Fluxo ${curto}</button><button type="button" class="btn d" data-acao="reprovar">Reprovar ${ENV[env]}</button><button type="button" class="btn p" data-acao="aprovar">${ic('ok')}Aprovar ${ENV[env]}</button>`;
  if (env === 'prd' && e === 'ok') return `<button type="button" class="btn d" data-acao="rollback" data-p="${p}">${ic('undo')}Rollback ${curto} para ${PROJ[p].ant}</button>`;
  return '';
}
function painel({ tipo, p }) {
  if (tipo === 'abertura') return abertura();
  if (tipo === 'liberacao') return `<section class="panel"><div class="ph"><h3>Liberação</h3></div>${abas('lib', [['fatias', 'Fatias', fatias], ['notas', 'Notas de entrega', notas], ['ordem', 'Ordem', ordem]])}</section>`;
  if (ST.achados && ST.abre === 'tela') return `<section class="panel"><button type="button" class="lk" data-fechar-achados>${ic('back')}Voltar às Análises</button>
    <div class="ph" style="margin-top:12px"><h3>${tituloAchados()} <span class="mu">· ${ENV[tipo]} · ${PROJ[p].n}</span></h3></div>${achados()}</section>`;
  const aAnalises = () => analises() + (ST.achados && ST.abre === 'embaixo'
    ? `<section class="abaixo-achados" aria-label="Achados"><div class="ph"><h3>${tituloAchados()}</h3><button type="button" class="x" data-fechar-achados aria-label="Fechar os achados">${ic('x')}</button></div>${achados()}</section>` : '');
  const lista = [['geral', 'Visão geral', () => geral(tipo)], ['analises', 'Análises', aAnalises], ['deploy', 'Deploy', () => deploys(tipo)]];
  if (tipo === 'prd') lista.push(['flags', 'Flags em produção', flags]);
  if (tipo === 'hml') lista.push(['notas', 'Notas de entrega', notas]);
  const e = estadoDaEtapa(tipo);
  const links = e === 'nao' ? '' : `<a class="btn g sm" href="#">${ic('monitor')}Abrir a aplicação</a><a class="btn g sm" href="#">${ic('ext')}Abrir a pipeline</a>`;
  return `<section class="panel"><div class="ph"><h3>${ENV[tipo]} · ${PROJ[p].n} ${pill(...PILL[e])}</h3><div class="ph-dir">${links}</div></div>${abas('etapa', lista)}<div class="pe-acao">${acoesDaEtapa(tipo, p)}</div></section>`;
}

/* ---------- gaveta de confirmação ---------- */
const fecharGaveta = () => $('[data-gv]')?.remove();
function gaveta(titulo, corpo, pe = '<button type="button" class="btn g" data-fecha>Fechar</button>') {
  fecharGaveta();
  document.body.insertAdjacentHTML('beforeend', `<div data-gv><div class="veu gv-veu" data-fecha></div><aside class="gv-lado" role="dialog" aria-modal="true" aria-label="${titulo}">
    <div class="gv-corpo"><div class="gv-tit"><h2>${titulo}</h2><button type="button" class="x" data-fecha aria-label="Fechar">${ic('x')}</button></div>${corpo}</div><div class="gv-pe">${pe}</div></aside></div>`);
  $$('[data-gv] [data-fecha]').forEach(b => b.onclick = fecharGaveta);
  $('[data-gv] .x').focus();
}
function confirmar(acao, p, alvo) {
  const curto = p ? 'do front' : 'da API', n = ST.sel.length, fs = `${n} Fatia${n === 1 ? '' : 's'}`;
  const [titulo, muda, igual, perigo] = {
    'rollback': [`Rollback ${curto}`, `A produção de ${PROJ[p].n} volta de ${PROJ[p].v} para ${PROJ[p].ant}.`, 'O outro Projeto e o banco não mudam.', true],
    'cancelar-fluxo': [`Cancelar o Fluxo ${curto}`, `A pipeline de ${PROJ[p].n} para e a fila fica livre.`, 'Nada muda em produção.', true],
    'desligar': [`Desligar o flag ${alvo}`, 'A funcionalidade some para quem usa, sem novo deploy.', 'A versão publicada continua a mesma.', true],
    'excluir': [`Excluir ${fs}`, 'Viram Excluídas e a limpeza do código vira uma Fatia nova. Não dá para desfazer.', 'A Entrega continua e o flag segue desligado.', true],
    'liberar': [`Liberar ${fs}`, 'O flag liga na API e depois no front. Smoke e ZAP passivo rodam em seguida.', 'Não há deploy novo.', false],
    'aprovar': ['Aprovar HML', 'A mesma imagem segue para PRD, onde ainda falta a confirmação.', 'Nada muda em produção agora.', false],
    'reprovar': ['Reprovar HML', 'A Entrega para nesta etapa.', 'Nada muda em produção.', true],
    'excecao': ['Pedir exceção', 'O pedido vai para aprovação.', 'O achado continua valendo até alguém aprovar.', false],
  }[acao];
  gaveta(titulo, `<dl class="efeito"><dt>O que muda</dt><dd>${muda}</dd><dt>O que continua igual</dt><dd>${igual}</dd></dl><label class="rot-c" for="mot">Motivo</label><textarea id="mot" class="campo2" data-motivo></textarea>`,
    `<button type="button" class="btn g" data-fecha>Voltar</button><button type="button" class="btn ${perigo ? 'd' : 'p'}" data-ok disabled title="Escreva o motivo">${titulo}</button>`);
  const t = $('[data-motivo]'), ok = $('[data-ok]');
  t.oninput = () => { ok.disabled = !t.value.trim(); ok.title = ok.disabled ? 'Escreva o motivo' : ''; };
  ok.onclick = () => gaveta(titulo, '<p class="txt">Pedido enviado (protótipo: nada foi executado).</p>');
}

/* ---------- montagem ---------- */
const fecharAchados = () => { ST.achados = null; desenha(); };
function ligar(raiz) {
  const em = (sel, ev, f) => $$(sel, raiz).forEach(el => el[ev] = e => f(el, e));
  em('[data-acao]', 'onclick', b => confirmar(b.dataset.acao, +b.dataset.p || 0, b.dataset.alvo));
  em('[data-excecao]', 'onclick', () => confirmar('excecao', 0));
  em('[data-aba]', 'onclick', b => { const [k, v] = b.dataset.aba.split(':'); ST.aba[k] = v; ST.achados = null; desenha(); });
  em('[data-ir]', 'onclick', b => { ST.aba.etapa = b.dataset.ir; desenha(); });
  em('[data-ver]', 'onclick', b => { ST.achados = ST.achados === b.dataset.ver && ST.abre === 'embaixo' ? null : b.dataset.ver; ST.sev = ''; delete ST.pag.achados; desenha(); });
  em('[data-fechar-achados]', 'onclick', fecharAchados);
  em('[data-sev]', 'onclick', b => { ST.sev = b.dataset.sev; delete ST.pag.achados; desenha(); });
  em('[data-pag]', 'onclick', b => { const [k, p] = b.dataset.pag.split(':'); ST.pag[k].p = +p; desenha(); });
  em('[data-tam]', 'onchange', s => { ST.pag[s.dataset.tam] = { p: 1, t: +s.value }; desenha(); });
  em('[data-marca]', 'onchange', c => { ST.sel = c.checked ? [...ST.sel, c.dataset.marca] : ST.sel.filter(f => f !== c.dataset.marca); desenha(); });
  em('[data-todas]', 'onchange', c => { ST.sel = c.checked ? [...FATIAS] : []; desenha(); });
  em('a[href="#"]', 'onclick', (a, e) => e.preventDefault());
}

const SITUACOES = { concluida: 'Concluída', hml: 'HML aguardando aprovação', liberar: 'Aguardando liberação' };
const CARTOES = { abertura: 'Abertura', qa: 'QA', hml: 'HML', prd: 'PRD', liberacao: 'Liberação' };
const ABRIR = { dialogo: '1 · Diálogo no meio', embaixo: '2 · Embaixo da tabela', tela: '3 · No lugar da tela' };
const grupo = (nome, dado, opcoes, atual) => `<span class="grupo" role="group" aria-label="${nome}"><span>${nome}</span>${Object.entries(opcoes).map(([k, t]) => `<button type="button" data-${dado}="${k}" aria-pressed="${String(k) === String(atual)}">${t}</button>`).join('')}</span>`;
function barra() {
  const b = $('.demo');
  b.innerHTML = `${grupo('Achados abrem', 'abre', ABRIR, ST.abre)}${grupo('Cartão', 'cartao', CARTOES, ST.alvo.tipo)}${ENV[ST.alvo.tipo] ? grupo('Projeto', 'proj', { 0: 'API', 1: 'Front' }, ST.alvo.p) : ''}${grupo('Situação', 'cen', SITUACOES, ST.cenario)}`;
  const em = (sel, f) => $$(sel, b).forEach(x => x.onclick = () => { f(x); desenha(); });
  em('[data-abre]', x => { ST.abre = x.dataset.abre; ST.aba.etapa = 'analises'; ST.achados ??= 'Trivy'; if (!ENV[ST.alvo.tipo] || estadoDaEtapa(ST.alvo.tipo) === 'nao') ST.alvo.tipo = 'qa'; });
  em('[data-cartao]', x => { ST.alvo.tipo = x.dataset.cartao; ST.achados = null; });
  em('[data-proj]', x => { ST.alvo.p = +x.dataset.proj; ST.achados = null; });
  em('[data-cen]', x => Object.assign(ST, NOVO(), { abre: ST.abre, cenario: x.dataset.cen, alvo: { tipo: { concluida: 'prd', hml: 'hml', liberar: 'liberacao' }[x.dataset.cen], p: 0 } }));
}

function desenha() {
  barra();
  history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify(ST)));
  const alvo = $('#abaixo');
  alvo.innerHTML = painel(ST.alvo) + `<a href="#" class="link-aud" style="display:flex;width:fit-content">${ic('history')}ver na auditoria</a>`;
  ligar(alvo);
  $('[data-dlg]')?.remove();
  if (ST.achados && ST.abre === 'dialogo') {
    document.body.insertAdjacentHTML('beforeend', `<div data-dlg><div class="veu" data-fechar-achados></div><div class="dlg" role="dialog" aria-modal="true" aria-label="Achados do ${ST.achados}">
      <div class="gv-tit"><h2>${tituloAchados()}</h2><button type="button" class="x" data-fechar-achados aria-label="Fechar">${ic('x')}</button></div>${achados()}</div></div>`);
    ligar($('[data-dlg]'));
  }
}

function iniciar() {
  try { Object.assign(ST, JSON.parse(decodeURIComponent(location.hash.slice(1)))); } catch {}
  document.body.insertAdjacentHTML('afterbegin', SPRITE + EXTRA);
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('[data-gv]')) fecharGaveta(); else if (ST.achados) fecharAchados(); });
  desenha();
}
