'use strict';

lab.apps.budget = root => {
  const categories=[
    {label:'交通費',unit:6000,color:'#2661c9'},
    {label:'宿泊費',unit:6500,color:'#297957'},
    {label:'食費',unit:2500,color:'#9c540f'},
    {label:'観光費',unit:1500,color:'#784bc1'}
  ];
  const plans=[];
  let nextPlan=0;
  root.innerHTML=`<div class="split"><form class="panel stack"><h2>旅行条件</h2>
    ${lab.field('プラン名','<input name="name" maxlength="36" placeholder="例：週末の温泉旅行">')}
    ${lab.field('総予算（円）','<input name="budget" type="number" min="1" max="1000000000" required value="80000">')}
    <div class="fields">${lab.field('人数','<input name="people" type="number" min="1" max="1000" required value="2">')}${lab.field('日数','<input name="days" type="number" min="1" max="365" required value="3">')}</div>
    ${lab.field('重視する費目','<select name="priority"><option value="-1">均等に配分</option>'+categories.map((c,i)=>'<option value="'+i+'">'+c.label+'</option>').join('')+'</select>')}
    <button class="primary" type="submit">予算を計算</button>
    <p class="muted">国内旅行の仮の単価で試算します。日帰りの宿泊費は0円です。</p></form>
    <section class="panel" id="budget-result" aria-live="polite"></section></div>
    <section class="panel" id="budget-comparison" hidden></section>`;
  const form=root.querySelector('form');
  const result=root.querySelector('#budget-result');
  const comparison=root.querySelector('#budget-comparison');
  let current;
  function calculate(){
    const data=new FormData(form);
    const people=Number(data.get('people'));
    const days=Number(data.get('days'));
    const budget=Number(data.get('budget'));
    const priority=Number(data.get('priority'));
    const minimum=categories.map((c,i)=>c.unit*people*[1,days-1,days,days][i]);
    const floor=minimum.reduce((a,b)=>a+b,0);
    const extra=Math.floor(Math.max(0,budget-floor)*.85);
    const weights=minimum.map((value,i)=>value===0?0:priority===i?3:1);
    const weightTotal=weights.reduce((a,b)=>a+b,0);
    const allocation=minimum.map((cost,i)=>cost+Math.floor(extra*weights[i]/weightTotal));
    const total=allocation.reduce((a,b)=>a+b,0);
    return {name:String(data.get('name')).trim(),people,days,budget,allocation,total,left:budget-total};
  }
  function renderResult(){
    let position=0;
    const stops=categories.map((c,i)=>{
      const start=position;position+=current.allocation[i]/current.total*100;
      return c.color+' '+start+'% '+position+'%';
    });
    result.innerHTML=`<h2>費用の内訳</h2>
      <div class="metrics">${lab.metric('見込み総額',lab.yen(current.total))}${lab.metric('一人当たり',lab.yen(current.total/current.people))}${lab.metric('残金',lab.yen(current.left))}</div>
      ${current.left<0?'<p class="warn">見込み総額が予算を '+lab.yen(-current.left)+' 超えています。</p>':''}
      <div class="budget-chart" style="background:conic-gradient(${stops.join(',')})" aria-hidden="true"></div>
      <table><thead><tr><th>費目</th><th>全員分</th><th>割合</th></tr></thead><tbody>
      ${categories.map((c,i)=>`<tr><td><span class="chip" style="background:${c.color}"></span>${c.label}</td><td>${lab.yen(current.allocation[i])}</td><td>${lab.num(current.allocation[i]/current.total*100)}%</td></tr>`).join('')}</tbody></table>
      <div class="row" style="margin-top:14px"><button data-budget="add">このプランを比較に追加</button></div><p class="status" id="budget-status"></p>`;
  }
  function renderComparison(){
    comparison.hidden=!plans.length;
    comparison.innerHTML=`<h2>プラン比較</h2><div class="scroll" tabindex="0"><table><thead><tr><th>プラン</th><th>条件</th><th>予算</th>
      ${categories.map(c=>'<th>'+c.label+'</th>').join('')}<th>見込み総額</th><th>一人当たり</th><th>残金</th><th>操作</th></tr></thead><tbody>
      ${plans.map(p=>`<tr><td>${lab.escape(p.name)}</td><td>${p.people}人・${p.days}日</td><td>${lab.yen(p.budget)}</td>
      ${p.allocation.map(cost=>'<td>'+lab.yen(cost)+'</td>').join('')}<td>${lab.yen(p.total)}</td><td>${lab.yen(p.total/p.people)}</td>
      <td class="${p.left<0?'warn':''}">${lab.yen(p.left)}</td><td><button data-remove-plan="${p.id}" aria-label="${lab.escape(p.name)}を削除">削除</button></td></tr>`).join('')}</tbody></table></div>`;
  }
  form.addEventListener('submit',e=>{e.preventDefault();current=calculate();renderResult();});
  result.addEventListener('click',e=>{
    if(e.target.dataset.budget!=='add')return;
    const id=++nextPlan;
    const name=current.name||'プラン '+id;
    plans.push({...current,id,name});
    root.querySelector('#budget-status').textContent=name+'を追加しました。';
    renderComparison();
  });
  comparison.addEventListener('click',e=>{
    const index=plans.findIndex(p=>p.id===Number(e.target.dataset.removePlan));
    if(index>=0){plans.splice(index,1);renderComparison();}
  });
  current=calculate();renderResult();
};

