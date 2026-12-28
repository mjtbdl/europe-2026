# The update from a published version: python3 tests/up_t.py [commit of the old version, 1.1 if not given]
# A game saved there must go on in this version, or end cleanly when the map has other hexes, and the old offline copy must leave the phone.
from screen import PORT, SEED, READY, CONT  # a free port and the fixed game number
import asyncio, os, shutil, subprocess, sys, time
from playwright.async_api import async_playwright
TESTS = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(TESTS)
GAME = os.environ.get('GAME_DIR') or ROOT; CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')  # the game folder and the browser
OLD = sys.argv[1] if len(sys.argv) > 1 else '19c75f0'
D = '/tmp/upsite'; U = 'http://localhost:' + PORT + '/'; bad = 0
OLD_READY = "(document.getElementById('load')?document.getElementById('load').textContent==='':" + READY + ")"  # up to 1.1 a line of text said it was loading
STORE = "(async()=>{let n=0;const names=await caches.keys();for(const k of names){const c=await caches.open(k);for(const q of await c.keys())n+=(await (await c.match(q)).blob()).size}return [names,n]})()"
def ok(c, t):
    global bad; bad += not c; print('PASS' if c else 'FAIL', t)
async def main():
    shutil.rmtree(D, ignore_errors=True); os.makedirs(D)
    subprocess.run(f'git -C "{ROOT}" archive {OLD} | tar x -C {D}', shell=True, check=True)
    srv = subprocess.Popen(['python3', '-m', 'http.server', PORT], cwd=D, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            pg = await (await b.new_context(viewport={'width': 844, 'height': 390})).new_page(); await pg.add_init_script(SEED); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(U); await pg.wait_for_function(OLD_READY, timeout=60000); await pg.wait_for_function("navigator.serviceWorker.controller!==null", timeout=30000)
            await pg.evaluate("UI.eventCard=()=>{};newGame('AZE','normal',2026);enterGame(false);for(let i=0;i<60;i++)tickDay()"); await pg.wait_for_timeout(500)
            await pg.evaluate("Save.save()"); await pg.wait_for_timeout(2000)
            old = await pg.evaluate("[typeof VERSION==='undefined'?'before 1.0':VERSION,Save.readLocal().day,cname(G.player)]"); print('     old version', old, await pg.evaluate(STORE))
            for n in os.listdir(D): (shutil.rmtree if os.path.isdir(f'{D}/{n}') else os.remove)(f'{D}/{n}')
            shutil.copytree(GAME, D, dirs_exist_ok=True, ignore=shutil.ignore_patterns('.git', 'tests', 'tools'))
            new = None
            for n in (1, 2, 3):
                await pg.goto('about:blank'); await pg.goto(U); await pg.wait_for_timeout(6000); new = await pg.evaluate("typeof VERSION==='undefined'?'':VERSION"); print(f'     open {n}: version {new}')
                if new != old[0]: break
            ok(new != old[0], f'version {old[0]} becomes {new} by itself, after opening it {n} time(s)')
            await pg.wait_for_function(READY, timeout=60000); names, size = await pg.evaluate(STORE); ok(len(names) == 1, f'one offline copy on the phone: {names}, {size / 1e6:.1f} MB')
            if await pg.evaluate("Start.ended===true"):   # another map: the old game ends, leaves the phone and the start screen says so
                left = await pg.evaluate("Object.keys(localStorage).filter(k=>/save/.test(k))"); said = await pg.inner_text('#shd'); ok(not left and 'old game has ended' in said and not await pg.query_selector(CONT), f'the old game is off the phone {left}, and the start screen says it: {said!r}')
            else:
                await pg.click(CONT); await pg.wait_for_function("!Start.on&&!!G", timeout=30000)
                r = await pg.evaluate("[cname(G.player),G.day]"); ok(r[0] == old[2] and r[1] >= old[1], f'Continue opens the old game: {r}')
                await pg.evaluate("UI.eventCard=()=>{};for(let i=0;i<40;i++)tickDay();dirtyMap=true;Save.save()"); await pg.wait_for_timeout(2000); ok(await pg.evaluate("G.day") >= r[1] + 40 and await pg.evaluate("Save.readLocal().day") >= r[1] + 40, 'it runs on for 40 days and saves')
            ok(not errs, f'no errors {errs[:3]}'); await pg.screenshot(path='/tmp/t/up.png'); await b.close()
    finally: srv.terminate()
asyncio.run(main()); sys.exit(1 if bad else 0)
