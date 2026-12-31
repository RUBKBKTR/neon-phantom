"""Test all squad seat layouts using real Chromium pages and the local transport."""
from pathlib import Path
from runpy import run_path
from shutil import which

from browser import serve, sync_playwright


def click(page,cmd):
    page.locator(f'[data-cmd="{cmd}"]').first.click()


def tile(page,x,y):
    box=page.locator('#sqBoard').bounding_box()
    pt=[box[d]+box[a]*(p+.5)/7 for d,a,p in [('x','width',x),('y','height',y)]]
    if page.evaluate("navigator.maxTouchPoints>0"):
        page.touchscreen.tap(*pt)
    else:
        page.mouse.click(*pt)


def setup(page,url,errors,bundle=False):
    page.set_default_timeout(11000)
    page.on('pageerror',lambda e:(print(e.stack[:500]),errors.append(str(e))))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
    page.route('https://**/*',lambda r:r.abort())
    if bundle:
        html=run_path(str(Path(__file__).resolve().parents[1]/'tools'/'standalone.py'))['bundle']()
        page.route('**/*',lambda r:r.fulfill(body=html,content_type='text/html; charset=utf-8') if r.request.url==url else r.abort())
    page.add_init_script("localStorage.setItem('npx_parts',JSON.stringify({ENGINEER:888}))")
    page.goto(url)
    page.locator('#teamBtn').click()
    assert page.evaluate('$("teams").scrollWidth===innerWidth')
    return page


def phase(page,turn):
    page.wait_for_function("t=>S?.turn===t && S.phase==='plan' && $('sqBand').innerText.includes('PLANNING')",arg=turn)


def sync(pages,turn):
    for page in pages:
        phase(page,turn)
    states=[page.evaluate('JSON.stringify(S)') for page in pages]
    assert all(state==states[0] for state in states)


def solo(page):
    click(page,'edit:1')
    assert page.locator('[data-pick="weapon"] option').count()==4
    page.locator('[data-pick="frame"]').select_option("ENGINEER")
    click(page,'close')
    click(page,'go')
    phase(page,1)
    assert page.evaluate('S.units[2].frame==="ENGINEER" && S.units[2].parts===888')
    assert page.evaluate('$("teams").scrollWidth===innerWidth')
    click(page,'act:move')
    tile(page,0,6)
    assert '7 BIT' in page.locator('.sqBudget').inner_text()
    click(page,'pilot:2')
    click(page,'act:move')
    tile(page,0,6)
    assert '重なります' in page.locator('#sqHint').inner_text()
    click(page,'undo')
    click(page,'pilot:0')
    click(page,'undo')
    assert '8 BIT' in page.locator('.sqBudget').inner_text()
    click(page,'act:1')
    click(page,'pilot:2')
    click(page,'act:1')
    tile(page,0,6)
    click(page,'info:1')
    assert '使用後に公開' in page.locator('#sqDialog').inner_text()
    assert page.locator('#sqDialog article').count()==2
    click(page,'close')
    click(page,'confirm')
    phase(page,2)
    assert page.evaluate("S.map[6][0]===2")
    page.evaluate("""()=>{S.units[1].alive=false;S.units[1].hp=0;
        Object.assign(S.units[3],{x:0,y:4,hp:1,stunned:true});S.map[4][0]=0;}""")
    click(page,'act:attack')
    tile(page,0,4)
    click(page,'confirm')
    click(page,'pass')
    page.wait_for_function("S.over && $('sqDialog').open")
    assert 'VICTORY' in page.locator('#sqDialog').inner_text()
    assert page.evaluate("store('career').win===1 && store('armory').tickets===7")
    click(page,'close')
    click(page,'result')
    assert page.evaluate("store('career').win===1 && store('armory').tickets===7")
    click(page,'retry')
    phase(page,1)
    click(page,'quit')
    click(page,'leave')
    click(page,'home')
    page.locator('#freeBtn').click()
    assert page.evaluate("UI.screen==='setup' && !S")
    print('Squad solo, touch, loadout, aim, build, victory and return to duel passed')


def online(context,url,errors,mode,count):
    pages=[setup(context.new_page(),url,errors) for _ in range(count)]
    host=pages[0]
    click(host,'mode:'+mode)
    host.locator('#sqLocal').check()
    click(host,'go')
    code=host.locator('#sqRoomCode').inner_text()
    for guest in pages[1:]:
        guest.locator('#sqCode').fill(code)
        guest.locator('#sqLocal').check()
        click(guest,'join')
        guest.locator('#sqRoomCode').wait_for()
    click(host,'start')
    sync(pages,1)
    for n,page in enumerate(pages):
        page.evaluate('SPEED=12')
        pilot='0' if n==0 else '1' if mode=='duel' else str([0,2,1,3][n])
        assert page.locator('.sqSwitch button.on').get_attribute('data-cmd')=='pilot:'+pilot
        if mode!='duel' and n==1:
            page.wait_for_function("document.querySelector('.sqQueue').innerText.includes('BACKSTEP')")
        if n==2:
            assert 'BACKSTEP' not in page.locator('.sqQueue').inner_text()
        click(page,'act:1')
        if mode=='duel':
            click(page,'pilot:'+str(int(pilot)+2))
            click(page,'act:1')
        click(page,'confirm')
    sync(pages,2)
    if mode=='four':
        for page in pages:
            page.evaluate("""()=>{Object.assign(S.units[0],{frame:'ENGINEER',ult:'SYSTEM_HACK',gauge:100})}""")
        click(host,'pilot:0')
        click(host,'act:ult')
        tile(host,6,1)
        click(host,'confirm')
        for page in pages[1:]:
            click(page,'act:move')
            click(page,'auto')
            click(page,'confirm')
            if page.locator('[data-cmd=pass]').is_visible():
                click(page,'pass')
        host.locator('#sqSeconds').wait_for()
        click(host,'confirm')
        sync(pages,3)
        assert host.evaluate("S.units[0].ultUsed")
        # The host is spectating after losing its only unit. A disconnected
        # guest's orders now come from the host CPU, without blocking other seats.
        for page in pages:
            page.evaluate("Object.assign(S.units[0],{alive:false,hp:0})")
        last=pages.pop()
        click(last,'quit')
        click(last,'leave')
        host.wait_for_function("$('sqRoster').innerText.includes('CPU')")
        for page in pages[1:]:
            click(page,'confirm')
            click(page,'pass')
        sync(pages,4)
        click(host,'quit')
        click(host,'leave')
        pages[1].wait_for_function("$('sqNotice')?.innerText.includes('ホスト')")
    print('Synchronized',mode,'across',count,'tabs')
    context.close()


if __name__=='__main__':
    with serve() as url, sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=which('chromium'))
        errors=[]
        mobile=browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
        solo(setup(mobile.new_page(),url,errors,True))
        mobile.close()
        for mode,count in [('duel',2),('coop',2),('four',4)]:
            online(browser.new_context(),url,errors,mode,count)
        browser.close()
        assert not errors,errors[:5]
