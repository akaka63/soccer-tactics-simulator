'use strict';

lab.apps.tactics = root => {
  const formations = {'4-4-2':[4,4,2],'4-3-3':[4,3,3],'3-5-2':[3,5,2],'4-2-3-1':[4,2,3,1],'3-4-3':[3,4,3]};
  const names = Array.from({length:11},(_,i)=>String(i+1));
  const makeTeam = (formation,opponent=false) => {
    const points=[{x:50,y:opponent?7:93}];
    formations[formation].forEach((count,line,lines)=>{
      for(let i=0;i<count;i++){
        const depth=20+line*(27/Math.max(1,lines.length-1));
        points.push({x:100*(i+1)/(count+1),y:opponent?depth:100-depth});
      }
    });
    return points;
  };
  let phase='attack';
  let mode='select';
  let selected=0;
  let start=null;
  let drag=null;
  let hideOpponent=false;
  const newBoard=()=>({formation:'4-4-2',opponent:'4-3-3',home:makeTeam('4-4-2'),away:makeTeam('4-3-3',true),arrows:[]});
  let boards={attack:newBoard(),defense:newBoard()};
  boards.defense.home.forEach(player=>player.y=Math.min(93,player.y+8));
  const options=Object.keys(formations).map(f=>'<option>'+f+'</option>').join('');
  root.innerHTML=`<div class="split"><section class="panel stack"><h2>戦術の設定</h2>
  <div class="row" aria-label="配置"><button data-phase="attack" aria-pressed="true">攻撃時</button><button data-phase="defense" aria-pressed="false">守備時</button></div>
  <div class="fields">${lab.field('自チーム','<select id="home-formation">'+options+'</select>')}${lab.field('相手チーム','<select id="away-formation">'+options+'</select>')}</div>
  <label class="check"><input id="show-away" type="checkbox" checked> 相手チームを表示</label>
  ${lab.field('選手名','<input id="player-name" maxlength="24">')}
  <div class="row"><button data-mode="select" aria-pressed="true">選手を動かす</button><button data-mode="pass" aria-pressed="false">パスを描く</button><button data-mode="run" aria-pressed="false">移動を描く</button></div>
  <div class="row"><button id="undo-route">直前の矢印を消す</button><button id="reset-board">初期化</button></div>
  <p id="board-status" class="status" aria-live="polite"></p></section>
  <section class="panel"><h2>戦術ボード</h2><div class="pitch" aria-label="サッカーピッチ">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs>
  <pattern id="grass" width="100" height="20" patternUnits="userSpaceOnUse"><rect width="100" height="10" fill="#ffffff" opacity=".045"/></pattern>
  <marker id="pass-arrow" markerWidth="4" markerHeight="4" refX="3.4" refY="2" orient="auto" viewBox="0 0 4 4"><path d="M0 0 L4 2 L0 4Z" fill="#fff"/></marker>
  <marker id="run-arrow" markerWidth="4" markerHeight="4" refX="3.4" refY="2" orient="auto" viewBox="0 0 4 4"><path d="M0 0 L4 2 L0 4Z" fill="#fbd271"/></marker></defs>
  <rect width="100" height="100" fill="url(#grass)"/>
  <path d="M4 4H96V96H4Z M4 50H96 M28 4V20H72V4 M39 4V10H61V4 M28 96V80H72V96 M39 96V90H61V96 M44 4V1H56V4 M44 96V99H56V96" fill="none" stroke="#bce8cb" stroke-width=".35"/>
  <ellipse cx="50" cy="50" rx="10" ry="11" fill="none" stroke="#bce8cb" stroke-width=".35"/>
  <g id="routes"></g></svg><div id="players"></div></div></section></div>`;
  const find = selector => root.querySelector(selector);
  const pitch=find('.pitch');
  const layer=find('#players');
  const status=find('#board-status');
  const board=()=>boards[phase];
  function draw(){
    find('#home-formation').value=board().formation;
    find('#away-formation').value=board().opponent;
    if(document.activeElement!==find('#player-name')) find('#player-name').value=names[selected];
    find('#routes').innerHTML=board().arrows.map(({a,b,type})=>`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${type==='pass'?'#fff':'#fbd271'}" stroke-width=".65" ${type==='pass'?'stroke-dasharray="2 1"':''} marker-end="url(#${type}-arrow)"/>`).join('')+
      (start?`<circle cx="${start.x}" cy="${start.y}" r="1.3" fill="none" stroke="#fbd271" stroke-width=".7"/>`:'');
    for (const button of root.querySelectorAll('[data-phase], [data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.phase===phase || button.dataset.mode===mode));
    find('#undo-route').disabled=!board().arrows.length;
    layer.innerHTML=['away','home'].filter(team=>team==='home'||!hideOpponent).map(team=>board()[team].map((p,i)=>{
      const name=team==='home'?(names[i]||String(i+1)):'相手 '+(i+1);
      return `<button class="token ${team==='away'?'opponent':selected===i?'selected':''}" style="left:${p.x}%;top:${p.y}%" data-team="${team}" data-player="${i}" aria-label="${lab.escape(name)}">${i+1}</button>${team==='home'&&names[i]!==String(i+1)&&names[i]?`<span class="token-name" style="left:${p.x}%;top:${p.y}%">${lab.escape(names[i])}</span>`:''}`;
    }).join('')).join('');
  }
  function message(){
    status.textContent=mode==='select'?'選手をドラッグ。選手を選んで名前を編集できます。キーボードでは矢印キーで移動。':start?'終点をタップしてください。':'始点をタップしてください。';
  }
  const coordinates=e=>{
    const rect=pitch.getBoundingClientRect();
    return {x:lab.clamp((e.clientX-rect.left)/rect.width*100,4,96),y:lab.clamp((e.clientY-rect.top)/rect.height*100,4,96)};
  };
  pitch.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const token=e.target.closest('.token');
    const point=token ? board()[token.dataset.team][Number(token.dataset.player)] : coordinates(e);
    if(mode!=='select'){
      if(start){if(Math.hypot(start.x-point.x,start.y-point.y)>1) board().arrows.push({a:start,b:{...point},type:mode});start=null;}
      else start={...point};
      draw();message();return;
    }
    if(!token)return;
    if(token.dataset.team==='home') selected=Number(token.dataset.player);
    drag={team:token.dataset.team,index:Number(token.dataset.player),pointer:e.pointerId,began:coordinates(e),original:{...point}};
    pitch.setPointerCapture(e.pointerId);
    draw();
  });
  pitch.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const point=coordinates(e);
    board()[drag.team][drag.index]={
      x:lab.clamp(drag.original.x+point.x-drag.began.x,4,96),
      y:lab.clamp(drag.original.y+point.y-drag.began.y,4,96)
    };
    draw();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture']) pitch.addEventListener(event,()=>{drag=null;});
  pitch.addEventListener('keydown',e=>{
    const token=e.target.closest('.token');
    if(!token)return;
    const i=Number(token.dataset.player),team=token.dataset.team;
    const offsets={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]};
    if(mode==='select'&&offsets[e.key]){
      e.preventDefault();
      const p=board()[team][i], [x,y]=offsets[e.key];
      p.x=lab.clamp(p.x+x,4,96);p.y=lab.clamp(p.y+y,4,96);
    } else if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if (mode!=='select') {
        const p={...board()[team][i]};
        if(start){ if(Math.hypot(start.x-p.x,start.y-p.y)>1) board().arrows.push({a:start,b:p,type:mode}); start=null; }
        else start=p;
      }
    } else return;
    if(team==='home')selected=i;
    draw();message();find(`[data-team="${team}"][data-player="${i}"]`).focus();
  });
  root.addEventListener('click',e=>{
    const {phase:nextPhase,mode:nextMode}=e.target.dataset;
    if(nextPhase||nextMode){phase=nextPhase||phase;mode=nextMode||mode;start=null;}
    else if(e.target.id==='undo-route')board().arrows.pop();
    else if(e.target.id==='reset-board'){
      boards={attack:newBoard(),defense:newBoard()};boards.defense.home.forEach(p=>p.y=Math.min(93,p.y+8));
      names.forEach((_,i)=>names[i]=String(i+1));hideOpponent=false;find('#show-away').checked=true;
      phase='attack';mode='select';selected=0;start=null;
    } else return;
    draw();message();
  });
  find('#player-name').oninput=e=>{names[selected]=e.target.value;draw();};
  find('#show-away').onchange=e=>{hideOpponent=!e.target.checked;draw();};
  find('#home-formation').onchange=e=>{
    board().formation=e.target.value;
    board().home=makeTeam(e.target.value);
    if(phase==='defense')board().home.forEach(p=>p.y=Math.min(93,p.y+8));
    start=null;draw();message();
  };
  find('#away-formation').onchange=e=>{board().opponent=e.target.value;board().away=makeTeam(e.target.value,true);start=null;draw();message();};
  draw();message();
};

