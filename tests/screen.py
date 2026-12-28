# shared by the screen tests: a free port for each run, so that two people can test at the same time
import socket
def free_port():
    s=socket.socket(); s.bind(('127.0.0.1',0)); n=s.getsockname()[1]; s.close(); return str(n)
PORT=free_port()
SEED="""Math.random=()=>2026/2**32;
// a panel shows one page at a time. __show opens the page that holds a part, with its own key; __ptext reads all pages
window.__show=q=>{const e=typeof q==='string'?document.querySelector(q):q; if(!e||e.offsetParent||!e.closest('#pbody'))return; for(const b of [...document.querySelectorAll('#pnav button')]){b.click(); const x=typeof q==='string'?document.querySelector(q):e; if(x&&x.offsetParent)return}};
window.__ptext=()=>{const b=document.getElementById('pbody'),l=[...b.querySelectorAll('*')].filter(e=>e.style.display==='none'||e.hidden),k=l.map(e=>[e.style.display,e.hidden]);l.forEach(e=>{e.style.display='';e.hidden=false});const t=b.innerText;l.forEach((e,i)=>{e.style.display=k[i][0];e.hidden=k[i][1]});return t};
window.__redraw=()=>{R.ovDirty=true;R.jump=true;draw()};"""   # a new game draws its number from Math.random: every test plays game 2026

# the start screen: it is ready when the game says so, and a country is chosen as a finger does it: the list of all countries, the country, Lead
READY="typeof Start!=='undefined'&&Start.ready&&R.ready"
CONT='#sgo [data-a=continue]'
async def lead(pg,name):
    # each page takes no presses for its first 0.3 seconds
    async def press(q): await pg.locator(q).first.click(); await pg.wait_for_timeout(400)
    await pg.wait_for_timeout(350); await press('#sbody [data-v=all]')
    await pg.locator('#sbody .grid button',has_text=name).first.click(); await pg.wait_for_timeout(400); await press('#sgo [data-a=lead]')
    if await pg.locator('#sgo [data-a=play]').count(): await press('#sgo [data-a=play]')
