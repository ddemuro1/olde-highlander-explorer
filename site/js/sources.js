/* Accuracy and sources: legend, per-feature badges, About this map, report a correction.
   Content mirrors the README's "Plan sources" sections. Sends no data anywhere. */
const SRC_KINDS={
  traced:['Traced','▣','Placed from a City plan or exhibit; allow a few feet of error.'],
  mapped:['Mapped','◍','Taken from public map data (OpenStreetMap, public terrain).'],
  est:['Estimated','≈','A reasoned guess where no sheet gives the value.'],
  illus:['Illustrative','✎','Drawn for looks or play; not a record of anything real.']
};
const SRC_CONTACT='ddemuro1@gmail.com';
const SRC_FEATURES=[
  ['Reserve condos, Wallace Loop, Stirling Drive past the condos, three ponds southwest of Scotsland Lane, trail past Lot 175','traced','May 2026 grading plans'],
  ['Trail behind Lot 251','traced','Detailed grading plan'],
  ['Yard heights at building pads','traced','Finished grades printed on the sheets'],
  ['Pads for Lots 215–224 and ground between pads','est',''],
  ['Pond paths (solid)','mapped','Visible aerial pavement'],
  ['Muted trail connections','est','Concept connections'],
  ['Lot dimensions','traced','Derived from proposed plans'],
  ['House placement, vegetation, amenities','est',''],
  ['House models, plan assignments, colors, rear patios','illus',''],
  ['Adventure Hill: fence, trek, playground, slide lanes, containers, shade tables','traced','City exhibit EHA1.1, Plan Commission packet p. 97 (June 25, 2026, preliminary), about 8 ft'],
  ['Adventure Hill: heights and deck levels','est','Pole heights from lighting sheet, p. 106'],
  ['Adventure Hill: colors, ropes, nets, play equipment, furnishings','illus','Trek, climbing and bounce areas are scenery only; the proposed zip line is not drawn on any sheet'],
  ['The Social rooftop: deck, rails, stage, rooms, canopy, stair tower','traced','Sheet A1.4, Architectural Commission packet p. 39 (4/15/26, preliminary), traced by eye'],
  ['The Social rooftop: heights','est',''],
  ['The Social rooftop: turf, stripes, furnishings, games','illus','Sheet note 31 specifies a membrane roof with no turf'],
  ['Slide ride: where the lanes run','traced','Exhibit EHA1.1, p. 97'],
  ['Slide ride: troughs, obstacles, tokens, carpet','illus','Game additions'],
  ['Mini golf: lane outlines, stream, walkways','traced','Exhibit EHA1.1, p. 97, about 8 ft; the exhibit is marked for reference only'],
  ['Mini golf: which nine holes, order, heights, pars, rocks, water','illus',''],
  ['Ground paving, sidewalks, drives, crosswalks (locations)','traced','From the plan'],
  ['Ground textures, mowing stripes, cracks, paint wear, center lines','illus',''],
  ['Surroundings to 4.5 miles: streets, water, woods, fields, buildings, terrain','mapped','OpenStreetMap (© contributors, ODbL) and AWS/USGS terrain; fit within about 18 ft'],
  ['Surroundings: building heights and roofs, trees, crops','illus',''],
  ['Lot 251 interior (Birchwood): walls, rooms, doors and windows on all three floors','traced','Walls and rooms traced from the 8/12/2026 builder set (A-101, A-102, A-100); exterior, stairs, second-floor height and windows updated from the 11/19/2026 construction set; basement walls, columns, windows and light positions from A-1.00 and E-1.00 of the 12/1/2026 set'],
  ['Lot 251 interior: finishes, cabinet runs, vanities, closets, light fixtures','traced','Your 11/5/26 selections and combo report, 12/3/26 cabinet drawings, Tailored Closet drawings and the lighting brochure; fitted to the traced walls'],
  ['Lot 251 interior: recessed lights, basement joists, branch ducts and pipes','est','Recessed cans placed as builder standard; basement joist spacing and the small ducts and pipes are typical, not drawn'],
  ['Lot 251 basement, "Lightly finished": zones, flooring, furniture, low rail, curtain, storage shelves, workout corner, lamps','illus','A proposed design, not builder scope'],
  ['Lot 251 basement, "Fully finished": bar, TV lounge, ping pong, kids\' room, back bar, storage room, exercise room, gear closet, ceilings, lights, furniture','illus','A concept on the owner\'s idea, not builder scope and not for construction; the bath and the under-stair fort are those of "Alternate finish"'],
  ['Lot 251 basement, "Alternate finish": partitions, doors, ceilings, bath, snack bar, lights, furniture','illus','An earlier concept, not builder scope and not for construction; room positions from the owner\'s sketch over A-1.00, bath fixtures at the plan\'s rough-in'],
  ['Lot 251 basement: clear height under the dropped ducts','est','About 8 ft: the 9 ft wall on D-1.50 leaves 8\'-10½" to the joists, less an assumed 8 to 10 in trunk; the plans leave the duct height to be checked on site'],
  ['Lot 251 interior: furniture, rugs, art and plants','illus','A proposed furnishing plan, not builder scope'],
  ['Traffic and walker volumes and speeds','est','Not counts'],
  ['Stop-sign locations','illus','']
];
function srcBadge(kind,label){
  const k=SRC_KINDS[kind];if(!k)return'';
  return '<span class="src-badge src-'+kind+'" title="'+k[2]+'"><span aria-hidden="true">'+k[1]+'</span> '+(label||k[0])+'</span>';
}
function srcVersion(){
  const m=(document.querySelector('script[src*="sources.js"]')||{}).src||'';
  const v=/[?&]v=([0-9a-f]+)/.exec(m);return v?v[1]:'?';
}
function srcCorrectionNote(){
  return 'Olde Highlander Explorer correction (version '+srcVersion()+')\n\nWhat is wrong or missing:\n\nWhere in the app (view, place or lot):\n\nSource I am relying on (document name and page, if any):\n\n(Please do not include private documents or personal details.)';
}
function showSources(){
  const legend=Object.keys(SRC_KINDS).map(k=>'<li>'+srcBadge(k)+' '+SRC_KINDS[k][2]+'</li>').join('');
  const rows=SRC_FEATURES.map(([f,k,s])=>'<li><span class="src-what">'+f+'</span>'+srcBadge(k)+(s?'<small>'+s+'</small>':'')+'</li>').join('');
  const note=srcCorrectionNote();
  const mail='mailto:'+SRC_CONTACT+'?subject='+encodeURIComponent('Olde Highlander Explorer correction')+'&body='+encodeURIComponent(note);
  modal('<div class="src-panel"><h2>About this map</h2>'+
    '<p><strong>Unofficial.</strong> This is a neighborhood project, not affiliated with the developer, builders or City. It is not a survey and not for construction, permits or property decisions. Homes, grades and layouts are approximate; many City documents are preliminary and may change.</p>'+
    '<h3>Legend</h3><ul class="src-legend">'+legend+'</ul>'+
    '<h3>What is what</h3><ul class="src-list">'+rows+'</ul>'+
    '<h3>Report a correction</h3><p>Tell us what looks wrong. The note below holds no personal data from this app; add only what you choose to.</p>'+
    '<textarea id="srcNote" rows="7" readonly aria-label="Correction note">'+note.replace(/</g,'&lt;')+'</textarea>'+
    '<div class="row"><a class="src-mail" id="srcMail" href="'+mail+'">Email a correction</a><button id="srcCopy">Copy note</button></div><p id="srcMsg" class="note" role="status"></p></div>');
  $('srcCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(note);$('srcMsg').textContent='Copied.'}
    catch{$('srcNote').select();$('srcMsg').textContent='Select and copy the note above.'}
  };
}
(function(){
  /* Entry points added without editing other scripts' markup. */
  const head=document.querySelector('.headtools');
  if(head&&!$('aboutMap')){const b=document.createElement('button');b.id='aboutMap';b.textContent='About';b.title='About this map and its sources';b.onclick=showSources;head.appendChild(b)}
  const note=document.querySelector('.welcome-note');
  if(note&&!$('welcomeAbout')){const b=document.createElement('button');b.id='welcomeAbout';b.className='src-link';b.textContent='About this map & sources';b.onclick=showSources;note.appendChild(document.createTextNode(' '));note.appendChild(b)}
  /* Add the menu button and activity badges whenever those dialogs open. */
  const modalEl=$('modal');
  if(!modalEl)return;
  new MutationObserver(()=>{
    const tools=modalEl.querySelector('.game-tools');
    if(tools&&modalEl.querySelector('#gamePlanner')&&!$('gameAbout')){const b=document.createElement('button');b.id='gameAbout';b.textContent='About & sources';b.onclick=showSources;tools.appendChild(b)}
    modalEl.querySelectorAll('[data-activity]').forEach(el=>{
      if(el.querySelector('.src-badges'))return;
      const kind=el.dataset.activity;
      const badges=kind==='rally'?'':kind==='putting'?srcBadge('traced','Traced lanes')+srcBadge('illus','Illustrative holes'):kind==='slide'?srcBadge('traced','Traced lanes')+srcBadge('illus','Illustrative ride'):'';
      if(badges)el.insertAdjacentHTML('beforeend','<span class="src-badges">'+badges+'</span>');
    });
  }).observe(modalEl,{childList:true,subtree:true});
})();
