/* Olde Highlander Explorer: interior-registry.js. Loaded before the interior model files and house-interior.js; classic script.
   Which walkable house interiors exist, and which lot shows which one.

   An interior MODEL PACKAGE is everything house-interior.js needs to build and walk one house plan. The renderer
   holds no coordinates of its own: every plan-specific number lives in a package. Register one with
   InteriorRegistry.register({...}); the shape (all coordinates are plan feet, x east, y south, origin as the plan data):

     id           'Birchwood'                          the builder's model name; also the key in OH_INTERIORS
     lots         [251]                                lots that show this plan (a plan serves every lot that uses it)
     plan         OH_INTERIORS.Birchwood               first floor, generated from the sheets (outline, walls, doors, rooms,
                                                       ceilZones, cathedral, stairs, extT/extHigh/extLow/upperBreak,
                                                       floorZ/ceiling/secondFloorZ/garageFloor, provenance)
     levels       OH_INTERIOR_LEVELS.Birchwood         optional: .upper (second floor) and .basement
     design       InteriorDesign                       optional: finishes, cabinetry, fixtures, lights, furniture, movers
     site         placement on the site model:
                    origin()   -> [x, y]  world position of plan (0,0)
                    datumKey() -> string  changes when the footprint moves (invalidates the cached floor datum)
                    datumRing()-> [[x,y]..] world points whose highest terrain sets the first-floor datum
                    center     [x, y]     plan point the "near the house" test measures from
                    name       'Lot 251 interior'     badge text outside any room
     basementDesign BasementDesign                    optional: a designed basement over the plan's shell (js/basement-design.js)
     sheets       {main, upper, basement}              sheet numbers the badge cites
     areas        [[x0,y0,x1,y1,'Name'],..]            named parts of first-floor records that the plan traces as one room
     openRecord   '^Open living'                       regexp source: a record that areas[] splits even though it has one name
     basementStairZone [x0,y0,x1,y1]                   first-floor patch where the stair drops below the lawn
     corrections  edits to the traced data that the builder set settles (kept out of the generated files):
                    walls  {set:[{match:[x0,y0,x1,y1], to:[x0,y0,x1,y1]?, h:number?}], remove:[match..], add:[[x0,y0,x1,y1,h]..]}
                    doors  {patch:[{id, when?:'levels', set:{..}}], add:[{when?:'levels', door:{..}}]}
                    ceilings {cathedralExclude:[x0,y0,x1,y1], cathedralRun:n,
                              slopes:[{kind:'rampY', box, flatZ, lineY, run} | {kind:'gableX', box, run}]}
                    upper  {vaultGables:[{y0, y1:number|null (null = the vault box's north edge), inner, outer}]}
                    basement {stairEnclosure:[x0,y0,x1,y1]}   slab inside the stair enclosure that the room list leaves out
     spots        {name:[x, y, level, lookX, lookY, pitch?]}   level is 'main' | 'upper' | 'basement' | 'garage'
                                                       (named camera spots for check mode and tests)

   Door ids follow one convention the renderer relies on: ids starting 'overhead', and 'garage-service', stand on the
   garage slab; 'garage-house' is the step between garage and house; 'front' gets the entry-door finish.
   `register` checks the required parts and reports what is missing instead of failing later inside the renderer. */
'use strict';
const InteriorRegistry=(()=>{
  const models=new Map(),byLot=new Map();
  const need=(model,path)=>path.split('.').reduce((o,k)=>o==null?o:o[k],model)!=null;
  const REQUIRED=['id','plan','plan.outline','plan.walls','plan.doors','plan.rooms','site.origin','site.datumKey','site.datumRing','site.center'];
  function register(model){
    const missing=REQUIRED.filter(p=>!need(model||{},p));
    if(missing.length){console.warn('InteriorRegistry: model "'+(model&&model.id)+'" is missing '+missing.join(', ')+'; not registered');return null;}
    models.set(model.id,model);
    for(const lot of model.lots||[])byLot.set(lot,model.id);
    return model;
  }
  return {
    register,
    model:id=>models.get(id)||null,
    forLot:lot=>models.get(byLot.get(lot))||null,
    ids:()=>[...models.keys()],
    lots:()=>[...byLot.keys()]
  };
})();
