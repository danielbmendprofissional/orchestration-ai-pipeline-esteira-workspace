// Dados, cenários, gavetas e barra de demonstração dos três protótipos da Entrega (A, B, C).
// Só referência visual; cada arquivo entrega-<x>.html desenha o mesmo estado do seu jeito. Carrega depois de comum.js.
const ic = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

document.head.insertAdjacentHTML('beforeend', `<style>
[hidden]{display:none!important}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--blue-tx);outline-offset:2px}
.acoes-topo{flex-wrap:wrap}h1{flex-wrap:wrap;min-width:0}
.lk{display:inline-flex;align-items:center;gap:6px;color:var(--blue-tx);font-size:13px;text-decoration:none}.lk:hover{text-decoration:underline}
.lk .i{width:14px;height:14px}
.gv{display:flex;flex-direction:column;padding:0}
.gv-corpo{flex:1;overflow-y:auto;padding:22px 24px}
.gv-pe{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;padding:14px 24px;border-top:1px solid var(--ln)}
.gv-pe .esq{margin-right:auto}
.cp{width:100%;padding:8px 11px;border-radius:8px;border:1px solid var(--ln2);background:var(--s2);color:var(--tx);font:inherit}
.cp:focus{outline:0;border-color:var(--blue2);box-shadow:0 0 0 3px #0a4ee433}
textarea.cp{min-height:84px;resize:vertical}
.rt{display:block;font-size:12px;font-weight:600;color:var(--mu);margin:14px 0 6px}
.marca{display:flex;gap:10px;align-items:center;font-size:13px;color:var(--tx2);padding:7px 0;cursor:pointer}
input[type=checkbox],input[type=radio]{width:16px;height:16px;accent-color:var(--blue2);flex:none}
.criado{border:1px solid var(--ln2);border-radius:10px;background:var(--s2);padding:14px 16px;display:grid;gap:8px;font-size:13px}
.criado b{display:flex;align-items:center;gap:8px}
.criado p{color:var(--tx2)}
.criado code{font-family:var(--mono);font-size:12.5px;background:var(--s3);border:1px solid var(--ln2);border-radius:6px;padding:2px 8px}
.ambiente{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.troca{display:flex;align-items:center;gap:10px;font-family:var(--mono);font-size:13px}
.demo-barra{display:flex;gap:10px 16px;align-items:center;flex-wrap:wrap;margin:-6px 0 14px;padding:8px 12px;border:1px dashed var(--ln2);border-radius:10px;font-size:12px;color:var(--di)}
.demo-barra label{max-width:100%;min-width:0}.demo-barra select{min-width:0;max-width:100%;background:var(--s2);color:var(--tx2);border:1px solid var(--ln2);border-radius:6px;padding:4px 8px;font:inherit}
.demo-barra .propostas{display:flex;gap:4px;margin-left:auto}
.demo-barra .propostas a{padding:4px 10px;border-radius:6px;border:1px solid var(--ln2);color:var(--tx2);text-decoration:none}
.demo-barra .propostas a.on{border-color:var(--blue2);background:var(--blue-bg);color:#fff}
.demo-barra label{display:flex;gap:6px;align-items:center;margin:0}
.pecas [data-peca]{position:relative;outline:1px dashed var(--blue-tx);outline-offset:4px}
.pecas [data-peca]::after{content:attr(data-peca);position:absolute;top:-13px;right:6px;background:var(--blue);color:#fff;font:600 11px var(--mono);padding:1px 7px;border-radius:6px;z-index:6}
</style>`);

/* ---------- quem vê (ADR-0023) ---------- */
const QUEM = {
  mor: { nome: 'Daniel', rot: 'MOR', pode: ['tecnico', 'publicador', 'negocio'] },
  tecnico: { nome: 'Bruno Lima', rot: 'Aprovador técnico', pode: ['tecnico'] },
  negocio: { nome: 'Elisa Prado', rot: 'Aprovadora de negócio', pode: ['negocio'] },
  membro: { nome: 'Diego Rocha', rot: 'Membro', pode: [] },
};
const SO = { tecnico: 'Só o Aprovador técnico ou o MOR', publicador: 'Só o Publicador ou o MOR', negocio: 'Só o Aprovador de negócio ou o MOR' };

