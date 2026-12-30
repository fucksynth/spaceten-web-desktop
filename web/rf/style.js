// how our pages look. the colors come from your theme (base.js puts them on #rf), everything here only uses those.
// PARTS also goes into the profile's box, the comments live there. a hover never moves anything, it only changes colors
(() => {
  const R = window.__st?.rf;
  if (!R) return;
  const PARTS = `
.rf-like-count:empty{display:none}
.rf-i{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;vertical-align:-4px}
.rf-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:34px;padding:0 14px;border:0;border-radius:10px;background:var(--raised);color:var(--text);font:600 13px/1.2 "Segoe UI",system-ui,sans-serif;text-decoration:none;cursor:pointer;white-space:nowrap;transition:background .16s,color .16s,opacity .16s,transform .16s cubic-bezier(.2,.8,.2,1)}
.rf-btn:active:not(:disabled){transform:scale(.96);transition-duration:.05s}
.rf-btn:hover{background:var(--line);color:var(--text);text-decoration:none}
.rf-btn:disabled{opacity:.55;cursor:default;transition-delay:0s,0s,.12s,0s}
.rf-btn.go{background:var(--accent);color:var(--on)}.rf-btn.go:hover{background:color-mix(in srgb,var(--accent) 86%,var(--text))}
.rf-btn.soft{background:none;color:var(--muted);padding:0 10px;min-height:30px}.rf-btn.soft:hover{background:var(--raised);color:var(--text)}
.rf-btn.on{color:var(--accent)}.rf-btn.on .rf-i{fill:color-mix(in srgb,var(--accent) 35%,transparent)}
.rf-btn.bad{background:#c8364b;color:#fff}.rf-btn.bad:hover{background:#b02c40}
.rf-btn.red{color:color-mix(in srgb,#e0435a 85%,var(--text))}
.rf-btn.icon{flex:none;width:34px;padding:0}.rf-btn.icon.soft{width:30px}
.rf-btn.wide{width:100%;padding-block:6px;white-space:normal}
.rf-btn:focus-visible,.rf-user:focus-visible{outline:2px solid var(--accent);outline-offset:1px}.rf-pics img:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.rf-in{display:block;width:100%;min-height:38px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--text);font:14px/1.45 "Segoe UI",system-ui,sans-serif;transition:border-color .15s}
.rf-in:focus{border-color:var(--accent);outline:0}
.rf-in::placeholder{color:var(--muted);opacity:1}
textarea.rf-in{resize:vertical}select.rf-in{appearance:auto}
.rf-in.code{font:13px/1.5 Consolas,monospace;white-space:pre-wrap}
.rf-face{position:relative;display:inline-grid;grid-template:100%/100%;place-items:center;flex:none;width:var(--s);height:var(--s);color:var(--muted);font-weight:700;font-size:calc(var(--s)*.42);line-height:1;vertical-align:middle}
.rf-face img{display:block;width:100%;height:100%;object-fit:cover;border-radius:28%}
.rf-face.no{background:var(--raised);border-radius:28%}
.rf-face i{position:absolute;right:-2px;bottom:-2px;width:26%;min-width:9px;max-width:16px;aspect-ratio:1;border-radius:50%;background:#2fae62;border:2px solid var(--card)}
.rf-user{color:var(--text);font-weight:650;text-decoration:none;overflow-wrap:anywhere;transition:color .15s}.rf-user:hover{color:var(--link);text-decoration:none}
.rf-ok{display:inline-grid;place-items:center;width:15px;height:15px;margin-left:4px;border-radius:50%;background:var(--accent);color:var(--on);vertical-align:-2px}.rf-ok .rf-i{width:11px;height:11px;stroke-width:3;vertical-align:0}
.rf-tag{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:var(--raised);color:var(--muted);font-size:12px;text-decoration:none;white-space:nowrap;transition:color .15s}
.rf-tag .rf-i{width:13px;height:13px}.rf-tag.hot{color:var(--accent)}a.rf-tag:hover{color:var(--text);text-decoration:none}
.rf-empty{display:grid;justify-items:center;gap:6px;padding:38px 16px;color:var(--muted);text-align:center}.rf-empty b{color:var(--text);font-size:15px}
.rf-wait{display:flex;justify-content:center;gap:6px;padding:30px;animation:rf-come .16s .12s backwards}@keyframes rf-come{from{opacity:0}}.rf-wait i{width:8px;height:8px;border-radius:50%;background:var(--muted);animation:rf-dot 1s ease-in-out infinite}.rf-wait i:nth-child(2){animation-delay:.15s}.rf-wait i:nth-child(3){animation-delay:.3s}
@keyframes rf-dot{0%,100%{opacity:.25}40%{opacity:1}}
.rf-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.rf-right{margin-left:auto;color:var(--muted)}
.rf-pics{display:grid;gap:6px;border-radius:14px;overflow:hidden;grid-template-columns:1fr 1fr;margin-top:10px}.rf-pics img{display:block;width:100%;height:220px;object-fit:cover;background:var(--raised);cursor:zoom-in}
.rf-pics[data-n="1"]{display:block;border-radius:0}.rf-pics[data-n="1"] img{width:auto;height:auto;max-width:100%;max-height:460px;border-radius:14px}
.rf-pics[data-n="3"] img:first-child{grid-column:1/-1}
.rf-thumbs{display:flex;flex-wrap:wrap;gap:8px}.rf-thumbs:empty{display:none}.rf-thumbs>div{position:relative}.rf-thumbs img{display:block;width:84px;height:84px;object-fit:cover;border-radius:10px}.rf-thumbs .rf-btn{position:absolute;top:4px;right:4px;min-height:22px;width:22px;padding:0;background:rgba(0,0,0,.65);color:#fff}
.rf-captcha{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.rf-captcha img{height:52px;aspect-ratio:auto 128/37;border-radius:8px;background:#fff}.rf-captcha .rf-in{width:200px}
.rf-comments{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;color:var(--text);font:14px/1.5 "Segoe UI",system-ui,sans-serif;text-align:left}
.rf-comments-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:28px;container-type:inline-size}
.rf-comments-head .rf-order{gap:6px;padding:0 7px;min-height:28px;font-weight:500}
.rf-order[hidden]{display:none}
.rf-order .rf-i{width:16px;height:16px}
.rf-btn.rf-order[aria-expanded=true]{background:var(--raised);color:var(--text)}
@container (max-width:310px){.rf-order span{display:none}}
.rf-comments h2{margin:0;font-size:17px;font-weight:700}
.rf-note{padding:12px 14px;border-radius:12px;background:var(--raised);color:var(--muted)}
.rf-writer{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.rf-wbox{display:flex;align-items:flex-end;gap:4px;padding:4px;border:1px solid var(--line);border-radius:14px;background:var(--bg);transition:border-color .15s}.rf-wbox:focus-within{border-color:var(--accent)}
.rf-wbox .rf-in{flex:1;min-width:0;min-height:34px;padding:6px 4px;border:0;background:none;resize:none}
.rf-wbox .rf-btn{background:none;color:var(--muted)}.rf-wbox .rf-btn:hover{color:var(--text)}.rf-wbox .rf-btn.send{width:34px;padding:0;color:var(--accent)}
.rf-threads{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}.rf-threads:empty{display:none}
.rf-c{display:flex;gap:11px}
.rf-cmain{flex:1;min-width:0}
.rf-cby{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.rf-cby small{color:var(--muted);font-size:12px}
.rf-ctext{white-space:pre-wrap;overflow-wrap:anywhere}.rf-re{color:var(--muted)}
.rf-cacts{display:flex;align-items:center;flex-wrap:wrap;gap:2px;margin-left:-8px}.rf-cacts>.rf-btn{font-weight:500;font-size:12px;min-height:26px}
.rf-rx{display:flex;flex-wrap:wrap;gap:5px;margin-left:8px}.rf-rx:empty{display:none}.rf-rx .rf-btn{min-height:26px;padding:0 9px;border-radius:999px;gap:5px}.rf-rx .rf-btn.on{background:color-mix(in srgb,var(--accent) 24%,var(--card));color:var(--text)}
.rf-replies{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin:12px 0 0 18px;padding-left:20px;border-left:2px solid var(--line)}.rf-replies:empty{display:none}
.rf-edit{display:grid;gap:8px;margin:6px 0}
@media(prefers-reduced-motion:reduce){.rf-btn,.rf-in,.rf-wbox,.rf-user,.rf-tag,.rf-wait,.rf-wait i{animation:none!important;transition:none!important}.rf-btn:active:not(:disabled){transform:none}}`;

  const PAGE = `
html.rf-on #root{display:none!important}
html.rf-on,html.rf-on body{overflow:hidden!important;scrollbar-gutter:auto!important}
#rf{position:fixed;inset:0;z-index:39;overflow:hidden auto;scrollbar-gutter:stable;scrollbar-width:thin;scrollbar-color:var(--line) transparent;background:var(--bg);color:var(--text);font:14px/1.5 "Segoe UI",system-ui,sans-serif;text-align:left}
#rf *,#rf *::before,#rf *::after{box-sizing:border-box}
#rf [hidden]{display:none!important}
#rf h1,#rf h2,#rf h3,#rf p{margin:0;font-family:inherit;color:inherit;background:none;padding:0;border:0}
#rf a{color:var(--link);text-decoration:none}
:where(#rf) a{font-weight:inherit}
#rf :is(a,summary,.rf-status,.rf-check):focus-visible{outline:2px solid var(--accent);outline-offset:1px}
#rf .rf-body p{margin:0 0 .7em}#rf .rf-body :is(h1,h2,h3){margin:.6em 0 .3em}
#rf a.rf-user,#rf a.rf-title,#rf a.rf-card{color:var(--text)}#rf a.rf-btn{color:var(--text)}#rf a.rf-btn.go{color:var(--on)}#rf a.rf-btn.soft,#rf a.rf-tag{color:var(--muted)}#rf a.rf-user:hover,#rf a.rf-title:hover{color:var(--link)}#rf a.rf-btn.soft:hover,#rf a.rf-tag:hover{color:var(--text)}
#rf small{font-size:12px;color:var(--muted)}
.rf-view{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;width:min(760px,100%);margin:0 auto;padding:22px 20px 60px}
.rf-view[data-wide="1"]{width:min(1080px,100%)}
.rf-view[data-full="1"]{display:flex;flex-direction:column;gap:0;width:100%;height:100%;padding:0}
#rf:has(>.rf-view[data-full="1"]){overflow:hidden;scrollbar-gutter:auto}
.rf-rise{animation:rf-rise .2s cubic-bezier(.2,.8,.2,1) calc(min(var(--i,0),6)*18ms) backwards}@keyframes rf-rise{from{opacity:0;transform:translateY(8px)}}
/* while the next page is on its way only what it replaces dims: not the tabs and chips you just pressed, not the column on the side */
.rf-view>*,.rf-cols>main{transition:opacity .16s}.rf-view.busy>:not(.rf-head,.rf-pbar,.rf-chips,.rf-find,.rf-cols),.rf-view.busy>.rf-cols>main{opacity:.45}
#rf .rf-view>h2{font-size:17px;margin-top:10px}
.rf-card{display:block;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.rf-head{display:grid;gap:12px}.rf-head-top{display:flex;align-items:center;gap:12px;min-height:36px}.rf-head-name{flex:1;min-width:0}.rf-head h1{font-size:24px;line-height:1.2;font-weight:750;overflow-wrap:anywhere}
.rf-tabs{display:flex;flex-wrap:wrap;gap:4px}.rf-tabs a,.rf-chips a{position:relative;isolation:isolate}.rf-tabs a.on::before,.rf-chips a.on::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;transform-origin:0 0}.rf-tabs a{padding:7px 13px;border-radius:10px;font-weight:600;font-size:13px;transition:background .15s,color .15s}#rf .rf-tabs a{color:var(--muted)}#rf .rf-tabs a:hover{background:var(--raised);color:var(--text)}#rf .rf-tabs a.on{background:none;color:var(--text)}.rf-tabs a.on::before{background:var(--raised)}
.rf-tabs i{margin-left:6px;padding:1px 6px;border-radius:999px;background:var(--accent);color:var(--on);font:700 11px/1.4 "Segoe UI",sans-serif}
.rf-chips{display:flex;flex-wrap:wrap;gap:6px}.rf-chips:empty{display:none}.rf-chips a{max-width:100%;padding:5px 12px;border:1px solid var(--line);border-radius:999px;font-size:13px;overflow-wrap:anywhere;transition:background .15s,color .15s}#rf .rf-chips a{color:var(--muted)}#rf .rf-chips a:hover{background:var(--raised);color:var(--text)}#rf .rf-chips a.on{background:none;border-color:transparent;color:var(--on)}.rf-chips a.on::before{inset:-1px;background:var(--accent)}.rf-chips small{margin-left:5px;opacity:.75}#rf .rf-chips a small{color:inherit}
.rf-list{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}.rf-list:empty,.rf-grid:empty{display:none}
.rf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px}.rf-grid.wide{grid-template-columns:repeat(auto-fill,minmax(228px,1fr))}.rf-grid>.rf-empty{grid-column:1/-1}
.rf-cols{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;align-items:start}.rf-cols>main{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0}.rf-cols>aside{display:grid;gap:12px;min-width:0}
.rf-by{display:flex;align-items:center;gap:10px}.rf-by>div:not(.rf-tags){min-width:0;display:grid}.rf-tags{flex:1 1 0;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;margin-left:auto}
.rf-post{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;cursor:pointer;transition:border-color .15s}.rf-post:hover{border-color:color-mix(in srgb,var(--muted) 55%,var(--line))}
.rf-title{font-size:17px;font-weight:700;line-height:1.3;overflow-wrap:anywhere;transition:color .15s}
.rf-cut{color:var(--muted);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.rf-cut.one{-webkit-line-clamp:1}
.rf-acts{display:flex;align-items:center;flex-wrap:wrap;gap:4px;margin:2px 0 -4px -10px}
.rf-topic{display:flex;align-items:center;gap:12px;padding:12px 16px;transition:border-color .15s}.rf-topic:hover{border-color:color-mix(in srgb,var(--muted) 55%,var(--line))}.rf-topic>div:not(.rf-tags){display:grid;min-width:0;overflow-wrap:anywhere}.rf-topic b{font-size:15px}.rf-count{display:inline-flex;align-items:center;gap:5px;color:var(--muted);margin-left:auto}.rf-topic .rf-tags:empty{display:none}
.rf-tags+.rf-count{margin-left:0}.rf-tags:empty+.rf-count{margin-left:auto}
.rf-layout{padding:0;overflow:hidden;transition:border-color .15s}.rf-layout:hover{border-color:var(--accent)}.rf-layout img,.rf-nopic{display:grid;place-items:center;width:100%;height:150px;object-fit:cover;background:var(--raised);color:var(--muted)}.rf-nopic .rf-i{width:30px;height:30px}.rf-layout>div:last-child{display:grid;padding:10px 14px 12px}.rf-layout b,.rf-layout small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rf-full{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:22px}.rf-full h1{font-size:26px;line-height:1.25;font-weight:750;overflow-wrap:anywhere}
.rf-body{font-size:15px;line-height:1.6;overflow-wrap:anywhere;overflow:clip;overflow-clip-margin:4px}.rf-body.lines{white-space:pre-wrap}.rf-body img{max-width:100%;height:auto;border-radius:12px}.rf-body iframe{max-width:100%}.rf-body table{max-width:100%}.rf-body pre{max-width:100%;overflow:auto}
.rf-code{display:grid;gap:12px}.rf-code pre{max-height:420px;overflow:auto;margin:10px 0 0;padding:14px;border-radius:12px;background:var(--bg);font:12.5px/1.5 Consolas,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
#rf summary{cursor:pointer;font-weight:600}
#rf{interpolate-size:allow-keywords}#rf details::details-content{block-size:0;opacity:0;overflow:clip;transition:block-size .22s cubic-bezier(.2,.8,.2,1),opacity .18s,content-visibility .22s allow-discrete}#rf details[open]::details-content{block-size:auto;opacity:1}
.rf-mecard{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center}.rf-mecard>div:not(.rf-nums){display:grid;min-width:0}
.rf-status{border:0;margin:0 -6px;padding:2px 6px;border-radius:7px;background:none;color:var(--muted);font:13px/1.4 "Segoe UI",sans-serif;text-align:left;cursor:text;overflow-wrap:anywhere;transition:background .15s}.rf-status:hover{background:var(--raised)}
/* the same place and size as the status it edits, so the card stays still */
.rf-mecard .rf-in{width:calc(100% + 12px);min-height:0;margin:0 -6px;padding:1px 5px;border-radius:7px;font-size:13px;line-height:1.4}
.rf-nums{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.rf-nums a{display:grid;padding:7px 4px;border-radius:10px;font-size:12px;text-align:center;transition:background .15s}#rf .rf-nums a{color:var(--muted)}.rf-nums a:hover{background:var(--raised)}.rf-nums b{color:var(--text);font-size:16px}
.rf-box{display:grid;gap:10px}.rf-box h3{display:flex;font-size:14px;font-weight:700}.rf-more{margin-left:auto;font-weight:500}
.rf-faces{display:flex;flex-wrap:wrap;gap:9px}
.rf-ask{display:flex;align-items:center;gap:8px}.rf-ask .rf-user{flex:1;min-width:0}
.rf-person{position:relative;display:grid;justify-items:center;gap:6px;text-align:center}.rf-person .rf-hold .rf-btn{margin-top:4px}.rf-btn.corner{position:absolute;top:8px;right:8px}
.rf-prow{display:flex;align-items:center;gap:12px;padding:12px 16px}.rf-prow>div:nth-child(2){flex:1;min-width:0;display:grid}.rf-prow small{overflow-wrap:anywhere}
.rf-card.rf-club-list{padding:0 16px}
.rf-club-list:empty{display:none}
.rf-club-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;padding:15px 0;cursor:pointer}
#rf .rf-club-row:hover .rf-title{color:var(--link)}
.rf-club-row+.rf-club-row{border-top:1px solid var(--line)}
.rf-club-summary,.rf-club-meta{display:grid;min-width:0;gap:4px;overflow-wrap:anywhere}
.rf-club-summary .rf-cut{-webkit-line-clamp:2;font-size:13px}
.rf-club-summary>.rf-row:last-child,.rf-club-count{font-size:12px}
.rf-club-summary .rf-i{width:15px;height:15px;color:var(--muted)}
#rf .rf-club-count{color:var(--muted)}#rf .rf-club-count:hover{color:var(--link)}
.rf-card.rf-club-info{display:grid;gap:12px}
.rf-club-line{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.rf-club-meta{flex:1 1 150px}
.rf-club-about{white-space:pre-wrap;overflow-wrap:anywhere}
@media(max-width:540px){
.rf-club-row{grid-template-columns:auto minmax(0,1fr);align-items:start;gap:4px 12px}
.rf-club-count{grid-column:2}
.rf-club-line .rf-btn{flex:auto}
}
/* games and apps */
.rf-market .rf-head-top{flex-wrap:wrap}
.rf-market .rf-head-name{min-width:min(100%,235px)}
.rf-app-tools{display:flex;align-items:center;gap:8px;flex:0 1 338px;min-width:0}
.rf-market .rf-find{flex:1;min-width:0}
.rf-market .rf-find button{position:absolute;inset:0 auto 0 0;width:38px;background:none;border:0;cursor:pointer;color:var(--muted)}
.rf-market .rf-find button:hover{color:var(--link)}
.rf-app-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:14px}
#rf .rf-app{display:flex;overflow:hidden;padding:0;transition:border-color .15s}
#rf .rf-app:hover{border-color:var(--accent)}
#rf .rf-app:hover h2{color:var(--link)}
.rf-app-copy,.rf-app-info{display:flex;flex-direction:column;gap:14px;padding:18px;min-width:0;overflow-wrap:anywhere}
.rf-app-by{display:flex;gap:12px;align-items:center;min-width:0}
.rf-app-by>div{min-width:0}
.rf-app-logo{display:block;width:48px;aspect-ratio:1;object-fit:cover;border-radius:22%;flex:none}
.rf-app-by small{display:block;margin-top:3px}
#rf .rf-app-copy .rf-cut{color:var(--muted);-webkit-line-clamp:3}
.rf-feature{grid-column:1/-1;align-items:center}
.rf-app-cover{display:block;width:55%;align-self:stretch;object-fit:cover;min-height:0;aspect-ratio:16/9}
.rf-feature .rf-app-copy{flex:1;padding:clamp(18px,2.4vw,32px);gap:18px}
.rf-feature .rf-app-logo,.rf-app-info .rf-app-logo{width:60px}
#rf .rf-feature h2,#rf .rf-app-info h2{font-size:21px;line-height:1.2}
#rf .rf-feature .rf-cut{-webkit-line-clamp:5}
.rf-app-more{display:flex;align-items:center;gap:4px;color:var(--link);font-weight:600}
.rf-app-pages{justify-content:center;gap:16px}
.rf-app-detail{display:grid;align-items:start;grid-template-columns:minmax(0,1.9fr) minmax(302px,1fr);gap:18px}
.rf-app-info>.rf-btn{min-height:39px}
.rf-app-info>.rf-btn .rf-i{fill:currentColor;width:15px}
.rf-app-info>small{margin-top:-6px;text-align:center}
.rf-app-info p{white-space:pre-line}
.rf-app-facts,.rf-app-access{border-top:1px solid var(--line);padding-top:14px}
.rf-app-facts{display:grid;gap:8px;font-size:13px;color:var(--muted)}
.rf-app-facts>div{display:flex;justify-content:space-between;gap:8px}
.rf-app-facts :is(time,span,a){text-align:right;color:var(--text)}
.rf-app-access ul{margin:0;padding-left:18px}
.rf-app-shots{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0}
.rf-app-shots button{display:block;border:0;padding:0;border-radius:12px;background:var(--card);cursor:zoom-in;overflow:hidden}
.rf-app-shots img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain}
.rf-app-thumbs{display:flex;gap:8px;overflow-x:auto;padding:3px;scrollbar-width:thin}
.rf-app-thumbs button{cursor:pointer;flex:0 0 calc((100% - 32px)/5);border-radius:7px;opacity:.76}
.rf-app-thumbs img{object-fit:cover}
.rf-app-thumbs button:hover,.rf-app-thumbs button[aria-pressed=true]{opacity:1}
.rf-app-thumbs button[aria-pressed=true],.rf-app-shots button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.rf-app-shots>button:focus-visible{outline-offset:-3px}
html[data-st-skin=icq] #rf :is(.rf-app-logo,.rf-app-shots button,.rf-market .rf-find input){border-radius:3px}
@media(max-width:760px){
.rf-app-detail{grid-template-columns:minmax(0,1fr);gap:12px}
.rf-app-info{order:-1}
.rf-app-info .rf-app-by{flex:1}
.rf-feature{flex-direction:column;align-items:stretch}
.rf-app-cover{width:100%;max-height:42vh}
.rf-feature .rf-app-copy{gap:12px}
.rf-market .rf-app-tools{flex:1 1 270px}
}

.rf-find{position:relative}.rf-find .rf-i{position:absolute;left:13px;top:11px;color:var(--muted);pointer-events:none}.rf-find .rf-in{padding-left:40px;background:var(--card);border-radius:12px}
.rf-note-row{display:flex;align-items:center;gap:14px;padding:12px 16px;position:relative;transition:border-color .15s}.rf-note-row:hover{border-color:color-mix(in srgb,var(--muted) 55%,var(--line))}.rf-note-row.new{border-color:color-mix(in srgb,var(--accent) 60%,var(--line))}.rf-note-row>div{min-width:0;overflow-wrap:anywhere}
.rf-sign{position:absolute;left:44px;top:calc(50% + 4px);display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--accent);color:var(--on)}.rf-sign .rf-i{width:12px;height:12px;stroke-width:2.2}
.rf-mid{justify-content:center}
.rf-form{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:20px}.rf-form h2{font-size:16px}.rf-field{display:grid;gap:5px;align-content:start}.rf-field>span{font-weight:600;font-size:13px}.rf-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.rf-two:empty{display:none}.rf-line{display:flex;align-items:center;gap:9px;cursor:pointer}
.rf-form>.rf-btn{justify-self:start}.rf-stack{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.rf-check{flex:none;width:18px;height:18px;margin:0;accent-color:var(--accent);cursor:pointer}
.rf-set{display:flex;align-items:center;gap:16px;min-height:34px}.rf-set>div{flex:1;min-width:0;display:grid}.rf-set b{font-weight:600}.rf-set select{width:auto}
.rf-links{display:grid;gap:8px}.rf-links .rf-row{flex-wrap:nowrap}.rf-links .rf-in:first-child{width:36%}
.rf-photo{justify-items:center;text-align:center}
.rf-preview:empty{display:none}.rf-preview{display:grid;gap:6px;padding:14px;border:1px dashed var(--line);border-radius:12px}
.rf-trial:empty{display:none}.rf-trial .rf-stage{height:min(640px,78vh);border:1px solid var(--line);border-radius:16px}
.rf-pbar{flex:none;display:flex;align-items:center;gap:8px;padding:8px 14px;background:var(--card);border-bottom:1px solid var(--line)}.rf-pname{display:flex;align-items:center;gap:9px;flex:1;min-width:0}.rf-pname b,.rf-pname small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rf-hold{display:contents}
.rf-gate{flex:1;display:grid;place-content:center;justify-items:center}
.rf-seg{display:flex;padding:3px;border-radius:11px;background:var(--bg)}.rf-seg .rf-btn{min-height:28px;padding:0 11px;border-radius:8px;background:none;color:var(--muted);font-size:12px}.rf-seg .rf-btn:hover{color:var(--text)}.rf-seg .rf-btn.on{background:var(--raised);color:var(--text)}
.rf-view[data-full="1"]>.rf-stage{flex:1;min-height:0;height:auto}
.rf-menu{position:fixed;z-index:5;display:grid;min-width:170px;max-width:300px;padding:6px;border:1px solid var(--line);border-radius:14px;background:var(--card);box-shadow:0 12px 34px rgba(0,0,0,.28)}
.rf-btn.item{justify-content:flex-start;background:none;font-weight:500;padding:0 10px}.rf-btn.item:hover{background:var(--raised)}.rf-btn.item.bad{background:#c8364b;color:#fff}
.rf-far>*{display:none!important}.rf-names{min-width:220px;max-width:340px}.rf-names .rf-btn.item{justify-content:flex-start;gap:9px;min-height:36px}.rf-names .rf-btn.on{background:var(--raised)}.rf-names b{overflow:hidden;text-overflow:ellipsis}#rf .rf-names small{overflow:hidden;text-overflow:ellipsis;font-weight:400}
.rf-emo{display:grid;grid-template-columns:repeat(4,1fr);gap:2px}.rf-emo .rf-btn{width:40px;padding:0;background:none;font-size:19px}.rf-emo .rf-btn:hover{background:var(--raised)}
.rf-toast{position:fixed;z-index:6;left:50%;bottom:26px;translate:-50% 0;width:max-content;max-width:min(460px,90vw);overflow-wrap:anywhere;padding:10px 18px;border-radius:12px;background:var(--text);color:var(--bg);font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.3)}.rf-toast.bad{background:#c8364b;color:#fff}
.rf-line-back{display:flex;align-items:center;justify-content:center;gap:12px;padding:6px 14px;background:var(--card);color:var(--muted);border-bottom:1px solid var(--line);font:13px/1.4 "Segoe UI",system-ui,sans-serif}.rf-line-back .rf-btn{min-height:28px}
@media(max-width:900px){.rf-cols{grid-template-columns:minmax(0,1fr)}.rf-cols>aside{order:-1}}
@media(max-width:680px){.rf-view{padding:14px 12px 50px}.rf-two{grid-template-columns:minmax(0,1fr)}.rf-pbar{flex-wrap:wrap}.rf-pname{flex-basis:130px}.rf-pname small{display:none}.rf-grid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr))}.rf-prow{flex-wrap:wrap}.rf-prow>div:nth-child(2){flex-basis:110px}}
@media(prefers-reduced-motion:reduce){#rf,#rf *,#rf *::before,#rf details::details-content{animation:none!important;transition:none!important}}`;
  // Only the app's components. Profile layouts live inside their own shadow root.
  const ICQ = `
html[data-st-skin=icq] #rf{font:13px/1.45 Tahoma,Arial,sans-serif}
html[data-st-skin=icq] #rf :is(.rf-card,.rf-tabs a,.rf-btn,.rf-toast,.rf-chips a,.rf-txt){border-radius:3px;font-family:Tahoma,Arial,sans-serif}
html[data-st-skin=icq] #rf .rf-card{border:1px solid var(--line);box-shadow:inset 0 1px #fff6,1px 2px 3px #253c171a}
html[data-st-skin=icq] #rf .rf-head{gap:7px}
html[data-st-skin=icq] #rf .rf-head-top{padding:6px 10px;background:linear-gradient(var(--card),var(--raised));border:1px solid var(--line);border-radius:4px 4px 0 0}
html[data-st-skin=icq] #rf .rf-head h1{font:bold 17px Tahoma,Arial,sans-serif}
html[data-st-skin=icq] #rf :is(.rf-btn,.rf-tabs a){min-height:27px;padding:4px 10px;border:1px solid var(--line);background:linear-gradient(var(--card),var(--bg));color:var(--text);box-shadow:inset 0 1px #fff6}
html[data-st-skin=icq] #rf :is(.rf-btn.go,.rf-tabs a.on){background:linear-gradient(#ffffff26,transparent),var(--accent);border-color:var(--accent);color:var(--on)}
html[data-st-skin=icq] #rf :is(.rf-btn,.rf-tabs a):hover{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--line)}
html[data-st-skin=icq] #rf .rf-btn:has(>.rf-like-count:empty){padding-inline:7px}
html[data-st-skin=icq] #rf .rf-tabs a.on::before{background:transparent}
html[data-st-skin=icq] #rf .rf-btn:active{box-shadow:inset 1px 2px 3px #0003;transform:none}
`;
  R.css(PARTS + PAGE + R.marksCss + ICQ);
  R.sheet = () => PARTS;
  // everything, for our parts inside of the app's settings
  R.sheets = () => PARTS + PAGE;
})();
