import React, { useEffect, useRef, useState } from 'react';
import { Field, Metric, num, yen } from './ui.jsx';

const categories = [
  { label: '交通費', unit: 6000, color: '#2661c9' },
  { label: '宿泊費', unit: 6500, color: '#297957' },
  { label: '食費', unit: 2500, color: '#9c540f' },
  { label: '観光費', unit: 1500, color: '#784bc1' },
];

function calculateBudget({ name, people, days, budget, priority }) {
  const units = [1, days - 1, days, days];
  const minimum = categories.map(({ unit }, i) => unit * people * units[i]);
  const minimumTotal = minimum.reduce((sum, cost) => sum + cost, 0);
  const extra = Math.floor(Math.max(0, budget - minimumTotal) * .85);
  const weights = minimum.map((value, i) => value === 0 ? 0 : priority === i ? 3 : 1);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  const allocation = minimum.map((cost, i) => cost + Math.floor(extra * weights[i] / weightTotal));
  const total = allocation.reduce((sum, cost) => sum + cost, 0);
  return { name, people, days, budget, allocation, total, left: budget - total };
}

export function Budget() {
  const [current, setCurrent] = useState(() => calculateBudget({ name: '', people: 2, days: 3, budget: 80000, priority: -1 }));
  const [plans, setPlans] = useState([]);
  const [status, setStatus] = useState('');
  const nextPlan = useRef(0);

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setCurrent(calculateBudget({
      name: String(fields.get('name')).trim(),
      people: Number(fields.get('people')),
      days: Number(fields.get('days')),
      budget: Number(fields.get('budget')),
      priority: Number(fields.get('priority')),
    }));
    setStatus('');
  }

  function addPlan() {
    const id = ++nextPlan.current;
    const plan = { ...current, id, name: current.name || 'プラン ' + id };
    setPlans(previous => [...previous, plan]);
    setStatus(plan.name + 'を追加しました。');
  }

  let position = 0;
  const stops = categories.map(({ color }, i) => {
    const start = position;
    position += current.allocation[i] / current.total * 100;
    return color + ' ' + start + '% ' + position + '%';
  });

  return <>
    <div className="split">
      <form className="panel stack" onSubmit={submit}>
        <h2>旅行条件</h2>
        <Field label="プラン名"><input name="name" maxLength={36} placeholder="例：週末の温泉旅行" /></Field>
        <Field label="総予算（円）"><input name="budget" type="number" min={1} max={1000000000} required defaultValue={80000} /></Field>
        <div className="fields">
          <Field label="人数"><input name="people" type="number" min={1} max={1000} required defaultValue={2} /></Field>
          <Field label="日数"><input name="days" type="number" min={1} max={365} required defaultValue={3} /></Field>
        </div>
        <Field label="重視する費目"><select name="priority" defaultValue="-1">
          <option value="-1">指定なし</option>
          {categories.map(({ label }, i) => <option key={label} value={i}>{label}</option>)}
        </select></Field>
        <button className="primary" type="submit">予算を計算</button>
        <p className="muted">国内旅行の仮の単価で試算します。日帰りの宿泊費は0円です。</p>
      </form>
      <section className="panel" aria-live="polite">
        <h2>費用の内訳</h2>
        <div className="metrics">
          <Metric label="見込み総額">{yen(current.total)}</Metric><Metric label="一人当たり">{yen(current.total / current.people)}</Metric>
          <Metric label="残金">{yen(current.left)}</Metric>
        </div>
        {current.left < 0 && <p className="warn">見込み総額が予算を {yen(-current.left)} 超えています。</p>}
        <div className="budget-chart" style={{ background: 'conic-gradient(' + stops.join(',') + ')' }} aria-hidden="true" />
        <table><thead><tr><th>費目</th><th>全員分</th><th>割合</th></tr></thead>
          <tbody>{categories.map(({ label, color }, i) => <tr key={label}>
            <td><span className="chip" style={{ background: color }} />{label}</td>
            <td>{yen(current.allocation[i])}</td><td>{num(current.allocation[i] / current.total * 100)}%</td>
          </tr>)}</tbody>
        </table>
        <div className="row" style={{ marginTop: 14 }}><button type="button" onClick={addPlan}>このプランを比較に追加</button></div>
        <p className="status">{status}</p>
      </section>
    </div>
    {plans.length > 0 && <section className="panel">
      <h2>プラン比較</h2>
      <div className="scroll" tabIndex={0}><table><thead><tr>
        <th>プラン</th><th>条件</th><th>予算</th>{categories.map(({ label }) => <th key={label}>{label}</th>)}
        <th>見込み総額</th><th>一人当たり</th><th>残金</th><th>操作</th>
      </tr></thead><tbody>{plans.map(plan => <tr key={plan.id}>
        <td>{plan.name}</td><td>{plan.people}人・{plan.days}日</td><td>{yen(plan.budget)}</td>
        {plan.allocation.map((cost, i) => <td key={categories[i].label}>{yen(cost)}</td>)}
        <td>{yen(plan.total)}</td><td>{yen(plan.total / plan.people)}</td>
        <td className={plan.left < 0 ? 'warn' : undefined}>{yen(plan.left)}</td>
        <td><button aria-label={plan.name + 'を削除'} onClick={() => setPlans(previous => previous.filter(item => item.id !== plan.id))}>削除</button></td>
      </tr>)}</tbody></table></div>
    </section>}
  </>;
}