/* ---------- Entrega fictícia ---------- */
const PROJ = {
  api: { nome: 'valuto-api', stack: '.NET', de: '3.7.0', para: '3.8.0', sha: '9f2c41a', ico: 'server' },
  front: { nome: 'valuto-frontend', stack: 'Angular', de: '2.0.3', para: '2.1.0', sha: 'c4a1e07', ico: 'monitor' },
};
const URLS = {
  qa: { api: 'https://api.valuto.qa.exemplo', front: 'https://valuto.qa.exemplo' },
  hml: { api: 'https://api.valuto.hml.exemplo', front: 'https://valuto.hml.exemplo' },
  prd: { api: 'https://api.valuto.exemplo', front: 'https://valuto.exemplo' },
};
const AMB = { qa: 'QA', hml: 'HML', prd: 'Produção' };
const FATIAS = [
  { c: 'V9', t: 'Notificações de limite', p: ['api', 'front'], nota: 'O cliente recebe um aviso quando chega a 80% do limite do cartão.', issue: 47, mr: 13 },
  { c: 'V10', t: 'Resumo mensal', p: ['api'], nota: 'No primeiro dia do mês, o cliente recebe o resumo dos gastos por categoria.', issue: 50, mr: 14 },
  { c: 'V11', t: 'Exportar extrato em CSV', p: ['api', 'front'], nota: 'O cliente baixa o extrato em planilha.', issue: 53, mr: 15 },
];
/* estado de uma etapa: [tom, ícone, texto] */
const E = {
  ok: ['ok', 'ok', 'Concluído'], exec: ['run', 'run', 'Publicando'], aprovar: ['run', 'wait', 'Aguardando aprovação'], espera: ['none', 'lock', 'Espera a API'],
  bloq: ['bad', 'lock', 'Bloqueada'], falha: ['bad', 'fail', 'Falhou'], nao: ['none', 'none', 'Não iniciado'], cancel: ['none', 'x', 'Cancelada'], volta: ['bad', 'fail', 'Revertido'],
};
const fl = (qa, hml, prd) => ({ qa, hml, prd });
const flag = (api, front) => ({ api, front });
const CEN = {
  qa: { nome: '1. QA: API aguardando aprovação, front esperando', onde: ['qa', 'api'], f: { api: fl('aprovar', 'nao', 'nao'), front: fl('espera', 'nao', 'nao') } },
  gitlab: { nome: '2. Aprovado, esperando o GitLab', onde: ['hml', 'api'], f: { api: fl('ok', 'exec', 'nao'), front: fl('aprovar', 'nao', 'nao') }, gitlab: true },
  bloq: { nome: '3. Gate de segurança bloqueou', onde: ['qa', 'api'], f: { api: fl('bloq', 'nao', 'nao'), front: fl('espera', 'nao', 'nao') } },
  falha: { nome: '4. Deploy falhou no HML', onde: ['hml', 'api'], f: { api: fl('ok', 'falha', 'nao'), front: fl('ok', 'nao', 'nao') } },
  prd: { nome: '5. Aguardando confirmar produção', onde: ['prd', 'api'], f: { api: fl('ok', 'ok', 'aprovar'), front: fl('ok', 'ok', 'espera') } },
  liberar: { nome: '6. Em produção, aguardando Liberação', onde: ['lib'], f: { api: fl('ok', 'ok', 'ok'), front: fl('ok', 'ok', 'ok') }, lib: true },
  ligando: { nome: '7. Ligando os flags (pipelines)', onde: ['lib'], f: { api: fl('ok', 'ok', 'ok'), front: fl('ok', 'ok', 'ok') }, lib: true, gitlab: true, flags: { V9: flag('ligando', 'fila'), V10: flag('ligado') } },
  parcial: { nome: '8. Liberada em parte e uma excluída', onde: ['lib'], f: { api: fl('ok', 'ok', 'ok'), front: fl('ok', 'ok', 'ok') }, lib: true, fim: true, flags: { V9: flag('ligado', 'desligado'), V10: flag('ligado') }, excluidas: ['V11'] },
  volta: { nome: '9. Produção voltou à versão anterior', onde: ['prd', 'api'], f: { api: fl('ok', 'ok', 'volta'), front: fl('ok', 'ok', 'ok') } },
  cancel: { nome: '10. Entrega cancelada', onde: ['qa', 'api'], f: { api: fl('cancel', 'cancel', 'cancel'), front: fl('cancel', 'cancel', 'cancel') } },
};
const inicial = new URLSearchParams(location.hash.slice(1));
const S = { cen: CEN[inicial.get('c')] ? inicial.get('c') : 'qa', quem: 'mor', pecas: false, excluidas: [], marcadas: { V9: ['api', 'front'], V10: ['api'], V11: ['api', 'front'] } };
const cen = () => CEN[S.cen];
const pode = p => QUEM[S.quem].pode.includes(p);
const excluida = f => (cen().excluidas || []).includes(f.c) || S.excluidas.includes(f.c);
const flagDe = (f, p) => (cen().flags?.[f.c]?.[p]) || 'desligado';
const emProducao = p => cen().f[p].prd === 'ok';
const stat = (tom, icone, texto) => `<span class="stat ${tom}">${ic(icone, icone === 'run' ? 'spin' : '')}${texto}</span>`;
const st = k => stat(...E[k]);
const pill = (tom, icone, texto) => `<span class="pill ${tom === 'none' ? '' : tom}">${icone ? ic(icone, icone === 'run' ? 'spin' : '') : ''}${texto}</span>`;
const FLAG = { ligado: ['ok', 'ok', 'Ligado'], desligado: ['none', 'none', 'Desligado'], ligando: ['run', 'run', 'Ligando'], fila: ['run', 'wait', 'Espera a API ligar'] };
const abrirApp = (amb, p, rotulo) => `<a class="lk" href="${URLS[amb][p]}" target="_blank" rel="noopener">${ic('ext')}${rotulo || URLS[amb][p].replace('https://', '')}</a>`;
const gitlab = t => `<a class="lk" href="#" onclick="return false">${ic('ext')}${t}</a>`;
/* o ambiente tem a aplicação no ar? */
const noAr = (p, a) => ['ok', 'aprovar', 'volta'].includes(cen().f[p][a]) && !(a === 'prd' && cen().f[p][a] === 'aprovar');

