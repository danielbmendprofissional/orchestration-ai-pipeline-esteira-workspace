// Dados, cenários e peças dos três protótipos de falha (falha-a/b/c.html). Referência visual, dados fictícios.
const ico = (n, extra = '') => `<svg class="i ${extra}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

const ESTADO = {
  ok: { icone: 'ok', classe: 'ok', texto: 'Concluído' },
  rodando: { icone: 'run', classe: 'run', texto: 'Em execução' },
  falhou: { icone: 'fail', classe: 'bad', texto: 'Falhou' },
  aviso: { icone: 'alert', classe: 'run', texto: 'Sem registro' },
  espera: { icone: 'none', classe: 'none', texto: 'Não rodou' },
};

const passo = (nome, estado, linhas = []) => ({ nome, estado, linhas });

// Um cenário = o que está acontecendo agora. `execucoes` vem da mais recente para a mais antiga.
const CENARIOS = {
  qa: {
    nome: '1. Falhou no QA (smoke)',
    etapa: 'QA', entrega: 'Em andamento', fatia: 'Em execução',
    atual: {
      titulo: 'O front não passou no smoke do QA', acao: 'Publicar em QA', projeto: 'apresentacao-frontend', quando: 'hoje, 16:42', retry: 'Reexecutar o deploy',
      depois: 'O QA do front foi concluído. A Entrega segue para o HML.',
      passos: [passo('Imagem', 'ok'), passo('Deploy', 'ok'), passo('Smoke', 'falhou', ['[ERRO] GET /health respondeu 503 depois de 5 tentativas', '[ERRO] smoke reprovado em https://qa.apresentacao.localhost:8444']), passo('Registrar na Esteira', 'espera')],
    },
  },
  flag: {
    nome: '2. Falhou ao liberar (flag)',
    etapa: 'Liberação', entrega: 'Publicada, aguardando Liberação', fatia: 'Falha ao liberar',
    atual: {
      titulo: 'A Fatia B9 não foi ligada em produção', acao: 'Ligar a Fatia B9', projeto: 'apresentacao-api', quando: 'hoje, 17:05', retry: 'Reexecutar a liberação',
      depois: 'A Fatia B9 está ligada em produção.',
      passos: [passo('Conferir a Entrega', 'ok'), passo('Aplicar flag', 'falhou', ['[ERRO] o Argo não sincronizou apresentacao-api-prd em 300 s']), passo('Registrar na Esteira', 'espera')],
    },
  },
  registro: {
    nome: '3. Liberada, sem registro',
    etapa: 'Liberação', entrega: 'Concluída', fatia: 'Liberada',
    atual: {
      titulo: 'A Fatia B9 está liberada, mas o resultado não foi registrado', acao: 'Ligar a Fatia B9', projeto: 'apresentacao-frontend', quando: 'hoje, 17:12', retry: 'Registrar o resultado de novo', aviso: true,
      depois: 'Resultado registrado. Nada foi publicado de novo.',
      passos: [passo('Conferir a Entrega', 'ok'), passo('Aplicar flag', 'ok'), passo('Smoke', 'ok'), passo('Registrar na Esteira', 'aviso', ['[ERRO] A Esteira recusou (ou não respondeu): HTTP 422 pipeline.processo-nao-suportado'])],
    },
  },
  desligando: {
    nome: '4. Desligando uma Fatia',
    etapa: 'Liberação', entrega: 'Concluída', fatia: 'Desligando',
    atual: {
      titulo: 'Desligando a Fatia B9 em produção', acao: 'Desligar a Fatia B9', projeto: 'apresentacao-api', quando: 'agora', andando: true,
      depois: 'A Fatia B9 está desligada em produção.',
      passos: [passo('Conferir o pedido', 'ok'), passo('Aplicar flag', 'rodando'), passo('Smoke', 'espera'), passo('Registrar na Esteira', 'espera')],
    },
  },
};

const ANTERIORES = [
  { acao: 'Publicar em produção', projeto: 'apresentacao-frontend', quando: 'hoje, 16:55', ordem: 3, passos: [passo('Imagem', 'ok'), passo('Deploy', 'ok'), passo('Smoke', 'ok'), passo('Registrar na Esteira', 'ok')] },
  { acao: 'Publicar em produção', projeto: 'apresentacao-api', quando: 'hoje, 16:51', ordem: 2, passos: [passo('Imagem', 'ok'), passo('Deploy', 'ok'), passo('Smoke', 'ok'), passo('Registrar na Esteira', 'ok')] },
  { acao: 'Publicar em QA', projeto: 'apresentacao-api', quando: 'hoje, 16:30', ordem: 1, passos: [passo('Imagem', 'ok'), passo('Deploy', 'ok'), passo('Smoke', 'ok'), passo('Registrar na Esteira', 'ok')] },
];

let cenario = (location.hash.slice(1) in CENARIOS) ? location.hash.slice(1) : 'qa';
let atual;
const carregarCenario = () => { atual = structuredClone(CENARIOS[cenario].atual); };
carregarCenario();

const situacao = (x) => x.passos.some((p) => p.estado === 'falhou') ? 'falhou'
  : x.passos.some((p) => p.estado === 'rodando') ? 'rodando'
  : x.passos.some((p) => p.estado === 'aviso') ? 'aviso' : 'ok';

const status = (estado) => `<span class="stat ${ESTADO[estado].classe}">${ico(ESTADO[estado].icone, estado === 'rodando' ? 'spin' : '')}${ESTADO[estado].texto}</span>`;
const linkPipeline = (x) => `<a class="btn g sm" href="#${cenario}" onclick="avisar('Abriria a pipeline de ${x.projeto} no GitLab, em outra aba.');return false">Pipeline de ${x.projeto} ${ico('ext')}</a>`;
const erros = (x) => {
  const linhas = x.passos.flatMap((p) => p.linhas);
  return linhas.length ? `<pre class="erro-log" tabindex="0" aria-label="Mensagem de erro">${linhas.join('\n')}</pre>` : '';
};
const botaoRetry = (x, classe = 'p') => (situacao(x) === 'falhou' || situacao(x) === 'aviso')
  ? `<button type="button" class="btn ${classe} sm" onclick="tentarDeNovo()">${x.retry}</button>` : '';

// O retry roda os passos que faltam, um por vez; a tela atual se redesenha a cada um.
function tentarDeNovo() {
  const pendentes = atual.passos.filter((p) => p.estado !== 'ok');
  let n = 0;
  const avancar = () => {
    pendentes[n - 1] && (pendentes[n - 1].estado = 'ok', pendentes[n - 1].linhas = []);
    if (pendentes[n]) { pendentes[n].estado = 'rodando'; pendentes[n].linhas = []; n++; desenhar(); setTimeout(avancar, 1200); }
    else { atual.concluida = true; desenhar(); avisar(atual.depois); }
  };
  avancar();
}

function avisar(texto) {
  document.querySelector('.toast')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div class="toast" role="status">${texto}</div>`);
  setTimeout(() => document.querySelector('.toast')?.remove(), 3500);
}

