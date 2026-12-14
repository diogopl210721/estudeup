/* EstudeUp Escola — trocar de conta sem sair (ADM, professor, aluno, portaria, TV) e atalho para estudar no EstudeUp.
   Guarda no aparelho só o NOME de usuário das contas usadas aqui (nunca a senha). A senha é pedida a cada troca
   e conferida pelo servidor (Supabase Auth); as permissões continuam valendo só no backend. */
(function () {
  const URL_SB = 'https://arffptuclrrzuzdrcmuc.supabase.co';
  const CHAVE = 'sb_publishable_XCY3BoeUR_jzDSRrtlibyg_Os7lIrVi';
  const KEY_SESSAO = 'sb-arffptuclrrzuzdrcmuc-auth-token';
  const KEY_CONTAS = 'eu-contas-escola';
  const DOM = '.saida.ddsinovacao.com.br';
  const DEMO = { escolateste: [['direcao', 'ADM da escola'], ['professor', 'Professor'], ['aluno', 'Aluno'], ['responsavel', 'Responsável'], ['portaria', 'Saída / portaria'], ['tv', 'TV da saída']] };

  const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* */ } };
  const slugAtual = () => (location.hash.match(/#\/e\/([a-z0-9-]+)/) || [])[1] || null;
  const sessao = () => ler(KEY_SESSAO, null);
  const loginDoEmail = (e) => { const m = String(e || '').match(/^([^@]+)@([^.]+)\.saida\./); return m ? m[2] + '/' + m[1] : null; };

  function lembrarContaAtual() {
    const s = sessao(); const login = loginDoEmail(s && s.user && s.user.email);
    if (!login) return;
    const nome = (s.user.user_metadata && (s.user.user_metadata.full_name || s.user.user_metadata.name)) || '';
    const lista = ler(KEY_CONTAS, []).filter((c) => c.login !== login);
    lista.unshift({ login, nome }); gravar(KEY_CONTAS, lista.slice(0, 12));
  }

  function contasParaMostrar() {
    const slug = slugAtual() || (loginDoEmail(sessao() && sessao().user && sessao().user.email) || '').split('/')[0];
    const salvas = ler(KEY_CONTAS, []);
    const out = []; const vistos = new Set();
    for (const c of salvas) if (!slug || c.login.startsWith(slug + '/')) { out.push({ login: c.login, rotulo: c.nome || c.login.split('/')[1] }); vistos.add(c.login); }
    for (const [u, r] of DEMO[slug] || []) { const l = slug + '/' + u; if (!vistos.has(l)) out.push({ login: l, rotulo: r }); }
    return out;
  }

  async function entrar(login, senha) {
    let l = login.trim().toLowerCase();
    const mm = l.match(/^([a-z0-9._-]+)@([a-z0-9-]+)\.com\.br$/); if (mm) l = mm[2] + '/' + mm[1];
    const [esc, usu] = l.split('/');
    if (!esc || !usu) throw new Error('Use o e-mail da escola, ex.: aluno@escolateste.com.br');
    const r = await fetch(URL_SB + '/auth/v1/token?grant_type=password', {
      method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: usu + '@' + esc + DOM, password: senha })
    });
    const j = await r.json();
    if (!r.ok || !j.access_token) throw new Error('Usuário ou senha incorretos');
    if (!j.expires_at) j.expires_at = Math.floor(Date.now() / 1000) + (j.expires_in || 3600);
    gravar(KEY_SESSAO, j);
    const ir = '/escola/#/e/' + esc;
    if (location.pathname + location.hash === ir) location.reload(); else { location.href = ir; setTimeout(() => location.reload(), 50); }
  }

  const ICON = { direcao: ['🏫', '#1F4BFF', 'Gestão, turmas e relatórios'], secretaria: ['🗂️', '#0EA5E9', 'Cadastros e saída'], professor: ['👩‍🏫', '#7C3AED', 'Aulas, notas e tarefas'], professora: ['👩‍🏫', '#7C3AED', 'Aulas, notas e tarefas'],
    aluno: ['🎒', '#16A34A', 'Matérias, provas e estudo'], responsavel: ['👨‍👩‍👧', '#F59E0B', 'Agenda, notas e saída'], portaria: ['🚪', '#E11D48', 'Chamada da saída'], tv: ['📺', '#0F172A', 'Telão da saída'] };
  const iconeDe = (login) => ICON[(login.split('/')[1] || '').replace(/\d+$/, '')] || ['👤', '#64748B', 'Conta da escola'];

  const css = document.createElement('style');
  css.textContent = `
  #root *{scrollbar-width:thin;scrollbar-color:rgba(148,163,255,.35) transparent}
  #root ::-webkit-scrollbar{height:8px;width:8px}#root ::-webkit-scrollbar-track{background:transparent}
  #root ::-webkit-scrollbar-thumb{background:rgba(148,163,255,.35);border-radius:999px}#root ::-webkit-scrollbar-button{display:none;width:0;height:0}
  #root input[type=time]{color-scheme:dark}
  #root .tt-edit td:first-child b{display:block;padding:0 0 6px 4px;text-align:left}
  #root .tt-edit td:first-child .input{display:block;width:100%;box-sizing:border-box;margin:0 0 6px}
  #root .tt-edit td{vertical-align:top}
  .tc-fab{position:fixed;z-index:2147483000;right:16px;bottom:calc(88px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;font-family:Inter,system-ui,sans-serif}
  .tc-fab button{position:relative;width:48px;height:48px;padding:0;display:grid;place-items:center;border:0;border-radius:16px;font-size:0;cursor:pointer;color:#fff;background:linear-gradient(135deg,#1F4BFF,#5B3BFF);box-shadow:0 3px 0 #0D2397,0 8px 20px rgba(0,0,0,.3);transition:transform .15s}
  .tc-fab button span{font-size:22px;line-height:1}
  .tc-fab button:after{content:attr(data-dica);position:absolute;right:58px;top:50%;transform:translateY(-50%);white-space:nowrap;padding:6px 10px;border-radius:10px;background:#0F172A;color:#fff;font:700 12px Inter,system-ui;opacity:0;pointer-events:none;transition:opacity .15s}
  .tc-fab button:hover:after{opacity:1}
  .tc-fab button:hover{transform:translateY(-2px)}
  @media(max-width:700px){.tc-fab{right:10px;bottom:calc(14px + env(safe-area-inset-bottom));gap:8px}.tc-fab button{width:42px;height:42px;border-radius:14px;opacity:.92}.tc-fab button span{font-size:19px}}
  .tc-fab button.est{background:linear-gradient(135deg,#FFE34D,#FFC93C);color:#0D2397;box-shadow:0 3px 0 #C9A800}
  .tc-veu{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:16px;
    background:radial-gradient(1200px 600px at 20% 0%,rgba(91,59,255,.55),transparent 60%),radial-gradient(900px 500px at 100% 100%,rgba(31,75,255,.5),transparent 60%),rgba(6,10,40,.82);
    backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);animation:tcIn .25s ease}
  @keyframes tcIn{from{opacity:0}to{opacity:1}}
  @keyframes tcUp{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
  .tc-caixa{width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:28px;background:#fff;color:#0F172A;font-family:Inter,system-ui,sans-serif;
    box-shadow:0 30px 80px rgba(0,0,0,.45);animation:tcUp .3s cubic-bezier(.2,.9,.3,1.2);scrollbar-width:thin}
  .tc-topo{position:relative;padding:26px 24px 22px;color:#fff;background:linear-gradient(135deg,#1F4BFF 0%,#5B3BFF 60%,#8B5CF6 100%);border-radius:28px 28px 0 0;overflow:hidden}
  .tc-topo:after{content:"";position:absolute;right:-60px;top:-60px;width:200px;height:200px;border-radius:50%;background:rgba(255,227,77,.18)}
  .tc-marca{display:flex;align-items:center;gap:14px;position:relative;z-index:1}
  .tc-marca img{width:58px;height:58px;border-radius:18px;background:#fff;object-fit:contain;padding:4px;box-shadow:0 6px 18px rgba(0,0,0,.2)}
  .tc-marca small{display:block;font-size:12px;font-weight:600;opacity:.85;letter-spacing:.04em;text-transform:uppercase}
  .tc-marca b{display:block;font-size:22px;font-weight:900;line-height:1.15}
  .tc-x{position:absolute;right:14px;top:14px;z-index:2;width:36px;height:36px;border-radius:12px;border:0;background:rgba(255,255,255,.18);color:#fff;font-size:20px;cursor:pointer}
  .tc-corpo{padding:20px 20px 22px}
  .tc-corpo h3{margin:0 0 4px;font-size:17px;font-weight:800}.tc-corpo p.sub{margin:0 0 16px;color:#64748B;font-size:13px}
  .tc-grade{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
  @media(max-width:460px){.tc-grade{grid-template-columns:1fr}}
  .tc-l{position:relative;display:flex;align-items:center;gap:12px;text-align:left;border:2px solid #EEF1F8;background:#fff;border-radius:18px;padding:12px;cursor:pointer;
    font-family:inherit;color:#0F172A;transition:transform .15s,border-color .15s,box-shadow .15s}
  .tc-l:hover{transform:translateY(-2px);border-color:var(--c);box-shadow:0 10px 24px rgba(15,23,42,.08)}
  .tc-ico{flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:22px;background:color-mix(in srgb,var(--c) 14%,#fff)}
  .tc-l b{display:block;font-size:14px;font-weight:800}.tc-l small{display:block;font-size:11.5px;color:#64748B;margin-top:2px}
  .tc-l.atual{border-color:var(--c);background:color-mix(in srgb,var(--c) 6%,#fff)}
  .tc-l .tag{position:absolute;right:10px;top:8px;font-size:10px;font-weight:800;color:#16A34A}
  .tc-outra{margin-top:12px;width:100%;border:2px dashed #D7DCEB;background:#F8FAFF;border-radius:16px;padding:12px;font:700 13px Inter,system-ui;color:#475569;cursor:pointer}
  .tc-form .quem{display:flex;align-items:center;gap:12px;margin:0 0 16px;padding:14px;border-radius:18px;background:#F5F7FF}
  .tc-form .quem .tc-ico{width:52px;height:52px;font-size:26px}
  .tc-form .quem b{font-size:16px}.tc-form .quem small{color:#64748B;font-size:12px;display:block}
  .tc-form input{width:100%;box-sizing:border-box;padding:15px 16px;border:2px solid #E2E8F0;border-radius:16px;font:600 16px Inter,system-ui;margin:0 0 10px;outline:none;transition:border-color .15s}
  .tc-caixa{color-scheme:light}
  .tc-form input{background:#fff!important;color:#0F172A!important;-webkit-text-fill-color:#0F172A;caret-color:#1F4BFF;letter-spacing:.12em}
  .tc-form input::placeholder{color:#94A3B8;letter-spacing:0;-webkit-text-fill-color:#94A3B8}
  .tc-form input:-webkit-autofill{-webkit-box-shadow:0 0 0 40px #fff inset!important}
  .tc-form input:focus{border-color:#1F4BFF;box-shadow:0 0 0 4px rgba(31,75,255,.12)}
  .tc-ok{width:100%;border:0;border-radius:16px;padding:15px;background:linear-gradient(135deg,#1F4BFF,#5B3BFF);color:#fff;font:800 16px Inter,system-ui;cursor:pointer;box-shadow:0 4px 0 #0D2397}
  .tc-ok:disabled{opacity:.6}
  .tc-voltar{display:block;margin:12px auto 0;border:0;background:none;color:#64748B;font:700 13px Inter,system-ui;cursor:pointer}
  .tc-err{color:#DC2626;font-size:13px;font-weight:600;min-height:18px;margin:0 0 8px}
  .tc-rodape{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:16px;color:#94A3B8;font-size:11.5px}
  .tc-rodape img{width:16px;height:16px}`;
  document.head.appendChild(css);

  function abrir() {
    lembrarContaAtual();
    const atual = loginDoEmail(sessao() && sessao().user && sessao().user.email);
    const slug = slugAtual() || (atual || '').split('/')[0] || '';
    const nomeEsc = slug === 'escolateste' ? 'Escola Teste' : (document.title.replace(/EstudeUp Escola/i, '').trim() || 'Sua escola');
    const logo = slug ? URL_SB + '/storage/v1/object/public/sai-branding/' + slug + '/logo.png' : '/escola/eu/simbolo-128.png';
    const veu = document.createElement('div'); veu.className = 'tc-veu';
    veu.innerHTML = `<div class="tc-caixa" role="dialog" aria-label="Trocar de conta">
      <div class="tc-topo"><button class="tc-x" aria-label="fechar">×</button>
        <div class="tc-marca"><img src="${logo}" alt="" onerror="this.src='/escola/eu/simbolo-128.png'"><div><small>EstudeUp Escola</small><b>${nomeEsc}</b></div></div></div>
      <div class="tc-corpo">
        <div class="tc-lista"><h3>Quem vai entrar?</h3><p class="sub">Toque no perfil e digite só a senha.</p><div class="tc-grade"></div>
          <button class="tc-outra">+ Entrar com outra conta</button></div>
        <div class="tc-form" hidden><div class="quem"></div><input class="tc-login" placeholder="direcao@escolateste.com.br" autocomplete="username" hidden>
          <input class="tc-senha" type="password" placeholder="Senha" autocomplete="current-password"><div class="tc-err"></div>
          <button class="tc-ok">Entrar</button><button class="tc-voltar">← escolher outro perfil</button></div>
        <div class="tc-rodape"><img src="/escola/eu/simbolo-128.png" alt="">Sua senha não fica salva no aparelho</div>
      </div></div>`;
    const lista = veu.querySelector('.tc-lista'), grade = veu.querySelector('.tc-grade');
    const form = veu.querySelector('.tc-form'), quem = veu.querySelector('.quem'), inLogin = veu.querySelector('.tc-login'), inSenha = veu.querySelector('.tc-senha'), err = veu.querySelector('.tc-err');
    let escolhido = null;
    const pedir = (login, rotulo) => {
      escolhido = login; lista.hidden = true; form.hidden = false; err.textContent = ''; inSenha.value = '';
      const [ic, cor, desc] = login ? iconeDe(login) : ['👤', '#64748B', 'Digite usuário e senha'];
      quem.style.setProperty('--c', cor);
      quem.innerHTML = `<span class="tc-ico">${ic}</span><span><b>${login ? rotulo.replace(/</g, '&lt;') : 'Outra conta'}</b><small>${login || desc}</small></span>`;
      inLogin.hidden = !!login; setTimeout(() => (login ? inSenha : inLogin).focus(), 50);
    };
    for (const c of contasParaMostrar()) {
      const [ic, cor, desc] = iconeDe(c.login);
      const b = document.createElement('button'); b.className = 'tc-l' + (c.login === atual ? ' atual' : ''); b.style.setProperty('--c', cor);
      b.innerHTML = `<span class="tc-ico">${ic}</span><span><b>${c.rotulo.replace(/</g, '&lt;')}</b><small>${desc}</small></span>${c.login === atual ? '<span class="tag">● conectado</span>' : ''}`;
      b.onclick = () => { if (c.login !== atual) pedir(c.login, c.rotulo); else veu.remove(); };
      grade.appendChild(b);
    }
    veu.querySelector('.tc-outra').onclick = () => pedir(null, '');
    veu.querySelector('.tc-voltar').onclick = () => { form.hidden = true; lista.hidden = false; };
    const ir = async () => {
      err.textContent = ''; const bt = veu.querySelector('.tc-ok'); bt.disabled = true; bt.textContent = 'Entrando…';
      try { await entrar(escolhido || inLogin.value, inSenha.value); } catch (e) { err.textContent = e.message; bt.disabled = false; bt.textContent = 'Entrar'; }
    };
    veu.querySelector('.tc-ok').onclick = ir; inSenha.onkeydown = (e) => { if (e.key === 'Enter') ir(); };
    veu.querySelector('.tc-x').onclick = () => veu.remove(); veu.onclick = (e) => { if (e.target === veu) veu.remove(); };
    document.body.appendChild(veu);
    if (slug) fetch(URL_SB + '/rest/v1/rpc/sai_school_public_info', { method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_slug: slug }) })
      .then((r) => r.json()).then((d) => {
        const e = Array.isArray(d) ? d[0] : d; if (!e) return;
        if (e.name) veu.querySelector('.tc-marca b').textContent = e.name;
        const cor = e.primary_color; if (cor && /^#[0-9a-f]{6}$/i.test(cor)) veu.querySelector('.tc-topo').style.background = `linear-gradient(135deg, ${cor} 0%, color-mix(in srgb, ${cor} 55%, #5B3BFF) 100%)`;
        if (e.logo_path) veu.querySelector('.tc-marca img').src = URL_SB + '/storage/v1/object/public/sai-branding/' + e.logo_path;
      }).catch(() => {});
  }

  function estudar() {
    try {
      localStorage.setItem('eu-escola-volta', location.href);
      const t = document.querySelector('h1,header b,header strong'); localStorage.setItem('eu-escola-nome', (t && t.textContent.trim()) || 'Minha escola');
    } catch (_) { /* */ }
    location.href = '/app.html';
  }

  function montar() {
    if (document.querySelector('.tc-fab')) return;
    const fab = document.createElement('div'); fab.className = 'tc-fab';
    const b1 = document.createElement('button'); b1.innerHTML = '<span>🔄</span>'; b1.dataset.dica = 'Trocar perfil'; b1.setAttribute('aria-label','Trocar perfil'); b1.onclick = abrir;
    const b2 = document.createElement('button'); b2.className = 'est'; b2.innerHTML = '<span>📚</span>'; b2.dataset.dica = 'Estudar no EstudeUp'; b2.setAttribute('aria-label','Estudar no EstudeUp'); b2.onclick = estudar;
    fab.append(b1, b2); document.body.appendChild(fab);
    const ajusta = () => {
      const s = sessao(); const logado = !!(s && s.user);
      const tela = /#\/e\/[a-z0-9-]+/.test(location.hash) || logado;
      fab.hidden = !tela || /\/(tv|monitor|telao)/.test(location.hash);
      const email = (s && s.user && s.user.email) || '';
      b2.hidden = !logado || /^(tv|portaria|direcao|secretaria|responsavel\d*)@/.test(email);
    };
    let jaAbriu = false;
    const bloqueado = () => {
      const h = document.querySelector('.auth-card h1');
      if (h && /Acesso não liberado/.test(h.textContent) && !jaAbriu && !document.querySelector('.tc-veu')) { jaAbriu = true; fab.hidden = false; abrir(); }
    };
    ajusta(); setInterval(() => { lembrarContaAtual(); ajusta(); bloqueado(); }, 1500); window.addEventListener('hashchange', ajusta);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
