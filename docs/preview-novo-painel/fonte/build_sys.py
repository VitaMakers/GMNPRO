import re
s=open('dash.html').read()
css=s[s.index('<style>')+7:s.index('</style>')]
home=s[s.index('<div class="hero">'):s.rindex('</div></div></body>')]
extra=r'''
.shell{max-width:1340px}
.rail{width:200px;height:calc(100vh - 32px);padding:14px 10px;align-items:stretch;gap:2px;overflow:auto;transition:width .2s}
.rail.min{width:52px}.rail.min .nv span,.rail.min .grp,.rail.min .bn{display:none}.rail.min .nv{justify-content:center;padding:9px 0}
.brand{display:flex;align-items:center;gap:9px;color:#fff;font-weight:600;font-size:14px;padding:2px 6px 12px;cursor:pointer}
.brand .lg{flex:none}
.grp{font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.4);padding:12px 8px 4px}
.nv{display:flex;align-items:center;gap:10px;color:rgba(255,255,255,.72);font-size:12.5px;padding:8px 9px;border-radius:12px;cursor:pointer;border:0;background:none;font-family:inherit;text-align:left;width:100%}
.nv svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.nv:hover{background:rgba(255,255,255,.08);color:#fff}.nv.on{background:var(--bright);color:#062a33;font-weight:600}
.page{display:none}.page.on{display:block}
.ph{display:flex;justify-content:space-between;align-items:flex-end;margin:4px 0 14px;gap:12px;flex-wrap:wrap}
.ph h2{font-size:24px;font-weight:500;letter-spacing:-.01em}.ph p{font-size:12px;color:var(--mut);margin-top:2px}
.btn{display:inline-flex;align-items:center;gap:6px;background:var(--dark);color:#fff;font-size:12px;font-weight:600;border-radius:999px;padding:9px 15px;border:0}
.btn.l{background:rgba(255,255,255,.7);color:var(--ink);border:1px solid rgba(255,255,255,.9)}.btn.a{background:var(--acc)}.btn.w{background:#25D366}
.seg{display:inline-flex;background:rgba(255,255,255,.55);border-radius:999px;padding:3px;font-size:11.5px}.seg span{padding:6px 12px;border-radius:999px;color:var(--mut)}.seg span.on{background:var(--dark);color:#fff}
.c2{grid-template-columns:1fr 1fr}.c3{grid-template-columns:repeat(3,1fr)}.c4{grid-template-columns:repeat(4,1fr)}.c5{grid-template-columns:repeat(5,1fr)}.c21{grid-template-columns:2fr 1fr}.c12{grid-template-columns:1fr 2fr}
.kv b{font-size:26px;font-weight:500;display:block;margin-top:2px}.up{font-size:10.5px;color:var(--acc);font-weight:600}.dn{font-size:10.5px;color:var(--red);font-weight:600}
th{font-size:10.5px;color:var(--mut);font-weight:500;text-align:left;padding:6px 4px}
.tag{font-size:10px;border-radius:999px;padding:3px 8px;font-weight:600;background:rgba(13,148,136,.14);color:var(--acc);white-space:nowrap}.tag.w{background:rgba(217,119,6,.14);color:var(--amber)}.tag.b{background:rgba(220,38,38,.12);color:var(--red)}.tag.n{background:rgba(10,33,73,.08);color:var(--mut)}
.inp{background:rgba(255,255,255,.7);border:1px solid rgba(255,255,255,.95);border-radius:12px;padding:10px 12px;font-size:12px;color:var(--mut);margin-top:5px}
.fl{font-size:10.5px;color:var(--mut);margin-top:11px;display:block}
.sw{width:32px;height:18px;border-radius:99px;background:var(--acc2);position:relative;display:inline-block;flex:none}.sw:after{content:"";position:absolute;right:2px;top:2px;width:14px;height:14px;border-radius:99px;background:#fff}.sw.off{background:rgba(10,33,73,.2)}.sw.off:after{right:auto;left:2px}
.rv{padding:14px 0;border-top:1px solid rgba(10,33,73,.08)}.rv:first-of-type{border:0}
.stars{color:#f5a623;font-size:12px;letter-spacing:1px}
.ai{background:rgba(13,148,136,.09);border-left:3px solid var(--acc2);border-radius:0 12px 12px 0;padding:10px 12px;font-size:12px;margin-top:9px;line-height:1.5}
.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}.cal div{background:rgba(255,255,255,.5);border-radius:11px;min-height:72px;padding:6px;font-size:10.5px;color:var(--mut)}
.cal div.h{min-height:0;background:none;text-align:center;padding:0 0 2px}.cal u{display:block;text-decoration:none;font-size:9.5px;border-radius:6px;padding:2px 5px;margin-top:3px;background:rgba(13,148,136,.16);color:var(--acc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cal u.d{background:var(--dark);color:#fff}.cal div.t{outline:2px solid var(--acc2)}
.cli{display:grid;grid-template-columns:20px 1fr auto;gap:10px;align-items:center;padding:10px 0;border-top:1px solid rgba(10,33,73,.08);font-size:12px}.cli small{display:block;font-size:10.5px;color:var(--mut)}
.dot{width:18px;height:18px;border-radius:99px;display:grid;place-items:center;font-size:10px;color:#fff;background:var(--acc2)}.dot.w{background:var(--amber)}.dot.b{background:var(--red)}
.map{position:relative;border-radius:16px;overflow:hidden;background:linear-gradient(0deg,rgba(255,255,255,.35),rgba(255,255,255,.35)),repeating-linear-gradient(0deg,#d6e2e6 0 1px,transparent 1px 46px),repeating-linear-gradient(90deg,#d6e2e6 0 1px,transparent 1px 46px),#e8eff0}
.map:before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 46%,#fff 46% 49%,transparent 49%),linear-gradient(25deg,transparent 60%,#fff 60% 62.5%,transparent 62.5%),radial-gradient(120px 80px at 78% 24%,#cfe6d2,transparent 70%)}
.gridm{position:relative;display:grid;grid-template-columns:repeat(7,38px);gap:26px;padding:34px;justify-content:center}.gridm b{aspect-ratio:1;border-radius:99px;display:grid;place-items:center;color:#fff;font-size:11px;font-weight:600;box-shadow:0 3px 8px -3px rgba(0,0,0,.4)}
.doc{background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 14px 34px -20px rgba(10,33,73,.5);font-size:12px}.doc .dh{background:var(--navy);color:#fff;padding:16px 20px;display:flex;justify-content:space-between;align-items:center}.doc .db{padding:18px 20px}
.ln{display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid #eef1f5}
.av2{width:30px;height:30px;border-radius:99px;background:#fff;display:grid;place-items:center;font-size:10.5px;font-weight:700;color:var(--navy);flex:none}
.note{font-size:11px;color:var(--mut);text-align:center;margin:18px 0 6px}
'''
icons={
'home':'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
'chart':'<path d="M3 3v18h18"/><path d="M7 15l3-3 3 2 5-6"/>',
'star':'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
'cal':'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
'check':'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10"/>',
'scan':'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
'shield':'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
'pin':'<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.800 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
'qr':'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3M21 17v4h-4M14 21v-1"/>',
'bars':'<path d="M5 21V10M12 21V4M19 21v-7"/>',
'doc':'<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
'tag':'<path d="M20.600 13.400l-7.200 7.200a2 2 0 0 1-2.800 0L2 12V2h10l8.600 8.600a2 2 0 0 1 0 2.800z"/><circle cx="7" cy="7" r="1.300"/>',
'grid':'<circle cx="5" cy="5" r="1.500"/><circle cx="12" cy="5" r="1.500"/><circle cx="19" cy="5" r="1.500"/><circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/><circle cx="5" cy="19" r="1.500"/><circle cx="12" cy="19" r="1.500"/><circle cx="19" cy="19" r="1.500"/>',
'target':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
'store':'<path d="M3 9l1.500-5h15L21 9M4 9v11h16V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
'team':'<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 7M18 14.500a6 6 0 0 1 3.500 5.500"/>',
'mail':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
'box':'<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
'coin':'<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.5-1-1.600-1.500-2.800-1.500-1.700 0-3 .9-3 2.200 0 3 6 1.400 6 4.300 0 1.300-1.300 2.200-3 2.200-1.300 0-2.500-.600-3-1.600M12 5.800v1.900M12 16.400v1.800"/>',
'kanban':'<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="10" rx="1.5"/><rect x="16" y="4" width="5" height="13" rx="1.5"/>',
'help':'<circle cx="12" cy="12" r="9"/><path d="M9.500 9a2.500 2.500 0 0 1 4.500 1.500c0 1.500-2 1.800-2 3M12 17h.01"/>',
'gift':'<path d="M20 12v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8M3 8h18v4H3zM12 8v13"/><path d="M12 8S10.5 3.5 8 4.5 10 8 12 8zM12 8s1.5-4.5 4-3.5S14 8 12 8z"/>',
'card':'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
'crown':'<path d="M3 7l4.5 4L12 4.5 16.5 11 21 7v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 19h18"/>',
}
nav=[('Geral',[('inicio','Início','home'),('desempenho','Desempenho','chart'),('pipeline','Pipeline','kanban'),('estatisticas','Estatísticas','bars')]),
('Perfil',[('avaliacoes','Avaliações','star'),('checklist','Análise Completa','check'),('protecao','Proteção','shield'),('categorias','Categorias','tag')]),
('Conteúdo',[('agendamento','Agendamentos','cal'),('geotag','Geotag','pin')]),
('Agência',[('ranking','Análise de Ranking','grid'),('prospeccao','Prospecção','target'),('auditoria','Pré-análise','scan'),('propostas','Propostas','doc'),('relatorio','Relatório','mail'),('locais','Gestão de Locais','store'),('equipe','Equipe','team')]),
('Conta',[('solucoes','Soluções de parceiro','box'),('indicacao','Indicação','gift'),('assinatura','Assinatura','card'),('financeiro','Financeiro','coin'),('suporte','Suporte','help')]),
('Administração',[('admin','Admin','crown')])]
navhtml=''
for g,items in nav:
    navhtml+=f'<div class="grp">{g}</div>'
    for k,l,ic in items:
        navhtml+=f'<button class="nv" data-p="{k}"><svg viewBox="0 0 24 24">{re.sub(r"(\.\d)00",r"\1",icons[ic])}</svg><span>{l}</span></button>'
