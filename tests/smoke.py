from pathlib import Path
from playwright.sync_api import sync_playwright
import os
base=Path(__file__).resolve().parents[1]; plugin=base
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    for width,height in [(360,800),(800,1000)]:
        page=b.new_page(viewport={'width':width,'height':height}); errors=[]; page.set_default_timeout(3000); page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('''<style>html,body{height:100%;margin:0;font:16px Arial;background:#252525;color:#eee;--background-primary:#252525;--background-secondary:#303030;--background-modifier-border:#454545;--text-normal:#eee;--text-muted:#bbb;--text-faint:#888;--interactive-accent:#80aaff;--text-accent:#80aaff;--text-on-accent:#111} .view-content{height:100vh;overflow:hidden} .native-toolbar{position:fixed;bottom:18px;height:65px;left:8%;width:84%;border-radius:35px;background:#555;z-index:100}button{font:inherit} .mock-modal{position:fixed;inset:10% 5%;z-index:200;background:#303030;overflow:auto;padding:16px}.mock-modal label{display:flex;justify-content:space-between;gap:8px;padding:8px}</style><div class="workspace-leaf-content" data-type="atlas-home-view"><div class="view-content"></div></div><div class="native-toolbar"></div>''')
        page.add_style_tag(path=str(plugin/'styles.css'));page.add_script_tag(path=str(base/'tests/mock-obsidian.js'));page.add_script_tag(path=str(plugin/'main.js'));page.evaluate('window.plugin=new module.exports(); plugin.onload()')
        page.get_by_role('button',name='All files',exact=True).wait_for();nav=page.locator('.atlas-nav');toolbar=page.locator('.native-toolbar'); assert nav.bounding_box()['y']+nav.bounding_box()['height']<toolbar.bounding_box()['y']; assert page.locator('.atlas-main').evaluate('(e)=>parseFloat(getComputedStyle(e).paddingBottom)')>=120
        assert page.get_by_text('Diagram.png',exact=True).count()>=1
        page.get_by_role('button',name='All files',exact=True).click();assert page.locator('.atlas-note').count()==4
        page.get_by_role('searchbox').fill('robot lecture');assert page.locator('.atlas-note').count()==1
        page.get_by_role('button',name='Clear search').click();assert page.locator('.atlas-note').count()==4
        page.get_by_role('button',name='Files',exact=True).click();page.get_by_role('button',name='Customize University').click();page.get_by_text('Pin to home').locator('input').check();page.get_by_text('Folder color').locator('select').select_option('#e37d9b');page.get_by_role('button',name='Save',exact=True).click();page.get_by_role('button',name='Home',exact=True).click();assert page.get_by_text('Pinned folders',exact=True).count()==1
        page.get_by_role('button',name='University',exact=False).filter(has=page.locator('.atlas-folder-name')).first.click(); assert page.locator('.atlas-folder-name').filter(has_text='Projects').count()==1
        page.evaluate('mockLeaf.history.back()');assert page.locator('.atlas-heading h1').inner_text()=='My Files'
        page.locator('.atlas-folder').filter(has_text='University').first.click();page.locator('.atlas-folder').filter(has_text='Projects').click();assert page.locator('.atlas-heading h1').inner_text()=='Projects';page.evaluate('mockLeaf.history.back()');assert page.locator('.atlas-heading h1').inner_text()=='University'
        page.get_by_role('button',name='Customize Projects').click();page.get_by_role('textbox',name='Folder name').fill('New Projects');page.get_by_role('button',name='Rename folder').click();page.locator('.atlas-folder-name').filter(has_text='New Projects').wait_for()
        page.get_by_role('button',name='Customize New Projects').click();page.get_by_role('button',name='Move to trash').click();page.get_by_role('button',name='Cancel').click();assert page.locator('.atlas-folder-name').filter(has_text='New Projects').count()==1
        page.get_by_role('button',name='Customize New Projects').click();page.get_by_role('button',name='Move to trash').click();page.get_by_role('button',name='Move to trash').click();assert page.evaluate('trashed[0]')=='University/New Projects';assert page.locator('.atlas-folder-name').filter(has_text='New Projects').count()==0
        page.get_by_role('button',name='New folder').click();page.get_by_role('textbox',name='Folder name').fill('Created folder');page.get_by_role('button',name='Create folder').click();assert page.locator('.atlas-heading h1').inner_text()=='Created folder';page.get_by_role('button',name='Go back').click();assert page.locator('.atlas-heading h1').inner_text()=='University'
        page.get_by_role('button',name='Atlas settings').click();page.locator('.mock-modal label').filter(has_text='Folders').filter(has=page.locator('select')).locator('select').select_option('list');assert page.locator('.atlas-folder-list').count()==1;page.evaluate('document.querySelector(".mock-modal").remove()')
        page.get_by_role('button',name='File actions for Robotics lecture').click();page.get_by_role('textbox',name='New file name').fill('Robotics updated');page.get_by_role('button',name='Rename file').click();assert page.get_by_text('Robotics updated',exact=True).count()==1
        page.get_by_role('button',name='Favorites',exact=True).click();assert page.get_by_text('Robotics updated',exact=True).count()==1
        page.locator('.atlas-note-open').first.click();page.get_by_role('button',name='Return to Atlas Home').wait_for();page.get_by_role('button',name='Return to Atlas Home').click();page.get_by_role('button',name='All files',exact=True).wait_for();assert not errors,errors
        print(f'PASS {width}x{height}: toolbar separation, search, folders, pin, settings, rename, favorite migration, return home, native history, folder rename/create/trash confirmation')
        page.close()
    b.close()
