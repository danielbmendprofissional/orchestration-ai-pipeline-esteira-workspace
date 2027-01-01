// Cenários e tela dos protótipos de aviso em pop-up (aviso-a/b/c.html). Referência visual, dados fictícios.
// Cada opção define só como o pop-up aparece: window.OPCAO = { letra, desenhar(avisos) }.
const ico = (n, extra = '') => `<svg class="i ${extra}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

document.head.insertAdjacentHTML('beforeend', `<style>
.cenarios{margin-right:390px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;border:1px dashed var(--ln2);border-radius:10px;padding:10px 12px;margin-bottom:18px;font-size:12px;color:var(--di)}
.cenarios a{color:var(--blue-tx)}.cenarios .sp{margin-left:auto}
.pops{position:fixed;top:16px;right:16px;z-index:20;width:min(380px,calc(100vw - 32px));display:flex;flex-direction:column;gap:10px}
.pop{position:relative;background:var(--s1);border:1px solid var(--ln2);border-radius:12px;box-shadow:0 18px 40px #000c,inset 0 1px 0 var(--hl);overflow:hidden;animation:entra .18s ease-out}
@keyframes entra{from{opacity:0;transform:translateX(16px)}}
@media (prefers-reduced-motion:reduce){.pop{animation:none}}
.pop.run{border-color:var(--run-ln)}.pop.bad{border-color:var(--bad-ln)}.pop.ok{border-color:var(--ok-ln)}
.pop .corpo{display:flex;gap:12px;padding:14px 44px 14px 16px;font-size:13px}
.pop .corpo>.i{margin-top:2px}
.pop.run .corpo>.i{color:var(--run-tx)}.pop.bad .corpo>.i{color:var(--bad-tx)}.pop.ok .corpo>.i{color:var(--ok-tx)}.pop.cinza .corpo>.i{color:var(--mu)}
.pop p{color:var(--tx2);margin:2px 0 0}.pop .btn{margin-top:10px}
.pop .fecha{position:absolute;top:8px;right:8px;width:28px;height:28px;display:grid;place-items:center;background:none;border:0;border-radius:6px;color:var(--mu)}
.pop .fecha:hover{color:var(--tx);background:var(--s3)}
.tempo{height:3px;background:var(--ln)}.tempo i{display:block;height:100%;background:var(--blue2);transform-origin:left}
.espera{display:flex;flex-direction:column;align-items:center;gap:6px}
.st .gira-g{width:44px;height:44px;border-radius:50%;border:3px solid var(--run-ln);border-top-color:var(--run-tx);animation:gira .8s linear infinite}
.excluida td{color:var(--mu)}
.head{justify-content:flex-start}
</style>`);

const AVISO = {
  flag: { tom: 'run', icone: 'run', gira: true, titulo: 'Desligando B10 em produção (apresentacao-api)', texto: 'Uma pipeline está aplicando o flag. A tela atualiza sozinha.', acao: 'Ver na Liberação' },
  gitlab: { tom: 'run', icone: 'run', gira: true, titulo: 'Aguardando o GitLab', texto: 'O pedido de publicar em QA foi enviado. A pipeline ainda não começou.' },
  falha: { tom: 'bad', icone: 'fail', titulo: 'A liberação da B10 falhou', texto: 'apresentacao-api não ficou saudável em produção em 300 s. A versão anterior continua no ar. Abra o erro para ver o passo que falhou e desligue o flag.', acao: 'Ver o erro' },
  main: { tom: 'run', icone: 'run', gira: true, titulo: 'A Entrega só abre com a main verde', texto: 'apresentacao-frontend: a pipeline da main está rodando.', acao: 'Ver pipeline' },
  excluida: { tom: 'ok', icone: 'ok', titulo: 'Fatia B10 excluída', texto: 'A issue de limpeza foi aberta.', acao: 'Ver a issue' },
};

const CENARIOS = {
  abertura: { nome: '1. Esperando o GitLab', avisos: ['gitlab'], pill: ['run', 'run', 'Em andamento'], qa: 'espera' },
  flag: { nome: '2. Desligando flag', avisos: ['flag'], pill: ['blue', 'run', 'Desligando flag'], qa: 'ok' },
  falha: { nome: '3. Falha (mensagem grande, 30 s)', avisos: ['falha'], pill: ['bad', 'fail', 'Falha ao liberar'], qa: 'ok' },
  varios: { nome: '4. Vários ao mesmo tempo', avisos: ['falha', 'main', 'flag'], pill: ['bad', 'fail', 'Falha ao liberar'], qa: 'ok' },
  excluida: { nome: '5. Fatia excluída', avisos: ['excluida'], pill: ['', 'x', 'Excluída'], qa: 'ok' },
};

let cenario = location.hash.slice(1) in CENARIOS ? location.hash.slice(1) : 'abertura';
let fila = [];
// Mensagem grande fica 30 s, as demais 15 s.
const duracao = (a) => (a.texto.length > 110 ? 30 : 15);

const giro = (a) => ico(a.icone, a.gira ? 'spin' : '');
const botao = (a) => (a.acao ? `<button type="button" class="btn g sm" onclick="alert('Abriria: ${a.acao}')">${a.acao}</button>` : '');
const xis = (chave) => `<button type="button" class="fecha" aria-label="Fechar aviso" onclick="fechar('${chave}')">${ico('x')}</button>`;
// A barra começa de onde o tempo já está, para o redesenho não reiniciar a contagem.
const barra = (a) => `<div class="tempo" aria-hidden="true"><i data-barra="${a.chave}" style="transform:scaleX(${a.resta / a.total})"></i></div>`;
const cartao = (a) => `<div class="pop ${a.tom}" role="${a.tom === 'bad' ? 'alert' : 'status'}" data-chave="${a.chave}">
  <div class="corpo">${giro(a)}<div><strong>${a.titulo}</strong><p>${a.texto}</p>${botao(a)}</div></div>${xis(a.chave)}${barra(a)}</div>`;

const etapa = (nome, estado) => {
  if (estado === 'espera') return `<div class="st run"><span class="t">${nome}</span><span class="gira-g" aria-hidden="true"></span><span class="s"><span class="stat run">Aguardando o GitLab</span></span></div>`;
  const ok = estado === 'ok';
  return `<div class="st ${ok ? 'done' : ''}"><span class="t">${nome}</span><span class="ic">${ico(ok ? 'ok' : 'none', 'lg')}</span><span class="s"><span class="stat ${ok ? 'ok' : 'none'}">${ok ? 'Concluído' : 'Não iniciado'}</span></span></div>`;
};

function tela() {
  const c = CENARIOS[cenario];
  const excluida = cenario === 'excluida';
  const [tom, icone, texto] = c.pill;
  document.getElementById('tela').innerHTML = `
    <div class="cenarios">Cenário:${Object.entries(CENARIOS).map(([k, v]) => `<button type="button" class="f ${k === cenario ? 'on' : ''}" onclick="trocar('${k}')">${v.nome}</button>`).join('')}
      <span class="sp">Opção:</span>${['a', 'b', 'c'].map((l) => `<a href="aviso-${l}.html#${cenario}">${l.toUpperCase()}</a>`).join(' ')}</div>
    <div class="crumb">${ico('layers')} Entregas ${ico('chev')} Versão da API</div>
    <div class="head"><h1>Versão da API <span class="pill ${tom}">${ico(icone, icone === 'run' ? 'spin' : '')}${texto}</span></h1><div class="acoes-topo" id="topo"></div></div>
    <div class="meta"><span>${ico('tag')}apresentacao-api 1.4.0 · apresentacao-frontend 1.8.0</span><span>${ico('list')}1 Fatia</span><span>Aberta por Dev esteira em 01/01/2027 18:47</span></div>
    <section class="panel"><div class="ph"><h2><span class="ib">${ico('branch')}</span>Etapas</h2></div>
      <div class="canvas"><div class="map curto">
        <div class="lname"><span><i class="sw" style="background:var(--blue2)"></i>apresentacao-api</span></div>
        ${etapa('Abertura', 'ok')}${etapa('QA', c.qa)}${etapa('PRD', c.qa === 'ok' ? 'ok' : 'nao')}
      </div></div></section>
    <section class="panel"><div class="ph"><h2><span class="ib">${ico('brief')}</span>Liberação</h2></div>
      ${excluida ? '<p class="txt" style="margin-bottom:12px">Nenhum botão aqui: a única Fatia desta Entrega foi excluída.</p>' : ''}
      <div class="box tw"><table><thead><tr><th>Fatia</th><th>Situação</th><th>${excluida ? 'Quem, quando e por quê' : ''}</th></tr></thead><tbody>
        <tr class="${excluida ? 'excluida' : ''}"><td>B10 · Versão da API</td>
          <td>${excluida ? `<span class="pill">${ico('trash')}Excluída</span>` : `<span class="pill ${tom}">${ico(icone)}${texto}</span>`}</td>
          <td>${excluida ? 'Dev esteira · 01/01/2027 19:12 · "Fatia de teste, não vai para o ar"' : ''}</td></tr>
      </tbody></table></div></section>`;
}

function pintar() { window.OPCAO.desenhar(fila); }
function fechar(chave) { fila = fila.filter((a) => a.chave !== chave); pintar(); }
function trocar(k) {
  cenario = k; history.replaceState(null, '', '#' + k);
  fila = CENARIOS[k].avisos.map((chave) => ({ ...AVISO[chave], chave, total: duracao(AVISO[chave]), resta: duracao(AVISO[chave]) }));
  tela(); pintar();
}

// O tempo para enquanto o mouse ou o teclado estão no pop-up: ninguém perde a mensagem no meio da leitura.
let parado = false;
setInterval(() => {
  if (parado || !fila.length) return;
  fila.forEach((a) => { a.resta -= 0.1; const b = document.querySelector(`[data-barra="${a.chave}"]`); if (b) b.style.transform = `scaleX(${Math.max(0, a.resta / a.total)})`; });
  if (fila.some((a) => a.resta <= 0)) { fila = fila.filter((a) => a.resta > 0); pintar(); }
}, 100);

function iniciar() {
  const pops = document.createElement('div');
  pops.className = 'pops'; pops.id = 'pops';
  pops.addEventListener('mouseenter', () => (parado = true));
  pops.addEventListener('mouseleave', () => (parado = false));
  pops.addEventListener('focusin', () => (parado = true));
  pops.addEventListener('focusout', () => (parado = false));
  document.body.appendChild(pops);
  trocar(cenario);
}
