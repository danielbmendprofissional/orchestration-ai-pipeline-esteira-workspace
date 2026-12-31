// Dados e peças dos três protótipos de Exceções em lote. Só referência visual. Carrega depois de comum.js.
const ic = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

document.head.insertAdjacentHTML('beforeend', `<style>
[hidden]{display:none!important}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--blue-tx);outline-offset:2px}
.gv{display:flex;flex-direction:column;padding:0}
.gv-corpo{flex:1;overflow-y:auto;padding:22px 24px}
.gv-pe{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;padding:14px 24px;border-top:1px solid var(--ln)}
.gv-pe .esq{margin-right:auto}
.cp{width:100%;padding:8px 11px;border-radius:8px;border:1px solid var(--ln2);background:var(--s2);color:var(--tx);font:inherit}
.cp:focus{outline:0;border-color:var(--blue2);box-shadow:0 0 0 3px #0a4ee433}
textarea.cp{min-height:84px;resize:vertical}
.rt{display:block;font-size:12px;font-weight:600;color:var(--mu);margin:14px 0 6px}
input[type=checkbox],input[type=radio]{width:16px;height:16px;accent-color:var(--blue2);flex:none}
input[type=checkbox]:disabled{opacity:.35;cursor:not-allowed}
.demo-barra{display:flex;gap:10px 16px;align-items:center;flex-wrap:wrap;margin:-6px 0 14px;padding:8px 12px;border:1px dashed var(--ln2);border-radius:10px;font-size:12px;color:var(--di)}
.demo-barra label{max-width:100%;min-width:0}.demo-barra select{min-width:0;max-width:100%;background:var(--s2);color:var(--tx2);border:1px solid var(--ln2);border-radius:6px;padding:4px 8px;font:inherit}
.demo-barra .propostas{display:flex;gap:4px;margin-left:auto}
.demo-barra .propostas a{padding:4px 10px;border-radius:6px;border:1px solid var(--ln2);color:var(--tx2);text-decoration:none}
.demo-barra .propostas a.on{border-color:var(--blue2);background:var(--blue-bg);color:#fff}
.demo-barra label{display:flex;gap:6px;align-items:center}
.pecas [data-peca]{position:relative;outline:1px dashed var(--blue-tx);outline-offset:4px}
.pecas [data-peca]::after{content:attr(data-peca);position:absolute;top:-13px;right:6px;background:var(--blue);color:#fff;font:600 11px var(--mono);padding:1px 7px;border-radius:6px;z-index:6}
h1{margin:6px 0 16px}
.tit{font-weight:600}
.sub2{color:var(--di);font-size:12.5px}
.quando{font-size:12.5px;font-weight:600}.quando.run{color:var(--run-tx)}.quando.bad{color:var(--bad-tx)}.quando.mu{color:var(--di);font-weight:400}
.cad{display:grid;place-items:center;width:16px;height:16px;color:var(--di)}
.res-l{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px solid var(--ln);font-size:13px}
.res-l:last-child{border-bottom:0}
.vazio{padding:28px;text-align:center;color:var(--mu)}
</style>`);

const APPS = ['Apresentação', 'Valuto', 'Cobrança Pix'];
/* dias: quanto falta para vencer (negativo = vencida) */
let EXC = [
  ['SEC-2311', 'Imagem base com libssl3 desatualizada', 'Trivy · CVE-2026-28802', 'alta', 0, 'ra', 0, 'QA · HML · PRD'],
  ['SEC-2312', 'Cabeçalho Content-Security-Policy ausente', 'ZAP · 10038', 'alta', 0, 'ra', 0, 'QA · HML · PRD'],
  ['SEC-2313', 'Container sem limite de memória', 'Checkov · CKV_K8S_13', 'alta', 0, 'ra', 0, 'QA · HML · PRD'],
  ['SEC-2314', 'SQL montado com interpolação', 'Opengrep · csharp-sqli', 'alta', 0, 'fp', 0, 'QA · HML'],
  ['SEC-2291', 'Path traversal no upload de comprovante', 'Opengrep · path-traversal', 'alta', 1, 'fp', 4, 'QA · HML · PRD'],
  ['SEC-2294', 'JWT sem validação de audience', 'agente security · auth.jwt', 'alta', 1, 'fp', 92, 'QA · HML · PRD'],
  ['SEC-2287', 'Deserialização insegura', 'Opengrep · insecure-deserialization', 'critica', 2, 'ra', -3, 'QA'],
  ['SEC-2302', 'TLS 1.0 habilitado no ingress', 'ZAP · 10026', 'alta', 2, 'ra', 11, 'HML'],
].map(([id, t, f, s, app, tipo, dias, amb]) => ({ id, t, f, s, app: APPS[app], tipo, dias, amb, estado: 'ativa', ped: false }));