/* estado único da Entrega (ADR-0023: o mais urgente) */
function estadoDaEntrega() {
  const c = S.cen;
  if (c === 'cancel') return ['none', 'x', 'Cancelada'];
  if (c === 'volta') return ['bad', 'fail', 'Concluída com rollback'];
  if (c === 'bloq' || c === 'falha') return ['bad', 'fail', 'Bloqueada ou com falha'];
  if (c === 'gitlab' || c === 'ligando') return ['run', 'run', 'Em andamento'];
  if (c === 'parcial') return ['ok', 'ok', 'Concluída'];
  if (c === 'liberar') return ['run', 'wait', 'Publicada, aguardando Liberação'];
  return ['run', 'wait', 'Aguardando aprovação'];
}

/* a resposta para "o que está acontecendo e o que é comigo" */
function proximo() {
  const a = (id, rot, cls, icone, papel, motivo) => ({ id, rot, cls, icone, pode: !papel || pode(papel), motivo: papel && !pode(papel) ? SO[papel] : motivo });
  const libs = FATIAS.filter(f => !excluida(f) && !(cen().flags?.[f.c]));
  switch (S.cen) {
    case 'qa': return { tom: 'run', icone: 'wait', titulo: 'Aprovar o QA da valuto-api', texto: 'Publicada no QA, agentes aprovaram, 1 alta coberta por Exceção. O front publica sozinho quando a API terminar.', auto: true,
      acoes: [a('atalho', 'Usar o Atalho', 'g', 'arrow', 'publicador'), a('reprovar', 'Reprovar', 'd', 'x', 'tecnico'), a('aprovar', 'Aprovar o QA da API', 'p', 'check', 'tecnico')] };
    case 'gitlab': return { tom: 'run', icone: 'run', titulo: 'Aguardando o GitLab publicar a API no HML', texto: 'Nada a fazer: a tela atualiza sozinha. Enquanto isso o QA do front já pode ser aprovado.',
      acoes: [a('reprovar', 'Reprovar o front', 'd', 'x', 'tecnico'), a('aprovar', 'Aprovar o QA do front', 'p', 'check', 'tecnico')] };
    case 'bloq': return { tom: 'bad', icone: 'lock', titulo: 'O gate de segurança barrou o QA da API', texto: '1 vulnerabilidade crítica sem Exceção: CVE-2026-40112 (Npgsql). Corrija e abra nova Entrega, ou peça uma Exceção.',
      acoes: [a('atalho', 'Usar o Atalho', 'g', 'arrow', 'publicador'), a('lote', 'Aceitar todos os bloqueantes', 'g', 'shield', 'tecnico'), a('excecao', 'Pedir Exceção', 'p', 'shield')] };
    case 'falha': return { tom: 'bad', icone: 'fail', titulo: 'O deploy da API falhou no HML', texto: 'O pod não ficou pronto em 5 min (readiness em /healthz). O cluster voltou à versão anterior sozinho.',
      acoes: [a('log', 'Abrir a pipeline no GitLab', 'g', 'ext'), a('reexecutar', 'Reexecutar o deploy', 'p', 'run', 'tecnico')] };
    case 'prd': return { tom: 'run', icone: 'wait', titulo: 'Confirmar a API em produção', texto: 'Vai como v3.8.0 (minor), com todos os flags desligados. O front só confirma depois que a API terminar.', auto: true,
      acoes: [a('confirmar', 'Confirmar produção da API', 'p', 'rocket', 'publicador')] };
    case 'liberar': return { tom: 'run', icone: 'wait', titulo: libs.length + ' Fatias em produção esperando Liberação', texto: 'O código já está no ar com o flag desligado. Escolha o que o cliente passa a ver.', liberacao: true,
      acoes: [a('excluir', 'Excluir', 'd', 'trash', 'negocio'), a('liberar', 'Liberar selecionadas', 'p', 'rocket', 'negocio')] };
    case 'ligando': return { tom: 'run', icone: 'run', titulo: 'Ligando os flags em produção', texto: 'V10 já está ligada. V9 liga primeiro na API e depois no front. A tela atualiza sozinha.', acoes: [] };
    case 'parcial': return { tom: 'ok', icone: 'ok', titulo: 'Entrega concluída', texto: 'Ficou em Aguardando liberação o front da V9. A V11 foi excluída e gerou um pedido de limpeza.',
      acoes: [a('painel', 'Ver no Painel de Fatias', 'g', 'list')] };
    case 'volta': return { tom: 'bad', icone: 'fail', titulo: 'A valuto-api voltou para a 3.7.0', texto: 'Pedido por Carla Mendes: "erro 500 no resumo mensal". O banco não volta. Nada novo da API entra em produção até a correção.',
      acoes: [a('hotfix', 'Pedir hotfix', 'p', 'arrow', 'publicador')] };
    default: return { tom: 'none', icone: 'x', titulo: 'Entrega cancelada por Daniel', texto: 'Destino do código: absorver. O código e os flags continuam na main e entram na próxima Entrega.', acoes: [] };
  }
}
const botao = (x, extra = '') => `<button class="btn ${x.cls} ${extra}" data-acao="${x.id}" ${x.pode ? '' : `disabled title="${x.motivo}"`}>${ic(x.icone)}${x.rot}</button>`;
const autoaprovacao = () => S.quem === 'mor' ? `<span class="pill run" title="Você abriu esta Entrega: aprovar fica marcado como autoaprovação, com motivo obrigatório">${ic('alert')}autoaprovação</span>` : '';