const traits=[
  {name:'外向性',type:'交流を楽しむタイプ',feature:'人と話したり、場を盛り上げたりすることが活力になりやすい傾向です。',advice:'新しい活動を始めるときは、友人や仲間を誘うと楽しみながら続けやすくなります。',items:['初対面の人にも自分から話しかける。','大勢で過ごすと元気が出る。','会話の場で発言することが多い。','休日は人と会う予定を入れたい。']},
  {name:'協調性',type:'歩調を合わせるタイプ',feature:'相手の立場を想像し、みんなが納得できる点を見つけることを好む傾向です。',advice:'自分の希望も早めに伝えると、相手と無理なく調整しやすくなります。',items:['意見が違う人の理由も知りたい。','困っている人がいたら力になりたい。','チーム全体の納得感を大切にする。','衝突が起きたら共通点を探す。']},
  {name:'計画性',type:'段取りを整えるタイプ',feature:'予定を整理し、決めたことを着実に進める傾向です。',advice:'予定に余白を入れておくと、途中の変更にも対応しやすくなります。',items:['締切より前に終えられるように段取りを立てる。','持ち物やメモを整理するのが好きだ。','大きな作業は小さな手順に分ける。','やると決めたことは最後まで取り組む。']},
  {name:'安定性',type:'落ち着いて対処するタイプ',feature:'予定外の出来事があっても、気持ちを切り替えて対応しやすい傾向です。',advice:'落ち着いているときに考えた対処法を、忙しい日のために覚えておくと役立ちます。',items:['急な変更にも落ち着いて対処できる。','小さな失敗から気持ちを切り替えられる。','初めての場面でも慌てにくい。','予定が立て込んでも、優先順位を考えられる。']},
  {name:'好奇心',type:'新しいことを試すタイプ',feature:'未知の話題や新しいやり方に興味を持ち、自分で試したくなる傾向です。',advice:'気になることから一つ選び、短時間で試せる形にすると発見を深めやすくなります。',items:['普段と違うやり方を試すのが好きだ。','知らない分野の本や動画を探すことがある。','新しい料理や場所を試してみたい。','問題には別の答えもあるかもしれないと考える。']}
];
const questions=Array.from({length:4},(_,i)=>traits.map((t,trait)=>({text:t.items[i],trait}))).flat();
const choices=['まったく当てはまらない','あまり当てはまらない','どちらともいえない','やや当てはまる','とても当てはまる'];

function RadarChart({ scores }) {
  const point = (i, radius) => [185 + Math.sin(i * 2 * Math.PI / 5) * radius, 147 - Math.cos(i * 2 * Math.PI / 5) * radius];
  return <svg className="chart" viewBox="0 0 370 290" role="img" aria-label="性格傾向のレーダーチャート">
    {[20, 40, 60, 80, 100].map(radius => <polygon key={radius} points={traits.map((_, i) => point(i, radius).join(',')).join(' ')} fill="none" stroke="#cad7ec" />)}
    {traits.map(({ name }, i) => {
      const [x, y] = point(i, 100);
      return <line key={name} x1="185" y1="147" x2={x} y2={y} stroke="#cad7ec" />;
    })}
    <polygon points={scores.map((score, i) => point(i, score).join(',')).join(' ')} fill="#597fdb66" stroke="#224fb6" strokeWidth="2.5" />
    {traits.map(({ name }, i) => {
      const [x, y] = point(i, 124);
      return <text key={name} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="14" fill="#192236">{name}</text>;
    })}
  </svg>;
}

export function Personality() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState([]);
  const heading = useRef(null);
  const shouldFocus = useRef(false);
  useEffect(() => {
    if (shouldFocus.current) heading.current?.focus({ preventScroll: true });
    shouldFocus.current = false;
  }, [step]);

  function goTo(index) {
    shouldFocus.current = true;
    setStep(index);
  }

  if (step < questions.length) {
    return <section className="panel narrow stack">
      <p className="muted">娯楽用の診断</p>
      <Field label={'質問 ' + (step + 1) + ' / ' + questions.length}><progress max={questions.length} value={step} /></Field>
      <h2 className="question" ref={heading} tabIndex={-1}>{questions[step].text}</h2>
      <div className="answers">{choices.map((choice, i) =>
        <button key={choice} aria-pressed={answers[step] === i + 1} onClick={() => {
          const next = [...answers];
          next[step] = i + 1;
          setAnswers(next);
          goTo(step + 1);
        }}>{i + 1}　{choice}</button>
      )}</div>
      <button disabled={step === 0} onClick={() => goTo(step - 1)}>前の質問</button>
    </section>;
  }

  const totals = traits.map(() => 0);
  questions.forEach(({ trait }, i) => totals[trait] += answers[i]);
  const scores = totals.map(total => Math.round((total - 4) / 16 * 100));
  const highest = traits.filter((_, i) => scores[i] === Math.max(...scores));
  return <section className="panel narrow stack">
    <h2 ref={heading} tabIndex={-1}>診断結果</h2><RadarChart scores={scores} />
    <div className="metrics">{traits.map(({ name }, i) => <Metric key={name} label={name}>{scores[i]} / 100</Metric>)}</div>
    {highest.map(({ name, type, feature, advice }) => <div key={name}><h3>{type}</h3><p>{feature}</p><p>{advice}</p></div>)}
    <div className="row">
      <button onClick={() => goTo(step - 1)}>前の質問</button>
      <button className="primary" onClick={() => { setAnswers([]); goTo(0); }}>再診断</button>
    </div>
  </section>;
}
