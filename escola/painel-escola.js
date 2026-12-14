/* EstudeUp Escola — Painel da direção: o que importa para a escola logo na entrada
   (alunos, média, alunos em atenção, frequência, entregas, provas da semana, avisos sem ciência, ocorrências).
   Lê com a sessão de quem está logado; o banco (RLS) decide o que aparece. */
(function () {
  const URL_SB = 'https://arffptuclrrzuzdrcmuc.supabase.co';
  const CHAVE = 'sb_publishable_XCY3BoeUR_jzDSRrtlibyg_Os7lIrVi';
  const KEY_SESSAO = 'sb-arffptuclrrzuzdrcmuc-auth-token';
  const ses = () => { try { return JSON.parse(localStorage.getItem(KEY_SESSAO)); } catch (_) { return null; } };
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const slugAtual = () => (location.hash.match(/#\/e\/([a-z0-9-]+)/) || [])[1] || null;
  let montando = false, cache = null;

  async function api(c, corpo) {
    const r = await fetch(URL_SB + '/rest/v1/' + c, { method: corpo ? 'POST' : 'GET', headers: { apikey: CHAVE, Authorization: 'Bearer ' + ses().access_token, 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
    if (!r.ok) throw new Error(r.status); return r.json();
  }
  const ok = (p) => p.catch(() => []);

  function acharHero() {
    const alvos = [...document.querySelectorAll('#root *')].filter((e) => e.childElementCount === 0 && e.textContent.trim() === 'a caminho');
    if (!alvos.length) return null;
    let el = alvos[0];
    for (let i = 0; i < 8 && el.parentElement; i++) { el = el.parentElement; if (el.offsetHeight > 250 && /Portaria/.test(el.textContent)) return el; }
    return null;
  }

  async function dados(slug) {
    if (cache && cache.slug === slug && Date.now() - cache.em < 60000) return cache;
    const info = await api('rpc/sai_school_public_info', { p_slug: slug }); const esc0 = Array.isArray(info) ? info[0] : info;
    const id = esc0.id; const hoje = new Date().toISOString().slice(0, 10); const em7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    const [alunos, turmas, notas, eventos, avisos, ocorr, tarefas, entregas, mats] = await Promise.all([
      ok(api(`sai_students?select=id,first_name,last_name,class_id&school_id=eq.${id}&is_active=eq.true`)),
      ok(api(`sai_classes?select=id,name&school_id=eq.${id}&is_active=eq.true&order=name`)),
      ok(api(`sai_grades?select=student_id,grade,absences,term&school_id=eq.${id}&year=eq.2026`)),
      ok(api(`sai_events?select=title,kind,date,class_id&school_id=eq.${id}&date=gte.${hoje}&date=lte.${em7}&order=date`)),
      ok(api(`sai_notices?select=id,title,requires_ack,kind&school_id=eq.${id}&order=created_at.desc&limit=20`)),
      ok(api(`sai_occurrences?select=kind,created_at&school_id=eq.${id}&created_at=gte.${new Date(Date.now() - 30 * 864e5).toISOString()}`)),
      ok(api(`sai_assignments?select=id,class_id&school_id=eq.${id}`)),
      ok(api(`sai_submissions?select=assignment_id,student_id&school_id=eq.${id}`)),
      ok(api(`sai_materials?select=id&school_id=eq.${id}`)),
    ]);
    cache = { slug, em: Date.now(), nome: esc0.name, alunos, turmas, notas, eventos, avisos, ocorr, tarefas, entregas, mats };
    return cache;
  }

  function montarHTML(d) {
    const media = (a) => a.length ? a.reduce((s, x) => s + Number(x), 0) / a.length : null;
    const f1 = (n) => n == null ? '—' : n.toFixed(1).replace('.', ',');
    const porAluno = new Map();
    for (const n of d.notas) { const x = porAluno.get(n.student_id) || { g: [], f: 0 }; x.g.push(Number(n.grade)); x.f += n.absences || 0; porAluno.set(n.student_id, x); }
    const mg = media(d.notas.map((n) => n.grade));
    const nome = new Map(d.alunos.map((a) => [a.id, a]));
    const turmaNome = new Map(d.turmas.map((t) => [t.id, t.name]));
    const atencao = [...porAluno.entries()].map(([id, x]) => ({ a: nome.get(id), m: media(x.g), f: x.f })).filter((x) => x.a && (x.m < 6.5 || x.f >= 20)).sort((a, b) => a.m - b.m).slice(0, 5);
    const faltas = d.notas.reduce((s, n) => s + (n.absences || 0), 0);
    const aulasPrev = Math.max(1, d.alunos.length * 5 * 3 * 40);
    const freq = Math.max(0, 100 - (faltas / aulasPrev) * 100);
    const esperadas = d.tarefas.reduce((s, t) => s + d.alunos.filter((a) => a.class_id === t.class_id).length, 0);
    const pctEnt = esperadas ? Math.round((d.entregas.length / esperadas) * 100) : 0;
    const elogios = d.ocorr.filter((o) => o.kind === 'elogio').length;
    const porTurma = d.turmas.map((t) => { const ids = new Set(d.alunos.filter((a) => a.class_id === t.id).map((a) => a.id)); return { n: t.name, m: media(d.notas.filter((x) => ids.has(x.student_id)).map((x) => x.grade)), q: ids.size }; });
    const EV = { prova: '📝', trabalho: '📚', evento: '🎉', feriado: '🏖️', passeio: '🚌', reuniao: '👥' };
    const dt = (s) => new Date(s + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' });
    const cor = (m) => m == null ? '#94A3B8' : m >= 7 ? '#16A34A' : m >= 6 ? '#D97706' : '#DC2626';
    const h = new Date().getHours(); const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const listaAtencao = atencao.length ? atencao.map((x) => `<div class="pd-l"><span><b data-fa-aluno="${x.a.id}" class="fa-link">${esc(x.a.first_name)} ${esc(x.a.last_name)}</b><small>${esc(turmaNome.get(x.a.class_id) || '')}</small></span><em style="color:${cor(x.m)}">média ${f1(x.m)}<br>${x.f} faltas</em></div>`).join('') : '<p class="pd-v">Nenhum aluno abaixo da média. 🎉</p>';
    const listaSemana = d.eventos.length ? d.eventos.map((e) => `<div class="pd-l"><span>${EV[e.kind] || '📌'} ${esc(e.title)}<small>${esc(turmaNome.get(e.class_id) || 'Toda a escola')}</small></span><em>${dt(e.date)}</em></div>`).join('') : '<p class="pd-v">Nada marcado para os próximos 7 dias.</p>';
    const listaTurmas = porTurma.map((t) => `<div class="pd-bar"><span>${esc(t.n)} <small>${t.q} alunos</small></span><div><i style="width:${t.m ? t.m * 10 : 0}%;background:${cor(t.m)}"></i></div><b style="color:${cor(t.m)}">${f1(t.m)}</b></div>`).join('');
    const listaAvisos = d.avisos.length ? d.avisos.slice(0, 8).map((a) => `<div class="pd-l"><span>${a.kind === 'autorizacao' ? '✍️' : '📣'} ${esc(a.title)}</span><em>${a.requires_ack || a.kind === 'autorizacao' ? 'pede ciência' : 'aviso'}</em></div>`).join('') : '<p class="pd-v">Nenhum comunicado.</p>';
    PD.telas = {
      atencao: ['⚠️', 'Alunos em atenção', 'Média abaixo de 6,5 ou muitas faltas. Toque no nome para abrir a ficha.', listaAtencao],
      semana: ['🗓️', 'Agenda da semana', 'Provas, trabalhos e eventos dos próximos 7 dias.', listaSemana],
      turmas: ['🏫', 'Desempenho por turma', 'Média de 2026 de cada turma.', listaTurmas],
      avisos: ['📣', 'Comunicados', 'O que foi enviado às famílias.', listaAvisos],
    };
    const tile = (k, ic, t, sub, badge, c1, c2) => `<button class="pd-t" data-pd="${k}" style="--a:${c1};--b:${c2}"><span class="pd-ti">${ic}</span>${badge ? `<span class="pd-badge">${badge}</span>` : ''}<b>${t}</b><small>${sub}</small></button>`;
    return `
      <div class="pd-ola"><div><small>${saud}, direção 👋</small><h2>${esc(d.nome)}</h2></div><span class="pd-data">${new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}</span></div>
      <div class="pd-kpis">
        <div class="pd-k"><b>${d.alunos.length}</b><small>alunos</small></div>
        <div class="pd-k"><b style="color:${cor(mg)}">${f1(mg)}</b><small>média geral</small></div>
        <div class="pd-k"><b>${freq.toFixed(0)}%</b><small>frequência*</small></div>
        <div class="pd-k"><b>${d.mats.length}</b><small>aulas no app</small></div>
      </div>
      <div class="pd-tiles">
        ${tile('atencao', '⚠️', 'Atenção', 'alunos em risco', atencao.length || '', '#FF6B6B', '#E11D48')}
        ${tile('semana', '🗓️', 'Semana', 'provas e eventos', d.eventos.length || '', '#4F7BFF', '#1F4BFF')}
        ${tile('turmas', '📊', 'Turmas', 'desempenho', d.turmas.length, '#34D399', '#059669')}
        ${tile('avisos', '📣', 'Avisos', 'comunicados', d.avisos.length || '', '#FFB547', '#F59E0B')}
      </div>
      <div class="pd-sep">Saída de hoje</div>`;
  }

  const PD = { telas: {} };
  function abrirTela(k) {
    const t = PD.telas[k]; if (!t) return;
    const v = document.createElement('div'); v.className = 'pd-veu';
    v.innerHTML = `<div class="pd-sheet"><div class="pd-pega"></div><div class="pd-sh-topo"><span class="pd-ti">${t[0]}</span><div><b>${t[1]}</b><small>${t[2]}</small></div><button class="pd-x" aria-label="fechar">×</button></div><div class="pd-sh-corpo">${t[3]}</div></div>`;
    v.onclick = (e) => { if (e.target === v || e.target.closest('.pd-x')) v.remove(); };
    document.body.appendChild(v);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pd]'); if (b) abrirTela(b.dataset.pd); });

  const css = document.createElement('style');
  css.textContent = `
  .pd{margin:0 0 16px;font-family:var(--font,Inter),system-ui,sans-serif;color:var(--ink)}
  .pd-ola h2{font-family:var(--display,inherit)}
  /* padrão único em todas as telas (celular e computador) */
  #root .page{padding:18px 16px 90px}
  @media(min-width:900px){#root .page{padding:24px 24px 60px}}
  #root .card{border-radius:22px}
  #root .grid{gap:14px}
  #root .tiles{gap:12px}
  @media(min-width:1000px){#root .tiles{grid-template-columns:repeat(4,1fr)}}
  #root .tile{border-radius:22px;padding:16px;min-height:118px;transition:transform .15s,box-shadow .15s}
  #root .tile:hover{transform:translateY(-2px)}
  #root .tile .tic{width:44px;height:44px;border-radius:14px}
  #root .tile b{font-size:15px;font-weight:800;line-height:1.2}
  #root .tile span{line-height:1.35}
  #root .btn{border-radius:16px}
  #root .input,#root select{border-radius:14px}
  #root table{border-collapse:collapse}
  #root th,#root td{vertical-align:middle}
  @media(max-width:700px){#root .card{padding:14px}#root h1{font-size:22px}}
  .pd-ola{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 12px}
  .pd-ola small{font-size:13px;font-weight:700;color:var(--muted)}.pd-ola h2{margin:2px 0 0;font-size:22px;font-weight:900;line-height:1.1}
  .pd-data{font-size:12px;font-weight:800;padding:6px 10px;border-radius:999px;background:var(--brand-soft);color:var(--brand-ink);text-transform:capitalize;white-space:nowrap}
  .pd-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:12px;border-radius:22px;background:linear-gradient(135deg,#1F4BFF,#5B3BFF);color:#fff;box-shadow:0 10px 30px rgba(31,75,255,.25)}
  .pd-k{text-align:center}.pd-k b{display:block;font-size:22px;font-weight:900;line-height:1.1;color:#fff!important}.pd-k small{font-size:11px;opacity:.85;font-weight:700}
  .pd-k+.pd-k{border-left:1px solid rgba(255,255,255,.2)}
  .pd-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:14px}
  @media(max-width:700px){.pd-tiles{grid-template-columns:repeat(2,1fr)}}
  .pd-t{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:14px;border:0;border-radius:22px;cursor:pointer;text-align:left;font-family:inherit;color:#fff;
    background:linear-gradient(150deg,var(--a),var(--b));box-shadow:0 4px 0 rgba(0,0,0,.15),0 10px 24px rgba(0,0,0,.12);transition:transform .15s}
  .pd-t:active{transform:scale(.97)}.pd-t:hover{transform:translateY(-2px)}
  .pd-ti{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;font-size:22px;background:rgba(255,255,255,.25);margin-bottom:8px}
  .pd-t b{font-size:16px;font-weight:900}.pd-t small{font-size:12px;opacity:.9;font-weight:600}
  .pd-badge{position:absolute;right:12px;top:12px;min-width:26px;height:26px;padding:0 7px;border-radius:999px;background:#fff;color:#0F172A;font:900 13px/26px Inter,system-ui;text-align:center}
  .pd-hero{padding:18px!important;border-radius:22px!important;min-height:0!important}
  .pd-hero b,.pd-hero strong{line-height:1.05}
  .pd-sep{margin:18px 0 8px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.55}
  .pd-load{padding:18px;opacity:.6;font-size:13px}
  .pd-veu{position:fixed;inset:0;z-index:2147483002;display:flex;align-items:flex-end;justify-content:center;background:rgba(6,10,40,.6);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:pdIn .2s}
  @media(min-width:700px){.pd-veu{align-items:center}}
  @keyframes pdIn{from{opacity:0}to{opacity:1}}@keyframes pdUp{from{transform:translateY(40px)}to{transform:none}}
  .pd-sheet{width:min(620px,100%);max-height:85vh;overflow:auto;background:#fff;color:#0F172A;border-radius:28px 28px 0 0;padding:10px 18px calc(22px + env(safe-area-inset-bottom));font-family:Inter,system-ui,sans-serif;animation:pdUp .25s;color-scheme:light}
  @media(min-width:700px){.pd-sheet{border-radius:28px}}
  .pd-pega{width:44px;height:5px;border-radius:9px;background:#D9DEEA;margin:0 auto 12px}
  .pd-sh-topo{display:flex;align-items:center;gap:12px;margin-bottom:8px}.pd-sh-topo .pd-ti{background:#EEF2FF;margin:0}
  .pd-sh-topo b{display:block;font-size:18px;font-weight:900}.pd-sh-topo small{font-size:12.5px;color:#64748B}
  .pd-x{margin-left:auto;width:36px;height:36px;border-radius:12px;border:0;background:#F1F5F9;font-size:20px;cursor:pointer}
  .pd-l{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid #EEF1F8;font-size:14px}
  .pd-l:last-child{border:0}.pd-l small{display:block;font-size:12px;color:#64748B}.pd-l em{font-style:normal;font-size:12.5px;font-weight:800;text-align:right;white-space:nowrap;color:#475569}
  .pd-bar{display:grid;grid-template-columns:100px 1fr 40px;align-items:center;gap:10px;padding:10px 0;font-size:14px;font-weight:700}
  .pd-bar small{display:block;font-size:11px;color:#64748B;font-weight:600}.pd-bar div{height:12px;border-radius:999px;background:#EEF1F8;overflow:hidden}.pd-bar i{display:block;height:100%;border-radius:999px}
  .pd-bar b{text-align:right}.pd-v{color:#94A3B8;font-size:13px;margin:10px 0}`;
  document.head.appendChild(css);

  function compactarHero(hero) {
    hero.classList.add('pd-hero');
    const img = hero.querySelector('img');
    if (img) { let x = img; while (x.parentElement && x.parentElement !== hero && !/a caminho|Portaria/.test(x.parentElement.textContent)) x = x.parentElement; if (x !== hero && !/a caminho|Portaria/.test(x.textContent)) x.style.display = 'none'; }
    const chips = new Set(['Saída', 'Vida escolar', 'Sala de aula', 'Estudo (EstudeUp)']);
    for (const el of hero.querySelectorAll('*')) {
      if (el.childElementCount === 0 && chips.has(el.textContent.trim()) && !el.closest('a,button')) {
        const linha = el.parentElement; if (linha && [...linha.children].every((c) => chips.has(c.textContent.trim()))) linha.style.display = 'none';
      }
    }
  }

  async function montar() {
    const s = ses(); const slug = slugAtual();
    if (!s?.user?.email || !slug || montando) return;
    if (!/^(direcao|secretaria)@/.test(s.user.email) && !/^[a-z0-9._-]+@dds\./.test(s.user.email)) return;
    const hero = acharHero(); if (!hero) return; const ja = document.querySelectorAll('.pd'); if (ja.length) { ja.forEach((e, i) => { if (i) e.remove(); }); if (hero.previousElementSibling !== ja[0]) hero.parentElement.insertBefore(ja[0], hero); compactarHero(hero); return; }
    montando = true;
    const box = document.createElement('div'); box.className = 'pd'; box.innerHTML = '<div class="pd-load">Carregando o painel da escola…</div>';
    hero.parentElement.insertBefore(box, hero);
    compactarHero(hero);
    try { box.innerHTML = montarHTML(await dados(slug)); } catch (_) { box.remove(); } finally { montando = false; }
  }
  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(montar, 300); }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => setTimeout(montar, 300));
})();
