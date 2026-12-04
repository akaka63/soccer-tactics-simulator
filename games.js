'use strict';

lab.apps.puzzle = root => {
  let size=3,board=[],blank=0,moves=0,started=0,elapsed=0,timer=0,won=false,hint=-1;
  const history=[];
  root.innerHTML=`<section class="panel narrow stack"><div class="row">
    ${lab.field('難易度','<select id="puzzle-size"><option value="3">3 × 3</option><option value="4">4 × 4</option><option value="5">5 × 5</option></select>')}
    <button class="primary" id="puzzle-new">シャッフル</button><button id="puzzle-hint">ヒント</button></div>
    <div class="metrics">${lab.metric('経過時間','<span id="puzzle-clock" style="font-size:inherit;color:inherit">0:00</span>')}${lab.metric('手数','<span id="puzzle-moves" style="font-size:inherit;color:inherit">0</span>')}</div>
    <div class="puzzle" tabindex="0" aria-label="スライドパズルの盤面"></div>
    <p id="puzzle-status" class="status" aria-live="polite">空きマスの隣のピースを選んで動かします。矢印キーでも操作できます。</p></section>`;
  const get=id=>root.querySelector('#'+id);
  const grid=root.querySelector('.puzzle');
  const near=(a,b)=>Math.abs(Math.floor(a/size)-Math.floor(b/size))+Math.abs(a%size-b%size)===1;
  const adjacent=index=>board.map((_,i)=>i).filter(i=>near(i,index));
  const complete=()=>board.every((piece,i)=>piece===(i+1)%(size*size));
  function updateTime(){
    const seconds=Math.floor((elapsed+(started?performance.now()-started:0))/1000);
    get('puzzle-clock').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  }
  function draw(){
    grid.style.gridTemplateColumns='repeat('+size+',minmax(0,1fr))';
    grid.innerHTML=board.map((piece,i)=>piece?`<button data-tile="${i}" class="${i===hint?'hint':near(i,blank)?'ready':''}" aria-label="${piece}${i===hint?'、ヒント':''}" ${won||!near(i,blank)?'disabled':''}>${piece}</button>`:'<div class="blank" aria-label="空きマス"></div>').join('');
    get('puzzle-moves').textContent=moves;
    get('puzzle-hint').disabled=won;
    updateTime();
  }
  function swap(i){
    [board[blank],board[i]]=[board[i],board[blank]];
    blank=i;
  }
  function pause(){
    if(started)elapsed+=performance.now()-started;
    started=0;clearInterval(timer);timer=0;updateTime();
  }
  function resume(){
    if(moves>0&&!won&&!started){started=performance.now();timer=setInterval(updateTime,200);}
  }
  function reset(){
    pause();
    size=Number(get('puzzle-size').value);board=Array.from({length:size*size},(_,i)=>(i+1)%(size*size));blank=board.length-1;
    history.length=0;
    let previous=-1;
    const distance={3:24,4:48,5:85}[size];
    for(let i=0;i<distance||complete();i++){
      const options=adjacent(blank).filter(index=>index!==previous);
      const next=options[Math.floor(Math.random()*options.length)];
      previous=blank;history.push(blank);swap(next);
    }
    elapsed=0;moves=0;won=false;hint=-1;
    get('puzzle-status').textContent='空きマスの隣のピースを選んで動かします。矢印キーでも操作できます。';
    draw();
  }
  function move(i){
    if(won||!near(i,blank))return;
    if(history.at(-1)===i)history.pop();else history.push(blank);
    swap(i);moves++;hint=-1;won=complete();
    if(won){
      pause();get('puzzle-status').textContent='クリア！ '+moves+' 手・'+get('puzzle-clock').textContent;
    }else{
      resume();get('puzzle-status').textContent='';
    }
    draw();
    grid.focus({preventScroll:true});
  }
  grid.addEventListener('click',e=>{if(e.target.dataset.tile!==undefined)move(Number(e.target.dataset.tile));});
  grid.addEventListener('keydown',e=>{
    const offset={ArrowUp:-size,ArrowDown:size,ArrowLeft:-1,ArrowRight:1}[e.key];
    if(offset===undefined)return;
    e.preventDefault();
    const i=blank+offset;if(i>=0&&i<board.length)move(i);
  });
  get('puzzle-new').onclick=reset;
  get('puzzle-size').onchange=reset;
  get('puzzle-hint').onclick=()=>{
    hint=history.at(-1);
    get('puzzle-status').textContent='「'+board[hint]+'」を動かすと、完成につながる手順を1手たどれます。';
    draw();
  };
  reset();
  return {pause,resume};
};

