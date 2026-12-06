/* Olde Highlander Explorer: minigolf.js. Loaded in order by index.html; classic script sharing global scope.
   Nine holes of 3D mini golf on the course planned east of The Social's slide park. */
'use strict';
const MiniGolf=(()=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  // Traced from sheet EHA1.1, the City packet's preliminary hillside activities exhibit
  // (June 25, 2026, packet p. 97), registered to site feet to within about 8 ft. The sheet
  // draws the lanes, stream and walks east of the slide park; which nine are played, their
  // order, names, pars, heights, rocks and moving parts are illustrative.
  const holes=[
    {name:'Ticket Window',par:2,outline:[[1095.8,1381.3],[1116.8,1384.7],[1118,1383.2],[1119.2,1382.5],[1121.2,1382.5],[1123.6,1383.3],[1125.3,1384.7],[1126.3,1387.1],[1125.4,1390.2],[1123.4,1391.6],[1121.1,1392],[1118.5,1391.4],[1116.7,1389.7],[1115.9,1388.5],[1094.9,1385.3]],tee:[1097.5,1383.5],cup:[1123.3,1387.8],path:[[1097.5,1383.5],[1116,1386.5],[1123.3,1387.8]],scenery:[[1101.2,1380.7,1.2],[1114.2,1390.1,1.3]],blurb:'Straight out from the ticket window to the round green.'},
    {name:'The Horseshoe',par:3,outline:[[1094.7,1435.5],[1113.8,1432.7],[1115.5,1431.9],[1117.5,1431.9],[1119.5,1432.7],[1120.9,1434.5],[1121.2,1436.5],[1120.4,1439],[1118.8,1440.6],[1116.4,1441.6],[1114,1441.7],[1094.8,1440]],tee:[1097,1438.3],cup:[1109.6,1434.8],path:[[1097,1438.3],[1114.3,1439.4],[1118.5,1436.7],[1115.7,1434.5],[1109.6,1434.8]],ridge:[[1103,1436.6],[1115.1,1437]],scenery:[[1117.9,1431.1,0.9],[1121.7,1435.3,0.9],[1119.2,1442.1,0.9],[1115.6,1442.9,0.8]],blurb:'Run the low side, swing round the far end and come back to the cup.'},
    {name:'Rock Elbow',par:3,outline:[[1092.1,1512.8],[1096.4,1512.1],[1098.8,1523.6],[1099.5,1527.6],[1100.7,1529.2],[1102.7,1529.8],[1109.6,1528.7],[1111.5,1529.8],[1111.9,1537.1],[1110.6,1539.4],[1097.6,1541.2],[1096.6,1540.2],[1094.7,1531.7]],tee:[1094.2,1514.5],cup:[1105.2,1534.6],path:[[1094.2,1514.5],[1097.7,1530.9],[1099.4,1535.3],[1105.2,1534.6]],rocks:[[1099.3,1524.4,0.7],[1096.9,1536.9,0.9]],scenery:[[1100.1,1526.4,0.9],[1096,1541.4,1]],blurb:'Down the narrow leg, past the stones, and turn into the square.'},
    {name:'Pond Pipe',par:3,outline:[[1099.9,1598.6],[1103.8,1598.5],[1104.1,1622.6],[1102.5,1624.1],[1090.8,1624.2],[1088.3,1623.8],[1086.3,1622.3],[1085.2,1620.1],[1085,1618.1],[1085.6,1615.9],[1087,1614.2],[1089,1613.1],[1091.2,1612.9],[1093.9,1613.5],[1097.5,1611.8],[1100.1,1611.8]],tee:[1101.9,1600.4],cup:[1090.5,1618.5],path:[[1101.9,1600.4],[1102.3,1619.8],[1098.5,1622.5],[1094,1622],[1090.5,1618.5]],water:{pools:[[[1093.8,1610.4],[1095.7,1610],[1098.3,1611.1],[1100.1,1611.3],[1100.6,1613],[1100.5,1616.2],[1099.9,1620.7],[1097.6,1620.9],[1095.2,1619.9],[1095.8,1617.9],[1095.1,1615.5],[1093.1,1614.1]]]},tunnel:{from:[1102,1612.6],to:[1093.5,1616.9],heading:2.356},scenery:[[1094,1625.5,1.2]],blurb:'Round the pond, or drop into the first cup and let the pipe carry you over.'},
    {name:'South End',par:2,outline:[[1084.4,1646],[1102.8,1644.6],[1102.8,1642.5],[1104.6,1640.5],[1114.5,1639.7],[1116.6,1641.5],[1117.1,1648.8],[1115.7,1650.6],[1105.8,1651.4],[1103.3,1649.4],[1084.7,1649.8]],tee:[1086.7,1647.9],cup:[1110.2,1648.2],path:[[1086.7,1647.9],[1103.7,1646.7],[1110.2,1648.2]],rocks:[[1110.6,1645.1,0.6]],scenery:[[1103.5,1650,1.5]],blurb:'The long straight along the bottom of the course. Mind the stone by the cup.'},
    {name:'Pipe Dream',par:3,outline:[[1126.4,1647.4],[1130.3,1647.4],[1129.6,1634.8],[1129,1632.4],[1126.1,1630.4],[1124.9,1628.8],[1124.6,1626.8],[1124.6,1624],[1125.6,1622.1],[1127.6,1621.5],[1131.3,1621.4],[1132.5,1620.2],[1132.5,1611.3],[1131.1,1609.8],[1122.2,1610],[1121,1611.4],[1121.1,1618.3],[1119.1,1620.8],[1119.2,1628.5],[1119.8,1630.5],[1124.2,1634.5],[1125.8,1636.5]],tee:[1128.1,1645.2],cup:[1124.4,1613.2],path:[[1128.1,1645.2],[1127.4,1635.3],[1121.6,1628.5],[1121.5,1622.4],[1126.7,1615.6],[1124.4,1613.2]],tunnel:{from:[1128.4,1633],to:[1127.3,1619.9],heading:-1.849},blurb:'Take the S-bend, or find the ball tube and skip it.'},
    {name:'Waterfall',par:3,outline:[[1146.8,1537.6],[1150.6,1535.3],[1147.1,1529.1],[1147.1,1526.5],[1146.2,1523.8],[1144.8,1522.1],[1144.4,1519],[1142.1,1516.1],[1141.4,1514],[1143.4,1512.5],[1145.8,1511.5],[1148.2,1509],[1148.6,1506.6],[1147.7,1503.8],[1145.3,1501.8],[1142.4,1501.2],[1138.4,1501.9],[1133.9,1503.2],[1130.7,1505.7],[1129.3,1508.5],[1129.6,1512.6],[1131.7,1515.8],[1134.6,1517.3],[1136.2,1518.9]],tee:[1147.2,1534.6],cup:[1142.7,1507.1],path:[[1147.2,1534.6],[1139.5,1520.5],[1136.5,1512.5],[1142.7,1507.1]],rocks:[[1135.7,1514.1,0.55],[1145.6,1527.3,0.35]],falls:[[1142.3,1512.4],[1145.4,1511.9],[1147.9,1517.1],[1149.6,1522.8],[1152.5,1526.8],[1154.3,1534.9],[1152.7,1536.1],[1150.7,1528.4],[1147.6,1522.8],[1145.5,1519.6],[1144.3,1516.8],[1142.4,1514.8]],mounds:[[1142.7,1507.1,5.5,0.3]],scenery:[[1149.5,1511.4,1.2],[1151,1518.7,1],[1155.4,1527.6,1.1],[1153.5,1536.1,1.2],[1148.9,1531.1,0.8]],blurb:'Climb to the raised round green beside the falls.'},
    {name:'The Spinner',par:3,outline:[[1154.6,1434.5],[1154.7,1438.7],[1143.5,1437.6],[1139.8,1437],[1137,1435.6],[1135.2,1433.2],[1134.5,1430.3],[1134.7,1427.1],[1135.7,1423.4],[1138.4,1421.4],[1140.9,1419.1],[1142,1416],[1144,1414.4],[1146.4,1413.7],[1149.2,1414.3],[1151.1,1416.3],[1151.8,1419],[1151.2,1421.7],[1149.4,1423.9],[1146.5,1424.9],[1144.1,1424.5],[1143.2,1427.4],[1143.6,1432.2]],tee:[1152.5,1436.6],cup:[1146.1,1419.4],path:[[1152.5,1436.6],[1141.2,1434.5],[1137.9,1429.9],[1139.2,1424.6],[1146.1,1419.4]],gate:{at:[1140.3,1423.4],heading:-0.767,gap:2.6,period:2.6,shut:0.42},width:6.6,rocks:[[1141.9,1429.4,0.8]],scenery:[[1139.1,1417.5,1.3],[1142.5,1427.8,1]],blurb:'Time the spinning blades, then roll up onto the round green.'},
    {name:'Back to the Window',par:3,outline:[[1130.3,1368.3],[1128.7,1371.8],[1114.1,1365.6],[1112.4,1365.3],[1111.2,1365.9],[1109.6,1368.7],[1108.1,1371.6],[1106.1,1372.3],[1102,1371.3],[1098.9,1369.5],[1098.3,1368.1],[1099.4,1364],[1101.8,1359.9],[1105,1357.6],[1108.3,1357.4],[1111.1,1358.8]],tee:[1127.9,1369.4],cup:[1103.2,1368.4],path:[[1127.9,1369.4],[1111.2,1361.8],[1107.1,1361.9],[1103.2,1368.4]],rocks:[[1116.9,1366,0.65]],scenery:[[1106.6,1355.8,1.2],[1109.5,1358,0.7]],blurb:'Up the last leg and into the corner by the way out.'}
  ];
  // Neighbouring lanes on the same loop, drawn but not played.
  const others=[[[1121.5,1404.6],[1123.2,1407.8],[1111.5,1411.2],[1108.3,1414.9],[1107.6,1419],[1105.2,1423.9],[1102,1425.1],[1098.7,1423.6],[1097,1420],[1097.4,1415.9],[1099.4,1411.8],[1101.3,1409.4]],[[1122.6,1451.9],[1120.2,1451.1],[1114.5,1450.8],[1094.4,1462],[1093.2,1463.7],[1095.3,1468.9],[1097.4,1470.5],[1101,1469.6],[1119.5,1459.6],[1120.3,1456.4],[1123.3,1454.5]],[[1090,1492.9],[1095.6,1489.2],[1111.4,1484.1],[1115.8,1484.8],[1118.3,1489.2],[1119.2,1494.9],[1117.2,1497.8],[1112.8,1499],[1107.9,1495.9],[1103,1495.3],[1099.8,1496.6],[1091.3,1496.9]],[[1085.1,1566.2],[1087.4,1563.7],[1096,1566],[1112,1578.4],[1112.8,1580.4],[1108.4,1586.1],[1106,1585.3],[1089.6,1573.4],[1085.9,1568.2]],[[1120.6,1585.5],[1122.6,1582.4],[1127.5,1585.4],[1127.7,1581.8],[1130.2,1580.4],[1132.7,1580.1],[1134.2,1576.4],[1136.2,1573.5],[1139.8,1572.7],[1145.6,1576.2],[1148.4,1578.6],[1148.5,1583.9],[1145.3,1586],[1142.1,1585.6],[1142.1,1590.9],[1139.8,1594.2],[1136.9,1595.4],[1133.7,1596.3]],[[1122.7,1566.5],[1128.6,1551.5],[1126.9,1548.2],[1130,1540.1],[1133.6,1537.8],[1140.6,1540.3],[1141.4,1542.4],[1137.9,1551.3],[1133.9,1553],[1127.6,1568.1]],[[1139.8,1488.1],[1144.3,1488.4],[1145.3,1475.9],[1141.5,1469.4],[1141.6,1463],[1150.3,1462],[1151.8,1451.5],[1149.3,1450],[1140.4,1449.6],[1138.9,1453.3],[1137.7,1459.8],[1135.1,1461.4],[1135.2,1469.5],[1140,1475.9],[1140.5,1479.2]],[[1137.6,1399.1],[1140.6,1399.5],[1143.5,1385.2],[1148.3,1381.9],[1148.9,1368.1],[1145.7,1366.2],[1138.8,1365.9],[1137.6,1368.3],[1136.5,1379.7],[1139.9,1384.1]]];
  const stream=[[1153.4,1387.9],[1178.9,1386.7],[1167.2,1397.9],[1166.9,1435.5],[1164.2,1486.7],[1167.2,1512.2],[1156,1563.5],[1153.1,1597.7],[1157,1631.8],[1181.2,1652.7],[1166,1662.3],[1137,1660.2],[1146.1,1640.5],[1144.8,1614.9],[1147.7,1580.7],[1156.5,1538],[1158.5,1503.8],[1155.4,1469.7],[1158.2,1427.1],[1158.7,1401.5]];
  // Walls inside a lane that depend on its features.
  for(const hole of holes){
    hole.rocks=hole.rocks||[];hole.scenery=hole.scenery||[];hole.walls=[];
    if(hole.ridge)hole.walls.push(hole.ridge);
    if(hole.gate){
      const {at,heading,gap}=hole.gate;
      const across=side=>[at[0]-Math.sin(heading)*side,at[1]+Math.cos(heading)*side];
      for(const side of [-1,1])hole.walls.push([across(side*gap/2),across(side*(hole.width/2+.5))]);
      hole.gate.bar=[across(-gap/2),across(gap/2)];
    }
  }

  function inRing([x,y],ring){
    let hit=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [ax,ay]=ring[i],[bx,by]=ring[j];
      if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)hit=!hit;
    }
    return hit;
  }
  function closest([px,py],[ax,ay],[bx,by]){
    const dx=bx-ax,dy=by-ay,t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1),0,1);
    return [ax+dx*t,ay+dy*t,t];
  }
  const ringEdges=ring=>ring.map((p,i)=>[p,ring[(i+1)%ring.length]]);

  // The playing surface follows a smoothed copy of the ground, lifted clear of it,
  // so each hole is terraced into the real slope.
  function surface(ground){
    const cache=new Map();
    const smooth=(x,y)=>{
      let sum=2*ground(x,y);
      for(let i=0;i<8;i++)sum+=ground(x+5*Math.cos(i*Math.PI/4),y+5*Math.sin(i*Math.PI/4));
      return sum/10;
    };
    function lift(hole){
      if(cache.has(hole))return cache.get(hole);
      const xs=hole.outline.map(p=>p[0]),ys=hole.outline.map(p=>p[1]);
      let most=0;
      const sample=p=>{most=Math.max(most,ground(...p)-smooth(...p));};
      for(let x=Math.min(...xs);x<=Math.max(...xs);x+=1.5)for(let y=Math.min(...ys);y<=Math.max(...ys);y+=1.5)
        if(inRing([x,y],hole.outline))sample([x,y]);
      hole.outline.forEach(sample);
      cache.set(hole,most+.55);
      return most+.55;
    }
    return (hole,x,y)=>{
      let z=smooth(x,y)+lift(hole);
      for(const [mx,my,r,h] of hole.mounds||[]){
        const q=((x-mx)**2+(y-my)**2)/(r*r);
        if(q<1)z+=h*(1-q)*(1-q);
      }
      return z;
    };
  }

  const BALL=.32,CUP=.62,FELT=18,SAND=52,LIMIT=8;
  // Distance on level felt grows evenly with the power slider.
  const launch=power=>Math.sqrt(2*FELT*(1.5+power*.95));
  const gateShut=(gate,time)=>((time/gate.period)%1)<gate.shut;

  function round(height=()=>0){
    const state={hole:0,strokes:0,total:0,card:[],point:[...holes[0].tee],velocity:[0,0],aim:0,
      power:36,phase:'aim',message:'',time:0,last:[...holes[0].tee],lipped:false,piped:false};
    const current=()=>holes[state.hole];
    function suggest(){
      // Aim at the cup, or at the farthest point of the lane that is in clear view.
      const hole=current(),p=state.point;
      const clear=q=>!ringEdges(hole.outline).concat(hole.walls).some(([a,b])=>crosses(p,q,a,b));
      const marks=[hole.cup,...[...(hole.path||[])].reverse()];
      if(!hole.path){
        const mid=hole.outline.map((v,i)=>[(v[0]+hole.cup[0])/2,(v[1]+hole.cup[1])/2]);
        marks.push(...mid.filter(q=>inRing(q,hole.outline)).sort((a,b)=>
          Math.hypot(a[0]-hole.cup[0],a[1]-hole.cup[1])-Math.hypot(b[0]-hole.cup[0],b[1]-hole.cup[1])));
      }
      const target=marks.find(q=>Math.hypot(q[0]-p[0],q[1]-p[1])>3&&clear(q))||hole.cup;
      state.aim=Math.atan2(target[1]-p[1],target[0]-p[0]);
    }
    function crosses(p,q,a,b){
      const side=(u,v,w)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);
      return side(p,q,a)*side(p,q,b)<0&&side(a,b,p)*side(a,b,q)<0;
    }
    function putt(){
      if(state.phase!=='aim')return false;
      state.strokes++;state.total++;state.phase='rolling';state.message='Rolling…';
      state.last=[...state.point];state.lipped=state.piped=false;
      const speed=launch(state.power);
      state.velocity=[Math.cos(state.aim)*speed,Math.sin(state.aim)*speed];
      return true;
    }
    function bounce(point,normal,restitution){
      const v=state.velocity,into=v[0]*normal[0]+v[1]*normal[1];
      state.point=point;
      if(into<0){
        v[0]-=(1+restitution)*into*normal[0];v[1]-=(1+restitution)*into*normal[1];
        if(into<-3)return true;
      }
      return false;
    }
    function collide(hole,before,events){
      const walls=ringEdges(hole.outline).map(e=>({e,rim:true})).concat(hole.walls.map(e=>({e})));
      if(hole.gate&&gateShut(hole.gate,state.time))walls.push({e:hole.gate.bar});
      for(const {e:[a,b],rim} of walls){
        const p=state.point,[cx,cy]=closest(p,a,b),d=Math.hypot(p[0]-cx,p[1]-cy);
        const through=crosses(before,p,a,b);
        if(d>=BALL&&!through)continue;
        // The normal points back to the side the ball came from.
        const [bx,by]=closest(before,a,b);
        let nx=before[0]-bx,ny=before[1]-by,n=Math.hypot(nx,ny);
        if(!through&&d>1e-6&&(!rim||inRing(p,hole.outline))){nx=p[0]-cx;ny=p[1]-cy;n=d;}
        if(n<1e-6)continue;
        nx/=n;ny/=n;
        if(bounce([cx+nx*BALL,cy+ny*BALL],[nx,ny],.74))events.add('bump');
      }
      if(!inRing(state.point,hole.outline)){state.point=[...before];state.velocity=state.velocity.map(v=>-v*.5);}
      for(const [x,y,r] of hole.rocks){
        const p=state.point,d=Math.hypot(p[0]-x,p[1]-y);
        if(d<r+BALL&&d>1e-6){
          const normal=[(p[0]-x)/d,(p[1]-y)/d];
          if(bounce([x+normal[0]*(r+BALL),y+normal[1]*(r+BALL)],normal,.66))events.add('bump');
        }
      }
    }
    function finish(message){
      state.phase='holed';state.velocity=[0,0];state.message=message;
      state.card[state.hole]=state.strokes;
    }
    function settle(){
      if(state.strokes>=LIMIT-1){
        state.total+=LIMIT-state.strokes;state.strokes=LIMIT;
        finish('Picked up at '+LIMIT+'. On to the next one.');return;
      }
      state.phase='aim';state.velocity=[0,0];state.message='Line up your next putt.';suggest();
    }
    function step(dt,events){
      const hole=current();
      state.time+=dt;
      if(state.phase!=='rolling')return;
      const p=state.point,v=state.velocity,e=.4;
      let gx=-13*(height(hole,p[0]+e,p[1])-height(hole,p[0]-e,p[1]))/(2*e);
      let gy=-13*(height(hole,p[0],p[1]+e)-height(hole,p[0],p[1]-e))/(2*e);
      const sand=(hole.sand||[]).some(([x,y,rx,ry])=>((p[0]-x)/rx)**2+((p[1]-y)/ry)**2<1);
      // The hill tilts the roll but never beats friction, so every ball comes to rest.
      const tilt=Math.hypot(gx,gy),most=FELT*.4;
      if(tilt>most){gx*=most/tilt;gy*=most/tilt;}
      v[0]+=gx*dt;v[1]+=gy*dt;
      let speed=Math.hypot(...v);
      const slowed=Math.max(0,speed-(sand?SAND:FELT)*dt);
      if(speed){v[0]*=slowed/speed;v[1]*=slowed/speed;}
      speed=slowed;
      const parts=Math.max(1,Math.ceil(speed*dt/.12));
      for(let i=0;i<parts;i++){
        const before=state.point;
        state.point=[before[0]+state.velocity[0]*dt/parts,before[1]+state.velocity[1]*dt/parts];
        collide(hole,before,events);
        const q=state.point,fast=Math.hypot(...state.velocity);
        const toCup=Math.hypot(q[0]-hole.cup[0],q[1]-hole.cup[1]);
        if(toCup<CUP){
          if(fast<17){
            state.point=[...hole.cup];events.add('holed');
            finish(state.strokes===1?'Hole in one!':state.strokes<hole.par?'Under par!':
              state.strokes===hole.par?'Par. Nicely putted.':'In the cup.');
            return;
          }
          if(!state.lipped){state.lipped=true;state.velocity=state.velocity.map(c=>c*.7);events.add('bump');}
        }
        if(hole.water&&hole.water.pools.some(pool=>inRing(q,pool))){
          state.strokes++;state.total++;state.point=[...state.last];events.add('splash');
          settle();
          if(state.phase==='aim')state.message='Splash! One-stroke penalty.';
          return;
        }
        const pipe=hole.tunnel;
        if(pipe&&!state.piped&&Math.hypot(q[0]-pipe.from[0],q[1]-pipe.from[1])<1.15&&fast>4){
          state.piped=true;
          state.point=[...pipe.to];
          const out=Math.max(9,fast*.62);
          state.velocity=[Math.cos(pipe.heading)*out,Math.sin(pipe.heading)*out];
          events.add('tunnel');
        }
      }
      if(Math.hypot(...state.velocity)<.45)settle();
    }
    function tick(dt){
      const events=new Set();
      step(dt,events);
      return events;
    }
    function next(){
      if(state.phase!=='holed')return false;
      if(state.hole===holes.length-1){state.phase='done';state.message='Round complete.';return true;}
      state.hole++;state.strokes=0;state.point=[...current().tee];state.last=[...state.point];
      state.phase='aim';state.message=current().blurb;suggest();
      return true;
    }
    state.message=current().blurb;suggest();
    return {state,putt,tick,next,suggest};
  }
  const par=holes.reduce((sum,hole)=>sum+hole.par,0);
  const spare=others.map(outline=>({outline})),creek={outline:stream};
  return {holes,spare,creek,par,round,surface,inRing,closest,ringEdges,gateShut,launch,BALL,CUP,LIMIT};
})();