const QUEM = { mor: 'Daniel · MOR', tecnico: 'Bruno Lima · Aprovador técnico (Valuto)', membro: 'Diego Rocha · Membro' };
const S = { quem: 'mor', sel: new Set(), pecas: false, q: '', app: '' };
/* cadeado: por que esta linha não entra no lote */
function trava(e) {
  if (e.estado === 'revogada') return 'Já revogada';
  if (e.ped) return 'A renovação já foi pedida e espera aprovação';
  if (S.quem === 'membro') return 'Só o Aprovador técnico ou o MOR renovam e revogam';
  if (S.quem === 'tecnico' && e.app !== 'Valuto') return 'Você não é Aprovador técnico desta Aplicação';
  return '';
}
const SEV = { critica: ['Crítica', 'bad'], alta: ['Alta', 'run'] };
const sev = s => `<span class="pill ${SEV[s][1]}">${SEV[s][0]}</span>`;
const TIPO = { fp: ['Falso positivo', 180], ra: ['Risco aceito', 90] };
function quando(e) {
  if (e.estado === 'revogada') return `<span class="quando mu">revogada agora</span>`;
  if (e.ped) return `<span class="quando mu">renovação pedida</span>`;
  if (e.dias < 0) return `<span class="quando bad">${ic('fail')} venceu há ${-e.dias} dias</span>`;
  if (e.dias === 0) return `<span class="quando bad">${ic('alert')} vence hoje</span>`;
  if (e.dias <= 14) return `<span class="quando run">${ic('wait')} vence em ${e.dias} dias</span>`;
  return `<span class="quando mu">vence em ${e.dias} dias</span>`;
}
const caixa = e => trava(e)
  ? `<span class="cad" title="${trava(e)}" role="img" aria-label="${trava(e)}">${ic('lock')}</span>`
  : `<input type="checkbox" data-sel="${e.id}" ${S.sel.has(e.id) ? 'checked' : ''} aria-label="Selecionar ${e.id}">`;
const visiveis = () => EXC.filter(e => (!S.app || e.app === S.app) && (e.id + e.t + e.f).toLowerCase().includes(S.q.toLowerCase()));
const marcaveis = l => l.filter(e => !trava(e));
const selecionadas = () => EXC.filter(e => S.sel.has(e.id) && !trava(e));
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function gaveta(titulo, corpo, pe) {
  fecharGaveta();
  document.body.insertAdjacentHTML('beforeend', `<div data-gv><div class="veu" data-fecha></div><aside class="gaveta gv" role="dialog" aria-modal="true" aria-label="${titulo}">
    <div class="gv-corpo"><div class="dh"><h2 style="margin:0">${titulo}</h2><button class="x" data-fecha aria-label="Fechar">${ic('x')}</button></div>${corpo}</div><div class="gv-pe">${pe}</div></aside></div>`);
  $$('[data-gv] [data-fecha]').forEach(x => x.onclick = fecharGaveta);
  $('[data-gv] .x').focus();
}
function fecharGaveta() { $('[data-gv]')?.remove(); }
addEventListener('keydown', e => { if (e.key === 'Escape') fecharGaveta(); });

