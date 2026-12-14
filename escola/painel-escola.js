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
    return `
      <div class="pd-ola"><div><small>${saud}, direção 👋</small><h2>Como está a ${esc(d.nome)} hoje</h2></div><span class="pd-data">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</span></div>
      <div class="pd-kpis">
        <div class="pd-k"><span>🎒</span><b>${d.alunos.length}</b><small>alunos em ${d.turmas.length} turmas</small></div>
        <div class="pd-k"><span>📊</span><b style="color:${cor(mg)}">${f1(mg)}</b><small>média geral 2026</small></div>
        <div class="pd-k"><span>🗓️</span><b>${freq.toFixed(0)}%</b><small>frequência estimada</small></div>
        <div class="pd-k"><span>✅</span><b>${pctEnt}%</b><small>tarefas entregues</small></div>
        <div class="pd-k"><span>📚</span><b>${d.mats.length}</b><small>aulas publicadas</small></div>
        <div class="pd-k"><span>⭐</span><b>${elogios}</b><small>elogios no mês</small></div>
      </div>
      <div class="pd-grade">
        <section class="pd-c"><h4>⚠️ Alunos que precisam de atenção</h4>${atencao.length ? atencao.map((x) => `<div class="pd-l"><span><b data-fa-aluno="${x.a.id}" class="fa-link">${esc(x.a.first_name)} ${esc(x.a.last_name)}</b><small>${esc(turmaNome.get(x.a.class_id) || '')}</small></span><em style="color:${cor(x.m)}">média ${f1(x.m)} · ${x.f} faltas</em></div>`).join('') : '<p class="pd-v">Nenhum aluno abaixo da média. 🎉</p>'}</section>
        <section class="pd-c"><h4>🗓️ Esta semana</h4>${d.eventos.length ? d.eventos.slice(0, 6).map((e) => `<div class="pd-l"><span>${EV[e.kind] || '📌'} ${esc(e.title)}<small>${esc(turmaNome.get(e.class_id) || 'Toda a escola')}</small></span><em>${dt(e.date)}</em></div>`).join('') : '<p class="pd-v">Nada marcado para os próximos 7 dias.</p>'}</section>
        <section class="pd-c"><h4>🏫 Desempenho por turma</h4>${porTurma.map((t) => `<div class="pd-bar"><span>${esc(t.n)} <small>${t.q} alunos</small></span><div><i style="width:${t.m ? t.m * 10 : 0}%;background:${cor(t.m)}"></i></div><b style="color:${cor(t.m)}">${f1(t.m)}</b></div>`).join('')}</section>
        <section class="pd-c"><h4>📣 Comunicados recentes</h4>${d.avisos.length ? d.avisos.slice(0, 5).map((a) => `<div class="pd-l"><span>${a.kind === 'autorizacao' ? '✍️' : '📣'} ${esc(a.title)}</span><em>${a.requires_ack || a.kind === 'autorizacao' ? 'pede ciência' : 'aviso'}</em></div>`).join('') : '<p class="pd-v">Nenhum comunicado.</p>'}</section>
      </div>
      <div class="pd-sep">Saída de hoje</div>`;
  }

  const css = document.createElement('style');
  css.textContent = `
  .pd{margin:0 0 18px;font-family:Inter,system-ui,sans-serif}
  .pd-ola{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:0 0 14px}
  .pd-ola small{font-size:13px;font-weight:700;opacity:.7}.pd-ola h2{margin:2px 0 0;font-size:24px;font-weight:900;line-height:1.15}
  .pd-data{font-size:12.5px;font-weight:700;opacity:.65;text-transform:capitalize}
  .pd-kpis{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}
  @media(max-width:1100px){.pd-kpis{grid-template-columns:repeat(3,1fr)}}
  @media(max-width:520px){.pd-kpis{grid-template-columns:repeat(2,1fr)}}
  .pd-k{border-radius:20px;padding:14px;background:linear-gradient(160deg,rgba(91,59,255,.14),rgba(31,75,255,.06));border:1px solid rgba(120,130,255,.22)}
  .pd-k span{font-size:20px}.pd-k b{display:block;font-size:26px;font-weight:900;margin:4px 0 2px;line-height:1}.pd-k small{font-size:12px;opacity:.75;font-weight:600}
  .pd-grade{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
  @media(max-width:760px){.pd-grade{grid-template-columns:1fr}}
  .pd-c{border-radius:22px;padding:16px;border:1px solid rgba(120,130,255,.22);background:rgba(127,140,255,.06)}
  .pd-c h4{margin:0 0 8px;font-size:15px;font-weight:800}
  .pd-l{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid rgba(127,140,255,.15);font-size:13.5px}
  .pd-l:last-child{border:0}.pd-l small{display:block;font-size:11.5px;opacity:.65}.pd-l em{font-style:normal;font-size:12px;font-weight:800;white-space:nowrap;opacity:.9}
  .pd-bar{display:grid;grid-template-columns:110px 1fr 40px;align-items:center;gap:10px;padding:8px 0;font-size:13.5px;font-weight:700}
  .pd-bar small{display:block;font-size:11px;opacity:.6;font-weight:600}.pd-bar div{height:10px;border-radius:999px;background:rgba(127,140,255,.18);overflow:hidden}.pd-bar i{display:block;height:100%;border-radius:999px}
  .pd-bar b{text-align:right}.pd-v{opacity:.6;font-size:13px;margin:6px 0}
  .pd-sep{margin:20px 0 2px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.6}
  .pd-load{padding:18px;opacity:.6;font-size:13px}`;
  document.head.appendChild(css);

  async function montar() {
    const s = ses(); const slug = slugAtual();
    if (!s?.user?.email || !slug || montando) return;
    if (!/^(direcao|secretaria)@/.test(s.user.email) && !/^[a-z0-9._-]+@dds\./.test(s.user.email)) return;
    const hero = acharHero(); if (!hero || hero.previousElementSibling?.classList?.contains('pd')) return;
    montando = true;
    const box = document.createElement('div'); box.className = 'pd'; box.innerHTML = '<div class="pd-load">Carregando o painel da escola…</div>';
    hero.parentElement.insertBefore(box, hero);
    try { box.innerHTML = montarHTML(await dados(slug)); } catch (_) { box.remove(); } finally { montando = false; }
  }
  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(montar, 300); }).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', () => setTimeout(montar, 300));
})();