/* ações da Entrega inteira, no topo */
function acoesDaEntrega() {
  const emProd = Object.keys(PROJ).some(emProducao);
  const b = [`<button class="btn g" title="Abrir a milestone da Entrega">${ic('ext')}GitLab</button>`];
  if (emProd) b.push(`<button class="btn d" data-acao="voltar" ${pode('publicador') ? '' : `disabled title="${SO.publicador}"`}>${ic('arrow')}Voltar a versão anterior</button>`);
  else if (S.cen !== 'cancel') b.push(`<button class="btn d" data-acao="cancelar">${ic('x')}Cancelar Entrega</button>`);
  return b.join('');
}

/* resultado de uma etapa de um Projeto: as linhas que sustentam a decisão */
function evidencia(amb, p) {
  const e = cen().f[p][amb], P = PROJ[p];
  const l = (i, r, v) => `<div class="linha"><span class="rot">${ic(i)}${r}</span><span class="val">${v}</span></div>`;
  if (e === 'nao') return `<div class="resumo">${l('none', 'Ainda não começou', 'depende da etapa anterior')}</div>`;
  if (e === 'espera') return `<div class="resumo">${l('lock', 'Esperando a API', `a ${PROJ.api.nome} sempre anda antes do front`)}</div>`;
  if (e === 'cancel') return `<div class="resumo">${l('x', 'Cancelada', 'a Entrega foi cancelada antes desta etapa')}</div>`;
  const bloq = e === 'bloq', falha = e === 'falha';
  const linhas = [
    noAr(p, amb) ? l('ext', 'Aplicação publicada', abrirApp(amb, p)) : '',
    l('server', 'Deploy', falha ? stat('bad', 'fail', 'Falhou: 0/2 réplicas') : e === 'exec' ? stat('run', 'run', 'Publicando') : bloq ? stat('none', 'none', 'Não rodou') : stat('ok', 'ok', '2/2 réplicas')),
    l('shield', 'Gate de segurança', bloq ? stat('bad', 'lock', '1 crítica sem Exceção') : stat('ok', 'ok', 'Liberado')),
    l('bug', 'Achados', `${bloq ? '1' : '0'} crítica · 1 alta coberta · 6 médias · 3 baixas ${gitlab('ver achados')}`),
    amb === 'qa' ? l('bot', 'Agentes', bloq ? stat('none', 'none', 'Aguardam o gate') : stat('ok', 'ok', 'qa, code-review e security aprovaram')) : '',
    amb === 'prd' ? l('tag', 'Versão', `<span class="troca">${P.de}${ic('arrow')}${P.para}</span>`) : '',
    amb === 'prd' ? l('box', 'Backup do banco', 'pg_dump antes da migration, guarda os 3 últimos') : '',
    l('box', 'Artefato', `<span class="mono">sha ${P.sha}</span>`),
    l('git', 'Pipeline', gitlab('abrir no GitLab')),
  ];
  return `<div class="resumo">${linhas.join('')}</div>`;
}