lab.apps.manager = root => {
  const teamNames=['みなとFC','北丘ユナイテッド','青葉シティ','白波アスレチック','東雲SC','西峰ローヴァーズ'];
  const surnames=['朝倉','井沢','瀬戸','相原','南野','橘','桐山','若松','野上','黒瀬','石渡','神崎','木戸','藤沢','大庭','榎本','水原','坂井','百瀬','新田','秋月','松永','柳瀬','高城','有馬','宮前','片岡','葉山','藤野','成瀬','高峰','雨宮','桜庭','今井','川瀬','北原','山城','飯島'];
  const positions=['GK','DF','MF','FW'];
  const formations={'4-4-2':[1,4,4,2],'4-3-3':[1,4,3,3],'3-5-2':[1,3,5,2]};
  const tactics={'balanced':'バランス','press':'前線プレス','counter':'カウンター'};
  let squad,market,teams,fixtures,funds,formation,tactic,round,selected,matchLog,message,nextId;
  const price=player=>Math.round((player.skill-28)*90000);
  const player=(pos,name)=>({id:++nextId,pos,name,skill:Math.round(lab.random(52,81)),fatigue:0,xp:0});
  function schedule(){
    const rotation=teams.map((_,i)=>i);
    const first=[];
    for(let turn=0;turn<rotation.length-1;turn++){
      first.push(rotation.slice(0,rotation.length/2).map((a,i)=>{
        const b=rotation[rotation.length-1-i];
        return (turn+i)%2?[b,a]:[a,b];
      }));
      rotation.splice(1,0,rotation.pop());
    }
    return [...first,...first.map(matches=>matches.map(([a,b])=>[b,a]))];
  }
  function autoLineup(){
    selected=new Set(positions.flatMap((pos,i)=>squad.filter(p=>p.pos===pos)
      .sort((a,b)=>(b.skill-b.fatigue*.45)-(a.skill-a.fatigue*.45))
      .slice(0,formations[formation][i]).map(p=>p.id)));
  }
  function reset(){
    nextId=0;
    let i=0;
    squad=[2,6,6,4].flatMap((count,j)=>Array.from({length:count},()=>player(positions[j],surnames[i++])));
    market=[1,2,2,2].flatMap((count,j)=>Array.from({length:count},()=>player(positions[j],surnames[i++])));
    teams=teamNames.map((name,j)=>({id:j,name,skill:Math.round(lab.random(59,74)),played:0,wins:0,draws:0,losses:0,gf:0,ga:0,points:0}));
    fixtures=schedule();
    funds=12000000;formation='4-4-2';tactic='balanced';round=0;matchLog=[];message='';
    autoLineup();
  }
  const rank=()=>[...teams].sort((a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.id-b.id);
  function goals(expected){
    const threshold=Math.exp(-expected);
    let count=0, chance=Math.random();
    while(chance>threshold){count++;chance*=Math.random();}
    return count;
  }
  function playMatch(){
    if(round>=fixtures.length)return;
    const lineup=squad.filter(p=>selected.has(p.id));
    if(positions.some((pos,i)=>lineup.filter(p=>p.pos===pos).length!==formations[formation][i])){
      message='布陣で指定されたポジション別人数に合わせてスタメンを選んでください。';return;
    }
    const skill=lineup.reduce((sum,p)=>sum+p.skill-p.fatigue*.35,0)/11;
    let ownGoals,opponentGoals,opponent;
    for(const [home,away] of fixtures[round]){
      const userMatch=home===0||away===0;
      const diff=((home===0?skill:teams[home].skill)-(away===0?skill:teams[away].skill))/24;
      const attacking=tactic==='press'?.38:tactic==='counter'?.10:0;
      const defending=tactic==='press'?.21:tactic==='counter'?-.22:0;
      const h=goals(lab.clamp(1.40+diff+(home===0?attacking:away===0?defending:0),.25,3.6));
      const a=goals(lab.clamp(1.19-diff+(away===0?attacking:home===0?defending:0),.25,3.6));
      for(const [id,gf,ga] of [[home,h,a],[away,a,h]]){
        const team=teams[id];team.played++;team.gf+=gf;team.ga+=ga;
        if(gf>ga){team.wins++;team.points+=3;}else if(gf===ga){team.draws++;team.points++;}else team.losses++;
      }
      if(userMatch){ownGoals=home===0?h:a;opponentGoals=home===0?a:h;opponent=teams[home===0?away:home].name;}
    }
    for(const p of squad){
      if(selected.has(p.id)){
        p.fatigue=Math.min(90,p.fatigue+(tactic==='press'?19:13));
        p.xp+=ownGoals>opponentGoals?3:2;
        if(p.xp>=6){p.skill=Math.min(99,p.skill+1);p.xp-=6;}
      }else p.fatigue=Math.max(0,p.fatigue-21);
    }
    const reward=ownGoals>opponentGoals?1800000:ownGoals===opponentGoals?1200000:750000;
    funds+=reward;round++;
    matchLog.unshift(`第${round}節　みなとFC ${ownGoals}–${opponentGoals} ${opponent}　収入 ${lab.yen(reward)}`);
    message=round===fixtures.length?(rank()[0].id===0?'リーグ優勝！':'シーズン終了。最終順位は'+(rank().findIndex(t=>t.id===0)+1)+'位です。'):'';
  }
  const render=()=>{
    const finished=round===fixtures.length;
    const match=fixtures[round]?.find(pair=>pair.includes(0));
    const breakdown=positions.map((pos,i)=>pos+' '+squad.filter(p=>p.pos===pos&&selected.has(p.id)).length+'/'+formations[formation][i]).join('　');
    root.innerHTML=`<div class="metrics">${lab.metric('節',round+' / '+fixtures.length)}${lab.metric('クラブ資金',lab.yen(funds))}${lab.metric('順位',(rank().findIndex(t=>t.id===0)+1)+' 位')}</div>
    <section class="panel stack"><h2>次の試合${match?' · '+teams[match.find(id=>id!==0)].name:''}</h2>
    <div class="fields">${lab.field('フォーメーション','<select id="club-formation">'+Object.keys(formations).map(f=>`<option ${f===formation?'selected':''}>${f}</option>`).join('')+'</select>')}
    ${lab.field('戦術','<select id="club-tactic">'+Object.entries(tactics).map(([id,name])=>`<option value="${id}" ${id===tactic?'selected':''}>${name}</option>`).join('')+'</select>')}</div>
    <div class="row"><button class="primary" data-club="play" ${finished?'disabled':''}>試合を進める</button><button data-club="auto">スタメン自動選択</button><button data-club="reset">新シーズン</button></div>
    <p class="muted">${breakdown}</p><p class="status" aria-live="polite">${message||matchLog[0]||'リーグ戦は全10節です。'}</p></section>
    <div class="split equal"><section class="panel"><h2>所属選手</h2><div class="scroll" tabindex="0"><table><thead><tr><th>先発</th><th>選手</th><th>位置</th><th>能力</th><th>疲労</th><th>売却</th></tr></thead><tbody>
    ${squad.map(p=>`<tr><td><input type="checkbox" aria-label="${p.name}を先発" data-lineup="${p.id}" ${selected.has(p.id)?'checked':''}></td><td>${p.name}</td><td>${p.pos}</td><td>${p.skill}</td><td>${p.fatigue}%</td><td><button data-club="sell" data-id="${p.id}" aria-label="${p.name}を${lab.yen(Math.round(price(p)*.65))}で売却">${lab.yen(Math.round(price(p)*.65))}</button></td></tr>`).join('')}</tbody></table></div></section>
    <div><section class="panel"><h2>順位表</h2><div class="scroll" tabindex="0"><table><thead><tr><th>位</th><th>クラブ</th><th>勝点</th><th>勝</th><th>分</th><th>負</th><th>得失差</th></tr></thead><tbody>
    ${rank().map((t,i)=>`<tr><td>${i+1}</td><td>${t.id===0?'<strong>'+t.name+'</strong>':t.name}</td><td>${t.points}</td><td>${t.wins}</td><td>${t.draws}</td><td>${t.losses}</td><td>${t.gf-t.ga}</td></tr>`).join('')}</tbody></table></div></section>
    <section class="panel"><h2>補強市場</h2><div class="scroll" tabindex="0"><table><thead><tr><th>選手</th><th>位置</th><th>能力</th><th>獲得</th></tr></thead><tbody>
    ${market.map(p=>`<tr><td>${p.name}</td><td>${p.pos}</td><td>${p.skill}</td><td><button data-club="buy" data-id="${p.id}" aria-label="${p.name}を${lab.yen(price(p))}で獲得">${lab.yen(price(p))}</button></td></tr>`).join('')}</tbody></table></div></section></div></div>
    ${matchLog.length?`<section class="panel"><h2>試合履歴</h2><ul class="news">${matchLog.map(log=>'<li>'+log+'</li>').join('')}</ul></section>`:''}`;
  };
  root.addEventListener('change',e=>{
    if(e.target.id==='club-formation'){formation=e.target.value;autoLineup();}
    if(e.target.id==='club-tactic')tactic=e.target.value;
    if(e.target.dataset.lineup){
      const id=Number(e.target.dataset.lineup);
      if(e.target.checked)selected.add(id);else selected.delete(id);
    }
    render();
    if(e.target.id) root.querySelector('#'+e.target.id)?.focus();
    else if(e.target.dataset.lineup)root.querySelector('[data-lineup="'+e.target.dataset.lineup+'"]')?.focus();
  });
  root.addEventListener('click',e=>{
    const action=e.target.dataset.club;
    if(!action)return;
    const id=Number(e.target.dataset.id);
    message='';
    if(action==='reset')reset();
    if(action==='auto')autoLineup();
    if(action==='play')playMatch();
    if(action==='buy'){
      const p=market.find(item=>item.id===id);
      if(!p)return;
      if(funds<price(p))message='獲得資金が不足しています。';
      else {funds-=price(p);squad.push(p);market=market.filter(item=>item.id!==id);message=p.name+'を獲得しました。';}
    }
    if(action==='sell'){
      const p=squad.find(item=>item.id===id);
      if(!p)return;
      const minimum=Math.min(...Object.values(formations).map(counts=>counts[positions.indexOf(p.pos)]));
      if(squad.filter(item=>item.pos===p.pos).length<=minimum)message='試合に必要な選手数を確保してください。';
      else {funds+=Math.round(price(p)*.65);squad=squad.filter(item=>item.id!==id);market.push(p);selected.delete(id);message=p.name+'を売却しました。';}
    }
    render();
  });
  reset();render();
};