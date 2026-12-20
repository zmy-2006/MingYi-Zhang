// Longitudinal and lateral dimensions are in millimetres until projection.
// The profiles illustrate the planner's inputs. They are not measurements.
(() => {
  'use strict';
  const stations = [180,830,1480,2130,2780];
  const limits = { halfTrack:1700, halfCarBand:240, wall:20, outer:250, inner:170, firstScreen:340 };
  const sides = [1,0,-1];
  const rivals = [1,-1];
  const start = -2170, finish = 3880;
  const lerp = (a,b,t) => a + (b-a)*t;
  const smooth = (a,b,x) => {
    let t=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
  };
  const bend = s => 278*Math.sin((s-650)/1210);
  const plan = s => bend(s) - 162*smooth(140,-1840,s) + 30*Math.sin(s/730);
  const offset = (s,side) => side*(745 + 188*smooth(280,2660,s+(side>0?220:-160)))+18*Math.sin(s/860);
  const center = side => s => bend(s)+offset(s,side);
  const envelope = (s,side) => {
    let max=-Infinity, min=Infinity;
    for(let x=s-600;x<=s+600;x+=100){
      const d=offset(x,side);
      min=Math.min(min,d); max=Math.max(max,d);
    }
    return [bend(s)+min-limits.halfCarBand,bend(s)+max+limits.halfCarBand];
  };
  // The available intervals already include obstacle clearance and wall margins.
  function interval(s,side){
    const edge=limits.halfTrack-limits.wall;
    if(side===1) return [envelope(s,1)[1]+limits.outer,bend(s)+edge];
    if(side===-1) return [bend(s)-edge,envelope(s,-1)[0]-limits.outer];
    return [envelope(s,-1)[1]+limits.inner,envelope(s,1)[0]-limits.inner];
  }
  const widths=sides.map(side=>Math.min(...stations.map(s=>{
    const [lo,hi]=interval(s,side);
    return hi-lo;
  })));
  const meters = width => (width/1000).toFixed(2);
  const feasible = sides.filter((_,i)=>widths[i]>limits.firstScreen);
  const round = n => Math.round(n*100)/100;
  function figure({phase=1,mobile=false,chinese=false,station=null,animate=false}={}) {
    const tr=(en,zh)=>chinese ? zh : en;
    const [w,h]=mobile?[414,524]:[1120,395];
    const dx=mobile ? .064 : .135;
    const dy=mobile?dx:dx*Math.sin(34.5*Math.PI/180);
    // Phone view faces forward along the track. Positive offsets stay on the left.
    const pt=(s,d)=> mobile?[round(207-d*dy),round(328-s*dx)]:
                             [round(405+s*dx),round(200-d*dy)];
    const line=(a,b,color,width=1,extra='')=>
      `<path d="M${a}L${b}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
    const coords=(a,b,f)=>{
      const n=Math.max(2,Math.ceil(Math.abs(b-a)/50));
      let result=[];
      for(let i=0;i<=n;i++){const x=lerp(a,b,i/n); result.push(pt(x,f(x)));}
      return result.join('L');
    };
    function trace(a,b,f,color,width,extra=''){
      return `<path d="M${coords(a,b,f)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;
    }
    const fill=(a,b,lo,hi,color,opacity=1)=>
      `<path d="M${coords(a,b,lo)}L${coords(b,a,hi)}Z" fill="${color}" opacity="${opacity}"/>`;
    function car(s,side,alpha=1){
      const f=side?center(side):plan;
      const [x,y]=pt(s,f(s));
      const angle=Math.atan2((f(s-2)-f(s+2))*dy,4*dx)*180/Math.PI-(mobile?90:0);
      const size=round(640*dx);
      const id=side===0?1:side>0?3:2;
      const reveal = alpha < 1 && phase === 0 ? 'class="forecast-car" style="animation-delay:' + round((s+600)*.00025) + 's"' : '';
      return `<image ${reveal} href="assets/images/method/${mobile?'top':'car'}-${id}.webp" width="${size}" height="${size}" x="${-size/2}" y="${-size/2}" opacity="${alpha}" transform="translate(${x},${y}) rotate(${round(angle)})"/>`;
    }
    const ink='#202328', slate='#77828e', blue='#006edc';
    const subscripts='₁₂₃₄₅';
    const names=tr(['Left gap','Middle gap','Right gap'],['左侧间隙','中间间隙','右侧间隙']);
    const widthAt=i=>sides.map(k=>{
      const [lo,hi]=interval(stations[i],k);
      return hi-lo;
    });
    const current=station===null ? widths : widthAt(station);
    const report=values=>names.map((name,i)=>name+' '+meters(values[i])+' m').join(' / ');
    const mark=i=>'s'+subscripts[i];
    let handles='';
    let track='', occupied='', lanes='', lines='', cars='', labels='';
    for(const k of rivals){
      const curb=s=>bend(s)+k*limits.halfTrack;
      const outside=s=>curb(s)+k*70;
      const a=-3020,b=4100;
      track+=fill(a,b,curb,outside,'#f8f9fa');
      for(let s=a;s<b;s+=282) track+=fill(s,s+141,curb,outside,'#a2a7ab');
      track+=trace(a,b,curb,'#50555b',1.4);
      track+=trace(a,b,outside,'#7f848a',.85);
      track+=trace(a,b,s=>curb(s)+k*99,'#ccd1d5',.8);

      const origin=-510+k*92;
      const profile=center(k);
      occupied+=fill(origin,finish,s=>envelope(s,k)[0],s=>envelope(s,k)[1],'#e8ebef');
      occupied+=trace(origin,finish,profile,slate,1.65,'stroke-dasharray="6 8"');
      if(phase===0){
        const noise=[38,-32,14,-39,44,28,-34,10];
        occupied+=trace(origin-2070,origin,profile,'#7b838b',1.55,'class="gap-trace" pathLength="1"');
        noise.forEach((d,i)=>{
          const s=origin-2070+i*226;
          const [cx,cy]=pt(s,profile(s)+k*d);
          occupied+=`<circle cx="${cx}" cy="${cy}" r="${mobile?3.5:4}" fill="#566272" stroke="white" stroke-width="1.15"/>`;
        });
      }
      const count=phase===0?6:5;
      for(let j=0;j<count;j++){
        const s=phase===0?origin+623*(j+1):505+j*650;
        cars+=car(s,k,(phase===0 ? .60 : .37)-j*.045);
      }
      cars+=car(origin,k);
    }
    cars+=car(start,0);
    // Project the same three open intervals into the plan view. In this example
    // only the middle one survives the first width screen.
    if(phase>0){
      for(const k of sides){
        const selected=feasible.includes(k);
        const lead=start+140;
        function edge(s,index){
          const t=smooth(lead,-480,s);
          const entry=plan(s)+(index-.5)*(selected&&phase===2?880*smooth(lead,lead+700,s):0);
          return lerp(entry,interval(s,k)[index],t);
        }
        const lo=s=>edge(s,0), hi=s=>edge(s,1);
        const mid=s=>(lo(s)+hi(s))*.5;
        const shade=phase===1?'#9baabe':'#b7c2cf';
        const strong=selected?'#459ee9':shade;
        lanes+=fill(lead,finish,lo,hi,selected?'#c5eaff':'#dce4ee',selected ? .79 : phase===1 ? .69 : .27);
        for(const f of [lo,hi]) lanes+=trace(lead,finish,f,strong,selected?1.65:1.2);
        if(phase===1){
          lanes+=trace(lead,finish,mid,selected?blue:'#7a8da5',selected?2.15:1.65,'stroke-dasharray="10 6"');
        }
      }
      if(phase===1) {
        stations.forEach((s,i)=>{
          const active=station===i;
          if(active)lines+=line(pt(s,bend(s)-1700),pt(s,bend(s)+1700),blue,2.1);
          else lines+=line(pt(s,bend(s)-1700),pt(s,bend(s)+1700),'#959fac',1.1,'stroke-dasharray="3 5"');
          const [x,y]=pt(s,bend(s)+2020);
          const [a,b]=pt(s-323,bend(s)+2220);
          const [u,v]=pt(s+323,bend(s)-1790);
          const alt=tr('Station ','截面 ')+mark(i)+' · '+report(widthAt(i));
          handles+=`<g class="sample" role="button" tabindex="0" data-index="${i}" aria-label="${alt}" aria-pressed="${active}">
            <rect x="${Math.min(a,u)}" y="${Math.min(b,v)}" width="${Math.abs(a-u)}" height="${Math.abs(b-v)}" fill="transparent"/>
            <text class="station" x="${x}" y="${y+4}" text-anchor="middle">${mark(i)}</text></g>`;
          for(const k of sides){
            const [lo,hi]=interval(s,k);
            const color=active?blue:feasible.includes(k)?'#1675c5':'#607183';
            lines+=line(pt(s,lo),pt(s,hi),color,1.75);
            for(let d of [lo,hi]) lines+=line(pt(s-39,d),pt(s+39,d),color,1.7);
          }
        });
      }else{
        lines+=trace(start,finish,plan,'#fff',8);
        lines+=trace(start,finish,plan,blue,4.4,'pathLength="1" class="gap-trace"');
      }
    }

    function callout(x,y,heading,value,color) {
      const anchor=mobile?'middle':'start';
      const offset=value ? (mobile?0:-4) : (mobile?19:6);
      return `<g text-anchor="${anchor}" fill="${color}">
        <text x="${x}" y="${y+offset}" class="diagram-label">${heading}</text>
        ${value?`<text x="${x}" y="${y+(mobile?32:28)}" class="measure">${value}<tspan dx="5" class="unit">m</tspan></text>`:''}
      </g>`;
    }
    for(const [i,k] of sides.entries()){
      if(phase===0&&!k)continue;
      const prediction=phase===0;
      const emphasized=!prediction&&feasible.includes(k);
      const label=prediction?tr('Rival ','对手车 ')+(k>0?'03':'02'):names[i];
      const value=prediction?'':meters(current[i]);
      const at=prediction?3720:3350, depth=prediction?center(k)(at):interval(at,k).reduce((a,b)=>(a+b)/2);
      const [x,y]=pt(at,depth);
      const color=emphasized?blue:ink;
      const rule=emphasized?'#3797ec':'#adb6c0';
      if(mobile){
        const lx=207-k*(prediction?72:112);
        labels+=line([x,y-7],[lx,67],rule,1.25);
        labels+=callout(lx,21,label,value,color);
      }else{
        labels+=line([x+10,y],[971,y],rule,1.15);
        labels+=callout(988,y,label,value,color);
      }
    }

    const fade=mobile?'x1="0" y1="510" x2="0" y2="66"':'x1="0" x2="952" y1="0" y2="0"';
    const content=`
      <defs>
        <linearGradient id="planFade" gradientUnits="userSpaceOnUse" ${fade}>
          <stop stop-color="white" stop-opacity="0"/>
          <stop offset=".092" stop-color="white"/>
          <stop offset=".86" stop-color="white"/>
          <stop offset="1" stop-color="white" stop-opacity="0"/>
        </linearGradient>
        <mask id="planEdges" x="0" y="0" width="${w}" height="${h}" maskUnits="userSpaceOnUse">
          <rect width="${w}" height="${h}" fill="url(#planFade)"/>
        </mask>
      </defs>
      <g class="${animate?'revealed':''}">
        <g mask="url(#planEdges)">
          <g>${track}${occupied}</g>
          <g class="plan-layer">${lanes}${lines}</g>
          <g>${cars}</g>
        </g>
        <g class="label-layer">${labels}</g>
        ${handles}
      </g>`;
    const title=phase===0 ?
      tr('Predicted motion of two rivals on a bend.', '弯道上两辆对手车的运动预测。') :
      tr('Illustrative gap widths. ', '示例间隙宽度。') + report(current) +
      tr('. Middle corridor selected.', '，选择中间通道。');
    return {w,h,content,title};
  }
  const svg = document.getElementById('plan');
  const steps = [...document.querySelectorAll('#method .steps button')];
  const detail = document.getElementById('step-copy');
  const narrow = matchMedia('(max-width:740px)');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  let phase=steps.findIndex(b=>b.getAttribute('aria-pressed')==='true');
  let station=null;
  let ready=false;
  function render(animate=false){
    if(!ready)return;
    const {w,h,content,title}=figure({
      mobile:narrow.matches, chinese:document.documentElement.lang.startsWith('zh'),
      phase,station,animate:animate&&!reduce.matches
    });
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    svg.setAttribute('role',phase===1?'group':'img');
    svg.setAttribute('aria-label',title);
    svg.innerHTML=content;
    detail.textContent=steps[phase].lastElementChild.textContent;
  }
  function inspect(event){
    const target=event.target.closest('.sample');
    if(!target)return;
    if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
    event.preventDefault();
    const i=Number(target.dataset.index);
    station=station===i?null:i;
    render();
    if(event.type==='keydown')svg.querySelectorAll('.sample')[i].focus({preventScroll:true});
  }
  svg.addEventListener('click',inspect);
  svg.addEventListener('keydown',inspect);
  steps.forEach((button,index)=>{
    button.addEventListener('click',()=>{
      station=null; phase=index;
      steps.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===phase)));
      render(true);
    });
  });
  document.addEventListener('topogap:language',()=>render());
  narrow.addEventListener('change',()=>render());
  // Wait until the diagram is near the viewport before fetching car artwork.
  const nearby = new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (ready) return;
    ready = true;
    render();
  }, {rootMargin:'240px 0px'});
  nearby.observe(svg);
  const entrance = new IntersectionObserver(([entry], observer) => {
    if (entry.intersectionRatio < 0.28) return;
    observer.disconnect();
    ready = true;
    if (!reduce.matches && station === null) svg.querySelector(':scope > g')?.classList.add('revealed');
    if (!svg.firstChild) render(true);
  }, {threshold:0.28});
  entrance.observe(svg);
})();