/* ---------- The course in the 3D world and on the 2D plan ---------- */
// Walks from each cup to the next tee, traced along the exhibit's walkways and,
// where a lane is skipped, across it.
const golfWalks=[
  [[1124.2,1391.6],[1124.1,1400.1],[1122.6,1405],[1111.5,1410.8],[1103.4,1415],[1098.6,1418.3],[1097,1427.2],[1095.3,1437]],
  [[1119.6,1439],[1123.3,1440.5],[1125.2,1451.9],[1122.7,1453.1],[1109,1460.2],[1096.1,1467.7],[1093.3,1470.2],[1091.8,1491.2],[1091.7,1492.9],[1103,1491.9],[1112,1497.4],[1107.9,1497.6],[1096,1511.8]],
  [[1108.6,1540],[1097.4,1552.3],[1086.3,1565.1],[1092.8,1571],[1106,1582.9],[1108.8,1586.1],[1105.3,1593.9],[1102,1597.6]],
  [[1087.5,1620.1],[1087.6,1624.9],[1086.9,1637.1],[1086.5,1645.8]],
  [[1114.2,1647.6],[1117.8,1645.7],[1126,1646.6]],
  [[1124.2,1609.9],[1125.4,1607.3],[1124,1597.6],[1121.8,1587.1],[1123,1583.9],[1136.7,1579.6],[1133.3,1571.6],[1128.4,1566.8],[1126,1566.9],[1135.3,1543.3],[1134.9,1538],[1145.3,1533.8]],
  [[1144.5,1502.2],[1145.2,1499],[1142.2,1488.9],[1141.8,1487.3],[1137.8,1462.2],[1145.4,1454],[1146.9,1449.1],[1150.8,1439.3]],
  [[1146,1416.4],[1143.1,1412.8],[1139.7,1400.3],[1142.7,1384.4],[1143.3,1370.6],[1136.8,1370.1]]
].map((path,i)=>[MiniGolf.holes[i].cup,...path,MiniGolf.holes[i+1].tee]);
const golfEntry=[[1089.6,1382.4],[1094.9,1383.4]];
// No hillside trees on the greens, paths or stream.
for(let i=socialHillTrees.length-1;i>=0;i--){
  const [x,y,width]=socialHillTrees[i],reach=4+width*.35;
  const near=lines=>lines.some(([a,b])=>{const [u,v]=MiniGolf.closest([x,y],a,b);return Math.hypot(x-u,y-v)<reach;});
  if([...MiniGolf.holes,...MiniGolf.spare,MiniGolf.creek].some(part=>MiniGolf.inRing([x,y],part.outline)||
    near(MiniGolf.ringEdges(part.outline)))||[golfEntry,...golfWalks].some(path=>near(openEdges(path))))socialHillTrees.splice(i,1);
}
const golfGround=(x,y)=>routeLook.detail?routeElevation(x,y):neighborhoodTerrain(x,y);
let golfSurfaceCache=null;
function golfSurface(){
  const key=elevationMode+'/'+routeLook.detail;
  if(golfSurfaceCache?.key!==key)golfSurfaceCache={key,height:MiniGolf.surface(golfGround)};
  return golfSurfaceCache.height;
}

