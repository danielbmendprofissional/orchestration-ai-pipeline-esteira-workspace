const I = {ok:'<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',run:'<path d="M12 3a9 9 0 0 1 9 9"/><circle cx="12" cy="12" r="9" opacity=".3"/>',none:'<circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/>',
 file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 12v6M9 15h6"/>',flask:'<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
 rocket:'<path d="M5 15c-1.500 1.300-2 5-2 5s3.700-.5 5-2"/><path d="M9 12a17 17 0 0 1 11-9c0 4-1.300 8.500-9 11l-2-2z"/><path d="M9 12H5l2-4h4M12 15v4l4-2v-4"/>',brief:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
 server:'<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
 olho:'<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/>',alerta:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const CAO = '<svg viewBox="0 0 24 24" aria-hidden="true">' + [['7.6,4 3,5.2 2,14.6 5.6,11.4','#0A3CB0'],['16.4,4 21,5.2 22,14.6 18.4,11.4','#0A3CB0'],['7.4,4.2 12,3.6 12,9.6 5.6,9.6','#2D6BFF'],['16.6,4.2 12,3.6 12,9.6 18.4,9.6','#1F5CF2'],['5.6,9.6 12,9.6 12,16.2 6.8,15.2','#4C86FF'],['18.4,9.6 12,9.6 12,16.2 17.2,15.2','#0A4EE4'],['6.8,15.2 12,16.2 12,20.2 8.6,19.4','#7AA2FF'],['17.2,15.2 12,16.2 12,20.2 15.4,19.4','#5B8CFF'],['10.2,16.2 13.8,16.2 12,18.4','#001647'],['9,11.2 10.1,12.1 9,13 7.9,12.1','#001647'],['15,11.2 16.1,12.1 15,13 13.9,12.1','#001647']].map(([p,f])=>`<polygon points="${p}" fill="${f}"/>`).join('') + '</svg>';
const GITHUB = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>';
const GITLAB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#e24329" d="m12 22 3.7-11.4H8.3z"/><path fill="#fc6d26" d="M12 22 8.300 10.600H3.100zM12 22l3.700-11.400h5.200z"/><path fill="#fca326" d="m3.100 10.600-1.100 3.500c-.1.300 0 .7.300.9L12 22zm17.800 0 1.100 3.500c.1.300 0 .7-.3.9L12 22z"/><path fill="#e24329" d="M3.100 10.600h5.200L6.100 3.700c-.1-.4-.6-.4-.8 0zm17.800 0h-5.200l2.200-6.9c.1-.4.6-.4.800 0z"/></svg>';

/* etapa do mapa e cartão de severidade, como na Esteira */
const etapa = (nome, icone, alto, id) => `<div class="et ok${alto?' alto':''}" data-e="${id}">${nome}<span class="ic">${ic(icone)}</span><small>${ic('ok')}<em style="font-style:normal">Concluído</em></small></div>`;
const mapa = () => `<div class="mapa"><div class="trilho a"><i></i></div><div class="trilho b"><i></i></div>${etapa('Abertura','file',1,0)}${etapa('QA','flask',0,1)}${etapa('HML','server',0,2)}${etapa('PRD','rocket',0,3)}${etapa('Liberação','brief',1,4)}${etapa('QA','flask',0,1)}${etapa('HML','server',0,2)}${etapa('PRD','rocket',0,3)}</div>`;
const sev = () => `<div class="sev"><div><span>Crítica</span><b>0</b><small>nenhuma</small></div><div><span>Alta</span><b>0</b><small>nenhuma</small></div><div><span>Média</span><b style="color:var(--media)">12</b><small>não bloqueiam</small></div><div><span>Baixa</span><b style="color:var(--blue-tx)">7</b><small>informativas</small></div></div>`;
const flags = () => `<div style="--c:52px 1fr 40px">${['pagamentos-api','pagamentos-frontend'].map(p=>`<div class="lin"><b>B9</b><span>${p}</span><span class="chave on"></span></div>`).join('')}</div>`;
const trilha = () => `<div style="--c:44px 1fr">${[['23:28','aprovou o resultado do deploy em QA'],['23:26','liberou no gate o deploy em QA'],['23:22','abriu a Entrega 16']].map(([h,t])=>`<div class="lin"><span class="mono">${h}</span><span>${t}</span></div>`).join('')}</div>`;

const excecoes = () => `<div style="--c:1fr 60px">${['Newtonsoft.Json · CVE-2024-21907','openssl · CVE-2026-95690','nginx · cabeçalho ausente'].map(t=>`<div class="lin"><span>${t}</span><span class="mono">PRD</span></div>`).join('')}</div>`;

function montar(letra, vitrine){
  document.body.innerHTML = `<div class="tela">
  <main class="form"><div class="topo"><div class="marca">${CAO}Esteira</div><select aria-label="Idioma"><option>Português</option><option>English</option></select></div>
   <form class="meio" onsubmit="return false"><h1>Entrar na Esteira</h1><p class="sub">Use sua conta para continuar.</p>
    <div class="social"><button type="button">${GITHUB}GitHub</button><button type="button">${GITLAB}GitLab</button></div>
    <div class="ou">ou com usuário e senha</div>
    <div class="campo"><label for="u">Usuário ou e-mail</label><input id="u" autocomplete="username"></div>
    <div class="campo"><label for="s">Senha</label><input id="s" type="password" autocomplete="current-password"><button type="button" class="olho" aria-label="Mostrar a senha">${ic('olho')}</button></div>
    <p class="erro" role="alert">${ic('alerta')}Usuário ou senha inválidos.</p>
    <button class="entrar">Entrar</button>
    <p class="nota">Só entra quem já tem usuário na Esteira.</p></form></main>
  <aside class="vitrine">${vitrine}</aside></div>
  <div class="proto">${['a','b','c'].map(l=>`<a href="login-${l}.html${location.hash}" class="${l===letra?'on':''}">${l.toUpperCase()}</a>`).join('')}<hr><button data-t="direita">Trocar de lado</button><button data-t="claro">Claro / escuro</button><button data-t="errou">Ver erro</button></div>`;
  (location.hash.slice(1).split(',')).forEach(c => c && document.body.classList.add(c));
  document.querySelector('.proto').onclick = e => {
    const t = e.target.dataset.t;
    if (t) { document.body.classList.toggle(t); history.replaceState(null,'','#'+[...document.body.classList].join(','));
      document.querySelectorAll('.proto a').forEach(a => a.href = a.href.split('#')[0] + location.hash); }
  };
  document.querySelector('.olho').onclick = () => { const s = document.getElementById('s'); s.type = s.type === 'password' ? 'text' : 'password'; };
  const palco = document.querySelector('.palco');
  new ResizeObserver(() => palco.style.setProperty('--k', Math.min(1.15, palco.clientWidth/palco.firstElementChild.offsetWidth, palco.clientHeight/palco.firstElementChild.offsetHeight))).observe(palco);
}
/* leva o mapa até o passo n (0 a 3; 4 = tudo concluído) */
function passo(n, raiz = document){
  raiz.querySelectorAll('.et').forEach(e => { const i = +e.dataset.e, est = i < n ? 'ok' : i === n ? 'run' : 'none';
    e.classList.toggle('ok', est==='ok'); e.classList.toggle('run', est==='run');
    e.querySelector('small').innerHTML = ic(est) + {ok:'Concluído',run:'Executando',none:'Não iniciado'}[est]; });
  raiz.querySelectorAll('.trilho i').forEach(t => t.style.setProperty('--p', Math.min(1, n/4)));
}
