const {chromium} = require(process.env.F3X_PLAYWRIGHT || 'playwright');
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const app = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const fileFormat = 'f3x-bookmarks';
const legacy = {
  alphabet:'-1, 1', degree:'3', upTo:true, zRe:'0.21', zIm:'0.43',
  transform:'0', renderStyle:'points', colorMode:'0', pointColor:'#8ab4ff',
  pointSize:'1', opacity:'0.5', layout:'combined', outReal:'up', outImag:'right',
  cam:{re:0.25, im:-0.5, zoom:210},
};
const bookmarkFile = bookmarks => ({format:fileFormat, version:1, bookmarks});
const legacyHash = bookmarks => Buffer.from(JSON.stringify(bookmarks)).toString('base64url');

function manager(page) {
  return page.locator('#bookmarkManager');
}
function button(page, name) {
  return manager(page).getByRole('button', {name, exact:true});
}
function prompt(page, name) {
  return page.getByRole('dialog', {name, exact:true});
}
async function status(page, message) {
  await page.locator('#bookmarkStatus').getByText(message, {exact:true}).waitFor();
}
async function open(page, name) {
  await page.getByRole('button', {name, exact:true}).click();
  await manager(page).waitFor();
}
async function save(page, name) {
  await manager(page).getByRole('textbox', {name:'Bookmark name (optional)'}).fill(name);
  await button(page, 'Save current settings').click();
  await status(page, `Saved “${name}”.`);
}
async function importFile(page, action, data) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, action).click(),
  ]);
  await chooser.setFiles({
    name:'import.f3x',
    mimeType:'application/json',
    buffer:Buffer.from(typeof data==='string' ? data : JSON.stringify(data)),
  });
}
async function exportFile(page, label, expectedFilename) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, label).click(),
  ]);
  assert.equal(download.suggestedFilename(), expectedFilename);
  return JSON.parse(await readFile(await download.path(), 'utf8'));
}
const append = 'Append to bundle from file…';
const replace = 'Replace bundle from file…';
const exportBundle = 'Export bundle to file…';
const exportBookmarks = 'Export bookmarks to file…';

async function collections(page) {
  return page.evaluate(() => {
    const {bookmarks,bundle} = readBookmarkCollections();
    return {bookmarks:[...bookmarks], bundle:[...bundle]};
  });
}

async function checkLegacyBookmarks(browser, errors) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(app);
  // The original key still works on its own.
  await page.evaluate(settings => localStorage.setItem('pveBookmarks', JSON.stringify({Original:settings})), legacy);
  await page.reload();
  await open(page, 'Bookmarks');
  await button(page, 'Load Original').click();
  assert.deepEqual(await page.evaluate(() => ({
    generator:$('generatorType').value, evaluation:$('evaluationType').value, basis:$('basisType').value,
    input:$('zRe').value, degree:$('degree').value, mode:$('animMode').value, zoom:cams.out.zoom,
  })), {generator:'coeffWords', evaluation:'linear', basis:'powers', input:'0.21', degree:'3', mode:'static', zoom:210});

  const local = await page.evaluate(() => stateForBookmark());
  const earlyV2 = {
    ...local, controls:{alphabet:'-1, 1',degree:'2',zRe:'0.15',zIm:'0.3',autoFit:true,lockCamera:false},
  };
  // Simulate a V2 browser store. The original key is its superseded predecessor.
  await page.evaluate(entries => localStorage.setItem('pveBookmarksV2', JSON.stringify(entries)), {Local:local, 'Early V2':earlyV2});
  const linked = {...local, controls:{...local.controls, zRe:'0.83', animMode:'path'}};
  const hash = legacyHash({Local:linked, 'Café 標本':legacy});
  const pastedTab = await context.newPage();
  pastedTab.on('pageerror', error => errors.push(error.message));
  await pastedTab.goto(`${app}#pve=${hash}&section=explore`);
  await pastedTab.waitForURL(`${app}#section=explore`);
  assert.equal(await pastedTab.locator('#degree').inputValue(), '5');
  await open(pastedTab, 'Bookmarks');
  await button(pastedTab, 'Load Café 標本').waitFor();
  assert.deepEqual((await collections(pastedTab)).bookmarks, [['Local',local], ['Early V2',earlyV2], ['Local (2)',linked], ['Café 標本',legacy]]);
  await button(pastedTab, 'Load Local (2)').click();
  assert.equal(await pastedTab.locator('#zRe').inputValue(), '0.83');
  assert.equal(await pastedTab.locator('#animMode').inputValue(), 'path');
  assert.equal(await pastedTab.locator('#playBtn').innerText(), 'Play');
  await open(pastedTab, 'Bookmarks');
  await button(pastedTab, 'Load Early V2').click();
  assert.equal(await pastedTab.locator('#generatorType').inputValue(), 'coeffWords');
  assert.equal(await pastedTab.locator('#zRe').inputValue(), '0.15');
  assert(await pastedTab.locator('#autoFit').isChecked());
  assert.equal(await pastedTab.evaluate(() => cams.out.zoom), earlyV2.cams.out.zoom);
  await pastedTab.reload();
  await open(pastedTab, 'Bookmarks');
  await manager(pastedTab).getByRole('checkbox', {name:'Local (2)', exact:true}).check();
  await button(pastedTab, 'Delete selected').click();
  await prompt(pastedTab, 'Delete selected?').getByRole('button', {name:'Delete', exact:true}).click();
  await status(pastedTab, 'Deleted 1 bookmark.');
  await pastedTab.reload();
  assert.deepEqual((await collections(pastedTab)).bookmarks.map(([name])=>name), ['Local','Early V2','Café 標本']);
  await context.close();

  const blocked = await browser.newPage();
  blocked.on('pageerror', error => errors.push(error.message));
  await blocked.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  const url = `${app}#pve=${legacyHash({Original:legacy})}`;
  await blocked.goto(url);
  await open(blocked, 'Bookmarks');
  await status(blocked, 'Link bookmarks are available to export. Browser storage could not save them.');
  assert.equal(blocked.url(), url);
  assert.deepEqual(await exportFile(blocked, exportBookmarks, 'bookmarks.f3x'), bookmarkFile([{name:'Original',settings:legacy}]));
  await blocked.close();
}