// Static course geometry, added with the rest of The Social's features.
function drawGolfCourse(face){
  const height=golfSurface(),{holes,inRing,closest,ringEdges}=MiniGolf;
  const on=(hole,[x,y],rise=0)=>[x,y,height(hole,x,y)-golfGround(x,y)+rise];
  const put=(points,color)=>face(points,color,'detail');
  // Split large triangles so the felt follows the slope.
  function fill(hole,ring,rise,color,size=2.6){
    const corners=ring.map(p=>new THREE.Vector2(...p));
    const split=(a,b,c,depth)=>{
      const sides=[[a,b,c],[b,c,a],[c,a,b]].map(s=>[Math.hypot(s[0][0]-s[1][0],s[0][1]-s[1][1]),s]);
      const [longest,[p,q,r]]=sides.sort((m,n)=>n[0]-m[0])[0];
      if(longest<=size||depth>9){put([a,b,c].map(v=>on(hole,v,rise)),color);return;}
      const m=[(p[0]+q[0])/2,(p[1]+q[1])/2];
      split(p,m,r,depth+1);split(m,q,r,depth+1);
    };
    for(const t of THREE.ShapeUtils.triangulateShape(corners,[]))split(...t.map(i=>ring[i]),0);
  }
  const pieces=(a,b,size)=>{
    const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/size));
    return Array.from({length:n},(_,i)=>[i,i+1].map(j=>[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]));
  };
  function wall(hole,[a,b],low,high,thick,side,top){
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<.05)return;
    const n=[-(b[1]-a[1])/length*thick/2,(b[0]-a[0])/length*thick/2];
    for(const [p,q] of pieces(a,b,3)){
      const quad=[[p[0]+n[0],p[1]+n[1]],[q[0]+n[0],q[1]+n[1]],[q[0]-n[0],q[1]-n[1]],[p[0]-n[0],p[1]-n[1]]];
      put([on(hole,quad[0],low),on(hole,quad[1],low),on(hole,quad[1],high),on(hole,quad[0],high)],side);
      put([on(hole,quad[3],low),on(hole,quad[2],low),on(hole,quad[2],high),on(hole,quad[3],high)],side);
      put(quad.map(v=>on(hole,v,high)),top);
    }
  }
  function rock(hole,[x,y],r,tall=1){
    const ring=Array.from({length:7},(_,i)=>{
      const t=i*Math.PI*2/7,k=r*(.86+.24*Math.abs(Math.sin(i*2.7+x)));
      return [x+Math.cos(t)*k,y+Math.sin(t)*k];
    });
    const base=height(hole,x,y);
    const at=(p,z)=>[...p,base+z-golfGround(...p)];
    const foot=p=>[...p,Math.min(0,height(hole,x,y)-golfGround(...p)-1)];
    const crown=ring.map(p=>[x+(p[0]-x)*.55,y+(p[1]-y)*.55]);
    ring.forEach((p,i)=>{
      const q=ring[(i+1)%7],a=crown[i],b=crown[(i+1)%7],tone=['#8f8a7d','#a29c8e','#7d796f'][i%3];
      put([foot(p),foot(q),at(q,r*.35*tall),at(p,r*.35*tall)],tone);
      put([at(p,r*.35*tall),at(q,r*.35*tall),at(b,r*.9*tall),at(a,r*.9*tall)],tone);
    });
    put(crown.map(p=>at(p,r*.9*tall)),'#b0aa9b');
  }
  const disc=(hole,[x,y],r,rise,color,n=14)=>{
    const ring=Array.from({length:n},(_,i)=>[x+Math.cos(i*2*Math.PI/n)*r,y+Math.sin(i*2*Math.PI/n)*r]);
    ring.forEach((p,i)=>put([[x,y],p,ring[(i+1)%n]].map(v=>on(hole,v,rise)),color));
  };
  fill(MiniGolf.creek,MiniGolf.creek.outline,-.3,'#3f86b0',4);
  for(const edge of ringEdges(MiniGolf.creek.outline))wall(MiniGolf.creek,edge,-.9,-.05,.7,'#8f8a7d','#a8a294');
  for(const lane of MiniGolf.spare){
    fill(lane,lane.outline,0,'#3c7a55',3.4);
    for(const [a,b] of ringEdges(lane.outline))for(const [p,q] of pieces(a,b,3))
      put([[...p,-.4],[...q,-.4],on(lane,q),on(lane,p)],'#9d8b6e');
    for(const edge of ringEdges(lane.outline))wall(lane,edge,-.05,.4,.4,'#bfb69f','#dad3bd');
  }
  for(const path of [golfEntry,...golfWalks])for(const [a,b] of openEdges(path))for(const [p,q] of pieces(a,b,4)){
    const length=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=-(q[1]-p[1])/length*1.8,ny=(q[0]-p[0])/length*1.8;
    put([[p[0]+nx,p[1]+ny],[q[0]+nx,q[1]+ny],[q[0]-nx,q[1]-ny],[p[0]-nx,p[1]-ny]].map(v=>[...v,.35]),'#cfc6ac');
  }
  holes.forEach((hole,index)=>{
    fill(hole,hole.outline,0,'#2f8a55');
    // Stone skirts down to the ground, then curbs.
    for(const [a,b] of ringEdges(hole.outline))for(const [p,q] of pieces(a,b,3))
      put([[...p,-.4],[...q,-.4],on(hole,q),on(hole,p)],'#9d8b6e');
    for(const edge of ringEdges(hole.outline))wall(hole,edge,-.05,.5,.45,'#c9bfa6','#e7dfc6');
    for(const edge of hole.walls)wall(hole,edge,0,1.15,.55,'#8a5b3c','#a97550');
    for(const [x,y,rx,ry] of hole.sand||[])fill(hole,Array.from({length:16},(_,i)=>
      [x+Math.cos(i*Math.PI/8)*rx,y+Math.sin(i*Math.PI/8)*ry]),.12,'#dfc78e',1.6);
    if(hole.water){
      for(const pool of hole.water.pools){fill(hole,pool,.13,'#3f8fa8',1.4);for(const edge of ringEdges(pool))wall(hole,edge,0,.3,.25,'#8f8a7d','#b0aa9b');}
    }
    if(hole.falls){fill(hole,hole.falls,.2,'#6fb6cf',1.8);for(const edge of ringEdges(hole.falls))wall(hole,edge,-.2,.55,.5,'#8f8a7d','#b0aa9b');}
    for(const [x,y,r] of hole.rocks)rock(hole,[x,y],r,1.15);
    for(const [x,y,r] of hole.scenery)if(!inRing([x,y],hole.outline))rock(hole,[x,y],r);
    if(hole.tunnel)for(const [spot,color] of [[hole.tunnel.from,'#d9a441'],[hole.tunnel.to,'#8fb7c9']]){
      disc(hole,spot,1.2,.12,color);disc(hole,spot,.82,.17,'#17221d');
      const arch=Array.from({length:7},(_,i)=>{
        const t=i*Math.PI/6,h=hole.tunnel.heading+Math.PI/2;
        return [spot[0]+Math.cos(h)*Math.cos(t)*1.35,spot[1]+Math.sin(h)*Math.cos(t)*1.35,Math.sin(t)*1.5];
      });
      for(let i=0;i<6;i++){
        const [a,b]=[arch[i],arch[i+1]].map(p=>on(hole,p,p[2]));
        put([a,b,[b[0],b[1],b[2]+.35],[a[0],a[1],a[2]+.35]],'#b5622f');
      }
    }
    if(hole.gate){
      // A post at each side of the opening carries the spinning blades.
      const {at,heading,gap}=hole.gate,u=[Math.cos(heading),Math.sin(heading)],v=[-u[1],u[0]];
      const spot=(a,b)=>[at[0]+u[0]*a+v[0]*b,at[1]+u[1]*a+v[1]*b];
      for(const side of [-1,1]){
        const ring=[spot(-.35,side*gap/2),spot(.35,side*gap/2),spot(.35,side*(gap/2+.6)),spot(-.35,side*(gap/2+.6))];
        for(const [a,b] of ringEdges(ring))put([on(hole,a),on(hole,b),on(hole,b,3.3),on(hole,a,3.3)],'#b9593f');
      }
      const beam=[spot(-.25,-gap/2-.6),spot(.25,-gap/2-.6),spot(.25,gap/2+.6),spot(-.25,gap/2+.6)];
      put(beam.map(p=>on(hole,p,3.3)),'#e9dfc4');
    }
    // Tee mat, cup and flag.
    disc(hole,hole.tee,1.05,.11,'#d8d2bd',10);
    disc(hole,hole.cup,MiniGolf.CUP+.16,.11,'#eef0e4');
    disc(hole,hole.cup,MiniGolf.CUP,.16,'#10231a');
    const [x,y]=hole.cup,pole=[[x-.07,y],[x+.07,y]];
    put([on(hole,pole[0]),on(hole,pole[1]),on(hole,pole[1],5.2),on(hole,pole[0],5.2)],'#f4f0e0');
    put([on(hole,[x,y],5.2),on(hole,[x+1.7,y],4.65),on(hole,[x,y],4.1)],index%2?'#f0b44c':'#e2603f');
    // Hole number post beside the tee, with one pip for each hole.
    const toCup=Math.atan2(hole.cup[1]-hole.tee[1],hole.cup[0]-hole.tee[0]);
    for(let i=0;i<=index;i++){
      const base=[hole.tee[0]-Math.cos(toCup)*2.2,hole.tee[1]-Math.sin(toCup)*2.2];
      disc(hole,[base[0]-Math.sin(toCup)*(i-index/2)*.42,base[1]+Math.cos(toCup)*(i-index/2)*.42],.16,.12,'#f6f1dc',6);
    }
  });
}
function drawGolfPlan(){
  poly(MiniGolf.creek.outline,'#4f93b8');
  for(const path of [golfEntry,...golfWalks])line(path,'#d8d0b6',2.6);
  for(const lane of MiniGolf.spare)poly(lane.outline,'#6f9c7a','#d9d3c0',.4);
  MiniGolf.holes.forEach((hole,i)=>{
    poly(hole.outline,'#3d8f5c','#f1ead2',.6);
    for(const [x,y,r] of hole.rocks)poly([[x-r,y],[x,y-r],[x+r,y],[x,y+r]],'#9a9488');
    for(const pool of hole.water?.pools||[])poly(pool,'#4f93a8');
    if(s>1.6&&displayPrefs.labels)label(String(i+1),...hole.tee,10/s,'#fffbe9',true);
  });
}

