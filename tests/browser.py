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


def standalone(page,zone=1):
    # Only the document is provided. Its CSS, illustrations, fonts and game
    # scripts must all work with the network disabled.
    page.context.set_offline(True)
    assert page.evaluate("""getComputedStyle(document.querySelector('.horizon')).backgroundImage.startsWith('url("data:image/png')""")
    assert page.evaluate("document.querySelector('#home img').naturalWidth > 0")
    if zone==12:
        page.evaluate("""store('career',{marks:Array(11).fill(7)});
            store('armory',{items:['HALO','BOOST','GROUND'],tickets:1});
            CFG={...CFG,weapon:'HALO',skills:['BOOST','GROUND']};""")
    for w,h in [(568,320),(320,568),(390,844),(768,1024),(1360,820)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.keyboard.press('Enter')
        page.locator('#missions').wait_for()
        box=page.locator('#launch').bounding_box()
        assert box['y']+box['height']<=h+1, (w,h,box)
        page.keyboard.press('Escape')
    page.locator('#missionBtn').click()
    page.locator('#launch').click()
    assert page.evaluate("S.zone")==zone
    if zone==1:
        assert page.evaluate("S.tiles.length===3")
    else:
        page.locator('#h0hp').click()
        assert 'HALO' in page.locator('#gearRows').inner_text()
        assert '威力20' in page.locator('#gearRows').inner_text()
        page.keyboard.press('Escape')
        page.locator('#h1hp').click()
        assert 'TIDAL' in page.locator('#gearRows').inner_text()
        assert 'DEGAUSS' not in page.locator('#gearRows').inner_html()
        page.keyboard.press('Escape')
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
    snapshot="[S.turn,S.units.map(u=>u.hp),store('career'),store('paints'),store('armory')]"
    outcome=page.evaluate(snapshot)
    assert outcome[2]['xp']>0
    if zone==12:
        assert page.evaluate("validReplay(LAST_REPLAY) && LAST_REPLAY.zone===12 && !validReplay({...LAST_REPLAY,v:12})")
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
    assert not page.locator('#bExec').is_visible()
    assert page.locator('#touchGuide').is_visible()
    page.mouse.click(*cell(page,0,0))
    assert page.evaluate("S.phase==='plan' && !UI.plan.length")
    page.evaluate("SPEED=12")
    def target(x,y):
        if page.evaluate('navigator.maxTouchPoints'):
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
    assert page.locator('#chapterTwo').is_disabled()
    page.locator('#comms').click()
    assert page.locator('.sealed').is_visible() and page.locator('#nextLog').is_disabled()
    page.locator('#consoleClose').click()
    page.locator('#refit').click()
    page.locator('#cStarters button').nth(1).click()
    page.locator('#opReturn').click()
    assert 'HEAVY' in page.locator('#missionBuild').text_content()
    page.locator('#launch').click()
    assert page.evaluate("Arcade.reduced && !$('versus').classList.contains('enter')")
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
    assert page.locator('#result').get_attribute('data-outcome')=='lose'
    assert page.locator('#survivors .ally b').inner_text().startswith('0 / ')
    page.locator('#resultSupply').click()
    assert '6 枚' in page.locator('#ticketCount').text_content()
    page.locator('#supplyBack').click()
    assert page.evaluate("store('armory').tickets===6 && store('career').lose===1 && !store('career').marks[0]")
    page.locator('#bRematch').click()
    assert page.evaluate("S.seed===9628 && S.turn===1 && !S.over")
    finish(1,14)
    assert '初陣' in page.locator('.achieved').text_content()
    assert page.evaluate("store('career').marks[0]===5 && store('career').xp===235 && store('armory').tickets===10")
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
    for i in range(1,12):
        assert page.locator('#arcResult .signal').is_visible()
        page.locator('#bRematch').click()
        if i==6:
            assert page.locator('#chapterTwo').get_attribute('aria-pressed')=='true'
            page.locator('#comms').click()
            page.locator('#previousLog').click()
            assert '短く二度' in page.locator('.transcript').text_content()
            page.locator('#consoleClose').click()
        page.locator('#launch').click()
        assert page.evaluate("Arcade.story() && S.units[1].ult===Arcade.stage.ult && S.units[1].skills.length===2")
        finish(1,5)
    page.locator('#bRematch').click()
    page.locator('#pilotBtn').click()
    assert page.locator('.medal.won').count()==7
    assert page.evaluate("store('armory').tickets===68 && store('career').win===13 && store('career').best===13 && store('career').marks.every(m=>m===7)")
    page.close()
    print('Training, settings, campaign progression, records and collectible paints passed')


def check_starters(page):
    starters=page.locator('#cStarters button')
    assert starters.count()==4
    for i,hit in enumerate(['32','25','15','30']):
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
    assert page.evaluate("expectedDmg()===25 && S.units[0].maxHp===170")
    page.evaluate("toSetup()")
    page.locator('[data-tab="1"]').click()
    page.locator('[data-cat="特殊"]').first.click()
    page.locator('#cWeapons [data-k="HOWITZER"]').click()
    assert page.locator('#pvDmgN').text_content()=='21'
    assert '中央に21、両端に19' in page.locator('#cWeapons .sel').text_content()
    page.locator('#bStart').click()
    assert page.evaluate("expectedDmg()===21")
    page.evaluate("toSetup()")
    starters.nth(3).click()
    page.locator('#bStart').click()
    page.evaluate("SPEED=20;aiPlan=()=>[];S.map.forEach(row=>row.fill(0));refreshAll()")
    page.locator('#moreActions').click()
    page.locator('#bSk0').click()
    page.mouse.click(*cell(page,1,6))
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===2 && S.phase==='plan' && !UI.busy")
    assert page.evaluate("S.units[0].ap===9 && S.units[0].skills[0].cd===3")
    assert 'QUICK LOAD +1' in page.locator('#apWhy').text_content()
    page.evaluate("toSetup()")
    starters.nth(0).click()
    page.close()
    print('Starter cards, HEAVY damage, HOWITZER edges and QUICK LOAD passed')


def supply(page):
    assert page.evaluate("Supply.inventory().size===12 && Supply.permitted(CFG)")
    # An old loadout can contain items that are no longer starters.
    page.evaluate("store('build',{...CFG,weapon:'RAIL',skills:['BLINK','AEGIS']})")
    page.reload()
    assert page.evaluate("CFG.weapon==='NEON_BLADE' && CFG.skills.join()==='BLINK,BACKSTEP'")
    page.locator('#homeSupply').click()
    assert '1/38' in page.locator('#supplyOdds').text_content()
    page.locator('#showPool').click()
    assert page.locator('#supplyList details').count()==38
    assert page.locator('#supplyList summary small').count()==12
    page.locator('#draw5').click()
    page.locator('.received').first.wait_for()
    assert page.locator('.received').count()==5
    assert page.evaluate("store('armory').tickets===0 && Supply.inventory().size===17")
    weapon=page.locator('[data-wear]').first.get_attribute('data-wear')
    page.locator('[data-wear]').first.click()
    page.locator('#supplyDone').click()
    page.reload()
    assert page.evaluate("CFG.weapon") == weapon
    page.locator('#freeBtn').click()
    page.locator('[data-tab="2"]').click()
    page.locator('#cSkills .unowned').first.click()
    assert 'スキルガチャ' in page.locator('#poolName').text_content()
    assert page.locator('#draw1').is_disabled() and page.locator('#draw5').is_disabled()
    page.keyboard.press('Escape')
    page.evaluate("Supply.grant(1)")
    page.locator('#loadSupply').click()
    page.locator('[data-pool="skill"]').click()
    page.locator('#draw1').click()
    skill=page.locator('[data-index="1"]').get_attribute('data-wear')
    page.locator('[data-index="1"]').click()
    page.locator('#supplyDone').click()
    assert page.evaluate("CFG.skills[1]") == skill
    assert page.evaluate("store('armory').tickets===0 && Array.from({length:100},()=>Supply.randomPilot()).every(p=>Supply.permitted(p))")
    page.locator('#hangarBack').click()
    page.locator('#preferencesBtn').click()
    page.locator('#set_motion').click()
    page.keyboard.press('Escape')
    page.locator('#freeBtn').click()
    page.evaluate("Supply.grant(74)")
    page.locator('#loadSupply').click()
    page.evaluate("""() => {
      for(const tab of document.querySelectorAll('[data-pool]')){
        tab.click();
        for(let i=0;i<10&&!$('draw1').disabled;i++){
          ($('draw5').disabled?$('draw1'):$('draw5')).click();
          $('againSupply').click();
        }
      }
    }""")
    assert page.evaluate("store('armory').tickets===4 && Supply.inventory().size===88")
    assert page.locator('#draw1').is_disabled()
    page.reload()
    assert page.evaluate("Supply.inventory().size===88 && Supply.permitted(CFG)")
    assert page.evaluate("CFG.skills[1]") == skill
    # Simulate a full browser store with an older, readable local copy.
    assert page.evaluate("""() => {
        Storage.prototype.setItem=()=>{throw Error('quota')};
        Supply.grant(1);
        return store('armory').tickets===5 && localStorage.getItem('npx_armory')!==null;
    }""")
    page.close()
    print('Migration, gacha pools, no duplicates, unlocks, direct equip and persistence passed')


def predict_move(page):
    touch=page.evaluate("navigator.maxTouchPoints>0")
    page.locator('#bStart').click()
    page.evaluate("""() => {
        SPEED=25;
        aiPlan=()=>[{type:'move',dx:1,dy:0}];
        S.map.forEach(row=>row.fill(0));
        Object.assign(S.units[1],{x:1,y:6,sx:1,sy:6});
        syncVisualPositions();refreshAll();
    }""")
    def target(x):
        point=cell(page,x,6)
        if touch:
            page.touchscreen.tap(*point)
        else:
            page.mouse.click(*point)
    target(1)
    assert page.evaluate("UI.plan[0]?.type==='attack'")
    page.locator('#bUndo').click()
    page.locator('#moreActions').click()
    page.locator('#bMove').click()
    target(1)
    assert page.evaluate("UI.plan.length===1 && UI.plan[0].type==='move' && simAct().x===1")
    if not touch:
        page.keyboard.press('z')
        page.keyboard.press('m')
        page.keyboard.press('ArrowRight')
        page.keyboard.press('Space')
        assert page.evaluate("UI.plan.length===1 && UI.plan[0].type==='move'")
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===2 && S.phase==='plan' && !UI.busy")
    assert page.evaluate("S.units[0].x===1 && S.units[1].x===2")
    page.locator('#moreActions').click()
    page.locator('#bSk0').click()
    target(2)
    assert page.evaluate("UI.plan[0]?.key==='BLINK'")
    page.evaluate("aiPlan=()=>[]")
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===3 && S.phase==='plan' && !UI.busy")
    assert page.evaluate("S.units[0].x===1 && S.units[1].x===2 && S.stats[0].taken===0")
    page.close()
    print('Direct attack, predictive MOVE and blocked BLINK passed', 'touch' if touch else 'mouse and keyboard')


def walls(page):
    page.locator('#cStarters button').nth(3).click()
    page.locator('[data-tab="1"]').click()
    page.locator('#cWeapons [data-k=NEON_BLADE]').click()
    page.locator('#bStart').click()
    page.evaluate("SPEED=25; aiPlan=()=>[]; S.map.forEach(r=>r.fill(0)); refreshAll()")
    def aim():
        if page.evaluate("navigator.maxTouchPoints"):
            page.touchscreen.tap(*cell(page,1,6))
        else:
            page.mouse.click(*cell(page,1,6))
    page.locator('#moreActions').click()
    page.locator('#bSk1').click()
    aim()
    assert page.evaluate("UI.plan[0]?.key==='WALL_GEN'")
    aim()
    assert page.evaluate("UI.plan[1]?.type==='attack'")
    page.locator('#bUndo').click()
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===2 && S.phase==='plan' && !UI.busy")
    assert page.evaluate("S.map[6][1]===2 && S.wallHp['1,6']===30")
    aim()
    assert page.evaluate("UI.plan[0]?.type==='attack' && UI.plan[0].rx===1")
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===3 && S.phase==='plan' && !UI.busy")
    assert page.evaluate("S.map[6][1]===0 && !S.wallHp['1,6']")
    page.close()
    print('Planned and built walls targeted and destroyed via board input')


def campaign_fields(page):
    page.evaluate("store('career',{marks:[7,7,7,7,7,7]})")
    page.locator('#missionBtn').click()
    assert '07' in page.locator('#operationId').inner_text()
    assert '18 / 36' in page.locator('#totalStars').inner_text()
    page.reload()
    for zone in range(1,13):
        page.evaluate("store('career',{marks:Array(12).fill(7)})")
        page.locator('#missionBtn').click()
        if zone<=6:
            page.locator('#chapterOne').click()
        page.locator('#route button').nth((zone-1)%6).click()
        assert page.locator('#sectorRule').inner_text()
        page.locator('#launch').click()
        assert page.evaluate("S.zone") == zone
        assert page.evaluate("S.tiles.length>0 && REC.zone===S.zone")
        page.evaluate("SPEED=3; aiPlan=()=>[]")
        page.locator('#bExec').click()
        page.wait_for_function("S.turn===2 && !UI.busy && S.phase==='plan'")
        if zone==5:
            assert page.evaluate("S.stats[0].taken===16")
            assert '着弾範囲内' in page.locator('#hint').inner_text()
        page.reload()
    page.close()
    print('All twelve mission layouts, live hazard effects, tracking damage and warnings passed')


def attributes(page):
    page.evaluate("store('armory',{tickets:7,items:['SONAR','AEGIS','MELT']});Supply.sync()")
    page.locator('[data-tab="2"]').click()
    skills=page.locator('#cSkills')
    assert skills.locator('.resistTag').count()==0
    assert skills.locator('.affinities').count()==46
    page.locator('#panel2 [data-group="echo"]').click()
    assert skills.locator('.card:visible').count()==12
    page.select_option('#counterTarget','GLINT')
    assert 'このターン1回 −18' in skills.locator('[data-k="MESH"] .counterNote').text_content()
    assert skills.locator('[data-k="GROUND"]').is_hidden()
    page.locator('#clearCounter').click()
    page.locator('#panel2 [data-group="owned"]').click()
    assert skills.locator('.card:visible').count()==11
    page.locator('#panel2 [data-group="all"]').click()
    page.locator('[data-tab="1"]').click()
    page.locator('#panel1 [data-group="echo"]').click()
    assert page.locator('#cWeapons .card:visible').count()==12
    page.locator('[data-cat="近接"]').first.click()
    assert page.locator('#cWeapons .card:visible').count()==4
    page.locator('[data-tab="2"]').click()
    page.select_option('#counterTarget','RESONANCE')
    aegis=skills.locator('[data-k="AEGIS"]')
    assert aegis.is_visible() and skills.locator('[data-k="MELT"]').is_hidden()
    assert 'このターン毎回 −10' in aegis.locator('.counterNote').text_content()
    page.locator('[data-slot="0"]').click()
    aegis.click()
    page.locator('[data-slot="1"]').click()
    skills.locator('[data-k="SHIELD"]').click()
    assert '装備中 SHIELD / AEGIS' in page.locator('#counterInfo').text_content()
    assert not skills.locator('[data-k="SONAR"]').is_visible()
    page.select_option('#counterTarget','FORTIFY')
    assert '壁解除' in skills.locator('[data-k="MELT"] .counterNote').text_content()
    page.locator('#clearCounter').click()
    assert skills.locator('.card:visible').count()==46
    page.evaluate("""RIVAL={...CFG,weapon:'QUAKE',name:'TEST'}; startBattle(); SPEED=15;
        S.map.forEach(r=>r.fill(0)); Object.assign(S.units[1],{x:3,y:6});
        syncVisualPositions(); refreshAll(); aiPlan=()=>[{type:'attack',rx:-3,ry:0}];""")
    page.locator('#h1hp').click()
    rival=page.locator('#gearRows').inner_text()
    assert all(attr in rival for attr in ['遠隔','波動','衝撃']) and page.locator('#gearRows .secret').count()==3, rival
    page.keyboard.press('Escape')
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===2 && S.phase==='plan' && !UI.busy")
    assert page.evaluate("S.stats[0].taken===31")
    assert 'RESIST' not in page.locator('#log').text_content()
    page.locator('#moreActions').click()
    page.locator('#bSk0').click()
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===3 && S.phase==='plan' && !UI.busy")
    assert page.evaluate("S.stats[0].taken===31+21")
    for w,h in [(320,568),(568,320),(390,844)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("layout()")
        assert page.evaluate("""[...document.querySelectorAll('#hud .hpbar')].every(el=>{
            const rect=el.getBoundingClientRect();
            return rect.height>0 && rect.bottom<=$('hud').getBoundingClientRect().bottom;
        })"""),(w,h)
        assert page.locator('#bExec').bounding_box()['y']<h
    page.close()
    print('Attribute counters, loadout, hidden skills, HUD and active-only mitigation passed')


def inspect_gear(page):
    page.evaluate("""RIVAL={...CFG,frame:'ASSAULT',name:'DUMMY',weapon:'HALO',
        skills:['CHIME','LOCKON'],ult:'OVERDRIVE'};
      startBattle({seed:81,pilot:{frame:'ENGINEER',weapon:'GLINT',skills:['GROUND','BOOST'],ult:'ORBITAL_STRIKE'}});
      SPEED=20; aiPlan=()=>[{type:'skill',slot:0,key:'CHIME',rx:0,ry:0}];
      S.map.forEach(row=>row.fill(0));refreshAll()""")
    page.locator('#moreActions').click()
    page.locator('#bSk1').click()
    before=page.evaluate("JSON.stringify([UI.plan,stateHash()])")
    page.locator('#h0hp').click()
    details=page.locator('#gearRows')
    assert details.is_visible() and page.evaluate('UI.pausedMs>0')
    assert details.locator('canvas').count()==4
    assert all(word in details.inner_text() for word in ['GLINT','威力 27','射程 6','GROUND','BOOST','予約済み','STRIKE'])
    page.locator('#gearBook [data-side="1"]').click()
    assert details.locator('.secret').count()==3
    assert details.locator('canvas').count()==1 and 'HALO' in details.inner_text()
    assert all(word not in details.inner_html() for word in ['CHIME','LOCKON','OVERDRIVE'])
    page.keyboard.press('Escape')
    assert page.evaluate('UI.pausedMs===null') and page.evaluate("JSON.stringify([UI.plan,stateHash()])")==before
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===2 && S.phase==='plan' && !UI.busy")
    page.locator('#hud .p1 .inspect').click()
    assert details.locator('.secret').count()==2
    assert 'LOCKON' not in details.inner_html() and 'OVERDRIVE' not in details.inner_html()
    assert all(word in details.inner_text() for word in ['CHIME','残りCD 4','T01','自機の対策','GROUND'])
    for w,h in [(320,568),(568,320),(390,844),(1360,820)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate("""['gearRows','gearBook'].every(id=>$(id).scrollWidth<=$(id).clientWidth)
          && $('gearRows').clientHeight>90 && $('gearClose').getBoundingClientRect().top>=0""")
    page.keyboard.press('ArrowLeft')
    assert 'GLINT' in details.inner_text()
    page.locator('#gearClose').click()
    page.keyboard.press('i')
    assert details.is_visible()
    page.keyboard.press('i')
    assert not details.is_visible()
    page.evaluate("""S.units[1].gauge=100;aiPlan=()=>[{type:'ult',key:'OVERDRIVE',rx:0,ry:0}];refreshAll()""")
    page.locator('#bExec').click()
    page.wait_for_function("S.turn===3 && S.phase==='plan' && !UI.busy")
    page.locator('#h1hp').click()
    assert 'OVERDRIVE' in details.inner_text() and 'LOCKON' not in details.inner_html()
    page.close()
    print('Live gear details, hidden slots, skill and ultimate reveals, counter notes, controls and CPU pause passed')


def cpu(page):
    page.evaluate("store('armory',{tickets:5,items:['BOLT_RIFLE','FORTIFY','OVERCLOCK','TWIN_TRIG']});Supply.sync()")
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
    assert page.evaluate("expectedDmg()===44 && UI.plan.length===1")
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
    assert page.locator('#result').get_attribute('data-outcome')=='win'
    assert page.locator('#survivors .rival b').inner_text().startswith('0 / ')
    assert page.evaluate("!$('versus').classList.contains('enter')")
    assert page.evaluate("LAST_REPLAY.v===13 && validReplay({...LAST_REPLAY,v:12}) && validReplay({...LAST_REPLAY,v:11}) && validReplay({...LAST_REPLAY,v:10}) && validReplay({...LAST_REPLAY,v:9}) && validReplay({...LAST_REPLAY,v:7}) && validReplay({...LAST_REPLAY,v:8}) && !validReplay({...LAST_REPLAY,t:[[]]})")
    page.locator('#bWatch').click()
    assert page.evaluate("UI.replay && store('career').win===1")
    page.locator('#rbExit').click()
    page.evaluate("startReplay({...LAST_REPLAY,v:8})")
    assert page.evaluate("UI.replay && S.classic && !S.attributes")
    assert '耐性' not in page.locator('#bSk0').get_attribute('title')
    page.locator('#rbExit').click()
    page.locator('#bStart').click()
    page.wait_for_timeout(1000)
    assert page.evaluate("S.turn===1 && !UI.busy && !S.over && !UI.replay")
    page.close()
    print('CPU, loadout, controls, timeout, replay exit passed')


def exterior(page):
    page.locator('#partsBtn').tap()
    preview="document.getElementById('partsMech').toDataURL()"
    slots=page.locator('#partsSlots button')
    choices=page.locator('#partsOptions button')
    assert slots.count()==5 and choices.count()==4
    base=page.evaluate(preview)
    for i in range(5):
        slots.nth(i).tap()
        images=set()
        for j in range(4):
            choices.nth(j).tap()
            images.add(page.evaluate(preview))
        assert len(images)==4, i
    for i in [1,2,3,4,0]:
        page.locator('#partsViews button').nth(i).tap()
        assert page.evaluate(preview)!=base
    page.locator('#partsSave').tap()
    assert page.evaluate("Parts.saved('ASSAULT')===1023 && !Parts.saved('HEAVY')")
    page.reload()
    page.locator('#freeBtn').tap()
    page.locator('#partsBtn').tap()
    assert page.locator('#partsSlots .modified').count()==5
    page.locator('#partsReset').tap()
    assert page.evaluate(preview)==base
    page.locator('#partsExit').tap()
    assert page.evaluate("Parts.saved('ASSAULT')===1023")
    page.locator('#bStart').tap()
    assert page.evaluate("""()=>{
      const u=S.units[0],hash=stateHash();
      if(u.parts!==1023||REC.c[0][7]!==1023)return false;
      u.parts=0;
      if(hash!==stateHash())return false;
      u.parts=1023;
      return !validParts(-1)&&!validParts(1024)&&!validParts('4')&&
        Object.keys(FRAMES).every(frame=>['front','back','left','right'].every(dir=>
          ['idle','atk','walk','walk2','skill'].every(state=>{
            const opt={dir,state},raw=artRec(frame,opt),gear=Parts.compose(frame,raw,1023,opt);
            return gear!==raw&&gear.ax===raw.ax+gear.pad&&gear.ay===raw.ay+gear.pad&&
              gear===Parts.compose(frame,raw,1023,opt)&&Parts.compose(frame,raw,0,opt)===raw;
          })));
    }""")
    # An old recording has no cosmetic field, even if the frame has a custom look today.
    for old,expected in [(False,1023),(True,0)]:
        page.evaluate('''old=>{
            const config=old?REC.c.map(c=>c.slice(0,7)):REC.c;
            startReplay({...REC,c:config,t:[[[[0,1,0]],[]]]});
        }''',old)
        assert page.evaluate("UI.replay && S.units[0].parts")==expected
        page.locator('#rbExit').tap()
    page.close()
    print('Cosmetics, per-frame save, cancel, load, battle sprites and unchanged simulation passed')


def touch(page):
    page.locator('#bStart').tap()
    page.touchscreen.tap(*cell(page,1,6))
    assert page.evaluate("UI.plan.length===1 && UI.plan[0].type==='move'")
    page.locator('#bUndo').tap()
    page.locator('#moreActions').tap()
    page.locator('#bAtk').tap()
    assert page.evaluate("UI.mode==='atk' && !UI.plan.length")
    page.locator('#moreActions').tap()
    assert page.evaluate("!UI.mode && !UI.plan.length")
    page.locator('#moreActions').tap()
    page.locator('#bAtk').tap()
    page.touchscreen.tap(*cell(page,1,6))
    assert page.evaluate("UI.plan[0].type==='attack'")
    page.locator('#journalBtn').tap()
    assert page.locator('#journal').is_visible() and page.evaluate("UI.pausedMs!==null")
    page.locator('#logClose').tap()
    assert page.evaluate("UI.pausedMs===null && UI.plan.length===1")
    for w,h in [(320,568),(360,640),(390,844),(568,320),(667,375),(844,390),(1024,680),(1280,800)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("layout()")
        for selector in ['#board','#bExec','#moreActions','#bQuit','#hud']:
            rect = page.locator(selector).bounding_box()
            assert rect['x'] >= -1 and rect['x']+rect['width'] <= w+1, (w,h,selector,rect)
            assert rect['y'] >= -1 and rect['y']+rect['height'] <= h+1, (w,h,selector,rect)
        board=page.locator('#board').bounding_box()
        page.locator('#moreActions').tap()
        assert page.locator('#board').bounding_box()==board
        assert not page.locator('dialog[open]').count()
        assert page.locator('#actionKeys button:visible svg').count()==6
        page.locator('#closeActions').tap()
        assert not page.locator('#actionKeys').is_visible()
    page.close()
    print('Touch targeting, layout passed')


def presentation(page):
    # The readout shortcuts must select the exact slot, including the first skill.
    for part,tab in [('pvW',1),('pvS1',2),('pvS0',2),('pvU',3)]:
        page.locator('#'+part).click()
        assert page.locator('#panel'+str(tab)).is_visible()
        assert page.locator('.loadout [aria-expanded="true"] b').get_attribute('id')==part
        if tab==2:
            assert page.locator('#slotPick .active').get_attribute('data-slot')==part[-1]
    assert page.evaluate("""()=>{
        RIVAL={...CFG,name:'RIVAL',skills:['WALL_GEN','MINE'],tone:'GOLD'};
        startBattle({seed:81});
        return $('versus').classList.contains('enter') &&
               !$('versus').textContent.includes('MINE') &&
               !$('versus').textContent.includes('WALL GEN');
    }""")
    page.keyboard.press("m")
    assert not page.locator('#versus').is_visible()
    assert page.evaluate("UI.mode==='move' && S.phase==='plan'")
    assert page.evaluate("""()=>{
        const portrait=cv=>cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
        const a=portrait($('face0')),b=portrait($('face1'));
        return a.some(Boolean)&&b.some(Boolean)&&a.some((v,i)=>v!==b[i]);
    }""")
    page.evaluate("""exitMode(); S.map.forEach(row=>row.fill(0));
        UI.plan=[{type:'move',dx:1,dy:0},{type:'move',dx:1,dy:0},
            {type:'attack',rx:1,ry:0}]; afterPlanChange()""")
    assert page.locator('#chips i').all_text_contents()==['1','2','3']
    assert page.evaluate("""()=>{
        const state=stateHash(),marks=Presentation.tracks(bctx,simPlan(),S.units[0],now());
        return stateHash()===state&&marks.every((m,i)=>m.n===i+1&&m.x===m.n&&m.y===6);
    }""")
    page.locator('#chips button').nth(1).hover()
    assert page.evaluate("Presentation.tracks(bctx,simPlan(),S.units[0],now())[1].selected")
    page.locator('#chips button').nth(1).click()
    assert page.evaluate("UI.plan.length===1")
    assert page.evaluate("""()=>{
        floatNum(1,'GUARD','#00f0ff',C*.36);
        floatNum(1,'32','#ffe14d',C*.46);
        const [a,b]=V.floats.filter(f=>f.kind==='num');
        return Math.abs(a.y-b.y)>=(a.size+b.size)/2 && a.x+a.w/2<=BW;
    }""")
    page.evaluate("UI.execPlan=UI.plan; UI.stepIdx=0; S.phase='exec'; renderChips()")
    assert page.locator('#stepNo').inner_text()=='01'
    assert page.locator('#chips .run i').inner_text()=='1'
    assert not page.locator('#apL').is_visible()
    page.close()
    print('Equipment shortcuts, portraits, skippable opening, plan markers and damage labels passed')


def online(host, guest):
    host.locator('#cFrames [data-k="ENGINEER"]').click()
    host.locator('#partsBtn').click()
    host.locator('#partsOptions button').nth(2).click()
    host.locator('#partsSave').click()
    for page in (host,guest):
        page.locator('#bOnline').click()
        page.locator('#oLocal').check()
    host.locator('#oCreate').click()
    guest.locator('#oCode').fill(host.locator('#oRoomCode').inner_text())
    guest.locator('#oJoin').click()
    for page in (host,guest):
        page.wait_for_function('NET.on && S.turn===1')
        page.evaluate('SPEED=10')
    assert host.evaluate('S.units[0].parts')==guest.evaluate('S.units[1].parts')==2
    assert host.evaluate("NET.deadline>Date.now()")
    deadline=host.evaluate("NET.deadline")
    host.locator('#h1hp').click()
    assert '進行中' in host.locator('#gearTime').inner_text()
    assert host.evaluate('UI.pausedMs===null && NET.deadline')==deadline
    host.keyboard.press('Escape')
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
    host.locator('#moreActions').click()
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
    assert host.evaluate("!store('career') && !store('armory')")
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

        exterior(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)))
        cpu(load(browser.new_context()))
        touch(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)))
        tabs=browser.new_context()
        online(load(tabs),load(tabs))
        tabs.close()
        presentation(load(browser.new_context()))
        inspect_gear(load(browser.new_context()))
        attributes(load(browser.new_context()))
        predict_move(load(browser.new_context()))
        predict_move(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)))
        supply(load(browser.new_context(),False))
        campaign_fields(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True),False))
        walls(load(browser.new_context()))
        walls(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)))
        arcade(load(browser.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True),False))
        arcade(load(browser.new_context(),False))
        check_starters(load(browser.new_context(viewport=dict(width=360,height=740),is_mobile=True,has_touch=True)))
        standalone(load(browser.new_context(),False,True))
        standalone(load(browser.new_context(),False,True),12)
        browser.close()
        assert not errors,errors[:5]
