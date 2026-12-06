/* Eye-level detail uses the planner's existing coordinates, in feet. */
function terrainStep(axis,value,detailed){
  if(!detailed)return value>=-80&&value<192?4:16;
  if(axis==='x')return value>=-560&&value<176?4:16;
  return value>=-128&&value<1280?4:16;
}

function terrainAxes(start,span,axis,detailed){
  const values=[];
  for(let point=start;point<start+span;point+=terrainStep(axis,point,detailed))values.push(point);
  return [...values,start+span];
}

function meshElevation(x,y,sample,detailed){
  const dx=terrainStep('x',x,detailed),dy=terrainStep('y',y,detailed);
  const left=Math.floor(x/dx)*dx,top=Math.floor(y/dy)*dy;
  const u=(x-left)/dx,v=(y-top)/dy;
  const a=sample(left,top),d=sample(left+dx,top+dy);
  return v>=u?a*(1-v)+sample(left,top+dy)*(v-u)+d*u:
    a*(1-u)+sample(left+dx,top)*(u-v)+d*v;
}

function routePalette(afternoon){
  return afternoon?{sun:0xffd096,sky:0xd6e5f1,ground:0xc8bc94,position:[-1510,790,1040],
    skyTop:'#78a5c7',skyHorizon:'#efd9b9',fog:0xd8d8cc,intensity:2.36,ambient:1.44}:
    {sun:0xfff5e3,sky:0xe4efff,ground:0xb8b3a2,position:[-1070,1770,760],
    skyTop:'#76a8d1',skyHorizon:'#cadddf',fog:0xc9dce0,intensity:2.05,ambient:1.83};
}

function routePavementDetails(ground,face){
  const onRoute=([x,y])=>x>-530&&x<240&&y>-120&&y<1220;
  const edgeLerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  if(layers.walk){
    for(const edges of [...neighborhood.sidewalks,...highlanderSidewalks]){
      let run=0,next=5;
      for(const tile of pavementTiles(edges)){
        const [a,b,c,d]=tile,start=mid(a,d),end=mid(b,c),length=dist(start,end);
        if(length<.001)continue;
        while(next<=run+length){
          const t=(next-run)/length,tail=Math.min(1,t+.072/length);
          const p=edgeLerp(a,b,t),q=edgeLerp(d,c,t);
          if(onRoute(mid(p,q))&&tail>t){
            const joint=[p,edgeLerp(a,b,tail),edgeLerp(d,c,tail),q];
            ground(joint,'#a5a297',undefined,'concrete');
            face(joint.map(v=>[...v,.016]),'#a9a69b','detail');
          }
          next+=5;
        }
        run+=length;
      }
    }
  }
  if(!layers.streets)return;
  const drives=[frontPaving3D().crossing,...neighborHomes.map(h=>h.drive)]
    .map(ring=>({ring,center:centerOf(ring),sides:edges(ring)}));
  const curbHeight=p=>{
    let height=.34;
    for(const drive of drives){
      if(dist(p,drive.center)>70)continue;
      if(inside(p,drive.ring))return .045;
      const offset=nearestOnEdges(p,drive.sides).length;
      height=Math.min(height,.045+Math.min(offset/4,1)*.295);
    }
    return height;
  };
  const crossings=streetSurfaces.filter(([ring])=>ring.some(onRoute)).map(([ring,...holes])=>{
    const X=ring.map(p=>p[0]),Y=ring.map(p=>p[1]);
    return {ring,holes,minX:Math.min(...X),maxX:Math.max(...X),minY:Math.min(...Y),maxY:Math.max(...Y)};
  });
  const onPaving=([x,y])=>crossings.some(({ring,holes,minX,maxX,minY,maxY})=>
    x>minX&&x<maxX&&y>minY&&y<maxY&&inside([x,y],ring)&&!holes.some(hole=>inside([x,y],hole)));
  const curb=(a,b,insideRoad)=>{
    const length=dist(a,b);
    if(length<.1)return;
    const n=[(b[1]-a[1])/length,(a[0]-b[0])/length];
    if(dist(mid(a,b),insideRoad)<dist(mid(a,b).map((v,i)=>v+n[i]),insideRoad)){n[0]*=-1;n[1]*=-1}
    const count=Math.ceil(length/2.8);
    for(let i=0;i<count;i++){
      const p=edgeLerp(a,b,i/count),q=edgeLerp(a,b,(i+1)/count),m=mid(p,q);
      if(!onRoute(m)||onPaving([m[0]-n[0]*1.2,m[1]-n[1]*1.2]))continue;
      const tp=curbHeight(p),tq=curbHeight(q);
      const at=(v,offset,h)=>[v[0]+n[0]*offset,v[1]+n[1]*offset,h];
      const bevel=.105;
      const frontP=at(p,.018,Math.max(.014,tp-bevel));
      const frontQ=at(q,.018,Math.max(.014,tq-bevel));
      const lipP=at(p,-.12,tp),lipQ=at(q,-.12,tq);
      const backP=at(p,-.48,tp-.025),backQ=at(q,-.48,tq-.025);
      ground([p,q,at(q,.57,0).slice(0,2),at(p,.57,0).slice(0,2)],'#9c9d93',undefined,'concrete');
      face([[...p,.006],[...q,.006],frontQ,frontP],'#92958e','detail');
      face([frontP,frontQ,lipQ,lipP],'#c0beb4','detail');
      face([lipP,lipQ,backQ,backP],'#cbc8ba','detail');
      face([backP,backQ,at(q,-.48,-.075),at(p,-.48,-.075)],'#989991','detail');
    }
  };
  for(const {sides} of neighborhood.roads.filter(r=>r.name!=='Junction')){
    for(const side of sides){
      const other=sides[1-sides.indexOf(side)];
      const opposing=openEdges(other);
      for(const [a,b] of openEdges(side))curb(a,b,nearestOnEdges(mid(a,b),opposing).hit);
    }
  }
  // Approximate curb faces along the traced continuation toward the clubhouse.
  const path=oldeHighlanderRoad.path.filter(([,y])=>y<1240);
  for(const [a,b] of openEdges(path)){
    const length=dist(a,b),n=[(b[1]-a[1])/length,(a[0]-b[0])/length];
    for(const side of [-1,1]){
      const offset=p=>p.map((v,i)=>v+n[i]*oldeHighlanderRoad.width*.5*side);
      curb(offset(a),offset(b),mid(a,b));
    }
  }
}

