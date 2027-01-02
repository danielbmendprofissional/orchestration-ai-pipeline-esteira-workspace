// Protótipos do rollback sem trava (rollback-a/b/c.html): filtros de Entregas, aviso na Abertura e Entrega revertida. Dados fictícios.
// Cada opção define window.OPCAO = { entregas(), abrir(), entrega() }.
const ico = (n, extra = '') => `<svg class="i ${extra}" aria-hidden="true"><use href="#i-${n}"/></svg>`;

document.head.insertAdjacentHTML('beforeend', `<style>
main{padding:24px 32px;min-width:0}
.cenarios{display:flex;gap:10px;flex-wrap:wrap;align-items:center;border:1px dashed var(--ln2);border-radius:10px;padding:10px 12px;margin-bottom:18px;font-size:12px;color:var(--di)}
.cenarios a{color:var(--blue-tx)}.cenarios a.on{color:#fff;font-weight:600}.cenarios .sp{margin-left:auto}
.titulo{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:16px}.titulo h1{font-size:30px}
.linha{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.chip{border:1px solid var(--ln2);background:var(--s1);border-radius:999px;padding:8px 14px}.chip.on{border-color:var(--blue2);background:var(--blue-bg)}
.chip b{margin-left:8px;background:var(--s3);border-radius:999px;padding:1px 8px;font-size:12px}.sep{width:1px;height:24px;background:var(--ln2)}
.cartao{background:var(--s1);border:1px solid var(--ln);border-radius:14px;padding:18px;margin-bottom:16px}.cartao h2{font-size:16px;margin-bottom:10px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:12px 10px;border-bottom:1px solid var(--ln)}th{color:var(--mu);font-weight:500;font-size:13px}
tr[data-ir]{cursor:pointer}tr[data-ir]:hover td{background:var(--s2)}
.pill{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--ln2);border-radius:999px;padding:3px 10px;font-size:12.5px;white-space:nowrap}
.pill.bad{border-color:var(--bad-ln);background:var(--bad-bg);color:var(--bad-tx)}.pill.run{border-color:var(--run-ln);background:var(--run-bg);color:var(--run-tx)}.pill.ok{border-color:var(--ok-ln);background:var(--ok-bg);color:var(--ok-tx)}
.aviso{border:1px solid var(--run-ln);background:var(--run-bg);border-radius:12px;padding:16px}.aviso p{color:var(--tx2);margin-top:4px}
dl.d{display:grid;grid-template-columns:150px 1fr;gap:6px 12px;margin-top:10px;font-size:13px}dl.d dt{color:var(--mu)}
.confirma{display:flex;gap:10px;align-items:flex-start;margin-top:14px;cursor:pointer}.confirma input{width:18px;height:18px}
.bt{border:1px solid var(--ln2);background:var(--s2);border-radius:10px;padding:10px 16px;font-weight:600}.bt.p{background:var(--blue);border-color:var(--blue)}.bt:disabled{opacity:.4;cursor:not-allowed}
.veu{position:fixed;inset:0;background:#000b;display:grid;place-items:center;z-index:20}.veu>div{width:min(520px,calc(100vw - 32px));background:var(--s1);border:1px solid var(--ln2);border-radius:16px;padding:22px}
.acoes{display:flex;gap:10px;justify-content:flex-end;margin-top:18px}
.mapa{display:grid;grid-template-columns:150px repeat(4,1fr);gap:12px;align-items:stretch}.no{border:1px solid var(--ln2);border-radius:12px;padding:14px;text-align:center;background:var(--s2)}
.no.rev{border-color:var(--bad-ln);background:var(--bad-bg)}.no small{display:block;color:var(--mu);margin-top:6px}
.tl{list-style:none;padding:0;border-left:2px solid var(--ln2);margin-left:8px}.tl li{position:relative;padding:0 0 16px 18px}.tl li::before{content:'';position:absolute;left:-6px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--ln2)}.tl li.bad::before{background:var(--bad)}.tl small{color:var(--mu);display:block}
</style>`);

const RB = { quando: '01/01/2027 19:11', quem: 'Dev esteira', motivo: 'apresentacao-api não ficou saudável em produção', fatias: 'B10 · Versão da API', projetos: 'apresentacao-api 1.4.0 → 1.3.0 · apresentacao-frontend 1.8.0 → 1.7.0' };
const dados = `<dl class="d"><dt>Quando</dt><dd>${RB.quando}</dd><dt>Quem pediu</dt><dd>${RB.quem}</dd><dt>Motivo</dt><dd>${RB.motivo}</dd><dt>Fatias</dt><dd>${RB.fatias}</dd><dt>Produção voltou</dt><dd>${RB.projetos}</dd></dl>`;