lab.apps.market = root => {
  const prefixes=['月舟','青雲','明日葉','星浜','白樹','凪野','風見','橙川'];
  const industries=[
    {code:'TRN',name:'モビリティ',good:'新型バッテリー車の受注が伸びました。',bad:'部品不足で生産計画が縮小しました。'},
    {code:'ENG',name:'エナジー',good:'新しい蓄電設備の契約を獲得しました。',bad:'発電設備の稼働が遅れました。'},
    {code:'FOD',name:'フーズ',good:'新商品の売り上げが好調です。',bad:'原材料の調達費が上昇しました。'},
    {code:'TEC',name:'テクノロジー',good:'法人向け新製品の導入が広がりました。',bad:'新製品の発売を延期しました。'},
    {code:'SPC',name:'スペース',good:'小型衛星の打ち上げに成功しました。',bad:'試験機のテストを延期しました。'}
  ];
  const initialCash=1000000;
  let cash=initialCash,realized=0,companies=[],tick=0,timer=0,auto=true,news=[],message='',error=false;
  root.innerHTML=`<div class="metrics" id="market-metrics"></div>
    <div class="split"><section class="panel stack"><h2>仮想取引</h2>
    <form id="order" class="stack">${lab.field('架空銘柄','<select id="company"></select>')}${lab.field('数量（株）','<input id="shares" type="number" min="1" max="100000" required value="10">')}
    <div class="row"><button class="primary" type="submit" value="buy">購入</button><button type="submit" value="sell">売却</button></div></form>
    <div class="row"><button data-market="tick">相場を進める</button><button data-market="auto" aria-pressed="true">自動更新</button><button data-market="reset">初期化</button></div>
    <p class="muted">自動更新は5秒ごと。価格、企業、ニュースはすべて架空です。</p><p id="order-status" class="status" aria-live="polite"></p></section>
    <section class="panel"><h2 id="company-title"></h2><div id="market-chart"></div><div class="scroll" tabindex="0" id="quotes"></div></section></div>
    <div class="split equal"><section class="panel"><h2>保有銘柄</h2><div class="scroll" tabindex="0" id="holdings"></div></section>
    <section class="panel"><h2>架空ニュース</h2><ul class="news" id="headlines"></ul></section></div>`;
  const get=id=>root.querySelector('#'+id);
  const picker=get('company');
  function reset(){
    cash=initialCash;realized=0;tick=0;news=['市場が取引を開始しました。'];message='';error=false;
    const selected=lab.shuffle([...prefixes]);
    companies=industries.map((industry,i)=>{
      const price=Math.round(lab.random(750,4800));
      return {...industry,company:selected[i]+industry.name,price,previous:price,history:[{tick:0,price}],shares:0,cost:0};
    });
    picker.innerHTML=companies.map((c,i)=>'<option value="'+i+'">'+c.company+'</option>').join('');
    render();
  }
  const signed=value=>value>0?'+'+lab.yen(value):lab.yen(value);
  function chart(company){
    const quotes=company.history;
    const prices=quotes.map(p=>p.price);
    const min=Math.min(...prices);
    const max=Math.max(...prices);
    const pad=Math.max(10,Math.ceil((max-min)*.1));
    const bottom=Math.max(0,min-pad);
    const top=max+pad;
    const x=i=>71+i*(445/Math.max(quotes.length-1,1));
    const y=price=>24+(top-price)/(top-bottom)*146;
    const line=quotes.map((p,i)=>x(i)+','+y(p.price)).join(' ');
    const n=quotes.length-1;
    return `<svg class="chart" viewBox="0 0 550 215" role="img" aria-label="${company.company}の株価チャート">
    ${[0,.25,.5,.75,1].map(k=>{
      const price=bottom+(top-bottom)*k;
      return `<line x1="70" x2="518" y1="${y(price)}" y2="${y(price)}" stroke="#d3dded"/><text x="65" y="${y(price)+4}" text-anchor="end" font-size="12" fill="#4f5e76">${lab.yen(price)}</text>`;
    }).join('')}
    <polyline points="${line}" fill="none" stroke="#2456be" stroke-width="2.5"/>
    <circle cx="${x(n)}" cy="${y(quotes[n].price)}" r="4" fill="#2456be"/>
    <text x="70" y="198" font-size="13" fill="#4f5e76">${quotes[0].tick}期</text>
    ${n?`<text x="518" y="198" text-anchor="end" font-size="13" fill="#4f5e76">${quotes[n].tick}期</text>`:''}</svg>`;
  }
  function render(){
    const value=companies.reduce((sum,c)=>sum+c.shares*c.price,0);
    const equity=cash+value;
    get('market-metrics').innerHTML=lab.metric('資産総額',lab.yen(equity))+lab.metric('現金',lab.yen(cash))+lab.metric('通算損益',signed(equity-initialCash))+lab.metric('実現損益',signed(realized));
    const active=companies[Number(picker.value)];
    get('company-title').textContent=active.company+' '+lab.yen(active.price);
    get('market-chart').innerHTML=chart(active);
    get('quotes').innerHTML=`<table><thead><tr><th>銘柄</th><th>株価</th><th>前期比</th></tr></thead><tbody>${companies.map(c=>`<tr><td>${c.code}　${c.company}</td><td>${lab.yen(c.price)}</td><td class="${c.price>c.previous?'good':c.price<c.previous?'warn':''}">${signed(c.price-c.previous)}</td></tr>`).join('')}</tbody></table>`;
    const holdings=companies.filter(c=>c.shares>0);
    get('holdings').innerHTML=holdings.length?`<table><thead><tr><th>銘柄</th><th>株数</th><th>平均取得</th><th>評価額</th><th>評価損益</th></tr></thead><tbody>
      ${holdings.map(c=>`<tr><td>${c.company}</td><td>${c.shares}</td><td>${lab.yen(c.cost/c.shares)}</td><td>${lab.yen(c.price*c.shares)}</td><td class="${c.price*c.shares-c.cost<0?'warn':'good'}">${signed(c.price*c.shares-c.cost)}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">保有株はありません。</p>';
    get('headlines').innerHTML=news.map(item=>'<li>'+item+'</li>').join('');
    const status=get('order-status');
    if(status.textContent!==message)status.textContent=message;
    status.classList.toggle('warn',error);
    root.querySelector('[data-market="auto"]').setAttribute('aria-pressed',String(auto));
  }
  function advance(){
    tick++;
    const event=tick===1||Math.random()<.52?companies[Math.floor(Math.random()*companies.length)]:null;
    const rise=Math.random()<.5;
    if(event){
      news.unshift(tick+'期　'+event.company+'：'+(rise?event.good:event.bad));
      news=news.slice(0,7);
    }
    for(const c of companies){
      c.previous=c.price;
      const impact=c===event?(rise?.08:-.08):0;
      c.price=lab.clamp(Math.round(c.price*(1+lab.random(-.036,.036)+impact)),25,1000000);
      c.history.push({tick,price:c.price});
      if(c.history.length>36)c.history.shift();
    }
    render();
  }
  function pause(){clearInterval(timer);timer=0;}
  function resume(){if(auto&&!timer)timer=setInterval(advance,5000);}
  get('order').onsubmit=e=>{
    e.preventDefault();
    const c=companies[Number(picker.value)];
    const quantity=Number(get('shares').value);
    const value=c.price*quantity;
    error=false;
    if(e.submitter?.value==='sell'){
      if(quantity>c.shares){message='保有株数が不足しています。';error=true;}
      else{
        const portion=c.cost*(quantity/c.shares);
        cash+=value;realized+=value-portion;c.cost-=portion;c.shares-=quantity;
        if(c.shares===0)c.cost=0;
        message=c.company+'を '+quantity+' 株、'+lab.yen(value)+'で売却しました。';
      }
    }else if(value>cash){message='購入資金が不足しています。';error=true;}
    else{cash-=value;c.shares+=quantity;c.cost+=value;message=c.company+'を '+quantity+' 株、'+lab.yen(value)+'で購入しました。';}
    render();
  };
  picker.onchange=render;
  root.addEventListener('click',e=>{
    const action=e.target.dataset.market;
    if(action==='tick')advance();
    if(action==='auto'){auto=!auto;if(auto)resume();else pause();render();}
    if(action==='reset'){pause();get('shares').value=10;auto=true;reset();resume();}
  });
  reset();
  return {pause,resume};
};