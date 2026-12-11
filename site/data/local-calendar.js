/* Olde Highlander Explorer: data/local-calendar.js. Loaded in order by index.html; classic script sharing global scope.
   Time of year and Oconomowoc happenings the neighbors (js/neighbors.js) can chat about.
     months   by month number: what the season is like in Lake Country, and events that come back every year,
              worded loosely ("usually") so they stay true from year to year
     dated    one-off items with dates; each is mentioned only from `lead` days before `from` until a few days after
              `to`, so old news drops out by itself. Add new ones when updating; remove the past ones.
   Sources (checked 2026-12-09): visitoconomowoc.com (calendar and featured events), oconomowoc-wi.gov news flash,
   oconomowoc.org (Carriages with the Clauses), onmilwaukee.com holidays in Oconomowoc 2026, fox6now.com Holiday Train
   schedule, lakecountryfamilyfun.com. 2027 items (checked 2026-12-11): oconomowoc.org Chili Fest page, the Oconomowoc
   Arts Center 2026-2027 season brochure (oasd.k12.wi.us). Recurring dates vary by year: keep the wording vague, and check before adding dates. */
'use strict';
const localCalendar={
  updated:'2026-12-11',
  months:{
    1:{season:'Deep winter: bitter cold snaps, snowbanks along the driveways, ice on the lakes and ice-fishing shanties out on them.',
      events:['Oconomowoc Chili Fest downtown, usually late January or the start of February',
        'An indoor farmers market at the DockHounds’ ballpark on some winter Sundays']},
    2:{season:'Still winter: gray days, sledding, everyone a little stir-crazy and counting the days to spring.',
      events:['Valentine’s Day','Polar plunges for charity around Lake Country in winter']},
    3:{season:'The thaw: muddy trails, dirty snow piles shrinking, the first warm day when everyone wears shorts at 45°F.',
      events:['Friday fish fries are extra busy during Lent','St. Patrick’s Day']},
    4:{season:'Early spring: robins back, sandhill cranes returning to the wetlands, lawns greening up, rain.',
      events:['Brewers opening day','Easter (some years)']},
    5:{season:'Late spring: lilacs, first mowing, windows open, school winding down.',
      events:['The downtown Oconomowoc Summer Farmers Market starts its Saturday mornings (runs into October)',
        'Memorial Day parade','Neighborhood pools usually open around Memorial Day weekend']},
    6:{season:'Early summer: long light evenings until after 8:30, fireflies, school’s out, kids everywhere on bikes.',
      events:['Twilight Concerts and Moonlit Movies at Fowler Park through the summer','Kids Fest','Farmers market on Saturdays']},
    7:{season:'High summer: hot, humid, thunderstorms, sweet corn stands, boats on the lakes.',
      events:['Independence Day parade and fireworks in Oconomowoc','Light Up Lac La Belle boat parade and fireworks (summer)',
        'Twilight Concerts at Fowler Park','Farmers market on Saturdays']},
    8:{season:'Late summer: back-to-school sales, cicadas, the last pool days.',
      events:['Oconomowoc Festival of the Arts at Fowler Park, the third weekend of August (more than 30 years running)',
        'Wisconsin State Fair in West Allis, early August','Pools close around Labor Day']},
    9:{season:'Early fall: back to school, crisp mornings, apple orchards, Packers season under way.',
      events:['Oconomowoc Fall Festival downtown, usually in September','Farmers market still on Saturdays']},
    10:{season:'Peak fall color around the lakes, pumpkins on every porch, first frost.',
      events:['Homecoming parade','Halloween parade and Witches Night Out downtown','Last farmers market of the season']},
    11:{season:'Late fall: bare trees, first snow, deer hunting season (the gun deer opener is the Saturday before Thanksgiving), Thanksgiving.',
      events:['Veterans Day parade','The German Christmas Market downtown opens around the end of November']},
    12:{season:'Early winter: Christmas lights on the houses, first real snow and shoveling, winter street-parking rules in effect, Packers games on Sundays, short days (dark by 4:30).',
      events:['Christmas parade and tree lighting downtown in early December','German Christmas Market downtown',
        'The CPKC Holiday Train comes through town in December','Christmas and New Year’s']}
  },
  dated:[
    {from:'2026-12-05',to:'2026-12-05',text:'The Christmas parade and tree lighting downtown happened Saturday, December 5; Christmas on the Isthmus along North Lake Road the same evening, for the Lake Area Free Clinic'},
    {from:'2026-12-09',to:'2026-12-09',lead:7,text:'The CPKC Holiday Train stops on Wednesday, December 9 at about 6:45 PM at the Silver Lake Street rail crossing, with festivities starting about an hour earlier'},
    {from:'2026-12-10',to:'2026-12-13',lead:7,text:'Carriages with the Clauses: horse-drawn carriage rides downtown with Santa and Mrs. Claus, December 10 to 13, by reservation (word is they sold out)'},
    {from:'2026-12-12',to:'2026-12-12',lead:7,text:'The Friends of the Oconomowoc Public Library Cookie Walk, Saturday morning December 12, cookies sold by the pound'},
    {from:'2026-12-13',to:'2026-12-13',lead:7,text:'Wisconsin Philharmonic holiday concert with the Oconomowoc High School, Catholic Memorial and Brookfield Academy choirs, Sunday December 13 at 3 PM'},
    {from:'2026-12-18',to:'2026-12-18',lead:10,text:'Christmas with Lorie Line at the Oconomowoc Arts Center, Friday December 18 at 7 PM'},
    {from:'2026-12-31',to:'2026-12-31',lead:10,text:'Noon Year’s Eve for families on December 31'},
    {from:'2027-01-08',to:'2027-01-08',lead:10,text:'Dinosaur Dimensions, a family show with life-size animatronic dinosaurs, at the Oconomowoc Arts Center, Friday January 8 at 7 PM'},
    {from:'2027-01-09',to:'2027-01-09',lead:10,text:'Duran Decade, the Milwaukee Duran Duran tribute band, at the Oconomowoc Arts Center, Saturday January 9 at 7 PM'},
    {from:'2027-01-28',to:'2027-01-30',lead:7,text:'The Oconomowoc High School student-directed play at the Arts Center, January 28 to 30'},
    {from:'2027-01-30',to:'2027-01-30',lead:14,text:'Chili Fest downtown, Saturday January 30 from 11 AM to 3 PM'},
    {from:'2027-03-05',to:'2027-03-05',lead:10,text:'Six Appeal, the all-voices a cappella group, at the Oconomowoc Arts Center, Friday March 5 at 7 PM'},
    {from:'2027-03-14',to:'2027-03-14',lead:10,text:'Uptown, a Motown and soul show, at the Oconomowoc Arts Center, Sunday March 14 at 2 PM'},
    {from:'2027-04-15',to:'2027-04-17',lead:7,text:'The OHS Players’ spring show at the Oconomowoc Arts Center, April 15 to 17'},
    {from:'2027-04-25',to:'2027-04-25',lead:10,text:'The Wisconsin Philharmonic’s season finale at the Oconomowoc Arts Center, Sunday April 25 at 3 PM'},
    {from:'2027-05-15',to:'2027-05-15',lead:10,text:'John McGivern’s A Man For All Seasons, stories about growing up in Wisconsin, at the Oconomowoc Arts Center, Saturday May 15 at 7 PM'}
  ]
};
/* What the neighbors know on a given day: the season, this month's and next month's usual events, and dated items
   coming up within their lead (default 14 days) or just past (up to 3 days). Pure, so it can be tested. */
function localHappenings(date=new Date()){
  const day=86400000,today=Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
  const at=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d);};
  const month=date.getMonth()+1,next=month%12+1,names=['January','February','March','April','May','June','July','August',
    'September','October','November','December'];
  const dated=localCalendar.dated.filter(e=>today>=at(e.from)-(e.lead??14)*day&&today<=at(e.to)+3*day).map(e=>{
    const when=today>at(e.to)?'just happened':today>=at(e.from)?'happening now':'coming up';
    return {when,text:e.text};
  });
  return {date:names[month-1]+' '+date.getDate(),season:localCalendar.months[month].season,
    usual:localCalendar.months[month].events,nextMonth:names[next-1],usualNext:localCalendar.months[next].events,dated};
}