/* ---------- Playing a round ---------- */
let golfRound=null,golfKept=null;
function golfStart(){
  if(golfRound)return;
  if(game.screen!=='explore'||!walkView.active)gameView('explore');
  if(hillRide)finishHillRide();
  if($('dialog').open)$('dialog').close();
  if(document.pointerLockElement===C)document.exitPointerLock();
  if(walkView.mode==='bike')gameParkBike();
  game.seat=null;
  if(!layers.social||!layers.terrain){layers.social=layers.terrain=true;walkView.layerSignature=null;}
  clearWalkInput();
  const kept=golfKept&&golfKept.engine.state.phase!=='done'?golfKept:null;
  const engine=kept?.engine||MiniGolf.round((hole,x,y)=>golfSurface()(hole,x,y));
  golfKept=null;
  golfRound={engine,origin:gamePose(),view:'follow',stamp:null,carry:0,frame:null,eye:null,walk:null,
    yawOffset:0,zoom:1,hud:null,drawn:'',redraw:true,card:false};
  buildGolfHud();
  golfRound.frame=requestAnimationFrame(golfLoop);
  gameToast(kept?'Back on hole '+(engine.state.hole+1)+'.':'Nine holes beside the slide park.');
}
function golfEnd(){
  if(!golfRound)return;
  const play=golfRound;
  cancelAnimationFrame(play.frame);
  golfRound=null;golfKept=play;
  play.hud.root.remove();
  $('mapwrap').classList.remove('golfing');
  const {origin}=play;
  walkView.point=[...origin.point];walkView.yaw=origin.yaw;walkView.pitch=origin.pitch;
  walkView.height=standingEye;walkView.ground=walkFloor(walkView.point);walkView.layerSignature=null;
  audioViewChanged();gameHud();draw();
}
function golfRestart(){
  golfEnd();golfKept=null;golfStart();
}
function buildGolfHud(){
  const root=document.createElement('div');
  root.id='golfHud';
  root.innerHTML='<canvas id="golfOverlay"></canvas>'+
    '<div id="golfTouch" tabindex="0" role="application" aria-label="Mini golf view. Drag sideways to aim. Arrow keys aim and set power. Space putts."></div>'+
    '<div class="golf-top"><div class="golf-card"><small id="golfSource"></small><strong id="golfTitle"></strong>'+
      '<span id="golfScore"></span><span id="golfNote" role="status"></span></div>'+
    '<canvas id="golfMap" width="132" height="150" aria-hidden="true"></canvas></div>'+
    '<div class="golf-sheet" id="golfSheet" hidden></div>'+
    '<div class="golf-bottom"><div class="golf-controls">'+
      '<button id="golfLeft" aria-label="Aim left">◀</button><button id="golfRight" aria-label="Aim right">▶</button>'+
      '<label class="golf-power"><span>Power <output id="golfPowerValue"></output></span><input id="golfPower" type="range" min="3" max="100" step="1"></label>'+
      '<button id="golfAction" class="primary">Putt</button></div>'+
    '<div class="golf-extra"><button id="golfView">View: ball</button><button id="golfCardButton">Scorecard</button>'+
      '<button id="golfRestart">Restart</button><button id="golfQuit">Leave</button></div></div>';
  $('mapwrap').append(root);
  $('mapwrap').classList.add('golfing');
  golfRound.hud={root};
  $('golfAction').onclick=golfAct;
  $('golfPower').oninput=event=>{golfRound.engine.state.power=Number(event.target.value);};
  $('golfView').onclick=golfCycleView;
  $('golfCardButton').onclick=()=>{golfRound.card=!golfRound.card;};
  $('golfRestart').onclick=golfRestart;
  $('golfQuit').onclick=()=>{golfEnd();activityMenu();};
  for(const [id,direction] of [['golfLeft',-1],['golfRight',1]]){
    const button=$(id);
    let held=null;
    const release=()=>{clearInterval(held);held=null;};
    button.onpointerdown=event=>{
      event.preventDefault();release();golfAim(direction*.025);
      let count=0;
      held=setInterval(()=>{if(++count>4)golfAim(direction*.035);},55);
    };
    button.onpointerup=button.onpointercancel=button.onpointerleave=release;
    button.onclick=event=>{if(event.detail===0)golfAim(direction*.05);};
  }
  const touch=$('golfTouch');
  let drag=null;
  touch.onpointerdown=event=>{touch.setPointerCapture(event.pointerId);drag={x:event.clientX,id:event.pointerId};touch.focus({preventScroll:true});};
  touch.onpointermove=event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const turn=(event.clientX-drag.x)*2.4/Math.max(320,touch.clientWidth);
    drag.x=event.clientX;
    if(golfRound.view==='follow')golfAim(turn);else golfRound.yawOffset-=turn*1.6;
    golfRound.redraw=true;
  };
  touch.onpointerup=touch.onpointercancel=()=>{drag=null;};
  touch.onwheel=event=>{event.preventDefault();golfRound.zoom=Math.max(.55,Math.min(2,golfRound.zoom*Math.exp(event.deltaY*.001)));};
  touch.focus({preventScroll:true});
}
function golfAim(turn){
  const state=golfRound?.engine.state;
  if(state?.phase==='aim'&&!golfRound.walk)state.aim+=turn;
}
function golfPowerBy(step){
  const state=golfRound.engine.state;
  state.power=Math.max(3,Math.min(100,state.power+step));
}
function golfCycleView(){
  const views=['follow','hole','course'];
  golfRound.view=views[(views.indexOf(golfRound.view)+1)%3];
  golfRound.yawOffset=0;golfRound.zoom=1;golfRound.redraw=true;
}
function golfAct(){
  const play=golfRound;
  if(!play)return;
  const {engine}=play,state=engine.state;
  if(play.walk){play.walk=null;play.view='follow';return;}
  if(state.phase==='done'){golfRestart();return;}
  if(state.phase==='holed'){
    const from=state.hole;
    engine.next();play.card=false;
    if(state.phase==='done'){
      play.card=true;play.view='course';
      activityBest('golf9',state.total);
      passportResult('golf9',state.total);
    }else if(!reducedMotion.matches){
      play.walk={path:golfWalks[from],start:performance.now()};
    }
    play.view=state.phase==='done'?'course':'follow';
    return;
  }
  if(engine.putt()){play.view='follow';activitySound('putt-hit');}
}
function alongPath(path,t){
  const parts=openEdges(path),lengths=parts.map(([a,b])=>dist(a,b));
  let left=t*lengths.reduce((a,b)=>a+b,0);
  for(const [i,[a,b]] of parts.entries()){
    if(left<=lengths[i]||i===parts.length-1){
      const k=Math.min(1,left/(lengths[i]||1));
      return {point:[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],heading:Math.atan2(b[1]-a[1],b[0]-a[0])};
    }
    left-=lengths[i];
  }
}
// Where the camera wants to be: a look-at point, its height, and the orbit around it.
function golfShot(){
  const play=golfRound,state=play.engine.state,hole=MiniGolf.holes[state.hole],height=golfSurface();
  const tall=Math.max(1,Math.min(1.9,H/Math.max(1,W)));
  const azimuthOf=angle=>Math.atan2(Math.cos(angle),Math.sin(angle));
  if(play.walk){
    const t=Math.min(1,(performance.now()-play.walk.start)/3400);
    const here=alongPath(play.walk.path,t*t*(3-2*t));
    if(t===1)play.walk=null;
    return {x:here.point[0],y:here.point[1],z:golfGround(...here.point)+3,azimuth:azimuthOf(here.heading),pitch:.4,distance:30*tall};
  }
  if(play.view==='course'){
    const x=1135,y=1490;
    return {x,y,z:golfGround(x,y),azimuth:-1.5+play.yawOffset,pitch:1,distance:295*tall*play.zoom};
  }
  if(play.view==='hole'){
    const xs=hole.outline.map(p=>p[0]),ys=hole.outline.map(p=>p[1]);
    const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
    const size=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    const heading=Math.atan2(hole.cup[1]-hole.tee[1],hole.cup[0]-hole.tee[0]);
    // Aim a little behind the middle, so the tee clears the controls.
    const bx=x-Math.cos(heading)*size*.1,by=y-Math.sin(heading)*size*.1;
    return {x:bx,y:by,z:height(hole,x,y),azimuth:azimuthOf(heading)+play.yawOffset,pitch:.98,distance:(size*1.45+14)*tall*play.zoom};
  }
  const [px,py]=state.point,ahead=state.phase==='aim'?5:1.5;
  const rolling=state.phase!=='aim';
  const angle=rolling&&play.eye?Math.PI/2-play.eye.azimuth:state.aim;
  const x=px+Math.cos(angle)*ahead,y=py+Math.sin(angle)*ahead;
  // Look down more when the lane falls away, so the far end stays in sight.
  const here=height(hole,px,py),fall=here-height(hole,px+Math.cos(angle)*22,py+Math.sin(angle)*22);
  const pitch=.46+Math.max(0,Math.min(.34,fall/22*1.3));
  return {x,y,z:here+.8,azimuth:azimuthOf(angle),pitch,distance:19*Math.sqrt(tall)*play.zoom};
}
// Called by drawScene in place of the walking camera.
function golfApplyCamera(){
  const eye=golfRound.eye||(golfRound.eye=golfShot());
  const back=eye.distance*Math.cos(eye.pitch);
  const x=eye.x-back*Math.sin(eye.azimuth),y=eye.y-back*Math.cos(eye.azimuth);
  const ground=golfGround(x,y);
  // Never let the hillside swallow the camera.
  const lift=Math.max(0,ground+3.5-(eye.z+eye.distance*Math.sin(eye.pitch)));
  Object.assign(camera,{x:eye.x,y:eye.y,azimuth:eye.azimuth,pitch:eye.pitch,distance:eye.distance,z:eye.z+lift-ground});
}
function golfEase(seconds){
  const want=golfShot(),eye=golfRound.eye;
  if(!eye||reducedMotion.matches){golfRound.eye=want;return true;}
  const k=1-Math.exp(-seconds*(golfRound.walk?9:5));
  let moved=0;
  for(const key of ['x','y','z','pitch','distance','azimuth']){
    let change=want[key]-eye[key];
    if(key==='azimuth')change=Math.atan2(Math.sin(change),Math.cos(change));
    eye[key]+=change*k;
    moved=Math.max(moved,Math.abs(change)*(key==='azimuth'||key==='pitch'?20:1));
  }
  return moved>.04;
}
function golfLoop(now){
  const play=golfRound;
  if(!play)return;
  play.frame=requestAnimationFrame(golfLoop);
  const seconds=play.stamp===null?0:Math.min(.1,(now-play.stamp)/1000);
  play.stamp=now;
  if(document.hidden||$('dialog').open)return;
  const {engine}=play,state=engine.state;
  play.carry+=seconds;
  while(play.carry>=1/120){
    for(const event of engine.tick(1/120)){
      if(event==='holed'){activitySound('putt-cup');}
      else if(event==='bump'||event==='tunnel')activitySound('putt-hit');
      else if(event==='splash'){activitySound('putt-cup');gameToast('Splash!');}
    }
    play.carry-=1/120;
  }
  const moving=golfEase(seconds);
  walkView.point=[...(play.walk?[play.eye.x,play.eye.y]:state.point)];
  walkView.ground=golfGround(...walkView.point);
  const size=[W,H,play.view,state.hole].join();
  if(moving||play.redraw||play.drawn!==size){
    draw3D(true);play.redraw=false;play.drawn=size;
  }
  golfOverlay();golfReadout();
}
// Screen position of a point given in site feet at an absolute height, matching the 3D camera.
function golfProject(x,y,z){
  const {azimuth:a,pitch:p,distance:d}=camera,focal=cameraFocal();
  const ex=camera.x-d*Math.cos(p)*Math.sin(a),ey=camera.y-d*Math.cos(p)*Math.cos(a);
  const ez=camera.z+golfGround(ex,ey)+d*Math.sin(p);
  const dx=x-ex,dy=y-ey,dz=z-ez,along=dx*Math.sin(a)+dy*Math.cos(a);
  const depth=along*Math.cos(p)-dz*Math.sin(p);
  if(depth<.5)return null;
  const side=dy*Math.sin(a)-dx*Math.cos(a),up=along*Math.sin(p)+dz*Math.cos(p);
  return [W/2+side*focal/depth,H/2-up*focal/depth,focal/depth];
}
function golfOverlay(){
  const canvas=$('golfOverlay'),state=golfRound.engine.state,hole=MiniGolf.holes[state.hole],height=golfSurface();
  const ratio=Math.min(2,devicePixelRatio||1),w=Math.round(W*ratio),h=Math.round(H*ratio);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  canvas.style.left=C.offsetLeft+'px';canvas.style.top=C.offsetTop+'px';
  canvas.style.width=W+'px';canvas.style.height=H+'px';
  const g=canvas.getContext('2d');
  g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,W,H);
  const at=(p,rise=0)=>golfProject(p[0],p[1],height(hole,...p)+rise);
  const path=(points,close)=>{
    g.beginPath();
    points.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
    if(close)g.closePath();
  };
  if($('graphics').value==='classic'||gpuFailed){
    // Classic sorts whole faces by distance and breaks up the felt, so paint the hole in play on top.
    const shape=(ring,fill,stroke,rise=0)=>{
      const points=openEdges([...ring,ring[0]]).flatMap(([a,b])=>[0,.25,.5,.75]
        .map(t=>at([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],rise)));
      if(!points.every(Boolean))return;
      path(points,true);
      if(fill){g.fillStyle=fill;g.fill();}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=3;g.lineJoin='round';g.stroke();}
    };
    const round=([x,y],r)=>Array.from({length:12},(_,i)=>[x+Math.cos(i*Math.PI/6)*r,y+Math.sin(i*Math.PI/6)*r]);
    shape(hole.outline,'#2f8a55','#e7dfc6');
    for(const [x,y,rx,ry] of hole.sand||[])shape(Array.from({length:12},(_,i)=>[x+Math.cos(i*Math.PI/6)*rx,y+Math.sin(i*Math.PI/6)*ry]),'#dfc78e');
    for(const pool of hole.water?.pools||[])shape(pool,'#3f8fa8');
    if(hole.falls)shape(hole.falls,'#6fb6cf');
    for(const wall of hole.walls){const ends=wall.map(p=>at(p,.8));if(ends.every(Boolean)){path(ends);g.strokeStyle='#a97550';g.lineWidth=5;g.stroke();}}
    for(const [x,y,r] of hole.rocks)shape(round([x,y],r),'#a29c8e','#7d796f',.5);
    for(const spot of hole.tunnel?[hole.tunnel.from,hole.tunnel.to]:[])shape(round(spot,1),'#17221d','#d9a441');
    shape(round(hole.tee,1.05),'#d8d2bd');
    shape(round(hole.cup,MiniGolf.CUP),'#10231a','#eef0e4');
    const pole=[at(hole.cup),at(hole.cup,5.2)];
    if(pole.every(Boolean)){path(pole);g.strokeStyle='#f4f0e0';g.lineWidth=2;g.stroke();}
  }
  if(hole.gate){
    // Four blades turning on the front of the posts; the board drops across the opening.
    const {at:mill,heading,bar,period}=hole.gate,face=[mill[0]-Math.cos(heading)*1.4,mill[1]-Math.sin(heading)*1.4];
    const turn=state.time/period*Math.PI/2,v=[-Math.sin(heading),Math.cos(heading)];
    for(let i=0;i<4;i++){
      const t=turn+i*Math.PI/2;
      const blade=[[0,0],[2.2,-.14],[2.3,.16]].map(([r,s])=>{
        const side=Math.cos(t+s)*r,up=Math.sin(t+s)*r;
        return at([face[0]+v[0]*side,face[1]+v[1]*side],3.6+up);
      });
      if(blade.every(Boolean)){path(blade,true);g.fillStyle='#f3ead0e6';g.fill();g.strokeStyle='#6e5239';g.lineWidth=1;g.stroke();}
    }
    const shut=MiniGolf.gateShut(hole.gate,state.time),low=shut?0:2.4;
    const board=[at(bar[0],low),at(bar[1],low),at(bar[1],low+1.1),at(bar[0],low+1.1)];
    if(board.every(Boolean)){path(board,true);g.fillStyle=shut?'#c9562f':'#c9562f99';g.fill();}
  }
  const ball=at(state.point,MiniGolf.BALL);
  if(state.phase==='aim'&&!golfRound.walk){
    const reach=3+state.power*.2,dir=[Math.cos(state.aim),Math.sin(state.aim)];
    const dots=[];
    for(let r=1.1;r<=reach;r+=1.1){
      const p=[state.point[0]+dir[0]*r,state.point[1]+dir[1]*r];
      if(!MiniGolf.inRing(p,hole.outline))break;
      const q=at(p,.12);
      if(q)dots.push(q);
    }
    for(const [x,y,k] of dots){
      g.beginPath();g.arc(x,y,Math.max(1.6,Math.min(5,.13*k)),0,Math.PI*2);
      g.fillStyle='#fff2a8';g.fill();g.strokeStyle='#4a4520';g.lineWidth=.8;g.stroke();
    }
  }
  if(ball&&state.phase!=='holed'&&state.phase!=='done'&&!golfRound.walk){
    const shadow=at(state.point,.03),r=Math.max(3.5,Math.min(22,MiniGolf.BALL*ball[2]));
    if(shadow){g.beginPath();g.ellipse(shadow[0]+r*.3,shadow[1],r*1.1,r*.45,0,0,Math.PI*2);g.fillStyle='#08201266';g.fill();}
    const shade=g.createRadialGradient(ball[0]-r*.35,ball[1]-r*.4,r*.1,ball[0],ball[1],r);
    shade.addColorStop(0,'#ffffff');shade.addColorStop(.7,'#f4f0e2');shade.addColorStop(1,'#b9b6a6');
    g.beginPath();g.arc(ball[0],ball[1],r,0,Math.PI*2);g.fillStyle=shade;g.fill();
    g.strokeStyle='#35503f';g.lineWidth=1;g.stroke();
  }
  const flag=at(hole.cup,6.3);
  if(flag&&!golfRound.walk&&golfRound.view!=='course'){
    g.font='700 13px system-ui';g.textAlign='center';g.textBaseline='middle';
    const text='Hole '+(state.hole+1),width=g.measureText(text).width+14;
    g.fillStyle='#17372ce0';g.beginPath();g.roundRect(flag[0]-width/2,flag[1]-11,width,22,6);g.fill();
    g.fillStyle='#fff7e2';g.fillText(text,flag[0],flag[1]);
  }
  if(golfRound.view==='course'&&!golfRound.walk){
    g.font='700 12px system-ui';g.textAlign='center';g.textBaseline='middle';
    MiniGolf.holes.forEach((each,i)=>{
      const q=golfProject(...each.tee,height(each,...each.tee)+7);
      if(!q)return;
      g.beginPath();g.arc(q[0],q[1],11,0,Math.PI*2);g.fillStyle=i===state.hole?'#e2603f':'#17372c';g.fill();
      g.strokeStyle='#fff7e2';g.lineWidth=2;g.stroke();
      g.fillStyle='#fff7e2';g.fillText(String(i+1),q[0],q[1]);
    });
  }
  golfMiniMap();
}
function golfMiniMap(){
  const canvas=$('golfMap'),g=canvas.getContext('2d'),state=golfRound.engine.state;
  const west=965,east=1250,top=1285,bottom=1675,k=Math.min(132/(east-west),150/(bottom-top));
  // North up, as on the app's plan.
  const at=([x,y])=>[(x-west)*k+2,(y-top)*k+1];
  g.clearRect(0,0,132,150);
  const shape=ring=>{g.beginPath();ring.forEach((p,i)=>i?g.lineTo(...at(p)):g.moveTo(...at(p)));};
  shape(social.plan.building);g.closePath();g.fillStyle='#8d948c';g.fill();
  g.strokeStyle='#3b82b8';g.lineWidth=1;for(const slide of social.slides){shape(slide);g.stroke();}
  shape(MiniGolf.creek.outline);g.closePath();g.fillStyle='#3b82b8';g.fill();
  for(const lane of MiniGolf.spare){shape(lane.outline);g.closePath();g.fillStyle='#5d7f69';g.fill();}
  g.strokeStyle='#e8dfc2';g.lineWidth=1;g.setLineDash([2,2]);for(const walk of golfWalks){shape(walk);g.stroke();}g.setLineDash([]);
  MiniGolf.holes.forEach((hole,i)=>{
    shape(hole.outline);g.closePath();
    g.fillStyle=i===state.hole?'#ffd25a':state.card[i]?'#9fd6ae':'#4fae74';g.fill();
    g.strokeStyle=g.fillStyle;g.lineWidth=2;g.stroke();
  });
  const [x,y]=at(state.point);
  g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.strokeStyle='#132c22';g.lineWidth=1.2;g.stroke();
}
const golfVersus=n=>n===0?'even':n>0?'+'+n:String(n);
function golfSheetHtml(){
  const {state}=golfRound.engine,{holes,par}=MiniGolf,best=savedActivityBests.golf9;
  const rows=holes.map((hole,i)=>'<tr'+(i===state.hole&&state.phase!=='done'?' class="now"':'')+'><td>'+(i+1)+'</td><td>'+hole.name+
    '</td><td>'+hole.par+'</td><td>'+(state.card[i]||'–')+'</td></tr>').join('');
  const played=holes.reduce((sum,hole,i)=>sum+(state.card[i]?hole.par:0),0);
  const scored=state.card.reduce((sum,n)=>sum+(n||0),0);
  return '<h2>'+(state.phase==='done'?'Round complete':'Scorecard')+'</h2>'+
    (state.phase==='done'?'<p><strong>'+state.total+' strokes · '+golfVersus(state.total-par)+' to par</strong>'+(best?' · Best '+best:'')+'</p>':
      best?'<p>Best nine: '+best+' strokes.</p>':'')+
    '<table><thead><tr><th>#</th><th>Hole</th><th>Par</th><th>You</th></tr></thead><tbody>'+rows+
    '<tr><td></td><td><strong>Total</strong></td><td>'+par+'</td><td><strong>'+(scored||'–')+(played?' ('+golfVersus(scored-played)+')':'')+'</strong></td></tr></tbody></table>'+
    '<p class="golf-fine">Lane shapes and places, the stream and the walks are traced from sheet EHA1.1, the preliminary hillside activities exhibit (June 25, 2026) in the City packet, p. 97, shown there for reference only. It draws about 36 lanes. The choice of nine, their order, names, pars, surface heights, rocks, moving parts and pipe behavior are illustrative.</p>';
}
function golfReadout(){
  const play=golfRound,{state}=play.engine,hole=MiniGolf.holes[state.hole];
  gameText('golfSource','Lane traced from City exhibit EHA1.1');
  gameText('golfTitle','Hole '+(state.hole+1)+' of 9 · '+hole.name);
  gameText('golfScore','Par '+hole.par+' · Strokes '+state.strokes+' · Total '+state.total);
  gameText('golfNote',play.walk?'Walking to the next tee…':state.message);
  gameText('golfAction',play.walk?'Skip walk':state.phase==='done'?'Play again':state.phase==='holed'?
    state.hole===8?'Finish':'Next hole':state.phase==='rolling'?'Rolling…':'Putt');
  $('golfAction').disabled=state.phase==='rolling';
  const locked=state.phase!=='aim'||Boolean(play.walk);
  $('golfPower').disabled=$('golfLeft').disabled=$('golfRight').disabled=locked;
  if(Number($('golfPower').value)!==state.power)$('golfPower').value=state.power;
  gameText('golfPowerValue',Math.round(state.power));
  gameText('golfView','View: '+{follow:'ball',hole:'hole',course:'hill'}[play.view]);
  const sheet=$('golfSheet'),key=play.card?[state.hole,state.phase,state.card.join()].join('/'):'';
  if(sheet.dataset.key!==key){
    sheet.dataset.key=key;sheet.hidden=!key;
    sheet.innerHTML=key?golfSheetHtml():'';
  }
}
// Capture phase, so the walking controls never see keys used on the course.
window.addEventListener('keydown',event=>{
  if(!golfRound||$('dialog').open||event.metaKey||event.ctrlKey||event.altKey)return;
  const key=event.key.toLowerCase(),tag=event.target.tagName;
  const take=()=>{event.preventDefault();event.stopImmediatePropagation();};
  if(key==='arrowleft'||key==='a'){take();golfAim(-(event.shiftKey?.006:.03));}
  else if(key==='arrowright'||key==='d'){take();golfAim(event.shiftKey?.006:.03);}
  else if(key==='arrowup'||key==='w'){take();golfPowerBy(2);}
  else if(key==='arrowdown'||key==='s'){take();golfPowerBy(-2);}
  else if((key===' '||key==='enter')&&tag!=='BUTTON'){take();if(!event.repeat)golfAct();}
  else if(key==='v'){take();golfCycleView();}
  else if(key==='escape'){take();golfEnd();activityMenu();}
  else if(walkKeys.has(key)||key==='b'||key==='f')take();
},true);