/* o que a exclusão criou (ADR-0023 e 0025) */
const oQueCriou = f => `<div class="criado">
  <b>${ic('issue')}Pedido criado no GitLab: Limpeza da Fatia ${f.c}</b>
  <p>Rótulo <code>ready-for-human</code>. Não há spec nem Fatia de limpeza ainda: a <span class="mono">${f.c}-L</span> nasce quando você rodar o comando nessa issue. Até lá o código fica na <span class="mono">main</span>, desligado.</p>
  <div class="ambiente">${gitlab('abrir a issue #61')}<code>/fatia ${f.c}-L</code><button class="btn g sm" data-acao="copiar" data-cod="${f.c}">Copiar comando</button></div>
</div>`;

/* ---------- gavetas ---------- */
function gaveta(titulo, corpo, pe) {
  fecharGaveta();
  document.body.insertAdjacentHTML('beforeend', `<div data-gv><div class="veu" data-fecha></div><aside class="gaveta gv" role="dialog" aria-modal="true" aria-label="${titulo}">
    <div class="gv-corpo"><div class="dh"><h2 style="margin:0">${titulo}</h2><button class="x" data-fecha aria-label="Fechar">${ic('x')}</button></div>${corpo}</div>
    <div class="gv-pe">${pe}</div></aside></div>`);
  $$('[data-gv] [data-fecha]').forEach(x => x.onclick = fecharGaveta);
  $('[data-gv] .x').focus();
}
function fecharGaveta() { $('[data-gv]')?.remove(); }
addEventListener('keydown', e => { if (e.key === 'Escape') fecharGaveta(); });
const pe = (rot, cls = 'p', id = 'ok') => `<button class="btn g esq" data-fecha>Voltar</button><button class="btn ${cls}" data-ok="${id}">${rot}</button>`;
const motivo = (rot, ex) => `<label class="rt">${rot}</label><textarea class="cp" data-motivo placeholder="${ex}"></textarea>`;
function exigirMotivo() {
  const t = $('[data-gv] [data-motivo]'), b = $('[data-gv] [data-ok]');
  if (!t) return;
  const v = () => { b.disabled = t.value.trim().length < 10; b.title = b.disabled ? 'Escreva o motivo (mín. 10 caracteres)' : ''; };
  t.oninput = v; v();
}
function concluir(para) { fecharGaveta(); if (para) mudar(para); }