function routeTree(tree,index,terrain,polygon,season){
  const [x,y,width,height,style,depth=width]=tree;
  const evergreen=['evergreen','spruce','cedar'].includes(style),low=style==='shrub';
  const leafless=!evergreen&&(season==='leaf-off'||style==='bare'&&season!=='summer')&&!low;
  const z=terrain(x,y)-.12,random=n=>(Math.sin(n*91.713+x*17.3+y*63.23)*.5+.5);
  const uv=[[0,0],[1,0],[1,1],[0,1]], bark=['#5c5245','#786d57','#6d6050','#4b5143'];
  function branch(a,b,base,tip){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const length=Math.hypot(dx,dy,dz)||1,flat=Math.hypot(dx,dz);
    const side=flat>.001?[dz/flat,0,-dx/flat]:[1,0,0];
    const normal=[dy*side[2]/length,(dz*side[0]-dx*side[2])/length,-dy*side[0]/length];
    const ring=(p,i,r)=>{
      const t=i*Math.PI/3;
      return p.map((v,k)=>v+r*(Math.cos(t)*side[k]+Math.sin(t)*normal[k]));
    };
    for(let k=0;k<6;k++)polygon([ring(a,k,base),ring(a,k+1,base),ring(b,k+1,tip),ring(b,k,tip)],bark[k%4]);
  }
  const foot=[x,z,y],hub=[x+width*.044,z+height*.43,y-width*.037];
  branch(foot,hub,Math.max(.11,width*(low?.018:.043)),width*.024);
  branch(hub,[x-width*.056,z+height*(leafless?.985:.92),y+depth*.014],width*.024,width*.0045);
  const leafMap=evergreen?'pine':style==='gold'&&season!=='summer'?'gold':'leaves';
  function lobe(cx,cy,cz,r,h,k){
    // A radial leaf cluster gives the crown thickness from orbit and eye level.
    const tone=evergreen?['#9bb191','#7b9a79','#a7ba9a']:['#c9d99c','#9db67c','#bcca85'];
    const tint=tone[(k+index)%3];
    for(let j=0;j<3;j++){
      const angle=j*Math.PI/3+k*2.4,dx=Math.cos(angle)*r,dz=Math.sin(angle)*r*depth/width;
      const tilt=(random(k+j)-.52)*r;
      polygon([[cx-dx,cz-h,cy-dz],[cx+dx,cz-h+tilt,cy+dz],
        [cx+dx,cz+h+tilt,cy+dz],[cx-dx,cz+h,cy-dz]],tint,leafMap,true,uv);
    }
    polygon([[cx-r,cz,cy-r*.65],[cx+r,cz+h*.21,cy-r*.65],
      [cx+r,cz+.03,cy+r*.65],[cx-r,cz-h*.22,cy+r*.65]],tint,leafMap,true,uv);
  }
  if(evergreen){
    const levels=style==='cedar'?8:9;
    for(let j=0;j<levels;j++){
      const t=j/(levels-1),radius=width*(style==='cedar'?.39:.47)*(1-.86*t);
      const elevation=z+height*(.18+t*.77);
      for(let k=0;k<4;k++){
        const a=k*Math.PI/2+j*1.94+index*.38;
        const ex=x+Math.cos(a)*radius*.71,ey=y+Math.sin(a)*radius*.68;
        lobe(ex,ey,elevation+(random(k+j)*.045-.023)*height,radius*.64,height*(.12-.075*t),j*4+k);
      }
    }
    return;
  }
  const count=low?5:8;
  for(let j=0;j<count;j++){
    const a=j*2.39996+index,variation=random(j);
    const reach=width*(.24+variation*.17),cx=x+Math.cos(a)*reach,cy=y+Math.sin(a)*reach*depth/width;
    const tip=[cx,z+height*(.61+variation*.32),cy], joint=[x+(cx-x)*.55,z+height*.55,y+(cy-y)*.52];
    branch(hub,joint,width*.018,width*.010);
    branch(joint,tip,width*.010,width*.0038);
    if(leafless){
      for(let k=0;k<4;k++){
        const t=(k+1)/5,q=joint.map((v,i)=>v+(tip[i]-v)*t);
        const end=[q[0]+Math.cos(a+k*1.86)*width*.17,q[1]+height*(.08+random(k+j)*.09),q[2]+Math.sin(a+k*1.86)*depth*.17];
        branch(q,end,width*.0065,width*.0018);
      }
    }else lobe(cx,cy,tip[1],width*(.27+variation*.085),height*(low?.34:.235),j);
  }
  if(!leafless)lobe(x,y,z+height*.79,width*.32,height*.25,count);
}

