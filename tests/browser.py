"""Exercise actual UI input and both ends of the local online transport."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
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
    print('Two-tab lockstep, queue, sync, HACK, disconnect passed')


if __name__ == '__main__':
    with serve() as url, sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=which("chromium"))
        errors=[]
        def load(context):
            page=context.new_page()
            page.set_default_timeout(7000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
            page.route("https://**/*",lambda r:r.abort())
            page.goto(url)
            return page

        check_starters(load(browser.new_context(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True)))
        cpu(load(browser.new_context()))
        touch(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)))
        tabs=browser.new_context()
        online(load(tabs),load(tabs))
        browser.close()
        assert not errors,errors[:5]
