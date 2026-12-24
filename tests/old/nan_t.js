// long run of the world: wars, peace, rebels, dead states, errors. args: dir years player seed
const GAME=process.env.GAME_DIR||require('path').resolve(__dirname,'../..'); // the game folder
const fs=require('fs'),path=require('path'),vm=require('vm');
const dir=process.argv[2]||GAME, years=+process.argv[3]||6, me=process.argv[4]||'DEU', seed=+process.argv[5]||2026;
const files=['core.js','world.js','names.js','sim.js','ai.js','econ.js','politics.js','society.js','events.js','ops.js','claims.js','local.js','world2.js','politics2.js','regimes.js','society2.js','military2.js','economy2.js','events2.js','peace.js','nation.js','passage.js'].filter(f=>fs.existsSync(path.join(dir,f)));
global.window={};global.atob=s=>Buffer.from(s,'base64').toString('binary');global.btoa=s=>Buffer.from(s,'binary').toString('base64');
global.UI={notify(){},autoPause(){},eventCard(ev){try{ev.options[Math.floor(Math.random()*ev.options.length)].fn()}catch(e){errs.push('card '+ev.title+': '+e.message)}},onLog(){},refreshSaveState(){},render(){},dialog(){},closeDialog(){},gameOver(){over++}};
let over=0; const errs=[]; const ce=console.error; console.error=(...a)=>errs.push(a.map(x=>x&&x.stack?x.stack.split('\n').slice(0,3).join(' '):String(x)).join(' '));
global.localStorage={getItem(){return null},setItem(){},removeItem(){}};
global.fetch=async(u)=>({ok:true,text:async()=>fs.readFileSync(dir+'/'+u,'utf8'),json:async()=>JSON.parse(fs.readFileSync(dir+'/'+u,'utf8'))});
vm.runInThisContext(files.map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n')+';global.A={loadMap,loadWorld,newGame,tickDay,G:()=>G,M};');
(async()=>{ await A.loadMap(); await A.loadWorld(); A.newGame(me,'normal'); const G=A.G(), M=A.M; G.seed=seed; peaceTermsDialog=(c)=>{ if(findWar(G.player,c)) makePeace(G.player,c,'districts'); };
 const st={wars:0,rebel:0,civil:0,ends:0}; const seen=new Set(); let ghost=0, warDays=0, rebZero=0; const line=[];
 const fin=(c)=>{const e=G.ec[c],s=G.so[c],p=G.pol[c];if(!e||!s)return null;for(const k of ['gdp','debt','infl','prod','equip','growth','unemp'])if(e[k]!=null&&!isFinite(e[k]))return 'ec.'+k;for(const k of ['stab','warSup','nation'])if(!isFinite(s[k]))return 'so.'+k;for(let k=0;k<8;k++)if(!isFinite(s.grp[k]))return 'grp'+k+' mod '+JSON.stringify(s.grpMod);if(!isFinite(p.legit))return 'legit';if(!isFinite(G.cs[c].exh)||!isFinite(G.cs[c].mp)||!isFinite(G.cs[c].cas))return 'cs';return null;}; const said=new Set();
 for(let d=1;d<=365*years;d++){ const b4=G.log[0]; A.tickDay(); for(let c=0;c<NC();c++){const f=fin(c); if(f&&!said.has(c+f)){said.add(c+f); console.log('NaN day',d,dateStr(d),cname(c),f,JSON.stringify(G.ec[c].last).slice(0,200),G.log.slice(0,6).map(x=>x.t).join(' | ').slice(0,400));}}
  for(const w of G.wars){ const k=w.a+':'+w.b+':'+w.start; if(!seen.has(k)){ seen.add(k); if(w.start>0){ if(w.rebel) st.rebel++; else if(w.civil) st.civil++; else st.wars++; } } if(M.countries[w.a].dyn&&(w.rebel||w.civil)){ if(!ctrlHexes(w.a).length) rebZero++; } }
  warDays+=G.wars.length;
  if(d%365===0) line.push(`y${d/365}: tens ${Math.round(G.dip.tension)} wars ${G.wars.length} states ${M.countries.filter((c,i)=>ownHexes(i).length).length} units ${G.units.length} new w/r/c ${st.wars}/${st.rebel}/${st.civil}`);
 }
 console.log(line.join('\n')); console.log('rebel wars with no rebel land (days):',rebZero,'| dead states with units:',M.countries.filter((c,i)=>!ownHexes(i).length&&!ctrlHexes(i).length&&G.units.some(u=>u.c===i)).length,'| gone:',G.gone?Object.keys(G.gone).map(c=>cname(+c)).join(', '):'-','| over',over);
 const u={}; for(const e of errs) u[e.slice(0,220)]=(u[e.slice(0,220)]||0)+1; console.log('errors',errs.length,JSON.stringify(u).slice(0,1500));
 const bad=[]; for(let c=0;c<NC();c++){const e=G.ec[c]; if(e&&!(isFinite(e.gdp)&&isFinite(e.debt)&&isFinite(e.infl)&&isFinite(G.so[c].stab))) bad.push(cname(c));} for(const x of G.units) if(!isFinite(x.org)||!isFinite(x.men)||x.h<0) bad.push('unit '+x.id); console.log('not finite:',bad.join(',')||'none');
})().catch(e=>console.log('CRASH',e.stack));
