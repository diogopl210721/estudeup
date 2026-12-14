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
    const [esc, usu] = login.trim().toLowerCase().split('/');
    if (!esc || !usu) throw new Error('Use escola/usuário, ex.: escolateste/aluno');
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

  const css = document.createElement('style');
  css.textContent = `
  .tc-fab{position:fixed;z-index:2147483000;left:12px;bottom:calc(84px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
  .tc-fab button{border:0;border-radius:999px;padding:10px 14px;font:700 13px/1 Inter,system-ui,sans-serif;cursor:pointer;color:#fff;background:#1F4BFF;box-shadow:0 4px 0 #0D2397,0 8px 22px rgba(13,35,151,.25)}
  .tc-fab button.est{background:#FFE34D;color:#0D2397;box-shadow:0 4px 0 #c9a800,0 8px 22px rgba(0,0,0,.15)}
  .tc-veu{position:fixed;inset:0;z-index:2147483001;background:rgba(8,15,50,.55);display:flex;align-items:flex-end;justify-content:center}
  .tc-caixa{background:#fff;color:#111;width:min(440px,100%);border-radius:20px 20px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));font-family:Inter,system-ui,sans-serif;max-height:85vh;overflow:auto}
  @media(min-width:700px){.tc-veu{align-items:center}.tc-caixa{border-radius:20px}}
  .tc-caixa h3{margin:0 0 4px;font-size:18px}.tc-caixa p{margin:0 0 12px;color:#555;font-size:13px}
  .tc-l{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;border:1px solid #e3e6f0;background:#f7f8fc;border-radius:12px;padding:12px;margin:0 0 8px;font:600 14px Inter,system-ui;cursor:pointer;color:#111}
  .tc-l small{color:#667;font-weight:500}.tc-l.atual{border-color:#1F4BFF;background:#eef2ff}
  .tc-caixa input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #cfd5e6;border-radius:12px;font:500 15px Inter,system-ui;margin:0 0 8px}
  .tc-ok{width:100%;border:0;border-radius:12px;padding:13px;background:#1F4BFF;color:#fff;font:700 15px Inter,system-ui;cursor:pointer}
  .tc-x{float:right;border:0;background:none;font-size:22px;cursor:pointer;color:#555}
  .tc-err{color:#c0262d;font-size:13px;min-height:18px;margin:0 0 6px}`;
  document.head.appendChild(css);

  function abrir() {
    lembrarContaAtual();
    const atual = loginDoEmail(sessao() && sessao().user && sessao().user.email);
    const veu = document.createElement('div'); veu.className = 'tc-veu';
    veu.innerHTML = `<div class="tc-caixa" role="dialog" aria-label="Trocar de conta"><button class="tc-x" aria-label="fechar">×</button>
      <h3>Entrar como</h3><p>Escolha a conta e digite só a senha. Nenhuma senha fica salva no aparelho.</p>
      <div class="tc-lista"></div>
      <div class="tc-form" hidden><b class="tc-quem"></b><input class="tc-login" placeholder="escola/usuário" autocomplete="username" hidden>
        <input class="tc-senha" type="password" placeholder="senha" autocomplete="current-password"><div class="tc-err"></div><button class="tc-ok">Entrar</button></div></div>`;
    const lista = veu.querySelector('.tc-lista');
    const form = veu.querySelector('.tc-form'), quem = veu.querySelector('.tc-quem'), inLogin = veu.querySelector('.tc-login'), inSenha = veu.querySelector('.tc-senha'), err = veu.querySelector('.tc-err');
    let escolhido = null;
    const pedir = (login, rotulo) => {
      escolhido = login; lista.hidden = true; form.hidden = false;
      quem.textContent = login ? rotulo + ' · ' + login : 'Outra conta'; inLogin.hidden = !!login; (login ? inSenha : inLogin).focus();
    };
    for (const c of contasParaMostrar()) {
      const b = document.createElement('button'); b.className = 'tc-l' + (c.login === atual ? ' atual' : '');
      b.innerHTML = `<span>${c.rotulo.replace(/</g, '&lt;')}<br><small>${c.login}</small></span><small>${c.login === atual ? 'conectado' : 'entrar ›'}</small>`;
      b.onclick = () => { if (c.login !== atual) pedir(c.login, c.rotulo); };
      lista.appendChild(b);
    }
    const outra = document.createElement('button'); outra.className = 'tc-l'; outra.innerHTML = '<span>Outra conta</span><small>›</small>'; outra.onclick = () => pedir(null, '');
    lista.appendChild(outra);
    const ir = async () => {
      err.textContent = ''; veu.querySelector('.tc-ok').disabled = true;
      try { await entrar(escolhido || inLogin.value, inSenha.value); } catch (e) { err.textContent = e.message; veu.querySelector('.tc-ok').disabled = false; }
    };
    veu.querySelector('.tc-ok').onclick = ir; inSenha.onkeydown = (e) => { if (e.key === 'Enter') ir(); };
    veu.querySelector('.tc-x').onclick = () => veu.remove(); veu.onclick = (e) => { if (e.target === veu) veu.remove(); };
    document.body.appendChild(veu);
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
    const b1 = document.createElement('button'); b1.textContent = '👥 Trocar conta'; b1.onclick = abrir;
    const b2 = document.createElement('button'); b2.className = 'est'; b2.textContent = '📚 Estudar no EstudeUp'; b2.onclick = estudar;
    fab.append(b1, b2); document.body.appendChild(fab);
    const ajusta = () => {
      const s = sessao(); const logado = !!(s && s.user);
      const tela = /#\/e\/[a-z0-9-]+/.test(location.hash) || logado;
      fab.hidden = !tela || /\/(tv|monitor|telao)/.test(location.hash);
      const email = (s && s.user && s.user.email) || '';
      b2.hidden = !logado || /^(tv|portaria)@/.test(email);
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
