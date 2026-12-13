const {chromium}=require(process.env.F3X_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

function encodePveHash(obj){
  const b64=Buffer.from(JSON.stringify(obj),'utf8').toString('base64')
    .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  return 'pve='+b64;
}

async function readDownloadText(download){
  const stream=await download.createReadStream();
  const chunks=[];
  for await(const ch of stream)chunks.push(ch);
  return Buffer.concat(chunks).toString('utf8');
}

async function chooseBundleFile(page,buttonSelector,filePath){
  const [chooser]=await Promise.all([
    page.waitForEvent('filechooser'),
    page.click(buttonSelector)
  ]);
  await chooser.setFiles(filePath);
}

(async()=>{
  const tmpDir=fs.mkdtempSync(path.join(os.tmpdir(),'f3x-bm-test-'));
  const browser=await chromium.launch({
    ...(process.env.F3X_BROWSER?{executablePath:process.env.F3X_BROWSER}:{}),
    headless:true,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  const indexUrl=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
  try{
    const context=await browser.newContext({acceptDownloads:true,viewport:{width:1400,height:1000}});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));

    await page.goto(indexUrl);
    await page.waitForTimeout(200);
    await page.evaluate(()=>localStorage.clear());
    await page.reload();
    await page.waitForTimeout(200);

    // 1. Verify required terminology and dynamic export label when bundle is empty.
    assert.equal((await page.locator('#exportBookmarksFile').textContent()).trim(),'Export bookmarks to file…');
    assert.equal((await page.locator('#replaceBundleFile').textContent()).trim(),'Replace bundle from file…');
    assert.equal((await page.locator('#appendBundleFile').textContent()).trim(),'Append to bundle from file…');
    assert.equal((await page.locator('#clearBundle').textContent()).trim(),'Clear bundle');
    assert.equal((await page.locator('#sidebarCopyToBundle').textContent()).trim(),'Copy to bundle');
    assert.equal(await page.locator('#clearBundle').isDisabled(),true);
    await page.click('#tabBundle');
    assert.equal((await page.locator('#sidebarCopyToBookmarks').textContent()).trim(),'Copy to bookmarks');
    assert.equal((await page.locator('#sidebarMoveToBookmarks').textContent()).trim(),'Move to bookmarks');
    await page.click('#tabBookmarks');

    // 2. Save directly into Bookmarks and directly into Bookmark bundle.
    await page.evaluate(()=>{$('animMode').value='static';$('zRe').value='0.11';$('zIm').value='0.22';$('degree').value='4';cams.out.zoom=310});
    await page.fill('#bookmarkName','Alpha');
    await page.click('#saveToBookmarks');

    await page.evaluate(()=>{$('animMode').value='static';$('zRe').value='0.33';$('zIm').value='0.44';$('degree').value='6';cams.out.zoom=420});
    await page.fill('#bookmarkName','Beta');
    await page.click('#saveToBookmarks');

    // Save directly into bundle while still on Bookmarks tab.
    await page.evaluate(()=>{$('animMode').value='static';$('zRe').value='-0.55';$('zIm').value='0.66';$('degree').value='7';cams.out.zoom=530});
    await page.fill('#bookmarkName','BundleOnly');
    await page.click('#saveToBundle');

    assert.equal(await page.locator('#bookmarksCount').textContent(),'2');
    assert.equal(await page.locator('#bundleCount').textContent(),'1');
    // Export button label switches to Export bundle to file… when bundle is non-empty.
    assert.equal((await page.locator('#exportBookmarksFile').textContent()).trim(),'Export bundle to file…');
    assert.equal(await page.locator('#clearBundle').isDisabled(),false);
    // Normal saves must not write #pve= into the URL hash.
    assert.equal(await page.evaluate(()=>location.hash),'');

    // Overwrite confirmation works (cancel keeps old, confirm overwrites).
    await page.evaluate(()=>{$('zRe').value='0.99'});
    await page.fill('#bookmarkName','Alpha');
    await page.click('#saveToBookmarks');
    assert.equal(await page.locator('#overwriteBookmarkDialog').evaluate(d=>d.open),true);
    await page.click('#cancelOverwriteBookmark');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks.Alpha.controls.zRe),'0.11');
    await page.click('#saveToBookmarks');
    await page.click('#confirmOverwriteBookmark');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks.Alpha.controls.zRe),'0.99');

    // Restore Alpha to 0.11 for clean subsequent assertions.
    await page.evaluate(()=>{$('zRe').value='0.11';$('zIm').value='0.22';$('degree').value='4';cams.out.zoom=310});
    await page.fill('#bookmarkName','Alpha');
    await page.click('#saveToBookmarks');
    await page.click('#confirmOverwriteBookmark');

    // 3. Persistence across reload for both collections.
    await page.reload();
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#bookmarksCount').textContent(),'2');
    assert.equal(await page.locator('#bundleCount').textContent(),'1');
    assert.equal((await page.locator('#exportBookmarksFile').textContent()).trim(),'Export bundle to file…');

    // 4. Load from both collections (by clicking name and by Load button).
    await page.locator('#sidebarBookmarkList .bm-load',{hasText:'Beta'}).click();
    assert.deepEqual(
      await page.evaluate(()=>({zRe:$('zRe').value,zIm:$('zIm').value,deg:$('degree').value,zoom:cams.out.zoom})),
      {zRe:'0.33',zIm:'0.44',deg:'6',zoom:420}
    );
    await page.click('#tabBundle');
    await page.locator('#sidebarBookmarkList .bm-check').first().click();
    await page.click('#sidebarLoadBookmark');
    assert.deepEqual(
      await page.evaluate(()=>({zRe:$('zRe').value,zIm:$('zIm').value,deg:$('degree').value,zoom:cams.out.zoom})),
      {zRe:'-0.55',zIm:'0.66',deg:'7',zoom:530}
    );

    // 5. Rename in both collections, including conflict prevention.
    await page.click('#sidebarRenameBookmark');
    assert.equal(await page.locator('#renameBookmarkDialog').evaluate(d=>d.open),true);
    await page.fill('#renameBookmarkInput','   ');
    await page.click('#confirmRenameBookmark');
    assert.match(await page.locator('#renameBookmarkError').textContent(),/Enter a bookmark name/);
    await page.fill('#renameBookmarkInput','BundleRenamed');
    await page.click('#confirmRenameBookmark');
    assert.equal(await page.locator('#renameBookmarkDialog').evaluate(d=>d.open),false);
    assert.deepEqual(await page.evaluate(()=>Object.keys(bookmarkCollections.bundle)),['BundleRenamed']);

    // Rename conflict in Bookmarks must be rejected (never silently overwrite).
    await page.click('#tabBookmarks');
    await page.locator('#sidebarBookmarkList .bm-item',{hasText:'Alpha'}).locator('.bm-check').click();
    await page.click('#sidebarRenameBookmark');
    await page.fill('#renameBookmarkInput','Beta');
    await page.click('#confirmRenameBookmark');
    assert.equal(await page.locator('#renameBookmarkDialog').evaluate(d=>d.open),true);
    assert.match(await page.locator('#renameBookmarkError').textContent(),/already exists/);
    await page.click('#cancelRenameBookmark');

    // 6. Select all + Copy to bundle + snapshot independence + skip identical + (2)/(3) suffixes.
    await page.click('#sidebarSelectAll');
    assert.equal(await page.locator('#sidebarSelectAll').evaluate(el=>el.checked&&!el.indeterminate),true);
    await page.click('#sidebarCopyToBundle');
    assert.equal(await page.locator('#bundleCount').textContent(),'3');

    // Snapshot independence: modifying Alpha in Bookmarks must not change bundle's Alpha.
    await page.evaluate(()=>{$('zRe').value='0.777'});
    await page.fill('#bookmarkName','Alpha');
    await page.click('#saveToBookmarks');
    await page.click('#confirmOverwriteBookmark');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks.Alpha.controls.zRe),'0.777');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bundle.Alpha.controls.zRe),'0.11');

    // Copy both Alpha (now changed!) and Beta (identical!) to bundle:
    // Beta should be skipped; Alpha should become Alpha (2).
    await page.click('#sidebarSelectAll');
    await page.click('#sidebarCopyToBundle');
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bundle).sort()),
      ['Alpha','Alpha (2)','Beta','BundleRenamed']
    );
    assert.equal(await page.evaluate(()=>bookmarkCollections.bundle['Alpha'].controls.zRe),'0.11');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bundle['Alpha (2)'].controls.zRe),'0.777');

    // Mutate Alpha in Bookmarks again and copy only Alpha -> should become Alpha (3).
    await page.evaluate(()=>{$('zRe').value='0.888'});
    await page.fill('#bookmarkName','Alpha');
    await page.click('#saveToBookmarks');
    await page.click('#confirmOverwriteBookmark');
    await page.click('#sidebarCopyToBundle');
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bundle).sort()),
      ['Alpha','Alpha (2)','Alpha (3)','Beta','BundleRenamed']
    );
    assert.equal(await page.evaluate(()=>bookmarkCollections.bundle['Alpha (3)'].controls.zRe),'0.888');

    // Copying identical Beta again skips it cleanly.
    await page.click('#sidebarSelectAll'); // uncheck or check all
    await page.evaluate(()=>{bookmarkSelection.bookmarks.clear();bookmarkSelection.bookmarks.add('Beta');renderBookmarkUI()});
    await page.click('#sidebarCopyToBundle');
    assert.equal(await page.locator('#bundleCount').textContent(),'5');
    assert.match(await page.locator('#bookmarkFeedback').textContent(),/Skipped 1 bookmark/);

    // 7. Export bundle to file… (verifies .f3x extension, versioned JSON, non-mutating).
    const beforeExportState=await page.evaluate(()=>({
      bookmarks:JSON.stringify(bookmarkCollections.bookmarks),
      bundle:JSON.stringify(bookmarkCollections.bundle)
    }));
    const [bundleDownload]=await Promise.all([
      page.waitForEvent('download'),
      page.click('#exportBookmarksFile')
    ]);
    assert.match(bundleDownload.suggestedFilename(),/\.f3x$/);
    const bundleFileText=await readDownloadText(bundleDownload);
    const bundleJson=JSON.parse(bundleFileText);
    assert.equal(bundleJson.format,'f3x-bookmarks');
    assert.equal(bundleJson.version,1);
    assert.equal(bundleJson.bookmarks.length,5);
    assert.deepEqual(bundleJson.bookmarks.map(b=>b.name),['Alpha','Alpha (2)','Alpha (3)','Beta','BundleRenamed']);
    const afterExportState=await page.evaluate(()=>({
      bookmarks:JSON.stringify(bookmarkCollections.bookmarks),
      bundle:JSON.stringify(bookmarkCollections.bundle)
    }));
    assert.deepEqual(afterExportState,beforeExportState);

    // 8. Copy to bookmarks & Move to bookmarks from bundle.
    await page.click('#tabBundle');
    await page.evaluate(()=>{
      bookmarkSelection.bundle.clear();
      bookmarkSelection.bundle.add('Alpha'); // differs from Bookmarks Alpha (0.888) -> becomes Alpha (2) in Bookmarks
      bookmarkSelection.bundle.add('Beta'); // identical to Bookmarks Beta -> skipped
      bookmarkSelection.bundle.add('BundleRenamed'); // new in Bookmarks
      renderBookmarkUI();
    });
    await page.click('#sidebarCopyToBookmarks');
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bookmarks).sort()),
      ['Alpha','Alpha (2)','Beta','BundleRenamed']
    );
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks['Alpha'].controls.zRe),'0.888');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks['Alpha (2)'].controls.zRe),'0.11');
    // Bundle untouched by Copy to bookmarks.
    assert.equal(await page.locator('#bundleCount').textContent(),'5');

    // Move to bookmarks removes moved items from bundle, skipping identical and suffixing conflicts.
    await page.evaluate(()=>{
      bookmarkSelection.bundle.clear();
      bookmarkSelection.bundle.add('Alpha (3)'); // new name in Bookmarks
      bookmarkSelection.bundle.add('Beta'); // identical to Bookmarks Beta -> skipped in Bookmarks, removed from bundle
      renderBookmarkUI();
    });
    await page.click('#sidebarMoveToBookmarks');
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bundle).sort()),
      ['Alpha','Alpha (2)','BundleRenamed']
    );
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bookmarks).sort()),
      ['Alpha','Alpha (2)','Alpha (3)','Beta','BundleRenamed']
    );

    // 9. File validation before modifying bundle (all invalid files leave bundle untouched).
    const snapshotBeforeInvalid=await page.evaluate(()=>JSON.stringify(bookmarkCollections.bundle));
    const invalidFiles=[
      ['malformed.f3x','{not json'],
      ['wrong-format.f3x',JSON.stringify({format:'other',version:1,bookmarks:[]})],
      ['bad-version.f3x',JSON.stringify({format:'f3x-bookmarks',version:99,bookmarks:[]})],
      ['no-array.f3x',JSON.stringify({format:'f3x-bookmarks',version:1,bookmarks:{}})],
      ['empty-name.f3x',JSON.stringify({format:'f3x-bookmarks',version:1,bookmarks:[{name:'  ',state:{version:2,controls:{}}}]} )],
      ['bad-state.f3x',JSON.stringify({format:'f3x-bookmarks',version:1,bookmarks:[{name:'X',state:{}}]} )],
      ['bad-cam.f3x',JSON.stringify({format:'f3x-bookmarks',version:1,bookmarks:[{name:'X',state:{version:2,controls:{},cams:{out:{re:0,im:0,zoom:0}}}}]} )]
    ];
    for(const [fname,content] of invalidFiles){
      const fpath=path.join(tmpDir,fname);
      fs.writeFileSync(fpath,content,'utf8');
      await page.evaluate(()=>setBookmarkFeedback('',false));
      await chooseBundleFile(page,'#replaceBundleFile',fpath);
      await page.waitForFunction(()=>$('bookmarkFeedback').classList.contains('error'));
      assert.equal(await page.evaluate(()=>JSON.stringify(bookmarkCollections.bundle)),snapshotBeforeInvalid,`${fname} must not modify bundle`);
      assert.equal(await page.locator('#confirmBundleDialog').evaluate(d=>d.open),false,`${fname} must fail before confirm dialog`);
    }

    // 10. Append to bundle from file… (only modifies bundle, skips identical even with reordered keys, suffixes conflicts).
    const reorderedAlpha=JSON.parse(bundleFileText).bookmarks.find(b=>b.name==='Alpha');
    // Reorder keys in state to verify canonical equality.
    const reorderedControls={};
    for(const k of Object.keys(reorderedAlpha.state.controls).reverse()){
      reorderedControls[k]=reorderedAlpha.state.controls[k];
    }
    const appendFilePath=path.join(tmpDir,'append.f3x');
    const modifiedAlphaState=JSON.parse(JSON.stringify(reorderedAlpha.state));
    modifiedAlphaState.controls.zRe='0.1234';
    fs.writeFileSync(appendFilePath,JSON.stringify({
      format:'f3x-bookmarks',
      version:1,
      bookmarks:[
        {name:'Alpha',state:{cams:reorderedAlpha.state.cams,degreeMode:reorderedAlpha.state.degreeMode,controls:reorderedControls,version:2}},
        {name:'Alpha',state:modifiedAlphaState},
        {name:'ImportedOnly',state:modifiedAlphaState}
      ]
    }),'utf8');
    const bookmarksBeforeImport=await page.evaluate(()=>JSON.stringify(bookmarkCollections.bookmarks));
    await chooseBundleFile(page,'#appendBundleFile',appendFilePath);
    await page.waitForFunction(()=>Object.keys(bookmarkCollections.bundle).length===5);
    assert.equal(await page.evaluate(()=>JSON.stringify(bookmarkCollections.bookmarks)),bookmarksBeforeImport,'Append must not touch primary Bookmarks');
    // Bundle already had Alpha (0.11), Alpha (2) (0.777), BundleRenamed.
    // Reordered Alpha (0.11) is identical -> skipped; modified Alpha -> Alpha (3); ImportedOnly -> added.
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bundle).sort()),
      ['Alpha','Alpha (2)','Alpha (3)','BundleRenamed','ImportedOnly']
    );

    // 11. Replace bundle from file… with confirmation & Undo (never touches primary Bookmarks).
    const replaceFilePath=path.join(tmpDir,'replace.f3x');
    fs.writeFileSync(replaceFilePath,JSON.stringify({
      format:'f3x-bookmarks',
      version:1,
      bookmarks:[
        {name:'DupInFile',state:reorderedAlpha.state},
        {name:'DupInFile',state:modifiedAlphaState}
      ]
    }),'utf8');
    await chooseBundleFile(page,'#replaceBundleFile',replaceFilePath);
    await page.waitForFunction(()=>$('confirmBundleDialog').open);
    // Cancel leaves bundle unchanged.
    await page.click('#cancelBundleAction');
    assert.equal(await page.locator('#bundleCount').textContent(),'5');
    // Confirm replaces bundle and resolves duplicate names inside file safely.
    await chooseBundleFile(page,'#replaceBundleFile',replaceFilePath);
    await page.waitForFunction(()=>$('confirmBundleDialog').open);
    await page.click('#confirmBundleAction');
    assert.equal(await page.evaluate(()=>JSON.stringify(bookmarkCollections.bookmarks)),bookmarksBeforeImport,'Replace must not touch primary Bookmarks');
    assert.deepEqual(await page.evaluate(()=>Object.keys(bookmarkCollections.bundle).sort()),['DupInFile','DupInFile (2)']);
    // Undo restores previous 5-item bundle!
    assert.equal(await page.locator('#sidebarUndoBar').isVisible(),true);
    await page.click('#sidebarUndoBtn');
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bundle).sort()),
      ['Alpha','Alpha (2)','Alpha (3)','BundleRenamed','ImportedOnly']
    );

    // 12. Clear bundle confirmation + Undo + dynamic Export bookmarks to file… fallback.
    await page.click('#clearBundle');
    assert.equal(await page.locator('#confirmBundleDialog').evaluate(d=>d.open),true);
    await page.click('#cancelBundleAction');
    assert.equal(await page.locator('#bundleCount').textContent(),'5');
    await page.click('#clearBundle');
    await page.click('#confirmBundleAction');
    assert.equal(await page.locator('#bundleCount').textContent(),'0');
    assert.equal((await page.locator('#exportBookmarksFile').textContent()).trim(),'Export bookmarks to file…');
    assert.equal(await page.evaluate(()=>JSON.stringify(bookmarkCollections.bookmarks)),bookmarksBeforeImport,'Clear bundle must not touch primary Bookmarks');

    // Undo clear restores bundle.
    await page.click('#sidebarUndoBtn');
    assert.equal(await page.locator('#bundleCount').textContent(),'5');
    assert.equal((await page.locator('#exportBookmarksFile').textContent()).trim(),'Export bundle to file…');

    // Clear bundle again so we can test Export bookmarks to file… and full restore workflow!
    await page.click('#clearBundle');
    await page.click('#confirmBundleAction');
    assert.equal((await page.locator('#exportBookmarksFile').textContent()).trim(),'Export bookmarks to file…');

    const [primaryDownload]=await Promise.all([
      page.waitForEvent('download'),
      page.click('#exportBookmarksFile')
    ]);
    assert.match(primaryDownload.suggestedFilename(),/\.f3x$/);
    const primaryBackupText=await readDownloadText(primaryDownload);
    const primaryBackupJson=JSON.parse(primaryBackupText);
    assert.equal(primaryBackupJson.format,'f3x-bookmarks');
    assert.equal(primaryBackupJson.version,1);
    assert.equal(primaryBackupJson.bookmarks.length,5);

    // Bulk delete all primary bookmarks, verify exporting 0 bookmarks works, then restore via Replace bundle from file… + Select all + Move to bookmarks!
    await page.click('#tabBookmarks');
    await page.click('#sidebarSelectAll');
    await page.click('#sidebarDeleteBookmark');
    await page.click('#confirmDeleteBookmark');
    assert.equal(await page.locator('#bookmarksCount').textContent(),'0');

    const [emptyDownload]=await Promise.all([
      page.waitForEvent('download'),
      page.click('#exportBookmarksFile')
    ]);
    assert.match(emptyDownload.suggestedFilename(),/\.f3x$/);
    const emptyJson=JSON.parse(await readDownloadText(emptyDownload));
    assert.deepEqual(emptyJson.bookmarks,[]);
    assert.equal(emptyJson.format,'f3x-bookmarks');
    assert.equal(emptyJson.version,1);

    const backupPath=path.join(tmpDir,'backup.f3x');
    fs.writeFileSync(backupPath,primaryBackupText,'utf8');
    await chooseBundleFile(page,'#replaceBundleFile',backupPath);
    await page.waitForFunction(()=>Object.keys(bookmarkCollections.bundle).length===5);
    // Bundle was empty, so no destructive confirmation required.
    assert.equal(await page.locator('#confirmBundleDialog').evaluate(d=>d.open),false);
    assert.equal(await page.locator('#bundleCount').textContent(),'5');
    await page.click('#sidebarSelectAll');
    await page.click('#sidebarMoveToBookmarks');
    assert.equal(await page.locator('#bundleCount').textContent(),'0');
    assert.equal(await page.locator('#bookmarksCount').textContent(),'5');
    assert.deepEqual(
      await page.evaluate(()=>JSON.parse(JSON.stringify(bookmarkCollections.bookmarks))),
      JSON.parse(bookmarksBeforeImport),
      'Restore workflow recovers exact bookmarks'
    );

    // 13. Side-by-side Bookmark Manager dialog on desktop.
    await page.click('#openBookmarkManager');
    assert.equal(await page.locator('#bookmarkManagerDialog').evaluate(d=>d.open),true);
    const paneRects=await page.evaluate(()=>({
      bm:$('mgrBookmarksPane').getBoundingClientRect().toJSON(),
      bu:$('mgrBundlePane').getBoundingClientRect().toJSON()
    }));
    assert(paneRects.bu.left>=paneRects.bm.right,'Desktop manager should render Bookmarks and Bookmark bundle side by side');
    await page.click('#mgrSelectAllBookmarks');
    await page.click('#mgrCopyToBundle');
    assert.equal(await page.locator('#mgrBundleCount').textContent(),'5');
    await page.click('#closeBookmarkManager');
    assert.equal(await page.locator('#bundleCount').textContent(),'5');

    // 14. Legacy v1 localStorage bookmark compatibility & round-trip through .f3x.
    const legacyV1={
      alphabet:'0, 1',degree:'7',upTo:true,zRe:'0.25',zIm:'-0.35',
      transform:'0',renderStyle:'points',colorMode:'2',pointColor:'#ff00aa',
      pointSize:'2',opacity:'0.5',layout:'combined',outReal:'up',outImag:'right',
      cam:{re:0.1,im:-0.2,zoom:180}
    };
    await page.evaluate(v1=>{
      localStorage.clear();
      localStorage.setItem('pveBookmarks',JSON.stringify({LegacyView:v1}));
    },legacyV1);
    await page.reload();
    await page.waitForTimeout(200);
    assert.deepEqual(await page.evaluate(()=>Object.keys(bookmarkCollections.bookmarks)),['LegacyView']);
    await page.locator('#sidebarBookmarkList .bm-load',{hasText:'LegacyView'}).click();
    assert.deepEqual(
      await page.evaluate(()=>({alphabet:$('alphabet').value,degree:$('degree').value,zRe:$('zRe').value,zIm:$('zIm').value,zoom:cams.out.zoom})),
      {alphabet:'0, 1',degree:'7',zRe:'0.25',zIm:'-0.35',zoom:180}
    );
    // Export v1 bookmark to .f3x and re-import into bundle.
    const [v1Download]=await Promise.all([page.waitForEvent('download'),page.click('#exportBookmarksFile')]);
    const v1Text=await readDownloadText(v1Download);
    const v1Path=path.join(tmpDir,'legacy-v1.f3x');
    fs.writeFileSync(v1Path,v1Text,'utf8');
    await chooseBundleFile(page,'#replaceBundleFile',v1Path);
    await page.waitForFunction(()=>Object.keys(bookmarkCollections.bundle).length===1);
    assert.deepEqual(await page.evaluate(()=>Object.keys(bookmarkCollections.bundle)),['LegacyView']);

    // 15. Legacy URL-hash (#pve=...) migration: no data loss, no silent overwrite, cleans pve= hash, no zombie resurrection.
    const hashStateSame=JSON.parse(JSON.stringify(legacyV1));
    const hashStateDiff={...legacyV1,zRe:'0.91'};
    const hashStateNew={...legacyV1,zRe:'-0.42'};
    // Case A: localStorage already has LegacyView (zRe=0.25) and SameView (zRe=0.25); URL has LegacyView (diff), SameView (same), UrlOnly (new) + unrelated hash param.
    await page.evaluate(({v1})=>{
      localStorage.clear();
      localStorage.setItem('pveBookmarksV2',JSON.stringify({LegacyView:v1,SameView:v1}));
    },{v1:legacyV1});
    const hashParam=encodePveHash({LegacyView:hashStateDiff,SameView:hashStateSame,UrlOnly:hashStateNew});
    await page.goto('about:blank');
    await page.goto(`${indexUrl}#other=1&${hashParam}`);
    await page.waitForTimeout(200);
    assert.deepEqual(
      await page.evaluate(()=>Object.keys(bookmarkCollections.bookmarks).sort()),
      ['LegacyView','LegacyView (2)','SameView','UrlOnly']
    );
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks['LegacyView'].zRe),'0.25','Existing localStorage bookmark must not be overwritten');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks['LegacyView (2)'].zRe),'0.91','Conflicting URL bookmark must be preserved with (2) suffix');
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks['UrlOnly'].zRe),'-0.42');
    assert.equal(await page.evaluate(()=>location.hash),'#other=1','pve= should be cleaned after migration while preserving other hash params');

    // Live hashchange in an already-open tab also migrates without overwriting.
    const liveHashParam=encodePveHash({LiveHashOnly:{...legacyV1,zRe:'0.61'}});
    await page.evaluate(h=>{location.hash=h},liveHashParam);
    await page.waitForFunction(()=>Object.hasOwn(bookmarkCollections.bookmarks,'LiveHashOnly'));
    assert.equal(await page.evaluate(()=>bookmarkCollections.bookmarks['LiveHashOnly'].zRe),'0.61');
    assert.equal(await page.evaluate(()=>location.hash),'');

    // Deleting a migrated URL bookmark and reloading must not resurrect it.
    await page.locator('#sidebarBookmarkList .bm-item',{hasText:'UrlOnly'}).locator('.bm-check').click();
    await page.click('#sidebarDeleteBookmark');
    await page.click('#confirmDeleteBookmark');
    await page.reload();
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(()=>Object.hasOwn(bookmarkCollections.bookmarks,'UrlOnly')),false);

    // Case B: When localStorage.setItem fails, URL bookmarks still load in memory AND #pve= is preserved (not stripped).
    const failContext=await browser.newContext();
    const storageFailPage=await failContext.newPage();
    storageFailPage.on('pageerror',e=>errors.push(e.message));
    await storageFailPage.addInitScript(()=>{
      const proto=Object.getPrototypeOf(localStorage);
      proto.setItem=function(){throw new Error('QuotaExceededError')};
    });
    const hashOnlyParam=encodePveHash({UrlSafe:hashStateNew});
    await storageFailPage.goto(`${indexUrl}#${hashOnlyParam}`);
    await storageFailPage.waitForTimeout(200);
    assert.deepEqual(await storageFailPage.evaluate(()=>Object.keys(bookmarkCollections.bookmarks)),['UrlSafe']);
    assert.match(await storageFailPage.evaluate(()=>location.hash),/^#pve=/,'Hash must remain intact when browser storage is unavailable');
    await failContext.close();

    // 16. Mobile viewport responsiveness (390x844): stacked layout, zero horizontal overflow, tabs & manager usable.
    await page.setViewportSize({width:390,height:844});
    await page.waitForTimeout(200);
    const mobileMetrics=await page.evaluate(()=>{
      const mainRect=$('main').getBoundingClientRect();
      const sideRect=$('sidebar').getBoundingClientRect();
      return {
        overflow:document.documentElement.scrollWidth>window.innerWidth,
        sidebarOverflow:$('sidebar').scrollWidth>$('sidebar').clientWidth+1,
        stacked:sideRect.top>=mainRect.bottom-1
      };
    });
    assert.equal(mobileMetrics.overflow,false,'Mobile document must not horizontally overflow');
    assert.equal(mobileMetrics.sidebarOverflow,false,'Mobile sidebar must not horizontally overflow');
    assert.equal(mobileMetrics.stacked,true,'Mobile layout should stack canvas above controls');

    // Open manager on mobile -> single-column tabs visible, no horizontal overflow.
    await page.click('#openBookmarkManager');
    await page.waitForTimeout(100);
    const mobileMgr=await page.evaluate(()=>{
      const dlg=$('bookmarkManagerDialog');
      return {
        open:dlg.open,
        tabsVisible:getComputedStyle($('mgrTabBookmarks').parentElement).display!=='none',
        dialogOverflow:dlg.scrollWidth>dlg.clientWidth+1
      };
    });
    assert.equal(mobileMgr.open,true);
    assert.equal(mobileMgr.tabsVisible,true);
    assert.equal(mobileMgr.dialogOverflow,false);
    await page.click('#mgrTabBundle');
    assert.equal(await page.evaluate(()=>$('mgrBookmarksPane').classList.contains('mobile-hidden')),true);
    assert.equal(await page.evaluate(()=>$('mgrBundlePane').classList.contains('mobile-hidden')),false);
    await page.click('#closeBookmarkManager');

    assert.deepEqual(errors,[],'Expected zero uncaught page errors');
    console.log(JSON.stringify({
      ok:true,
      checked:[
        'terminology-and-dynamic-export-label',
        'save-load-rename-overwrite-delete-both-collections',
        'persistence-across-reload',
        'multi-select-select-all-independent-snapshots',
        'dedup-identical-and-numerical-suffixes',
        'f3x-export-append-replace-validation-undo',
        'clear-bundle-confirm-and-undo',
        'restore-via-import-and-move',
        'desktop-side-by-side-manager',
        'legacy-v1-compat-and-url-hash-migration',
        'mobile-viewport-layout'
      ]
    },null,2));
  }finally{
    await browser.close();
    fs.rmSync(tmpDir,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exit(1)});