const ENTREGAS = [
  { n: 'Saudação da API', v: 'api 1.5.0 · front 1.9.0', grupo: 'abertas', estado: ['run', 'run', 'Em andamento'] },
  { n: 'Versão da API', v: 'api 1.4.0 · front 1.8.0', grupo: 'concluidas', estado: ['bad', 'fail', 'Concluída com rollback'], rb: true, excluida: true },
  { n: 'Hotfix: texto do selo', v: 'front 1.6.1', grupo: 'concluidas', estado: ['ok', 'ok', 'Concluída'], hotfix: true },
  { n: 'Ambiente da API', v: 'api 1.3.0 · front 1.7.0', grupo: 'concluidas', estado: ['ok', 'ok', 'Concluída'] },
  { n: 'Cartão de boas-vindas', v: 'front 1.4.0', grupo: 'canceladas', estado: ['', 'x', 'Cancelada'] },
];
const pill = ([tom, i, t]) => `<span class="pill ${tom}">${ico(i)}${t}</span>`;
const marcas = (e) => `${e.hotfix ? ' <span class="pill run">Hotfix</span>' : ''}${e.excluida ? ' <span class="pill">Fatia excluída</span>' : ''}`;
const linha = (e) => `<tr data-ir="${e.rb ? 'entrega' : ''}"><td><b>${e.n}</b>${marcas(e)}</td><td>${e.v}</td><td>${pill(e.estado)}</td></tr>`;
const tabela = (lista) => lista.length ? `<div class="cartao"><table><thead><tr><th>Entrega</th><th>Versões</th><th>Estado</th></tr></thead><tbody>${lista.map(linha).join('')}</tbody></table></div>` : '<div class="cartao">Nenhuma Entrega com esses filtros.</div>';
const chip = (id, rotulo, n, on, attr = 'data-filtro') => `<button class="chip ${on ? 'on' : ''}" ${attr}="${id}" aria-pressed="${on}">${rotulo}<b>${n}</b></button>`;
const topo = (t) => `<div class="titulo"><h1>${t}</h1></div>`;

const E = { filtro: 'abertas', extra: null, confirmado: false, dialogo: false };
function desenhar() {
  const tela = location.hash.slice(1) || 'entregas';
  const nomes = [['entregas', '1. Lista de Entregas'], ['abrir', '2. Abrir Entrega'], ['entrega', '3. Entrega revertida']];
  document.getElementById('tela').innerHTML = `<div class="cenarios">${window.OPCAO.nome}${nomes.map(([id, n]) => `<a href="#${id}" class="${id === tela ? 'on' : ''}">${n}</a>`).join('')}<span class="sp"><a href="rollback-a.html#${tela}">A</a> · <a href="rollback-b.html#${tela}">B</a> · <a href="rollback-c.html#${tela}">C</a></span></div>` + window.OPCAO[tela]();
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-filtro],[data-extra],[data-ir],[data-acao]'); if (!t) return;
  if (t.dataset.filtro) E.filtro = t.dataset.filtro;
  if (t.dataset.extra) E.extra = E.extra === t.dataset.extra ? null : t.dataset.extra;
  if (t.dataset.ir) { location.hash = t.dataset.ir; return; }
  if (t.dataset.acao === 'pedir') E.dialogo = true;
  if (t.dataset.acao === 'voltar') { E.dialogo = false; E.confirmado = false; }
  if (t.dataset.acao === 'abrir') { E.dialogo = false; E.confirmado = false; alert('Entrega aberta. A confirmação fica na Auditoria com o seu nome.'); }
  desenhar();
});
document.addEventListener('change', (ev) => { if (ev.target.id === 'corrigido') { E.confirmado = ev.target.checked; desenhar(); } });
window.addEventListener('hashchange', desenhar);
const formulario = `<div class="cartao"><h2>Tipo e nome</h2><p>Apresentação · Normal · Saudação da API</p></div><div class="cartao"><h2>Fatias da Entrega</h2><p>B11 · Saudação da API</p></div>`;
const confirma = () => `<label class="confirma"><input type="checkbox" id="corrigido" ${E.confirmado ? 'checked' : ''}><span>Confirmo que o que causou o rollback já foi corrigido na <b>main</b>.</span></label>`;
