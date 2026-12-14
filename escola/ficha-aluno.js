/* EstudeUp Escola — Ficha do aluno: em qualquer tela da escola, o nome do aluno vira link e abre a visão geral dele
   (turma, responsáveis, notas, faltas, ocorrências, tarefas e agenda). Lê com a sessão de quem está logado,
   então o banco (RLS) decide o que cada perfil pode ver. */
(function () {
  const URL_SB = 'https://arffptuclrrzuzdrcmuc.supabase.co';
  const CHAVE = 'sb_publishable_XCY3BoeUR_jzDSRrtlibyg_Os7lIrVi';
  const KEY_SESSAO = 'sb-arffptuclrrzuzdrcmuc-auth-token';
  const F = { escola: null, slug: null, alunos: new Map(), carregando: false, em: 0 };
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const token = () => { try { return JSON.parse(localStorage.getItem(KEY_SESSAO))?.access_token || null; } catch (_) { return null; } };
  const slugAtual = () => (location.hash.match(/#\/e\/([a-z0-9-]+)/) || [])[1] || null;
  const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  async function api(caminho, corpo) {
    const tk = token(); if (!tk) throw new Error('sem sessão');
    const r = await fetch(URL_SB + '/rest/v1/' + caminho, {
      method: corpo ? 'POST' : 'GET',
      headers: { apikey: CHAVE, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    if (!r.ok) throw new Error('falha ' + r.status);
    return r.json();
  }

  async function carregarAlunos() {
    const slug = slugAtual(); if (!slug || !token()) return;
    if (F.carregando || (F.slug === slug && Date.now() - F.em < 120000)) return;
    F.carregando = true;
    try {
      if (F.slug !== slug || !F.escola) {
        const info = await api('rpc/sai_school_public_info', { p_slug: slug });
        F.escola = (Array.isArray(info) ? info[0] : info) || null; F.slug = slug;
      }
      if (!F.escola?.id) return;
      const lista = await api(`sai_students?select=id,first_name,last_name,class_id,external_ref,photo_path&school_id=eq.${F.escola.id}&is_active=eq.true`);
      F.alunos = new Map();
      for (const a of lista) F.alunos.set(norm(a.first_name + ' ' + a.last_name), a);
      F.em = Date.now();
    } catch (_) { /* perfil sem acesso à lista: segue sem links */ } finally { F.carregando = false; }
  }

  function marcarNomes() {
    if (!F.alunos.size || document.querySelector('.fa-veu')) return;
    const els = document.querySelectorAll('#root td, #root b, #root strong, #root span, #root div, #root p, #root h2, #root h3');
    for (const el of els) {
      if (el.dataset.faAluno || el.childElementCount > 0) continue;
      const t = el.textContent; if (!t || t.length > 60) continue;
      const a = F.alunos.get(norm(t));
      if (a && !el.closest('button, a, select, label, .tc-veu')) { el.dataset.faAluno = a.id; el.classList.add('fa-link'); el.title = 'Ver ficha do aluno'; }
    }
  }

  const media = (arr) => arr.length ? arr.reduce((s, x) => s + Number(x), 0) / arr.length : null;
  const fmt = (n) => (n == null ? '—' : n.toFixed(1).replace('.', ','));
  const cor = (n) => (n == null ? '#94A3B8' : n >= 7 ? '#16A34A' : n >= 5 ? '#D97706' : '#DC2626');
  const data = (d) => d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '';

  async function abrirFicha(id) {
    const a = [...F.alunos.values()].find((x) => x.id === id); if (!a) return;
    const veu = document.createElement('div'); veu.className = 'fa-veu';
    const ini = (a.first_name[0] + (a.last_name || ' ')[0]).toUpperCase();
    veu.innerHTML = `<div class="fa-caixa" role="dialog" aria-label="Ficha do aluno">
      <div class="fa-topo"><button class="fa-x" aria-label="fechar">×</button>
        <div class="fa-id"><div class="fa-avatar">${a.photo_path ? `<img src="${URL_SB}/storage/v1/object/public/sai-student-photos/${esc(a.photo_path)}" onerror="this.remove()">` : ''}<span>${esc(ini)}</span></div>
          <div><small>Ficha do aluno</small><b>${esc(a.first_name)} ${esc(a.last_name)}</b><em class="fa-turma">carregando…</em></div></div>
        <div class="fa-kpis"><div><b class="k-media">—</b><small>média geral</small></div><div><b class="k-faltas">—</b><small>faltas</small></div><div><b class="k-tarefas">—</b><small>tarefas entregues</small></div><div><b class="k-ocorr">—</b><small>ocorrências</small></div></div>
      </div>
      <div class="fa-corpo"><div class="fa-load">Carregando a ficha…</div></div></div>`;
    document.body.appendChild(veu);
    const fechar = () => veu.remove();
    veu.querySelector('.fa-x').onclick = fechar; veu.onclick = (e) => { if (e.target === veu) fechar(); };
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { fechar(); document.removeEventListener('keydown', k); } });

    const tenta = (p) => p.catch(() => null);
    const [turma, notas, materias, ocorr, resp, entregas, eventos] = await Promise.all([
      tenta(api(`sai_classes?select=name&id=eq.${a.class_id}`)),
      tenta(api(`sai_grades?select=subject_id,term,grade,absences&student_id=eq.${a.id}&year=eq.2026&order=term`)),
      tenta(api(`sai_subjects?select=id,name,color&school_id=eq.${F.escola.id}&order=name`)),
      tenta(api(`sai_occurrences?select=kind,text,author_name,created_at&student_id=eq.${a.id}&order=created_at.desc&limit=6`)),
      tenta(api(`sai_student_guardians?select=relationship_label,guardian_id&student_id=eq.${a.id}&is_active=eq.true`)),
      tenta(api(`sai_submissions?select=grade,submitted_at,returned_at,assignment_id&student_id=eq.${a.id}&order=submitted_at.desc`)),
      tenta(api(`sai_events?select=kind,title,date&school_id=eq.${F.escola.id}&or=(class_id.eq.${a.class_id},class_id.is.null)&date=gte.${new Date().toISOString().slice(0, 10)}&order=date&limit=5`)),
    ]);
    let autorizados = null;
    if (resp?.length) autorizados = await tenta(api(`sai_pickup_persons?select=full_name,relationship,status&guardian_id=in.(${resp.map((r) => r.guardian_id).join(',')})&order=is_self.desc`));

    veu.querySelector('.fa-turma').textContent = (turma?.[0]?.name || 'Turma') + (a.external_ref ? ' · Matrícula ' + a.external_ref : '');
    const mats = new Map((materias || []).map((m) => [m.id, m]));
    const porMat = new Map();
    for (const n of notas || []) { if (!porMat.has(n.subject_id)) porMat.set(n.subject_id, { t: {}, f: 0 }); const x = porMat.get(n.subject_id); x.t[n.term] = Number(n.grade); x.f += n.absences || 0; }
    const todas = (notas || []).map((n) => n.grade);
    const mg = media(todas);
    const faltas = (notas || []).reduce((s, n) => s + (n.absences || 0), 0);
    const kM = veu.querySelector('.k-media'); kM.textContent = fmt(mg); kM.style.color = '#fff';
    veu.querySelector('.k-faltas').textContent = notas ? faltas : '—';
    veu.querySelector('.k-tarefas').textContent = entregas ? entregas.length : '—';
    veu.querySelector('.k-ocorr').textContent = ocorr ? ocorr.length : '—';

    const linhasNotas = [...porMat.entries()].sort((x, y) => (mats.get(x[0])?.name || '').localeCompare(mats.get(y[0])?.name || '')).map(([sid, x]) => {
      const m = mats.get(sid) || { name: 'Matéria', color: '#64748B' }; const md = media(Object.values(x.t));
      return `<tr><td><i style="background:${esc(m.color || '#64748B')}"></i>${esc(m.name)}</td>${[1, 2, 3, 4].map((t) => `<td style="color:${cor(x.t[t])}">${fmt(x.t[t] ?? null)}</td>`).join('')}<td><b style="color:${cor(md)}">${fmt(md)}</b></td><td>${x.f}</td></tr>`;
    }).join('');
    const ICO = { elogio: '⭐', advertencia: '⚠️', atraso: '⏰', falta: '🚫', saude: '🩺', recado: '✉️' };
    const EV = { prova: '📝', trabalho: '📚', evento: '🎉', feriado: '🏖️', passeio: '🚌', reuniao: '👥' };
    const notasEntregues = (entregas || []).filter((e) => e.grade != null).map((e) => e.grade);

    veu.querySelector('.fa-corpo').innerHTML = `
      <section class="fa-card fa-largo"><h4>📊 Boletim 2026</h4>${linhasNotas ? `<div class="fa-tab"><table><thead><tr><th>Matéria</th><th>1º tri</th><th>2º tri</th><th>3º tri</th><th>4º tri</th><th>Média</th><th>Faltas</th></tr></thead><tbody>${linhasNotas}</tbody></table></div>` : '<p class="fa-vazio">Nenhuma nota lançada ainda.</p>'}</section>
      <section class="fa-card"><h4>👨‍👩‍👧 Responsáveis e saída</h4>${autorizados?.length ? autorizados.map((p) => `<div class="fa-item"><span>${esc(p.full_name)}<small>${esc(p.relationship || '')}</small></span><em class="${p.status === 'approved' ? 'ok' : 'pend'}">${p.status === 'approved' ? 'autorizado' : 'em análise'}</em></div>`).join('') : '<p class="fa-vazio">Nenhum responsável visível para este perfil.</p>'}</section>
      <section class="fa-card"><h4>🗓️ Próximos na agenda</h4>${eventos?.length ? eventos.map((e) => `<div class="fa-item"><span>${EV[e.kind] || '📌'} ${esc(e.title)}</span><em>${data(e.date)}</em></div>`).join('') : '<p class="fa-vazio">Nada marcado.</p>'}</section>
      <section class="fa-card"><h4>✅ Tarefas</h4>${entregas ? `<div class="fa-item"><span>Entregues</span><b>${entregas.length}</b></div><div class="fa-item"><span>Corrigidas</span><b>${entregas.filter((e) => e.returned_at).length}</b></div><div class="fa-item"><span>Média nas tarefas</span><b style="color:${cor(media(notasEntregues))}">${fmt(media(notasEntregues))}</b></div>` : '<p class="fa-vazio">Sem acesso às tarefas.</p>'}</section>
      <section class="fa-card"><h4>📒 Ocorrências recentes</h4>${ocorr?.length ? ocorr.map((o) => `<div class="fa-oc"><span>${ICO[o.kind] || '•'}</span><div><p>${esc(o.text)}</p><small>${esc(o.author_name || '')} · ${data(o.created_at)}</small></div></div>`).join('') : '<p class="fa-vazio">Nenhuma ocorrência.</p>'}</section>`;
  }

  const css = document.createElement('style');
  css.textContent = `
  .fa-link{cursor:pointer;text-decoration:underline dotted rgba(148,163,255,.7);text-underline-offset:3px;transition:color .15s}
  .fa-link:hover{color:#A5B4FF!important;text-decoration-style:solid}
  .fa-veu{position:fixed;inset:0;z-index:2147483002;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,10,40,.78);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:faIn .2s ease}
  @keyframes faIn{from{opacity:0}to{opacity:1}}
  .fa-caixa{width:min(860px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:26px;background:#F4F6FC;color:#0F172A;font-family:Inter,system-ui,sans-serif;box-shadow:0 30px 80px rgba(0,0,0,.5);color-scheme:light}
  .fa-topo{position:relative;padding:24px;color:#fff;background:linear-gradient(135deg,#1F4BFF,#5B3BFF 60%,#8B5CF6);border-radius:26px 26px 0 0}
  .fa-x{position:absolute;right:14px;top:14px;width:36px;height:36px;border-radius:12px;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:20px;cursor:pointer}
  .fa-id{display:flex;align-items:center;gap:16px}
  .fa-avatar{position:relative;width:72px;height:72px;border-radius:22px;background:#FFE34D;color:#0D2397;display:grid;place-items:center;font-size:26px;font-weight:900;overflow:hidden;box-shadow:0 8px 20px rgba(0,0,0,.25)}
  .fa-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .fa-id small{display:block;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
  .fa-id b{display:block;font-size:24px;font-weight:900;line-height:1.15}.fa-id em{font-style:normal;font-size:13px;opacity:.9}
  .fa-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:18px}
  .fa-kpis div{background:rgba(255,255,255,.14);border-radius:16px;padding:10px 12px}
  .fa-kpis b{display:block;font-size:22px;font-weight:900}.fa-kpis small{font-size:11.5px;opacity:.85}
  @media(max-width:600px){.fa-kpis{grid-template-columns:repeat(2,1fr)}}
  .fa-corpo{display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:18px}
  @media(max-width:700px){.fa-corpo{grid-template-columns:1fr}}
  .fa-card{background:#fff;border-radius:20px;padding:16px;box-shadow:0 2px 0 #E6EAF5}
  .fa-largo{grid-column:1/-1}
  .fa-card h4{margin:0 0 10px;font-size:15px;font-weight:800}
  .fa-tab{overflow-x:auto}.fa-tab table{width:100%;border-collapse:collapse;font-size:13.5px}
  .fa-tab th{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#64748B;text-align:center;padding:6px;border-bottom:2px solid #EEF1F8}
  .fa-tab th:first-child,.fa-tab td:first-child{text-align:left}
  .fa-tab td{padding:8px 6px;text-align:center;border-bottom:1px solid #F1F4FA;font-weight:700}
  .fa-tab td:first-child{font-weight:600}.fa-tab td i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px}
  .fa-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #F1F4FA;font-size:13.5px}
  .fa-item:last-child{border:0}.fa-item small{display:block;color:#64748B;font-size:11.5px}
  .fa-item em{font-style:normal;font-size:12px;font-weight:700;color:#475569;white-space:nowrap}
  .fa-item em.ok{color:#16A34A}.fa-item em.pend{color:#D97706}
  .fa-oc{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #F1F4FA}.fa-oc:last-child{border:0}
  .fa-oc p{margin:0;font-size:13.5px}.fa-oc small{color:#64748B;font-size:11.5px}
  .fa-vazio{color:#94A3B8;font-size:13px;margin:0}
  .fa-load{grid-column:1/-1;text-align:center;color:#64748B;padding:30px}`;
  document.head.appendChild(css);

  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('[data-fa-aluno]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation(); abrirFicha(el.dataset.faAluno);
  }, true);

  let t = null;
  const agenda = () => { clearTimeout(t); t = setTimeout(() => { carregarAlunos().then(marcarNomes); }, 400); };
  new MutationObserver(agenda).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('hashchange', agenda);
  agenda();
})();