function cabecalho(opcao) {
  const c = CENARIOS[cenario];
  const feito = atual.concluida;
  const fatia = feito ? (cenario === 'desligando' ? 'Desligada' : cenario === 'qa' ? 'Em execução' : 'Liberada') : c.fatia;
  const etapas = ['Abertura', 'QA', 'HML', 'PRD', 'Liberação'];
  const aqui = etapas.indexOf(c.etapa);
  const estadoDaAtual = feito ? 'ok' : situacao(atual);
  return `
    <div class="crumb">${ico('layers')}Entregas <span>/</span> Apresentação
      <div class="demo"><label for="cen">Cenário</label><select id="cen" onchange="trocar(this.value)">${Object.entries(CENARIOS).map(([k, v]) => `<option value="${k}" ${k === cenario ? 'selected' : ''}>${v.nome}</option>`).join('')}</select>
        <span>Opção</span>${['a', 'b', 'c'].map((o) => `<a class="f ${o === opcao ? 'on' : ''}" href="falha-${o}.html#${cenario}">${o.toUpperCase()}</a>`).join('')}</div></div>
    <div class="head"><h1>B9 · Ambiente da API na tela</h1><span class="pill">${c.entrega}</span></div>
    <ol class="trilha" aria-label="Etapas">${etapas.map((e, i) => {
      const est = i < aqui ? 'ok' : i > aqui ? 'espera' : estadoDaAtual;
      return `<li class="${ESTADO[est].classe}" ${i === aqui ? 'aria-current="step"' : ''}>${ico(ESTADO[est].icone, est === 'rodando' ? 'spin' : '')}${e}</li>`;
    }).join('')}</ol>
    <p class="txt linha-fatia">Fatia B9: <strong>${fatia}</strong></p>`;
}

function trocar(k) { cenario = k; location.hash = k; carregarCenario(); desenhar(); }
window.addEventListener('hashchange', () => { const k = location.hash.slice(1); if (k in CENARIOS && k !== cenario) trocar(k); });

document.head.insertAdjacentHTML('beforeend', `<style>
[hidden]{display:none!important}
a{color:var(--blue-tx)}.btn{text-decoration:none}.btn.g{color:var(--tx)}.demo a.f{padding:2px 10px;font-size:12px;text-decoration:none}
.trilha{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0 0 12px}
.trilha li{display:flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid var(--ln);border-radius:10px;background:var(--s1);color:var(--di);font-weight:600;font-size:13px}
.trilha li.ok{color:var(--ok-tx)}.trilha li.bad{color:var(--bad-tx);border-color:var(--bad-ln);background:var(--bad-bg)}.trilha li.run{color:var(--run-tx);border-color:var(--run-ln);background:var(--run-bg)}
.linha-fatia{margin-bottom:18px}
.erro-log{margin:0;padding:12px 14px;border:1px solid var(--bad-ln);border-radius:8px;background:#000;color:var(--bad-tx);font:12.5px/1.6 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere}
.passos{display:flex;flex-wrap:wrap;gap:6px 22px;list-style:none;padding:0;margin:0}
.passos li{display:flex;align-items:center;gap:8px;font-size:13px}
.passos.coluna{flex-direction:column;gap:0}.passos.coluna li{padding:10px 0;border-bottom:1px solid var(--ln);justify-content:space-between}
.bloco{display:grid;gap:14px;padding:18px 20px}
.acoes-l{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.toast{position:fixed;right:20px;bottom:70px;z-index:30;max-width:360px;padding:12px 16px;border:1px solid var(--ln2);border-radius:10px;background:var(--s3);font-size:13px;box-shadow:0 12px 30px #000c}
</style>`);

const listaDePassos = (x, coluna = false) => `<ul class="passos ${coluna ? 'coluna' : ''}">${x.passos.map((p) => `<li><span>${p.nome}</span>${status(p.estado)}</li>`).join('')}</ul>`;