const ACOES = {
  aprovar() {
    const front = S.cen === 'gitlab';
    gaveta(front ? 'Aprovar o QA do front' : 'Aprovar o QA da API', `<p class="txt">Aprovar publica o mesmo Artefato no HML.</p>${evidencia('qa', front ? 'front' : 'api')}${S.quem === 'mor' ? motivo('Motivo da autoaprovação (obrigatório)', 'ex.: único aprovador disponível') : ''}`, pe('Aprovar'));
    exigirMotivo(); $('[data-ok]').onclick = () => concluir('gitlab');
  },
  confirmar() {
    gaveta('Confirmar produção da API', `${evidencia('prd', 'api')}<label class="rt">Tipo da mudança</label><select class="cp"><option>minor · 3.7.0 → 3.8.0</option><option>major · 3.7.0 → 4.0.0</option></select>${S.quem === 'mor' ? motivo('Motivo da autoaprovação (obrigatório)', 'ex.: único publicador disponível') : ''}`, pe('Confirmar produção'));
    exigirMotivo(); $('[data-ok]').onclick = () => concluir('liberar');
  },
  reprovar() { gaveta('Reprovar a etapa', `<p class="txt">A Entrega para aqui. As Fatias voltam para Prontas para Entrega.</p>${motivo('Motivo (obrigatório)', 'o que precisa ser corrigido')}`, pe('Reprovar', 'd')); exigirMotivo(); $('[data-ok]').onclick = () => concluir('cancel'); },
  cancelar() {
    gaveta('Cancelar a Entrega', `<p class="txt">Nada foi para produção. Escolha o que acontece com o código, que já está na <span class="mono">main</span>.</p>
      <label class="marca"><input type="radio" name="destino" checked>Absorver: fica na main e entra na próxima Entrega</label><label class="marca"><input type="radio" name="destino">Reverter: vira Fatia de limpeza</label>${motivo('Motivo (obrigatório)', 'por que cancelar')}`, pe('Cancelar a Entrega', 'd'));
    exigirMotivo(); $('[data-ok]').onclick = () => concluir('cancel');
  },
  voltar() {
    gaveta('Voltar a versão anterior em produção', `<p class="txt">Publica de novo o Artefato anterior. O banco não volta, os flags desta Entrega desligam e nada novo do Projeto entra até a correção.</p>
      <label class="rt">O que voltar</label>${Object.entries(PROJ).filter(([p]) => emProducao(p)).map(([p, P]) => `<label class="marca"><input type="checkbox" checked>${P.nome}<span class="troca">${P.para}${ic('arrow')}${P.de}</span></label>`).join('')}
      ${motivo('Motivo (obrigatório)', 'ex.: erro 500 no resumo mensal')}`, pe('Voltar a versão anterior', 'd'));
    exigirMotivo(); $('[data-ok]').onclick = () => concluir('volta');
  },
  liberar() {
    const itens = FATIAS.filter(f => !excluida(f) && S.marcadas[f.c]?.length);
    gaveta('Liberar em produção', `<p class="txt">O cliente passa a ver o que está abaixo. A API liga antes do front.</p>
      ${itens.map(f => `<div class="linha"><span class="rot"><span class="mono">${f.c}</span>${f.t}</span><span class="val">${S.marcadas[f.c].map(p => p === 'api' ? 'API' : 'Front').join(' e ')}</span></div>`).join('') || '<p class="txt">Nada marcado: a Entrega conclui sem liberar nada.</p>'}
      ${S.quem === 'mor' ? motivo('Motivo da autoaprovação (obrigatório)', 'ex.: validado no HML') : ''}`, pe('Liberar'));
    exigirMotivo(); $('[data-ok]').onclick = () => concluir('ligando');
  },
  excluir(_, codigo) {
    const fs = FATIAS.filter(f => !excluida(f) && flagDe(f, 'api') === 'desligado');
    gaveta('Excluir Fatia', `<p class="txt">A Fatia não será liberada. Não dá para desfazer.</p>
      ${fs.map(f => `<label class="marca"><input type="checkbox" data-ex="${f.c}" ${!codigo || codigo === f.c ? 'checked' : ''}><span class="mono">${f.c}</span>${f.t}</label>`).join('')}
      ${motivo('Motivo (obrigatório)', 'por que excluir')}
      <label class="rt">O que acontece ao confirmar</label><ul class="ops"><li>${ic('lock')}O flag continua desligado; o cliente não vê nada.</li><li>${ic('issue')}A Esteira cria no GitLab a issue "Limpeza da Fatia", com o motivo e os links.</li><li>${ic('code')}Você roda <span class="mono">/fatia</span> nessa issue quando quiser remover o código.</li></ul>`, pe(ic('trash') + 'Excluir', 'd'));
    exigirMotivo();
    $('[data-ok]').onclick = () => {
      const cs = $$('[data-ex]:checked').map(x => x.dataset.ex);
      S.excluidas.push(...cs); desenha();
      gaveta(cs.length > 1 ? 'Fatias excluídas' : 'Fatia excluída', cs.map(c => oQueCriou(FATIAS.find(f => f.c === c))).join('<br>'), `<button class="btn p" data-fecha>Entendi</button>`);
      $$('[data-gv] [data-fecha]').forEach(x => x.onclick = fecharGaveta); ligar();
    };
  },
  desligar(_, codigo) {
    gaveta(`Desligar a ${codigo}`, `<p class="txt">O cliente deixa de ver. Sem deploy.</p>
      <label class="marca"><input type="radio" name="d" checked>A Fatia inteira</label><label class="marca"><input type="radio" name="d">Só o front</label><label class="marca"><input type="radio" name="d">Só a API (a tela pode quebrar para o cliente)</label>${motivo('Motivo (obrigatório)', 'por que desligar')}`, pe('Desligar', 'd'));
    exigirMotivo(); $('[data-ok]').onclick = () => concluir();
  },
  atalho() { gaveta('Usar o Atalho', `<p class="txt">Pula QA e HML. Não pula o gate de segurança nem a ordem API e front.</p><label class="rt">Quem ordenou (obrigatório)</label><input class="cp">${motivo('Motivo (obrigatório)', 'ex.: falha em produção')}`, pe('Pular QA e HML')); exigirMotivo(); $('[data-ok]').onclick = () => concluir('prd'); },
  excecao() { gaveta('Pedir Exceção', `<p class="txt">CVE-2026-40112 · Npgsql 10.0.1 · Crítica</p><label class="rt">Tipo</label><select class="cp"><option>Risco aceito (até 90 dias)</option><option>Falso positivo (até 180 dias)</option></select><label class="rt">Validade</label><input type="date" class="cp" value="2027-01-30">${motivo('Motivo (obrigatório)', 'mitigação e até quando corrige')}`, pe('Enviar pedido')); exigirMotivo(); $('[data-ok]').onclick = () => concluir(); },
  lote() { gaveta('Aceitar todos os bloqueantes', `<p class="txt">Cada achado vira uma Exceção própria, com prazo, nome e motivo.</p><label class="marca"><input type="checkbox" checked disabled>CVE-2026-40112 · Npgsql · Crítica</label><label class="rt">Validade</label><input type="date" class="cp" value="2027-01-30">${motivo('Motivo (obrigatório)', 'por que aceitar')}`, pe('Criar Exceções')); exigirMotivo(); $('[data-ok]').onclick = () => concluir('qa'); },
  reexecutar() { gaveta('Reexecutar o deploy', `<p class="txt">Roda de novo a pipeline do HML com o mesmo Artefato.</p>${motivo('Motivo (obrigatório)', 'ex.: readiness corrigido no cluster')}`, pe('Reexecutar')); exigirMotivo(); $('[data-ok]').onclick = () => concluir('gitlab'); },
  nota(_, codigo) { const f = FATIAS.find(x => x.c === codigo); gaveta(`${f.c} · ${f.t}`, `<p class="txt">${f.nota}</p><label class="rt">No GitLab</label><div style="display:grid;gap:8px">${gitlab('issue #' + f.issue)}${gitlab('MR !' + f.mr + ' mergeada')}${gitlab('spec')}</div>`, `<button class="btn g" data-fecha>Fechar</button>`); $$('[data-gv] [data-fecha]').forEach(x => x.onclick = fecharGaveta); },
  copiar(b, c) { navigator.clipboard?.writeText(`/fatia ${c}-L`); b.textContent = 'Copiado'; },
  log() {}, painel() { location.href = 'prototipo-painel-fatias.html'; }, hotfix() { location.href = 'prototipo-pedir-hotfix.html'; },
};

