'use strict';

lab.apps.physics = root => {
  const definitions=[
    ['gravity','重力（m/s²）',0,25,.1,9.8],
    ['mass','質量（kg）',.1,12,.1,2],
    ['speed','初速度（m/s）',1,28,.5,18],
    ['angle','発射角（°）',0,85,1,48],
    ['friction','摩擦係数',0,1,.01,.12]
  ];
  const params=Object.fromEntries(definitions.map(([name,,,,,value])=>[name,value]));
  let mode='projectile';
  let running=false;
  let frame=0;
  let last=0;
  let elapsed=0;
  let peak=0;
  let hits=0;
  let bodies=[];
  let collisionLatch=false;
  let trace=[];
  let lastTrace=0;
  const world={w:80,h:36};
  const radius=1.15;
  root.innerHTML=`<div class="split"><section class="panel stack"><h2>実験条件</h2>
    ${lab.field('現象','<select id="phenomenon"><option value="projectile">放物運動</option><option value="fall">自由落下</option><option value="collision">衝突</option></select>')}
    ${definitions.map(([name,label,min,max,step,value])=>`<label class="field" data-physics-field="${name}"><span>${label} <output for="physics-${name}" id="value-${name}">${value}</output></span><input type="range" id="physics-${name}" data-param="${name}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`).join('')}
    <label class="check"><input id="show-trace" type="checkbox" checked> 軌跡を表示</label>
    <div class="row"><button class="primary" id="start-physics">再生</button><button id="reset-physics">初期化</button></div>
    <p class="muted" id="physics-note"></p></section>
    <section class="panel"><h2>運動の観察</h2><div id="measurements" class="metrics"></div>
    <canvas class="canvas" width="800" height="380" aria-label="物体の運動と軌跡"></canvas>
    <p class="status" id="physics-status" aria-live="polite"></p></section></div>`;
  const get=id=>root.querySelector('#'+id);
  const canvas=root.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  const point=p=>[28+p.x*9.25,352-p.y*9.25];
  function draw(){
    ctx.fillStyle='#f4f8ff';ctx.fillRect(0,0,800,380);
    ctx.strokeStyle='#d6e1ef';ctx.fillStyle='#465776';ctx.font='13px sans-serif';
    for(let x=0;x<=world.w;x+=10){
      const [px,y]=point({x,y:0});ctx.beginPath();ctx.moveTo(px,20);ctx.lineTo(px,y);ctx.stroke();ctx.fillText(x+' m',px-9,y+19);
    }
    for(let y=5;y<=world.h;y+=5){
      const [px,py]=point({x:0,y});ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(768,py);ctx.stroke();
    }
    ctx.strokeStyle='#526682';ctx.beginPath();ctx.moveTo(28,352);ctx.lineTo(769,352);ctx.stroke();
    if(get('show-trace').checked) {
      trace.forEach((path,i)=>{
        ctx.strokeStyle=i?'#bf631e':'#2456be';ctx.lineWidth=2;
        ctx.beginPath();path.forEach((p,j)=>{const [x,y]=point(p);if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();ctx.lineWidth=1;
      });
    }
    bodies.forEach((p,i)=>{
      const [x,y]=point(p);ctx.beginPath();ctx.arc(x,y,radius*9.25,0,Math.PI*2);ctx.fillStyle=i?'#e38939':'#2456be';ctx.fill();
    });
    const values=[elapsed.toFixed(2)+' s',Math.hypot(bodies[0].vx,bodies[0].vy).toFixed(1)+' m/s',mode==='collision'?hits+' 回':peak.toFixed(1)+' m'];
    get('measurements').querySelectorAll('strong').forEach((el,i)=>el.textContent=values[i]);
  }
  function reset(){
    pause();
    elapsed=0;hits=0;lastTrace=0;collisionLatch=false;
    if(mode==='collision')bodies=[{x:13,y:radius,vx:params.speed,vy:0},{x:43,y:radius,vx:0,vy:0}];
    else if(mode==='fall')bodies=[{x:40,y:29,vx:0,vy:0}];
    else {
      const angle=params.angle*Math.PI/180;
      bodies=[{x:6,y:radius,vx:params.speed*Math.cos(angle),vy:params.speed*Math.sin(angle)}];
    }
    peak=Math.max(0,bodies[0].y-radius);
    trace=bodies.map(p=>[{x:p.x,y:p.y}]);
    get('measurements').innerHTML=lab.metric('経過時間','')+lab.metric('青い物体の速さ','')+lab.metric(mode==='collision'?'物体同士の衝突':'最高点（地面基準）','');
    root.querySelectorAll('[data-physics-field]').forEach(el=>{
      const key=el.dataset.physicsField;
      el.hidden=mode==='fall'?(key==='speed'||key==='angle'):mode==='collision'&&key==='angle';
    });
    const notes={
      projectile:'再生中に重力・質量・摩擦を変更できます。初速度と角度は次の発射に反映します。',
      fall:'高さ約28 mから落とします。重力、質量、摩擦を再生中に変更できます。',
      collision:'青い物体を静止した橙色の物体に衝突させます。青の質量、重力、床の摩擦を再生中に変更できます。'
    };
    get('physics-note').textContent=notes[mode];
    get('physics-status').textContent='再生すると実験が始まります。';
    draw();
  }
  function step(dt){
    elapsed+=dt;
    if(mode==='collision'){
      for(const p of bodies){
        const deceleration=params.friction*params.gravity*dt;
        p.vx=Math.sign(p.vx)*Math.max(0,Math.abs(p.vx)-deceleration);
        p.x+=p.vx*dt;
        if(p.x<radius||p.x>world.w-radius){p.x=lab.clamp(p.x,radius,world.w-radius);p.vx*=-.73;}
      }
      const [a,b]=bodies;
      if(b.x-a.x<=2*radius){
        const overlap=2*radius-(b.x-a.x);
        a.x-=overlap/2;b.x+=overlap/2;
        if(a.vx>b.vx){
          const otherMass=3;
          const impulse=1.85*(a.vx-b.vx)/(1/params.mass+1/otherMass);
          a.vx-=impulse/params.mass;b.vx+=impulse/otherMass;
          if(!collisionLatch)hits++;
          collisionLatch=true;
        }
      }else collisionLatch=false;
    }else{
      const p=bodies[0];
      const resistance=Math.exp(-params.friction*dt/params.mass);
      p.vx*=resistance;p.vy=p.vy*resistance-params.gravity*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      peak=Math.max(peak,p.y-radius);
      if(p.x<radius||p.x>world.w-radius){p.x=lab.clamp(p.x,radius,world.w-radius);p.vx*= -.70;}
      if(p.y<radius){
        p.y=radius;p.vy=-p.vy*.57;p.vx*=1-params.friction*.65;
        if(p.vy<.65){p.vy=0;if(Math.abs(p.vx)<.65||mode==='fall')p.vx=0;}
      }
    }
    if(elapsed-lastTrace>=.045){
      bodies.forEach((p,i)=>{trace[i].push({x:p.x,y:p.y});if(trace[i].length>600)trace[i].shift();});
      lastTrace=elapsed;
    }
  }
  function pause(){
    running=false;cancelAnimationFrame(frame);last=0;
    get('start-physics').textContent='再生';
  }
  const settled=()=>bodies.every(p=>Math.abs(p.vx)+Math.abs(p.vy)<.001&&p.y<=radius);
  function tick(now){
    if(!running)return;
    if(last){
      const dt=Math.min((now-last)/1000,.055);
      const slices=Math.max(1,Math.ceil(dt/.008));
      for(let i=0;i<slices;i++)step(dt/slices);
    }
    last=now;draw();
    if(elapsed>=40||settled()){
      pause();get('physics-status').textContent=elapsed>=40?'40秒の測定を終了しました。':'物体が静止しました。';return;
    }
    frame=requestAnimationFrame(tick);
  }
  get('phenomenon').onchange=e=>{mode=e.target.value;reset();};
  get('start-physics').onclick=()=>{
    if(running){pause();get('physics-status').textContent='一時停止中';return;}
    if(elapsed>=40||settled())reset();
    running=true;get('start-physics').textContent='停止';get('physics-status').textContent='測定中';frame=requestAnimationFrame(tick);
  };
  get('reset-physics').onclick=reset;
  get('show-trace').onchange=draw;
  root.addEventListener('input',e=>{
    if(!e.target.dataset.param)return;
    const key=e.target.dataset.param;
    params[key]=Number(e.target.value);get('value-'+key).textContent=e.target.value;
    if(elapsed===0&&!running)reset();
  });
  reset();
  return {pause};
};

lab.apps.schedule = root => {
  const weekdays=['月','火','水','木','金','土','日'];
  const subjects=new Map([[1,{name:'数学',count:3}],[2,{name:'英語',count:3}],[3,{name:'理科',count:2}]]);
  let nextId=3;
  let days=new Set([0,1,2,3,4]);
  let periods=5;
  let start='09:00';
  let minutes=50;
  const exclusions=new Set();
  let assignments=new Map();
  const enabled=()=>weekdays.map((_,i)=>i).filter(i=>days.has(i));
  const keys=()=>Array.from({length:periods},(_,p)=>enabled().map(d=>d+'-'+p)).flat();
  root.innerHTML=`<div class="split equal"><section class="panel stack"><h2>科目</h2>
    <form id="add-subject" class="row"><label class="field">科目名<input name="subject" maxlength="30" required placeholder="例：国語"></label><button type="submit">追加</button></form>
    <div id="subject-list"></div></section>
    <section class="panel stack"><h2>授業枠</h2><div class="row" id="days">${weekdays.map((day,i)=>`<label class="check"><input data-day="${i}" type="checkbox" ${i<5?'checked':''}> ${day}</label>`).join('')}</div>
    <div class="fields">${lab.field('1日の授業数','<input id="periods" type="number" min="1" max="12" value="5">')}
    ${lab.field('開始時刻','<input id="start-time" type="time" value="09:00">')}
    ${lab.field('1コマの長さ（分）','<input id="duration" type="number" min="5" max="120" value="50">')}</div>
    <div class="row"><button class="primary" data-schedule="generate">時間割を生成</button><button data-schedule="clear">配置をクリア</button></div>
    <p class="status" id="schedule-status" aria-live="polite"></p></section></div>
    <section class="panel"><h2>週間時間割</h2><p class="muted">「除外」を選ぶと、その枠には配置されません。科目は各枠で編集できます。</p><div class="scroll" tabindex="0" id="schedule-grid"></div></section>`;
  const list=root.querySelector('#subject-list');
  const grid=root.querySelector('#schedule-grid');
  const status=root.querySelector('#schedule-status');
  const show=(message='',error=false)=>{status.textContent=message;status.classList.toggle('warn',error);};
  function renderList(){
    list.innerHTML=`<table><thead><tr><th>科目</th><th>週の回数</th><th>操作</th></tr></thead><tbody>${[...subjects].map(([id,s])=>`<tr><td>${lab.escape(s.name)}</td><td><input aria-label="${lab.escape(s.name)}の週回数" data-count="${id}" type="number" min="1" max="84" value="${s.count}"></td><td><button data-drop="${id}" aria-label="${lab.escape(s.name)}を削除">削除</button></td></tr>`).join('')}</tbody></table>`;
  }
  function time(offset){
    const [hours,mins]=start.split(':').map(Number);
    const total=hours*60+mins+offset*minutes;
    const value=total%1440;
    return (total>=1440?'翌 ':'')+String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
  }
  function renderGrid(){
    const active=enabled();
    grid.innerHTML=active.length?`<table class="schedule"><thead><tr><th>時限</th>${active.map(d=>'<th>'+weekdays[d]+'</th>').join('')}</tr></thead><tbody>
      ${Array.from({length:periods},(_,p)=>`<tr><th>${p+1}限<br>${time(p)}–${time(p+1)}</th>${active.map(d=>{
        const key=d+'-'+p;
        const value=exclusions.has(key)?'blocked':assignments.get(key)||'';
        return `<td class="${value==='blocked'?'blocked':''}"><select data-slot="${key}" aria-label="${weekdays[d]}曜 ${p+1}限"><option value="">空き</option><option value="blocked" ${value==='blocked'?'selected':''}>除外</option>
          ${[...subjects].map(([id,s])=>`<option value="${id}" ${value===id?'selected':''}>${lab.escape(s.name)}</option>`).join('')}</select></td>`;
      }).join('')}</tr>`).join('')}</tbody></table>`:'<p>利用する曜日を選んでください。</p>';
  }
  const countFor=id=>[...assignments.values()].filter(value=>value===id).length;
  function check(){
    const remaining=[...subjects].filter(([id,s])=>countFor(id)<s.count);
    if(!subjects.size){show('科目を追加してください。');return;}
    if(remaining.length)show('残り '+remaining.map(([id,s])=>s.name+' '+(s.count-countFor(id))+'回').join('、'));
    else show('指定された授業回数を満たしています。');
  }
  function generate(){
    if(!subjects.size){show('科目を追加してください。',true);return;}
    const slots=keys().filter(key=>!exclusions.has(key));
    const required=[...subjects.values()].reduce((sum,s)=>sum+s.count,0);
    if(required>slots.length){show('作成できません。必要 '+required+'枠・利用可能 '+slots.length+'枠。曜日や除外枠を調整してください。',true);return;}
    const next=new Map();
    const remaining=new Map([...subjects].map(([id,s])=>[id,s.count]));
    const frequency=new Map();
    for(const key of slots){
      if(next.size===required)break;
      const day=key.split('-')[0];
      const ids=[...remaining.keys()].filter(id=>remaining.get(id)>0);
      ids.sort((a,b)=>(frequency.get(day+':'+a)||0)-(frequency.get(day+':'+b)||0)||remaining.get(b)-remaining.get(a));
      const id=ids[0];next.set(key,id);remaining.set(id,remaining.get(id)-1);
      const counter=day+':'+id;frequency.set(counter,(frequency.get(counter)||0)+1);
    }
    assignments=next;renderGrid();check();
  }
  root.querySelector('#add-subject').onsubmit=e=>{
    e.preventDefault();const input=e.currentTarget.elements.subject;const name=input.value.trim();
    if(!name){show('科目名を入力してください。',true);return;}
    if([...subjects.values()].some(s=>s.name===name)){show('同じ名前の科目が登録されています。',true);return;}
    subjects.set(++nextId,{name,count:1});input.value='';renderList();renderGrid();check();
  };
  root.addEventListener('click',e=>{
    if(e.target.dataset.drop){
      const id=Number(e.target.dataset.drop);subjects.delete(id);
      for(const [key,value] of assignments)if(value===id)assignments.delete(key);
      renderList();renderGrid();check();
    }
    if(e.target.dataset.schedule==='generate')generate();
    if(e.target.dataset.schedule==='clear'){assignments.clear();renderGrid();check();}
  });
  root.addEventListener('change',e=>{
    const target=e.target;
    const {day,count,slot}=target.dataset;
    if(slot){
      const previous=assignments.get(slot);
      const oldBlocked=exclusions.has(slot);
      const value=target.value;
      if(value&&value!=='blocked'&&Number(value)!==previous&&countFor(Number(value))>=subjects.get(Number(value)).count){
        target.value=oldBlocked?'blocked':previous||'';
        show('指定回数を超えています。先に移動元の枠を空きにしてください。',true);return;
      }
      exclusions.delete(slot);assignments.delete(slot);
      if(value==='blocked')exclusions.add(slot);
      else if(value)assignments.set(slot,Number(value));
      target.closest('td').classList.toggle('blocked',value==='blocked');
      check();return;
    }
    if(count){
      const id=Number(count);
      if(!target.value||!target.checkValidity()){target.value=subjects.get(id).count;show('回数は1〜84の整数で入力してください。',true);return;}
      subjects.get(id).count=Number(target.value);
      const locations=[...assignments].filter(([,value])=>value===id).map(([key])=>key);
      for(const key of locations.slice(Number(target.value)))assignments.delete(key);
    }else if(day!==undefined){if(target.checked)days.add(Number(day));else days.delete(Number(day));}
    else if(target.id==='periods'){
      if(!target.value||!target.checkValidity()){target.value=periods;show('授業数は1〜12の整数で入力してください。',true);return;}
      periods=Number(target.value);
    }else if(target.id==='start-time'){if(!target.value){target.value=start;return;}start=target.value;}
    else if(target.id==='duration'){
      if(!target.value||!target.checkValidity()){target.value=minutes;show('コマの長さは5〜120分で入力してください。',true);return;}
      minutes=Number(target.value);
    }else return;
    const visible=new Set(keys());
    for(const key of assignments.keys())if(!visible.has(key))assignments.delete(key);
    renderGrid();check();
  });
  renderList();renderGrid();check();
};