async function checkCollections(browser, errors) {
  const page = await browser.newPage({viewport:{width:1280, height:900}});
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(app);
  await open(page, 'Bookmarks');
  assert.deepEqual(await exportFile(page, exportBookmarks, 'bookmarks.f3x'), bookmarkFile([]));
  await save(page, 'Sketch');
  const initial = await collections(page);
  const firstExport = await exportFile(page, exportBookmarks, 'bookmarks.f3x');
  const [original] = firstExport.bookmarks;
  assert.deepEqual(firstExport, bookmarkFile([{name:'Sketch', settings:initial.bookmarks[0][1]}]));
  assert.deepEqual(await collections(page), initial);
  assert.equal(page.url(), app);

  await manager(page).getByRole('checkbox', {name:'Select all'}).check();
  await button(page, 'Copy to bundle').click();
  await status(page, 'Copied 1 bookmark.');
  await button(page, 'Bookmark bundle (1)').click();
  await page.evaluate(() => {
    $('zRe').value='0.73';
    $('renderStyle').value='density';
    $('autoFit').checked=true;
    $('lockCamera').checked=false;
    cams.out.zoom=317;
  });
  await save(page, 'Second');
  await manager(page).getByRole('checkbox', {name:'Sketch', exact:true}).check();
  await button(page, 'Rename').click();
  const rename = prompt(page, 'Rename bookmark');
  await rename.getByRole('textbox').fill('Second');
  await rename.getByRole('button', {name:'Rename'}).click();
  await rename.getByText('A bookmark with that name already exists.').waitFor();
  await rename.getByRole('textbox').fill('Bundle sketch');
  await rename.getByRole('button', {name:'Rename'}).click();
  await status(page, 'Renamed “Sketch” to “Bundle sketch”.');
  await button(page, 'Load Second').click();
  assert.equal(await page.locator('#zRe').inputValue(), '0.73');
  await page.waitForFunction(() => processed===totalTarget && /^(Complete|Sample complete)\b/.test($('statusLine').textContent));
  assert.equal(await page.evaluate(() => cams.out.zoom), 317);
  await page.reload();
  await open(page, 'Bookmark bundle');
  await button(page, 'Load Bundle sketch').waitFor();
  assert.deepEqual((await collections(page)).bookmarks, initial.bookmarks);
  const beforeImport = await collections(page);
  const downloadedBundle = await exportFile(page, exportBundle, 'bookmark-bundle.f3x');
  assert.deepEqual(downloadedBundle, bookmarkFile(beforeImport.bundle.map(([name,settings])=>({name,settings}))));
  assert.deepEqual(await collections(page), beforeImport);

  // Validation reaches every entry before a replacement or append can change either collection.
  const badSettings = {...original.settings, cams:{...original.settings.cams, in:{re:0, im:0, zoom:0}}};
  for(const [action,data,error] of [
    [replace, bookmarkFile([original,{name:'Bad camera',settings:badSettings}]), 'Bookmark 2 has an invalid name or configuration.'],
    [append, {...firstExport, version:2}, 'This bookmark file version is unsupported.'],
    [append, '{', 'The file is not valid JSON.'],
  ]){
    await importFile(page, action, data);
    await status(page, error);
    assert.deepEqual(await collections(page), beforeImport);
    assert.equal(await page.locator('#bookmarkPrompt').isVisible(), false);
  }

  // Matching includes the whole configuration and ignores JSON object key order.
  const reordered = Object.fromEntries(Object.entries(original.settings).reverse());
  reordered.controls = Object.fromEntries(Object.entries(reordered.controls).reverse());
  const hiddenControlChange = {...original.settings, controls:{...original.settings.controls, sparseCount:'4'}};
  const cameraChange = {...original.settings, cams:{...original.settings.cams, in:{re:1, im:2, zoom:99}}};
  const conflicts = bookmarkFile([
    original, {name:'Sketch',settings:reordered}, {name:'Sketch',settings:hiddenControlChange},
    {name:'Sketch',settings:cameraChange}, {name:'__proto__',settings:legacy},
  ]);
  await importFile(page, append, conflicts);
  await status(page, 'Appended 4 bookmarks. 1 already present.');
  assert.deepEqual((await collections(page)).bookmarks, initial.bookmarks);
  assert.deepEqual((await collections(page)).bundle.slice(2).map(([name])=>name), ['Sketch','Sketch (2)','Sketch (3)','__proto__']);
  await importFile(page, append, conflicts);
  await status(page, 'Appended 0 bookmarks. 5 already present.');

  await manager(page).getByRole('checkbox', {name:'Select all'}).check();
  await button(page, 'Copy to bookmarks').click();
  await status(page, 'Copied 5 bookmarks. 1 already present.');
  const copies = await collections(page);
  assert.equal(copies.bookmarks.length, 6);
  assert.equal(copies.bundle.length, 6);
  // A failed move leaves the source and destination intact.
  await page.evaluate(() => {
    window.setItemBeforeQuota = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  await button(page, 'Move to bookmarks').click();
  await status(page, 'Browser storage could not save the change. Your collections are unchanged.');
  assert.deepEqual(await collections(page), copies);
  await page.evaluate(() => {Storage.prototype.setItem = window.setItemBeforeQuota;});
  await button(page, 'Move to bookmarks').click();
  await status(page, 'Moved 6 bookmarks. 6 already present.');
  assert.deepEqual(await collections(page), {bookmarks:copies.bookmarks, bundle:[]});
  assert.equal((await exportFile(page, exportBookmarks, 'bookmarks.f3x')).bookmarks.length, 6);

  await importFile(page, replace, downloadedBundle);
  await status(page, 'Replaced the bundle with 2 bookmarks.');
  await importFile(page, replace, bookmarkFile([]));
  await prompt(page, 'Replace bundle?').getByRole('button', {name:'Cancel'}).click();
  assert.equal((await collections(page)).bundle.length, 2);
  await importFile(page, replace, firstExport);
  await prompt(page, 'Replace bundle?').getByRole('button', {name:'Replace bundle', exact:true}).click();
  await status(page, 'Replaced the bundle with 1 bookmark.');
  await button(page, 'Clear bundle').click();
  await prompt(page, 'Clear bundle?').getByRole('button', {name:'Cancel'}).click();
  assert.equal((await collections(page)).bundle.length, 1);
  await button(page, 'Clear bundle').click();
  await prompt(page, 'Clear bundle?').getByRole('button', {name:'Clear bundle', exact:true}).click();
  await status(page, 'Cleared the bundle.');
  assert.deepEqual(await collections(page), {bookmarks:copies.bookmarks, bundle:[]});
  await page.close();
}

async function checkMobile(browser, errors) {
  const page = await browser.newPage({viewport:{width:375,height:667}, isMobile:true, hasTouch:true});
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(app);
  await open(page, 'Bookmark bundle');
  await save(page, 'First');
  await save(page, 'Second');
  const fits = await manager(page).evaluate(dialog => {
    const box = dialog.getBoundingClientRect();
    return box.left>=0 && box.right<=innerWidth && box.top>=0 && box.bottom<=innerHeight &&
      dialog.scrollWidth===dialog.clientWidth;
  });
  assert(fits, 'the touch layout fits the mobile viewport');
  await manager(page).getByRole('checkbox', {name:'First',exact:true}).tap();
  assert(await manager(page).getByRole('checkbox', {name:'Select all'}).evaluate(el=>el.indeterminate));
  await manager(page).getByRole('checkbox', {name:'Select all'}).tap();
  await button(page, 'Delete selected').tap();
  await prompt(page, 'Delete selected?').getByRole('button', {name:'Delete',exact:true}).tap();
  await status(page, 'Deleted 2 bookmarks.');
  assert.deepEqual(await collections(page), {bookmarks:[],bundle:[]});
  await page.close();
}

(async () => {
  const browser = await chromium.launch({
    ...(process.env.F3X_BROWSER ? {executablePath:process.env.F3X_BROWSER} : {}),
    headless:true,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  });
  try {
    const errors = [];
    await checkLegacyBookmarks(browser, errors);
    await checkCollections(browser, errors);
    await checkMobile(browser, errors);
    assert.deepEqual(errors, []);
    console.log('Bookmark regression checks passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