/* campos do lote: servem à gaveta (A e B) e ao painel fixo (C) */
function campos(acao) {
  const l = selecionadas(), max = Math.min(...l.map(e => TIPO[e.tipo][1]), 180);
  if (acao === 'renovar') return `<label class="rt" for="val">Nova validade, em dias (no máximo ${max} para esta seleção)</label><input id="val" type="number" class="cp" min="1" max="${max}" value="${Math.min(90, max)}" data-dias>
    <label class="rt" for="mot">Motivo (vale para todas)</label><textarea id="mot" class="cp" data-motivo placeholder="mitigação e até quando corrige"></textarea>
    <p class="txt" style="margin-top:10px">${ic('alert')} Cada uma vira um pedido próprio, que outra pessoa aprova (o MOR pode, como autoaprovação).</p>`;
  return `<label class="rt" for="mot">Motivo (vale para todas)</label><textarea id="mot" class="cp" data-motivo placeholder="ex.: corrigido na versão nova"></textarea>
    <p class="txt" style="margin-top:10px">${ic('alert')} Revogar vale na hora: o achado volta a barrar o deploy. Não dá para desfazer.</p>`;
}
function ligarCampos(raiz, acao) {
  const t = raiz.querySelector('[data-motivo]'), d = raiz.querySelector('[data-dias]'), b = raiz.querySelector('[data-ok]');
  const v = () => {
    const falta = t.value.trim().length < 20 ? 'Escreva o motivo (mín. 20 caracteres)' : d && !(+d.value >= 1 && +d.value <= +d.max) ? 'Ajuste a validade' : '';
    b.disabled = !!falta; b.title = falta;
  };
  t.oninput = v; if (d) d.oninput = v; v();
  b.onclick = () => aplicar(acao);
}
function aplicar(acao) {
  const l = selecionadas();
  l.forEach(e => { if (acao === 'revogar') e.estado = 'revogada'; else e.ped = true; });
  S.sel.clear(); desenha();
  gaveta(acao === 'revogar' ? plural(l.length, 'Exceção revogada', 'Exceções revogadas') : plural(l.length, 'renovação pedida', 'renovações pedidas'),
    l.map(e => `<div class="res-l"><span class="stat ok">${ic('ok')}</span><div><div class="tit">${e.t}</div><div class="sub2"><span class="mono">${e.id}</span> · ${e.app} · ${acao === 'revogar' ? 'o achado volta a barrar' : 'aguardando aprovação'}</div></div></div>`).join('')
    + `<p class="txt" style="margin-top:12px">Se alguma falhar, ela fica marcada aqui com o motivo e continua selecionada; as outras valem.</p>`,
    '<button class="btn p" data-fecha>Entendi</button>');
}
function abrirLote(acao) {
  const n = selecionadas().length;
  gaveta(`${acao === 'renovar' ? 'Renovar' : 'Revogar'} ${plural(n, 'Exceção', 'Exceções')}`,
    selecionadas().map(e => `<div class="res-l">${sev(e.s)}<div><div class="tit">${e.t}</div><div class="sub2"><span class="mono">${e.id}</span> · ${e.app} · ${e.amb}</div></div></div>`).join('') + campos(acao),
    `<button class="btn g esq" data-fecha>Voltar</button><button class="btn ${acao === 'revogar' ? 'd' : 'p'}" data-ok>${acao === 'renovar' ? 'Pedir renovação' : 'Revogar'}</button>`);
  ligarCampos($('[data-gv]'), acao);
}
const botoesLote = () => {
  const n = selecionadas().length, d = n ? '' : 'disabled title="Selecione ao menos uma"';
  return `<button class="btn d" data-lote="revogar" ${d}>${ic('x')}Revogar</button><button class="btn p" data-lote="renovar" ${d}>${ic('clock')}Renovar</button>`;
};
function ligar() {
  $$('[data-sel]').forEach(x => x.onchange = () => { x.checked ? S.sel.add(x.dataset.sel) : S.sel.delete(x.dataset.sel); desenha(); });
  $$('[data-grupo]').forEach(x => {
    const ids = x.dataset.grupo.split(' ').filter(Boolean);
    const n = ids.filter(i => S.sel.has(i)).length;
    x.checked = !!ids.length && n === ids.length; x.indeterminate = n > 0 && n < ids.length; x.disabled = !ids.length;
    x.onchange = () => { ids.forEach(i => x.checked ? S.sel.add(i) : S.sel.delete(i)); desenha(); };
  });
  $$('[data-lote]').forEach(b => b.onclick = () => abrirLote(b.dataset.lote));
  const q = $('[data-q]'); if (q) q.oninput = () => { S.q = q.value; desenha(); const n = $('[data-q]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  const a = $('[data-app]'); if (a) a.onchange = () => { S.app = a.value; desenha(); };
}
const filtros = () => `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
  <input type="search" class="cp" style="flex:0 1 300px" data-q value="${S.q}" placeholder="Buscar por achado, regra ou código" aria-label="Buscar exceção">
  <select class="cp" style="width:auto" data-app aria-label="Aplicação"><option value="">Todas as aplicações</option>${APPS.map(a => `<option ${a === S.app ? 'selected' : ''}>${a}</option>`).join('')}</select></div>`;

function desenha() {
  document.body.classList.toggle('pecas', S.pecas);
  $('[data-tela]').innerHTML = `<div class="crumb">${ic('shield')}Exceções</div><h1>Exceções</h1>${render()}`;
  ligar();
}
function iniciar(letra) {
  $('main').insertAdjacentHTML('afterbegin', `<div class="demo-barra"><label>Ver como <select data-quem>${Object.entries(QUEM).map(([k, q]) => `<option value="${k}">${q}</option>`).join('')}</select></label>
    <label><input type="checkbox" data-pecas>mostrar o código das peças</label><span>dados fictícios</span>
    <span class="propostas">${['a', 'b', 'c'].map(l => `<a href="excecoes-lote-${l}.html" class="${l === letra ? 'on' : ''}">Proposta ${l.toUpperCase()}</a>`).join('')}</span></div>`);
  $('[data-quem]').onchange = e => { S.quem = e.target.value; S.sel.clear(); desenha(); };
  $('[data-pecas]').onchange = e => { S.pecas = e.target.checked; desenha(); };
  desenha();
}
