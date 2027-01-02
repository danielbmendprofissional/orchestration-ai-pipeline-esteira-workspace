// Protótipos do rollback sem trava: o que muda sobre as telas reais (copiadas em rollback-1/2/3-*.html). Dados fictícios.
(() => {
  const op = (new URLSearchParams(location.search).get('op') || 'a').toLowerCase();
  const tela = document.body.dataset.rb;
  const ir = (t, o = op) => `rollback-${t}.html?op=${o}`;
  const ic = (id) => `<svg class="i" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const $ = (s) => document.querySelector(s);
  const RB = { quando: '01/01/2027 19:11', quem: 'Dev esteira', motivo: 'valuto-api não ficou saudável em produção', fatias: 'V9 · Resumo mensal', voltou: 'valuto-api 3.8.0 → 3.7.0' };
  const dados = `<dl class="rb-dl"><dt>Quando voltou</dt><dd>${RB.quando}</dd><dt>Quem pediu</dt><dd>${RB.quem}</dd><dt>Motivo</dt><dd>${RB.motivo}</dd><dt>Fatias</dt><dd>${RB.fatias}</dd><dt>Produção voltou</dt><dd>${RB.voltou}</dd></dl>`;

  document.head.insertAdjacentHTML('beforeend', `<style>
  .rb-guia{background:var(--s2);border:2px solid var(--blue2);border-radius:14px;padding:14px 16px;margin-bottom:22px;display:grid;gap:10px}
  .rb-guia .l{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.rb-guia .r{color:var(--mu);min-width:62px}
  .rb-guia a{border:1px solid var(--ln2);border-radius:8px;padding:6px 12px;color:var(--tx2);text-decoration:none}.rb-guia a.on{background:var(--blue);border-color:var(--blue);color:#fff;font-weight:600}
  .rb-guia p{font-size:15px}
  .novo{position:relative;outline:2px dashed var(--blue-tx);outline-offset:5px;border-radius:12px}
  .novo::after{content:'NOVO';position:absolute;top:-14px;right:-6px;background:var(--blue);color:#fff;font:700 10px var(--sans);padding:2px 7px;border-radius:6px;z-index:3}
  .rb-cartao{border:1px solid var(--run-ln);background:var(--run-bg);border-radius:12px;padding:16px;margin:0 0 22px}
  .rb-cartao h3{font-size:16px;margin-bottom:4px}.rb-cartao p{color:var(--tx2)}
  .rb-dl{display:grid;grid-template-columns:140px 1fr;gap:5px 12px;margin-top:10px;font-size:13px}.rb-dl dt{color:var(--mu)}
  .rb-ok{display:flex;gap:10px;margin-top:14px;cursor:pointer;font-weight:600}.rb-ok input{width:18px;height:18px}
  .rb-veu{position:fixed;inset:0;background:#000c;display:grid;place-items:center;z-index:50}.rb-veu>div{width:min(540px,calc(100vw - 32px));background:var(--s1);border:1px solid var(--ln2);border-radius:16px;padding:22px}
  .rb-acoes{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}
  .rb-tl{list-style:none;padding:0;margin:10px 0 0 6px;border-left:2px solid var(--ln2)}.rb-tl li{padding:0 0 12px 16px;position:relative}.rb-tl li::before{content:'';position:absolute;left:-6px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--bad)}.rb-tl small{display:block;color:var(--mu)}
  .filtrobar>.campo{flex-basis:100%}#rb-tabela{overflow:hidden}#rb-tabela th,#rb-tabela td{text-align:left;padding:12px 16px;border-bottom:1px solid var(--ln)}#rb-tabela th{color:var(--mu);font-weight:500;font-size:13px}#rb-tabela a{color:var(--tx)}
  </style>`);

  const NOMES = { a: 'A · Simples', b: 'B · Combinado', c: 'C · Detalhado' };
  const OQUE = {
    '1-entregas': { a: 'Dois filtros novos, <b>Rollback</b> e <b>Hotfix</b>, na mesma linha dos outros. Clique neles.', b: 'Uma segunda linha, <b>Mostrar só</b>, que combina com o filtro de cima (ex.: Concluídas + Com rollback).', c: 'Filtros <b>Rollback</b> e <b>Hotfix</b>. Em Rollback a tabela muda e mostra quando, quem e o motivo.' },
    '2-abrir': { a: 'Um cartão <b>no fim da tela</b>, logo acima do botão, avisa que houve rollback. O botão só libera depois de marcar a confirmação.', b: 'A tela fica igual. Ao clicar em <b>Abrir Entrega</b> aparece uma janela com o aviso e a confirmação. Preencha o nome e clique.', c: 'O aviso é a primeira coisa da tela, antes de preencher qualquer campo.' },
    '3-entrega': { a: 'Um cartão no topo diz que a Entrega foi revertida e que não há nada a fazer nela.', b: 'Só o estado <b>Concluída com rollback</b> no título e os dados do rollback abaixo das etapas.', c: 'Uma linha do tempo no topo conta o que aconteceu, em ordem.' },
  };
  const telas = [['1-entregas', '1. Lista de Entregas'], ['2-abrir', '2. Abrir Entrega'], ['3-entrega', '3. Entrega que sofreu rollback']];
  $('main').insertAdjacentHTML('afterbegin', `<div class="rb-guia">
    <div class="l"><span class="r">Opção</span>${['a', 'b', 'c'].map((o) => `<a href="${ir(tela, o)}" class="${o === op ? 'on' : ''}">${NOMES[o]}</a>`).join('')}</div>
    <div class="l"><span class="r">Tela</span>${telas.map(([t, n]) => `<a href="${ir(t)}" class="${t === tela ? 'on' : ''}">${n}</a>`).join('')}</div>
    <p>${ic('alert')} <b>O que muda nesta tela:</b> ${OQUE[tela][op]} <span style="color:var(--mu)">O que é novo tem contorno azul; o resto já existe.</span></p></div>`);
  // os links das telas reais passam a levar à tela equivalente desta opção
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]'); if (!a) return;
    const h = a.getAttribute('href');
    const alvo = h.startsWith('prototipo-entrega.') ? '3-entrega' : h.startsWith('prototipo-abrir') ? '2-abrir' : h.startsWith('prototipo-entregas') ? '1-entregas' : null;
    if (alvo) { e.preventDefault(); location.href = ir(alvo); }
  }, true);

  if (tela === '1-entregas') {
    ESTADO.crb = ['bad', 'fail']; TEXTO.crb = 'Concluída com rollback';
    entregas.unshift(
      { n: 'Resumo mensal', app: 'Valuto', st: 'concluidas', e: 'crb', vez: '—', dica: 'produção voltou à versão anterior', t: '1 h', rb: true, id: 'E-41', fx: [['valuto-api', 'v3.8.0', 'ooobn']] },
    );
    let marca = op === 'b' ? 'rollback' : null;
    window.rbPassa = (e, s) => {
      const tipo = (x) => (x === 'rollback' ? !!e.rb : !!e.hotfix);
      const estado = s === 'rollback' || s === 'hotfix' ? tipo(s) : s === 'todas' || e.st === s;
      return estado && (!marca || tipo(marca));
    };
    const todas = $('[data-st="todas"]');
    const chip = (id, n) => `<button class="f" data-st="${id}">${n} <span class="n" data-c="${id}"></span></button>`;
    const marcar = (id) => { document.querySelectorAll('[data-st]').forEach((x) => x.classList.toggle('on', x.dataset.st === id)); };
    const detalhe = () => {
      const ligado = $('[data-st].on').dataset.st === 'rollback';
      let t = $('#rb-tabela');
      if (!t) { $('.lista').insertAdjacentHTML('beforebegin', `<div id="rb-tabela" class="box novo"><table style="width:100%"><thead><tr><th>Entrega</th><th>Quando voltou</th><th>Quem pediu</th><th>Motivo</th><th>Voltou para</th></tr></thead><tbody><tr><td><a href="prototipo-entrega.html"><b>Resumo mensal</b></a></td><td>${RB.quando}</td><td>${RB.quem}</td><td>${RB.motivo}</td><td>valuto-api 3.7.0</td></tr></tbody></table></div>`); t = $('#rb-tabela'); }
      t.hidden = !ligado; $('.lista').hidden = ligado; $('.pagl').hidden = ligado;
    };
    if (op === 'b') {
      $('.filtrobar').insertAdjacentHTML('afterend', `<div class="filtrobar novo" style="width:max-content">Mostrar só: <button class="f on" data-marca="rollback">Com rollback</button><button class="f" data-marca="hotfix">Hotfix</button></div>`);
      document.querySelectorAll('[data-marca]').forEach((b) => (b.onclick = () => {
        marca = marca === b.dataset.marca ? null : b.dataset.marca;
        document.querySelectorAll('[data-marca]').forEach((x) => x.classList.toggle('on', x.dataset.marca === marca)); pagina = 0; desenha();
      }));
      marcar('concluidas');
    } else {
      todas.insertAdjacentHTML('beforebegin', `<span class="novo" style="display:inline-flex;gap:8px;margin:0 8px">${chip('rollback', 'Rollback')}${chip('hotfix', 'Hotfix')}</span>`);
      document.querySelectorAll('[data-st]').forEach((b) => (b.onclick = () => { marcar(b.dataset.st); pagina = 0; desenha(); if (op === 'c') detalhe(); }));
      marcar('rollback');
    }
    desenha(); if (op === 'c') detalhe();
    $('.filtrobar').scrollIntoView({ block: 'center' }); scrollTo(0, 0);
    $('[data-hf]').hidden = true; // o bloco "Hotfixes pedidos" já existe e não muda
  }

  if (tela === '2-abrir') {
    let ok = false;
    const nome = $('[data-nome]'); nome.value = 'Filtros salvos no extrato'; nome.dispatchEvent(new Event('input'));
    $('.demo').hidden = true;
    const botao = $('[data-abrir]');
    const caixa = `<label class="rb-ok"><input type="checkbox" data-rb-ok><span>Confirmo que o que causou o rollback já foi corrigido na main.</span></label>`;
    const corpo = `<h3>${ic('alert')} Houve rollback em valuto-api</h3><p>A produção voltou para a versão anterior, mas a main ainda contém o que foi revertido. Esta Entrega leva a main inteira.</p>${dados}${caixa}`;
    const abriu = () => { alert('Entrega aberta. A sua confirmação fica na Auditoria.'); location.href = ir('1-entregas'); };
    if (op === 'b') {
      botao.onclick = () => {
        document.body.insertAdjacentHTML('beforeend', `<div class="rb-veu"><div class="novo" role="dialog" aria-modal="true">${corpo}<div class="rb-acoes"><button class="btn g" data-rb-voltar>Voltar</button><button class="btn p" data-rb-abrir disabled>Abrir Entrega</button></div></div></div>`);
        $('[data-rb-voltar]').onclick = () => $('.rb-veu').remove();
        $('[data-rb-ok]').onchange = (e) => { $('[data-rb-abrir]').disabled = !e.target.checked; };
        $('[data-rb-abrir]').onclick = abriu;
      };
    } else {
      const alvo = op === 'a' ? $('.barra-acao') : $('[data-faixas]');
      alvo.insertAdjacentHTML('beforebegin', `<div class="rb-cartao novo">${corpo}</div>`);
      const travar = () => setTimeout(() => { if (!ok) { botao.disabled = true; botao.title = 'Falta: confirmar a correção do rollback'; } });
      $('[data-rb-ok]').onchange = (e) => { ok = e.target.checked; nome.dispatchEvent(new Event('input')); travar(); };
      nome.addEventListener('input', travar); document.addEventListener('change', travar); travar();
      botao.onclick = abriu;
    }
  }

  if (tela === '3-entrega') {
    CEN.rollback.est = ['Concluída com rollback', 'bad', 'fail'];
    CEN.rollback.faixa = null;
    const s = $('[data-cen]'); s.value = 'rollback'; s.dispatchEvent(new Event('change'));
    document.querySelectorAll('.demo').forEach((d) => (d.hidden = true));
    $('[data-nome]').textContent = 'Resumo mensal'; $('[data-cancelar]').hidden = true;
    const painel = $('[data-mapa]').closest('section');
    if (op === 'a') painel.insertAdjacentHTML('beforebegin', `<div class="rb-cartao novo"><h3>${ic('alert')} Esta Entrega foi revertida</h3><p>A produção está na versão anterior. Não há nada a fazer aqui. A próxima Entrega pede a confirmação da correção.</p>${dados}</div>`);
    if (op === 'b') { $('[data-estado]').classList.add('novo'); painel.insertAdjacentHTML('afterend', `<section class="panel novo"><h2 style="font-size:16px">Rollback concluído</h2>${dados}</section>`); }
    if (op === 'c') painel.insertAdjacentHTML('beforebegin', `<section class="panel novo"><h2 style="font-size:16px">O que aconteceu</h2><ul class="rb-tl"><li>Publicada em produção<small>01/01/2027 18:55 · valuto-api 3.8.0</small></li><li>Liberação falhou<small>${RB.motivo}</small></li><li>Rollback concluído<small>${RB.quando} · ${RB.quem} · ${RB.voltou}</small></li><li>Nada a fazer nesta Entrega<small>A próxima pede a confirmação da correção.</small></li></ul></section>`);
  }
})();