function createRideModel(T){
  const group=new T.Group(),fork=new T.Group(),frontWheel=new T.Group();
  const mat=(color,roughness=.76,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const frame=mat(0x287e78,.36,.35),rubber=mat(0x202728),rim=mat(0x85938e,.38,.55);
  const gunmetal=mat(0x343e40,.44,.35),jacket=mat(0x334e4b),skin=mat(0xad816b);
  const pants=mat(0x364d61),shoes=mat(0x293135),soles=mat(0xc9c6bc);
  const tubeGeometry=new T.CylinderGeometry(1,1,1,9);
  const up=new T.Vector3(0,1,0), from=new T.Vector3(), to=new T.Vector3(), axis=new T.Vector3();
  const xyz=([r,f,z])=>[-r,z,f];
  function makeTube(parent,material){
    const model=new T.Mesh(tubeGeometry,material);parent.add(model);
    return (a,b,radius)=>{
      from.set(...xyz(a));to.set(...xyz(b));axis.subVectors(to,from);
      model.position.copy(from).addScaledVector(axis,.5);
      model.quaternion.setFromUnitVectors(up,axis.clone().normalize());
      model.scale.set(radius,axis.length(),radius);
    };
  }
  const tube=(p,a,b,r,m)=>makeTube(p,m)(a,b,r);
  const crank=[0,1.04,1.01],head=[0,2.29,3.31],seat=[0,.29,3.06];
  for(const [a,b,r] of [[crank,head,.092],[head,seat,.089],[seat,crank,.075],
    [crank,[0,-.95,1.11],.058],[seat,[0,-.95,1.11],.059]])tube(group,a,b,r,frame);
  group.add(fork);fork.position.set(0,0,2.22);
  const axle=[0,.64,1.12];
  frontWheel.position.set(...xyz(axle));fork.add(frontWheel);
  for(const [radius,thickness,material] of [[1.035,.078,rubber],[.971,.029,rim]]){
    const tire=new T.Mesh(new T.TorusGeometry(radius,thickness,9,44),material);
    tire.rotation.y=Math.PI/2;frontWheel.add(tire);
  }
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12;
    tube(frontWheel,[(i%2-.5)*.27,0,0],[0,.964*Math.cos(angle),.964*Math.sin(angle)],.009,rim);
  }
  tube(fork,[-.31,.64,1.12],[.31,.64,1.12],.08,gunmetal);
  const stem=[0,.23,3.85];
  tube(fork,[0,0,3.25],stem,.086,rim);
  for(const side of [-1,1]){
    tube(fork,[side*.17,.08,2.86],[side*.17,.64,1.12],.064,gunmetal);
    const bend=[side*.68,.20,3.9],grip=[side*1.14,.07,3.91];
    tube(fork,stem,bend,.056,rim);
    tube(fork,bend,grip,.056,rim);
    tube(fork,[side*.88,.12,3.914],[side*1.24,.052,3.914],.098,rubber);
    tube(fork,[side*.83,.21,3.83],[side*1.07,.43,3.8],.038,rim);
    const cable=new T.TubeGeometry(new T.CatmullRomCurve3([
      [side*.86,.18,3.85],[side*.47,.66,3.65],[side*.10,.57,3.08],[side*.16,.13,2.74]
    ].map(p=>new T.Vector3(...xyz(p)))),16,.022,5,false);
    fork.add(new T.Mesh(cable,rubber));
  }
  const limbs=[-1,1].map(side=>({
    side,thigh:makeTube(group,pants),shin:makeTube(group,pants),
    shoe:makeTube(group,shoes),sole:makeTube(group,soles),
    pedal:makeTube(group,gunmetal),crankArm:makeTube(group,rim),
    arm:makeTube(group,jacket),forearm:makeTube(group,skin),hand:makeTube(fork,gunmetal)
  }));
  group.visible=false;
  function update(view){
    group.visible=view.active&&view.mode==='bike';
    if(!group.visible)return;
    const rise=view.sprintBlend||0;
    const lean=-view.steer*Math.min(view.speed/28,1)*.095+Math.sin(view.pedalAngle)*rise*.033;
    group.position.set(view.point[0],view.ground+.03,view.point[1]);
    group.rotation.set(0,view.yaw,lean,'YXZ');
    const turn=-view.steer*.25;
    fork.rotation.y=turn;
    frontWheel.rotation.x=-view.wheelAngle;
    for(const leg of limbs){
      const {side}=leg,t=view.pedalAngle+(side===1?Math.PI:0);
      const ankle=[side*.57,1.04+Math.cos(t)*.54,1.01+Math.sin(t)*.54];
      const knee=[side*.48,1.01+Math.cos(t)*.38+rise*.15,2.19+Math.sin(t)*.31+rise*.25];
      const toe=[side*.57,ankle[1]+.59,ankle[2]-.05];
      leg.thigh([side*.46,.04+rise*.26,3.07+rise*.43],knee,.29);
      leg.shin(knee,ankle,.22);
      leg.shoe([side*.57,ankle[1]-.15,ankle[2]],toe,.176);
      leg.sole([side*.57,ankle[1]-.16,ankle[2]-.112],[side*.57,toe[1],toe[2]-.105],.135);
      leg.crankArm([side*.28,crank[1],crank[2]],[side*.42,ankle[1],ankle[2]-.17],.065);
      leg.pedal([side*.40,ankle[1],ankle[2]-.185],[side*.76,ankle[1],ankle[2]-.185],.083);
      const elbow=[side*.95,.41+rise*.19,3.90+rise*.14],grip=[side*1.07,.083,4];
      const hand=[grip[0]*Math.cos(turn)-grip[1]*Math.sin(turn),
        2.22+grip[0]*Math.sin(turn)+grip[1]*Math.cos(turn),grip[2]];
      leg.arm([side*.72,-.25+rise*.44,4.31+rise*.44],elbow,.188);
      leg.forearm(elbow,hand,.136);
      leg.hand([side*.92,.11,4.015],[side*1.19,.07,4.015],.116);
    }
  }
  return {group,update};
}