pages=open('pages.html').read()
out=f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GMN Profile · prévia do painel</title>
<link href="https://api.fontshare.com/v2/css?f[]=switzer@400,500,600,700&display=swap" rel="stylesheet">
<style>{css}{extra}</style></head><body><div class="shell">
<div class="rail" id="rail"><div class="brand" id="tg" title="Recolher menu"><span class="lg"></span><span class="bn">GMN Profile</span></div>{navhtml}</div>
<div class="main">
 <div class="top"><div><small>Segunda, 30 de novembro</small><h1>Boa tarde, Vita Makers</h1></div>
  <div style="display:flex;gap:8px;align-items:center"><span class="search">Buscar perfis, leads, páginas… <span style="margin-left:auto">⌘K</span></span><span class="search" style="width:auto;color:var(--ink);font-weight:600">Horse BBQ ▾</span><span class="ic" style="background:var(--navy);color:#fff">VM</span></div></div>
 <div class="page" id="p-inicio">{home}</div>
 {pages}
 <p class="note">Prévia de layout. Os números e nomes são exemplos, nada aqui está ligado ao sistema.</p>
</div></div>
<script>
const nv=[...document.querySelectorAll('.nv')];
function go(p){{nv.forEach(b=>b.classList.toggle('on',b.dataset.p===p));document.querySelectorAll('.page').forEach(x=>x.classList.toggle('on',x.id==='p-'+p));window.scrollTo(0,0);try{{history.replaceState(null,'','#'+p)}}catch(e){{}}}}
nv.forEach(b=>b.onclick=()=>go(b.dataset.p));
document.getElementById('tg').onclick=()=>document.getElementById('rail').classList.toggle('min');
go((location.hash||'#inicio').slice(1));
</script></body></html>'''
open('sistema.html','w').write(out)
print(len(out))