lab.apps.personality = root => {
  const traits=[
    {name:'外向性',type:'交流を楽しむタイプ',feature:'人と話したり、場を盛り上げたりすることが活力になりやすい傾向です。',advice:'新しい活動を始めるときは、友人や仲間を誘うと楽しみながら続けやすくなります。',items:['初対面の人にも自分から話しかける。','大勢で過ごすと元気が出る。','会話の場で発言することが多い。','休日は人と会う予定を入れたい。']},
    {name:'協調性',type:'歩調を合わせるタイプ',feature:'相手の立場を想像し、みんなが納得できる点を見つけることを好む傾向です。',advice:'自分の希望も早めに伝えると、相手と無理なく調整しやすくなります。',items:['意見が違う人の理由も知りたい。','困っている人がいたら力になりたい。','チーム全体の納得感を大切にする。','衝突が起きたら共通点を探す。']},
    {name:'計画性',type:'段取りを整えるタイプ',feature:'予定を整理し、決めたことを着実に進める傾向です。',advice:'予定に余白を入れておくと、途中の変更にも対応しやすくなります。',items:['締切より前に終えられるように段取りを立てる。','持ち物やメモを整理するのが好きだ。','大きな作業は小さな手順に分ける。','やると決めたことは最後まで取り組む。']},
    {name:'安定性',type:'落ち着いて対処するタイプ',feature:'予定外の出来事があっても、気持ちを切り替えて対応しやすい傾向です。',advice:'落ち着いているときに考えた対処法を、忙しい日のために覚えておくと役立ちます。',items:['急な変更にも落ち着いて対処できる。','小さな失敗から気持ちを切り替えられる。','初めての場面でも慌てにくい。','予定が立て込んでも、優先順位を考えられる。']},
    {name:'好奇心',type:'新しいことを試すタイプ',feature:'未知の話題や新しいやり方に興味を持ち、自分で試したくなる傾向です。',advice:'気になることから一つ選び、短時間で試せる形にすると発見を深めやすくなります。',items:['普段と違うやり方を試すのが好きだ。','知らない分野の本や動画を探すことがある。','新しい料理や場所を試してみたい。','問題には別の答えもあるかもしれないと考える。']}
  ];
  const questions=Array.from({length:4},(_,i)=>traits.map((t,trait)=>({text:t.items[i],trait}))).flat();
  const choices=['まったく当てはまらない','あまり当てはまらない','どちらともいえない','やや当てはまる','とても当てはまる'];
  let step=0;
  let answers=[];
  function chart(scores){
    const point=(i,r)=>[185+Math.sin(i*2*Math.PI/5)*r,147-Math.cos(i*2*Math.PI/5)*r];
    const polygon=r=>traits.map((_,i)=>point(i,r).join(',')).join(' ');
    return `<svg class="chart" viewBox="0 0 370 290" role="img" aria-label="性格傾向のレーダーチャート">
    ${[20,40,60,80,100].map(r=>`<polygon points="${polygon(r)}" fill="none" stroke="#cad7ec"/>`).join('')}
    ${traits.map((_,i)=>{const [x,y]=point(i,100);return `<line x1="185" y1="147" x2="${x}" y2="${y}" stroke="#cad7ec"/>`;}).join('')}
    <polygon points="${scores.map((s,i)=>point(i,s).join(',')).join(' ')}" fill="#597fdb66" stroke="#224fb6" stroke-width="2.5"/>
    ${traits.map((t,i)=>{const [x,y]=point(i,124);return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="14" fill="#192236">${t.name}</text>`;}).join('')}</svg>`;
  }
  function render(focus=false){
    if(step<questions.length){
      root.innerHTML=`<section class="panel narrow stack"><p class="muted">娯楽用の診断</p>
        <label class="field">質問 ${step+1} / ${questions.length}<progress max="${questions.length}" value="${step}"></progress></label>
        <h2 class="question" tabindex="-1">${questions[step].text}</h2>
        <div class="answers">${choices.map((choice,i)=>`<button data-answer="${i+1}" aria-pressed="${answers[step]===i+1}">${i+1}　${choice}</button>`).join('')}</div>
        <button data-quiz="back" ${step===0?'disabled':''}>前の質問</button></section>`;
    }else{
      const totals=traits.map(()=>0);
      questions.forEach((q,i)=>totals[q.trait]+=answers[i]);
      const scores=totals.map(total=>Math.round((total-4)/16*100));
      const best=Math.max(...scores);
      const highest=traits.filter((_,i)=>scores[i]===best);
      root.innerHTML=`<section class="panel narrow stack"><h2 tabindex="-1">診断結果</h2>${chart(scores)}
        <div class="metrics">${traits.map((t,i)=>lab.metric(t.name,scores[i]+' / 100')).join('')}</div>
        ${highest.map(t=>`<div><h3>${t.type}</h3><p>${t.feature}</p><p>${t.advice}</p></div>`).join('')}
        <div class="row"><button data-quiz="back">前の質問</button><button class="primary" data-quiz="reset">再診断</button></div></section>`;
    }
    if(focus)root.querySelector('h2').focus({preventScroll:true});
  }
  root.addEventListener('click',e=>{
    const {answer,quiz}=e.target.dataset;
    if(answer){answers[step]=Number(answer);step++;}
    else if(quiz==='back')step=Math.max(0,step-1);
    else if(quiz==='reset'){step=0;answers=[];}
    else return;
    render(true);
  });
  render();
};