/* liga os botões que o desenho acabou de criar */
function ligar() {
  $$('[data-acao]').forEach(b => b.onclick = e => { e.stopPropagation(); ACOES[b.dataset.acao]?.(b, b.dataset.cod); });
  $$('[data-marcar]').forEach(x => x.onchange = () => {
    const [c, p] = x.dataset.marcar.split(':'), f = FATIAS.find(y => y.c === c), atual = new Set(S.marcadas[c] || []);
    if (p === '*') S.marcadas[c] = x.checked ? [...f.p] : [];
    else {
      x.checked ? atual.add(p) : atual.delete(p);
      if (p === 'front' && x.checked) atual.add('api');        // nunca só o front (ADR-0029)
      if (p === 'api' && !x.checked) atual.delete('front');
      S.marcadas[c] = [...atual];
    }
    desenha();
  });
}

/* desenho: cada página define render() */
function cabecalho() {
  const [t, i, x] = estadoDaEntrega();
  return `<div class="crumb">${ic('grid')}Valuto ${ic('chev')} Entregas ${ic('chev')} E-12</div>
    <div class="head"><h1>Notificações de limite e resumo mensal ${pill(t, i, x)}</h1><div class="acoes-topo">${acoesDaEntrega()}</div></div>
    <div class="meta"><span class="mono">E-12</span><span>${ic('tag')}<span class="mono">api 3.8.0 · front 2.1.0</span> ${emProducao('api') ? '' : '(previstas)'}</span><span>${ic('list')}3 Fatias</span><span>Daniel · há 3 dias</span><span><a class="lk" href="prototipo-auditoria.html">${ic('clock')}auditoria</a></span></div>`;
}
function desenha() {
  document.body.classList.toggle('pecas', S.pecas);
  $('[data-tela]').innerHTML = cabecalho() + render();
  ligar();
}
function mudar(c) { S.cen = c; S.excluidas = []; history.replaceState(0, '', '#c=' + c); $('[data-cen]').value = c; atualizaLinks(); desenha(); }
function atualizaLinks() { $$('.propostas a').forEach(a => a.href = a.dataset.arq + '#c=' + S.cen); }
function iniciar(letra) {
  $('main').insertAdjacentHTML('afterbegin', `<div class="demo-barra">
    <label>Cenário <select data-cen>${Object.entries(CEN).map(([k, v]) => `<option value="${k}" ${k === S.cen ? 'selected' : ''}>${v.nome}</option>`).join('')}</select></label>
    <label>Ver como <select data-quem>${Object.entries(QUEM).map(([k, q]) => `<option value="${k}">${q.nome} · ${q.rot}</option>`).join('')}</select></label>
    <label><input type="checkbox" data-pecas>mostrar o código das peças</label>
    <span>dados fictícios</span>
    <span class="propostas">${['a', 'b', 'c'].map(l => `<a data-arq="entrega-${l}.html" class="${l === letra ? 'on' : ''}">Proposta ${l.toUpperCase()}</a>`).join('')}</span></div>`);
  $('[data-cen]').onchange = e => mudar(e.target.value);
  $('[data-quem]').onchange = e => { S.quem = e.target.value; desenha(); };
  $('[data-pecas]').onchange = e => { S.pecas = e.target.checked; desenha(); };
  atualizaLinks(); desenha();
}
