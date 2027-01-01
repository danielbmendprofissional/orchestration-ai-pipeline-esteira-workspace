// Dados, tela e gaveta dos protótipos do Atalho (atalho-a/b/c.html). Referência visual, dados fictícios.
// Cada opção define só o miolo da escolha: window.OPCAO = { corpo() }. A escolha fica em `pular` ("projeto:etapa").
const ico = (n, extra = '') => `<svg class="i ${extra}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

document.body.insertAdjacentHTML('afterbegin', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="i-pular" viewBox="0 0 24 24"><path d="m4 5 9 7-9 7zM13 5l9 7-9 7z"/></symbol></svg>');
document.head.insertAdjacentHTML('beforeend', `<style>
.cenarios{display:flex;gap:8px;align-items:center;border:1px dashed var(--ln2);border-radius:10px;padding:10px 12px;margin-bottom:18px;font-size:12px;color:var(--di)}
.cenarios a{color:var(--blue-tx)}
.gaveta{width:min(600px,100%);display:flex;flex-direction:column;padding:0}
.g-corpo{flex:1;overflow-y:auto;padding:22px 24px}.g-pe{display:flex;justify-content:space-between;gap:8px;padding:14px 24px;border-top:1px solid var(--ln)}
.rotc{display:block;font-size:12px;font-weight:600;color:var(--tx2);margin:16px 0 6px}
.campo{width:100%;padding:8px 11px;border-radius:8px;border:1px solid var(--ln2);background:var(--s1);color:var(--tx);font:inherit}
.resumo-a{margin-top:14px;padding:12px 14px;border:1px solid var(--ln2);border-radius:10px;background:var(--s2);font-size:13px;color:var(--tx2)}
input[type=checkbox],input[type=radio]{width:16px;height:16px;accent-color:var(--blue2);cursor:pointer}
.lanes{display:grid;gap:14px}
.lanes .map{display:flex;gap:12px;min-width:0;align-items:stretch}
.lanes .st{width:112px;height:128px;flex:none}
button.st.pula{border-style:dashed;border-color:var(--blue2)}button.st.pula .ic{color:var(--blue-tx);background:var(--blue-bg)}
.tela-mapa{display:grid;gap:14px}.tela-mapa .fila{display:flex;gap:12px;align-items:center}
.tela-mapa .nome{width:200px;font-weight:600;font-size:13px}
</style>`);

const PROJETOS = [
  { id: 'api', nome: 'apresentacao-api', cor: 'var(--blue2)', etapas: ['QA'] },
  { id: 'front', nome: 'apresentacao-frontend', cor: 'var(--front)', etapas: ['QA'] },
  { id: 'worker', nome: 'apresentacao-worker', cor: 'var(--run)', etapas: ['QA', 'HML'] },
];
const chave = (p, e) => `${p.id}:${e}`;
const TODAS = PROJETOS.flatMap((p) => p.etapas.map((e) => chave(p, e)));
let pular = new Set(TODAS); // padrão: pular tudo até a produção, em todos os Projetos
let aberta = true, feito = false;

const alternar = (k) => { pular.has(k) ? pular.delete(k) : pular.add(k); desenhar(); };
const marcarTudo = () => { pular = new Set(TODAS); desenhar(); };

// Primeira etapa que o Projeto ainda roda.
const destino = (p) => p.etapas.find((e) => !pular.has(chave(p, e))) ?? 'produção';
const resumo = () => !pular.size ? 'Nada marcado: não há o que pular.'
  : PROJETOS.map((p) => { const fora = p.etapas.filter((e) => pular.has(chave(p, e))); return `<div><b>${p.nome}</b>: ${fora.length ? `pula ${fora.join(' e ')}, ` : 'não pula nada, '}${destino(p) === 'produção' ? 'vai para a produção' : `roda ${destino(p)}`}</div>`; }).join('');

function cartao(p, e) {
  const fora = feito && pular.has(chave(p, e));
  return `<div class="st ${fora ? 'void' : ''}" style="width:112px;height:128px"><span class="t">${e}</span><span class="ic">${ico(e === 'QA' ? 'flask' : 'server', 'lg')}</span><span class="s"><span class="stat none">${fora ? 'Pulada' : 'Não iniciado'}</span></span></div>`;
}

function desenhar() {
  document.getElementById('tela').innerHTML = `
    <div class="cenarios">Opção:${['a', 'b', 'c'].map((l) => `<a href="atalho-${l}.html">${l.toUpperCase()}</a>`).join(' ')}
      <span style="margin-left:auto">O apresentacao-worker é inventado, para mostrar um terceiro Projeto, com HML.</span></div>
    <div class="crumb">${ico('layers')} Entregas ${ico('chev')} Versão da API</div>
    <div class="head"><h1>Versão da API <span class="pill blue">${ico('wait')}Em andamento</span></h1>
      <button type="button" class="btn g" onclick="feito=false;aberta=true;desenhar()">${ico('pular')}Usar o Atalho</button></div>
    <section class="panel"><div class="ph"><h2><span class="ib">${ico('branch')}</span>Etapas</h2></div><div class="canvas tela-mapa">
      ${PROJETOS.map((p) => `<div class="fila"><span class="nome"><i class="sw" style="background:${p.cor}"></i> ${p.nome}</span>${p.etapas.map((e) => cartao(p, e)).join('')}<div class="st" style="width:112px;height:128px"><span class="t">PRD</span><span class="ic">${ico('rocket', 'lg')}</span><span class="s"><span class="stat none">Não iniciado</span></span></div></div>`).join('')}
    </div></section>
    ${aberta ? `<div class="veu" onclick="fechar()"></div>
    <aside class="gaveta" role="dialog" aria-modal="true" aria-label="Atalho">
      <div class="g-corpo">
        <div class="dh"><div><span class="pill run">${ico('pular')}Atalho</span><h2>Pular etapas até a produção</h2></div>
          <button type="button" class="x" aria-label="Fechar" onclick="fechar()">${ico('x')}</button></div>
        <p class="txt" style="margin-bottom:14px">O Atalho não pula o gate de segurança sem Exceção. Na produção a ordem continua: primeiro a API, depois quem depende dela.</p>
        ${window.OPCAO.corpo()}
        <label class="rotc" for="quem">Quem ordenou (obrigatório)</label><input class="campo" id="quem" value="Daniel">
        <label class="rotc" for="motivo">Motivo (obrigatório)</label><textarea class="campo" id="motivo" rows="3">Correção urgente pedida pelo cliente.</textarea>
      </div>
      <div class="g-pe"><button type="button" class="btn g" onclick="fechar()">Cancelar</button>
        <button type="button" class="btn p" ${pular.size ? '' : 'disabled title="Falta: marcar ao menos uma etapa"'} onclick="confirmar()">${ico('pular')}${pular.size === TODAS.length ? 'Pular tudo até a produção' : `Pular ${pular.size} ${pular.size === 1 ? 'etapa' : 'etapas'}`}</button></div>
    </aside>` : ''}`;
}
function fechar() { aberta = false; desenhar(); }
function confirmar() { feito = true; aberta = false; desenhar(); }
document.addEventListener('keydown', (e) => e.key === 'Escape' && fechar());
