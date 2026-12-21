"""Exercise actual UI input and both ends of the local online transport."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from runpy import run_path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


@contextmanager
def serve():
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()


def cell(page, x, y):
    rect = page.locator("#board").bounding_box()
    size = rect["width"] / 7
    return (rect["x"]+(x+.5)*size, rect["y"]+rect["height"]-(6.5-y)*size)


def standalone(page):
    # Only the document is provided. Its CSS, illustrations, fonts and game
    # scripts must all work with the network disabled.
    page.context.set_offline(True)
    assert page.evaluate("""getComputedStyle(document.querySelector('.horizon')).backgroundImage.startsWith('url("data:image/png')""")
    assert page.evaluate("document.querySelector('#home img').naturalWidth > 0")
    for w,h in [(568,320),(320,568),(390,844),(768,1024),(1360,820)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.keyboard.press('Enter')
        page.locator('#missions').wait_for()
        box=page.locator('#launch').bounding_box()
        assert box['y']+box['height']<=h+1, (w,h,box)
        page.keyboard.press('Escape')
    page.locator('#missionBtn').click()
    page.locator('#launch').click()
    page.evaluate("SPEED=45")
    for turn in range(25):
        if page.evaluate('S.over'):
            break
        page.evaluate("""async turn => {
            // Seed the AI independently of cosmetic effects drawn between turns.
            const rand=Math.random;
            Math.random=mulberry32(9628+turn);
            UI.plan=sanitizePlan(0,aiPlan(0,{level:'HARD'}));
            const playing=executeTurn();
            Math.random=rand;
            await playing;
        }""",turn)
    page.locator('#result').wait_for()
    snapshot="[S.turn,S.units.map(u=>u.hp),store('career'),store('paints')]"
    outcome=page.evaluate(snapshot)
    assert outcome[2]['xp']>0
    page.locator('#bWatch').click()
    page.evaluate('SPEED=45')
    page.locator('#result').wait_for(timeout=30000)
    assert page.evaluate(snapshot)==outcome
    page.locator('#bLoadout').click()
    assert page.locator('#missions').is_visible()
    page.close()
    print('Standalone art, stage layouts, campaign combat and replay without duplicate rewards passed')


def arcade(page):
    # Start with a first-time player's actual inputs, including invalid steps.
    page.locator('#preferencesBtn').click()
    for option in ['bgm','motion','quick']:
        page.locator('#set_'+option).click()
    assert page.evaluate("Arcade.music && Arcade.reduced && store('fast')")
    page.keyboard.press('Escape')
    page.locator('#audioBtn').click()
    page.locator('#lessonBtn').click()
    assert page.evaluate("SPEED===2 && !UI.deadline && !REC && !Arcade.music")
    page.locator('#bExec').click()
    assert page.evaluate("S.phase==='plan' && !UI.plan.length")
    page.evaluate("SPEED=12")
    def target(x,y):
        if page.evaluate('navigator.maxTouchPoints'):
            page.touchscreen.tap(*cell(page,x,y))
            assert page.evaluate("!!UI.sel")
            page.touchscreen.tap(*cell(page,x,y))
        else:
            page.mouse.click(*cell(page,x,y))
    target(3,3)
    target(4,3)
    assert page.evaluate("UI.plan.length===3")
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===2 && !UI.busy && S.phase==='plan'")
    page.locator('#bSk0').click()
    target(4,3)
    target(4,3)
    page.locator('#bExec').click()
    page.locator('#result').wait_for()
    assert page.locator('#rT').text_content()=='CLEAR'
    assert page.evaluate("store('career').trained && !store('career').xp && !store('last') && S.stats[0].taken===0")
    page.locator('#bLoadout').click()
    page.locator('#missionBtn').click()
    assert page.locator('#route button:disabled').count()==5
    page.locator('#refit').click()
    page.locator('#cStarters button').nth(1).click()
    page.locator('#opReturn').click()
    assert 'HEAVY' in page.locator('#missionBuild').text_content()
    page.locator('#launch').click()
    assert page.evaluate("!UI.deadline && S.seed===9628 && cpuLevel()==='EASY'")
    page.locator('#bQuit').click()
    assert '残りHP 51以上' in page.locator('#missionIntel').inner_text()
    page.once('dialog',lambda dialog: dialog.accept())
    page.locator('#menuRetry').click()
    assert page.evaluate("S.turn===1 && !store('career').lose && !store('last')")
    # Exercise the end-of-match transitions separately from the combat simulation.
    def finish(side,turn):
        page.evaluate("""([side,turn])=>{
          S.turn=turn; SPEED=30; S.units[side].hp=0; S.units[side].alive=false;
          finishMatch();
        }""",[side,turn])
        page.locator('#result').wait_for()
    finish(0,1)
    assert page.evaluate("store('career').lose===1 && !store('career').marks[0]")
    page.locator('#bRematch').click()
    assert page.evaluate("S.seed===9628 && S.turn===1 && !S.over")
    finish(1,14)
    assert '初陣' in page.locator('.achieved').text_content()
    assert page.evaluate("store('career').marks[0]===5 && store('career').xp===235")
    page.locator('#bTone').click()
    page.locator('#bRematch').click()
    assert page.locator('#route button:disabled').count()==4
    assert page.locator('#sector').text_content()=='高架貨物線'
    page.reload()
    page.locator('#missionBtn').click()
    assert page.locator('#route button[aria-pressed=true] em').text_content()=='02'
    page.locator('#route button').first.click()
    page.locator('#refit').click()
    page.locator('#paintBtn').click()
    assert page.locator('#swatches button:enabled').count()==3
    assert page.evaluate("!!toneOfFrame('HEAVY')")
    page.locator('#swatches button').first.click()
    page.locator('#applyTone').click()
    assert page.evaluate("!toneOfFrame('HEAVY') && store('paints').HEAVY.length===2")
    page.locator('#opStart').click()
    finish(1,6)
    assert page.evaluate("store('career').marks[0]===7 && store('career').xp===385")
    for i in range(1,6):
        page.locator('#bRematch').click()
        page.locator('#launch').click()
        assert page.evaluate("Arcade.story() && S.units[1].ult===Arcade.stage.ult && S.units[1].skills.length===2")
        finish(1,5)
    page.locator('#bRematch').click()
    page.locator('#pilotBtn').click()
    assert page.locator('.medal.won').count()==4
    assert page.evaluate("store('career').win===7 && store('career').best===7 && store('career').marks.every(m=>m===7)")
    page.close()
    print('Training, settings, campaign progression, records and collectible paints passed')


def check_starters(page):
    starters=page.locator('#cStarters button')
    assert starters.count()==4
    for i,hit in enumerate(['34','26','15','28']):
        starters.nth(i).click()
        assert page.locator('#pvDmgN').text_content()==hit
        assert page.evaluate("""() => {
            const w=WEAPONS[CFG.weapon], card=document.querySelector('#cWeapons .sel');
            return card.dataset.k===CFG.weapon &&
              card.querySelector('.cm').textContent.includes('DMG '+document.querySelector('#pvDmgN').textContent) &&
              !document.querySelector('#cWeapons').textContent.includes('{') &&
              !Array.from(document.querySelectorAll('#cFrames .cp')).some(el=>el.scrollHeight>el.clientHeight+1);
        }""")
    starters.nth(1).click()
    page.locator('#bStart').click()
    assert page.evaluate("expectedDmg()===26 && S.units[0].maxHp===170")
    page.evaluate("toSetup()")
    starters.nth(0).click()
    page.close()
    print('Starter cards, descriptions and HEAVY damage passed')


def cpu(page):
    page.locator('#bClock').click()
    page.locator('#bSound').click()
    page.locator('[data-tab="1"]').click()
    page.locator('[data-cat="射撃"]').first.click()
    page.locator('#cWeapons [data-k="BOLT_RIFLE"]').click()
    page.locator('[data-tab="2"]').click()
    page.locator('[data-slot="0"]').click()
    page.locator('#cSkills [data-k="FORTIFY"]').click()
    page.reload()
    page.locator('#freeBtn').click()
    assert page.evaluate("CFG.weapon==='BOLT_RIFLE' && CFG.skills[0]==='FORTIFY'")
    expected = page.locator('#rivalName').inner_text()
    page.locator('#bStart').click()
    assert page.evaluate("S.units[1].name") == expected
    assert page.evaluate("UI.deadline===0")
    page.keyboard.press("1")
    assert page.evaluate("expectedDmg()===48 && UI.plan.length===1")
    page.keyboard.press("z")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Space")
    assert page.evaluate("UI.plan.length===1 && UI.plan[0].dx===1")
    page.keyboard.press("a")
    page.mouse.click(*cell(page,2,5))
    assert page.evaluate("UI.plan.length===2 && budget(S.units[0],simAct()).ap===2")
    page.locator('#chips button').last.click()
    assert page.evaluate("UI.plan.length===1")
    page.locator('#bReset').click()
    page.locator('#bQuit').click()
    page.locator('#menuSpeed').click()
    page.locator('#menuTime').click()
    page.locator('#menuResume').click()
    assert page.evaluate("UI.deadline>Date.now() && SPEED===2")
    page.locator('#bHelp2').click()
    page.evaluate("UI.deadline=Date.now()-10;cpuTick()")
    assert page.evaluate("UI.pausedMs>0 && S.phase==='plan'")
    page.keyboard.press('Escape')
    assert page.evaluate("UI.deadline>Date.now() && UI.pausedMs===null")
    page.evaluate("UI.deadline=Date.now()-10;cpuTick()")
    page.wait_for_function("S.turn===2&&S.phase==='plan'")
    page.evaluate("""() => {
        toSetup();
        CFG={frame:'GHOST',skills:['OVERCLOCK','WALL_GEN'],weapon:'TWIN_TRIG',ult:'PHANTOM_MIRAGE'};
        startBattle();
        S.map.forEach(row=>row.fill(0));
        S.units[0].gauge=100;
        refreshAll();
    }""")
    page.keyboard.press('2')
    page.mouse.click(*cell(page,1,6))
    page.keyboard.press('m')
    assert page.evaluate("UI.cells.every(c=>c.x!==1||c.y!==6)")
    page.keyboard.press('Escape')
    page.keyboard.press('r')
    page.keyboard.press('u')
    page.keyboard.press('1')
    assert page.evaluate("expectedDmg()===29")
    page.keyboard.press('u')
    assert page.evaluate("expectedDmg()===19 && !skillState(0).ok")
    page.keyboard.press('ArrowUp')
    page.keyboard.press('Space')
    assert page.evaluate("UI.plan.at(-1).d===1 && expectedDmg()===23")
    page.locator('#chips button').first.click()
    assert page.evaluate("UI.actor==='b' && UI.plan.length===0")
    page.evaluate("toSetup(); CFG={frame:'ASSAULT',skills:['BLINK'],weapon:'BOLT_RIFLE',ult:'OVERDRIVE'}; RIVAL={...CFG, name:'TEST'}; startBattle(); SPEED=25; S.units[1].hp=2; aiPlan=()=>[]")
    page.keyboard.press('a')
    page.mouse.click(*cell(page,6,0))
    page.keyboard.press('Enter')
    page.locator('#result').wait_for(timeout=5000)
    assert page.locator('#rT').inner_text() == 'VICTORY'
    assert page.evaluate("LAST_REPLAY.v===9 && validReplay({...LAST_REPLAY,v:7}) && validReplay({...LAST_REPLAY,v:8}) && !validReplay({...LAST_REPLAY,t:[[]]})")
    page.locator('#bWatch').click()
    assert page.evaluate("UI.replay && store('career').win===1")
    page.locator('#rbExit').click()
    page.locator('#bStart').click()
    page.wait_for_timeout(1000)
    assert page.evaluate("S.turn===1 && !UI.busy && !S.over && !UI.replay")
    page.close()
    print('CPU, loadout, controls, timeout, replay exit passed')


def touch(page):
    page.locator('#bStart').tap()
    page.touchscreen.tap(*cell(page,1,6))
    assert page.evaluate("UI.sel.x===1 && !UI.plan.length")
    page.locator('#bExec').tap()
    assert page.evaluate("UI.sel && S.phase==='plan' && !UI.plan.length")
    page.touchscreen.tap(*cell(page,1,6))
    assert page.evaluate("UI.plan.length===1")
    page.locator('#bUndo').tap()
    page.locator('#bAtk').tap()
    page.touchscreen.tap(*cell(page,1,6))
    assert page.evaluate("UI.sel.x===1 && !UI.plan.length")
    page.touchscreen.tap(*cell(page,1,6))
    assert page.evaluate("UI.plan[0].type==='attack'")
    for w,h in [(320,568),(360,640),(390,844),(568,320),(667,375),(844,390),(1024,680),(1280,800)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("layout()")
        for selector in ['#board','#bExec','#bMove','#bQuit','#hud']:
            rect = page.locator(selector).bounding_box()
            assert rect['x'] >= -1 and rect['x']+rect['width'] <= w+1, (w,h,selector,rect)
            assert rect['y'] >= -1 and rect['y']+rect['height'] <= h+1, (w,h,selector,rect)
    page.close()
    print('Touch targeting, layout passed')


def online(host, guest):
    host.locator('#cFrames [data-k="ENGINEER"]').click()
    for page in (host,guest):
        page.locator('#bOnline').click()
        page.locator('#oLocal').check()
    host.locator('#oCreate').click()
    guest.locator('#oCode').fill(host.locator('#oRoomCode').inner_text())
    guest.locator('#oJoin').click()
    for page in (host,guest):
        page.wait_for_function('NET.on && S.turn===1')
        page.evaluate('SPEED=10')
    assert host.evaluate("NET.deadline>Date.now()")
    host.locator('#bHelp2').click()
    assert host.evaluate("UI.pausedMs===null")
    host.keyboard.press('Escape')
    host.mouse.click(*cell(host,1,6))
    host.locator('#bExec').click()
    assert host.evaluate("S.phase==='wait' && UI.plan.length===1")
    guest.locator('#bExec').click()
    for page in (host,guest):
        page.wait_for_function("S.turn===2 && S.phase==='plan' && NET.synced===1",timeout=6000)
        assert not page.evaluate('NET.desync')
    assert host.evaluate("stateHash()")==guest.evaluate("stateHash()")
    assert '与ダメージ' in host.locator('#hint').text_content()
    for page in (host,guest):
        page.evaluate("S.units[S.hostSide].gauge=100;refreshAll()")
    host.locator('#bUlt').click()
    guest.locator('#bExec').click()
    host.locator('#bExec').click()
    host.wait_for_function("UI.hack && UI.hack.turn===2")
    host.locator('#bExec').click()
    for page in (host,guest):
        page.wait_for_function("S.turn===3 && S.phase==='plan' && NET.synced===2")
        assert page.evaluate("S.units[S.hostSide].ultUsed && UI.clockSec===TURN_SEC && !NET.desync")
    guest.evaluate('toSetup()')
    host.locator('#result').wait_for(timeout=4000)
    assert host.locator('#bWatch').is_hidden() and host.locator('#bRematch').is_disabled()
    assert host.evaluate("!store('career')")
    print('Two-tab lockstep, queue, sync, HACK, disconnect passed')


if __name__ == '__main__':
    with serve() as url, sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=which("chromium"))
        errors=[]
        def load(context,hangar=True,bundled=False):
            page=context.new_page()
            page.set_default_timeout(7000)
            page.on('pageerror',lambda e:(print(e),errors.append(str(e))))
            page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
            page.route("https://**/*",lambda r:r.abort())
            if bundled:
                code=run_path(str(Path(__file__).resolve().parents[1] / 'tools' / 'standalone.py'))
                content=code['bundle']().encode('utf-8')
                page.route("**/*",lambda r: r.fulfill(body=content,content_type="text/html; charset=utf-8") if r.request.url==url else r.abort())
            page.goto(url)
            if hangar: page.locator('#freeBtn').click()
            return page

        arcade(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True),False))
        arcade(load(browser.new_context(),False))
        check_starters(load(browser.new_context(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True)))
        cpu(load(browser.new_context()))
        touch(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)))
        tabs=browser.new_context()
        online(load(tabs),load(tabs))
        tabs.close()
        standalone(load(browser.new_context(),False,True))
        browser.close()
        assert not errors,errors[:5]
