import React, { useEffect, useRef, useState } from 'react';
import { clamp, Field, Metric, random, shuffle, yen } from './ui.jsx';

const neighbors = (a, b, size) =>
  Math.abs(Math.floor(a / size) - Math.floor(b / size)) + Math.abs(a % size - b % size) === 1;
const solved = board => board.every((piece, i) => piece === (i + 1) % board.length);

function shuffledPuzzle(size) {
  const board = Array.from({ length: size * size }, (_, i) => (i + 1) % (size * size));
  let blank = board.length - 1;
  let previous = -1;
  const history = [];
  const distance = { 3: 24, 4: 48, 5: 85 }[size];
  for (let i = 0; i < distance || solved(board); i++) {
    const options = board.map((_, index) => index).filter(index => index !== previous && neighbors(index, blank, size));
    const next = options[Math.floor(Math.random() * options.length)];
    history.push(blank);
    [board[blank], board[next]] = [board[next], board[blank]];
    previous = blank;
    blank = next;
  }
  return { size, board, blank, history, moves: 0, won: false };
}

function formatTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function Puzzle() {
  const [game, setGame] = useState(() => shuffledPuzzle(3));
  const [elapsed, setElapsed] = useState(0);
  const [hint, setHint] = useState(null);
  const grid = useRef(null);
  const clock = useRef({ past: 0, started: null });
  const running = game.moves > 0 && !game.won;

  function stopClock() {
    const current = clock.current;
    if (current.started !== null) current.past += performance.now() - current.started;
    current.started = null;
    return current.past;
  }

  useEffect(() => {
    if (!running) return;
    clock.current.started = performance.now();
    const interval = setInterval(() => {
      const { past, started } = clock.current;
      if (started !== null) setElapsed(past + performance.now() - started);
    }, 200);
    return () => { clearInterval(interval); stopClock(); };
  }, [running]);

  function reset(size) {
    clock.current = { past: 0, started: null };
    setElapsed(0);
    setHint(null);
    setGame(shuffledPuzzle(size));
  }

  function move(index) {
    const { board, blank, size, history, moves, won } = game;
    if (won || index < 0 || index >= board.length || !neighbors(index, blank, size)) return;
    const next = [...board];
    [next[blank], next[index]] = [next[index], next[blank]];
    const finished = solved(next);
    if (finished) setElapsed(stopClock());
    setHint(null);
    setGame({ ...game, board: next, blank: index, moves: moves + 1, won: finished,
      history: history.at(-1) === index ? history.slice(0, -1) : [...history, blank] });
    grid.current?.focus({ preventScroll: true });
  }

  const status = game.won ? 'クリア！ ' + game.moves + ' 手・' + formatTime(elapsed)
    : hint !== null ? '「' + game.board[hint] + '」を動かすと、完成につながる手順を1手たどれます。'
    : game.moves ? '' : '空きマスの隣のピースを選んで動かします。矢印キーでも操作できます。';

  return <section className="panel narrow stack">
    <div className="row">
      <Field label="難易度"><select value={game.size} onChange={event => reset(Number(event.target.value))}>
        {[3, 4, 5].map(size => <option key={size} value={size}>{size} × {size}</option>)}
      </select></Field>
      <button className="primary" onClick={() => reset(game.size)}>シャッフル</button>
      <button disabled={game.won} onClick={() => setHint(game.history.at(-1))}>ヒント</button>
    </div>
    <div className="metrics"><Metric label="経過時間">{formatTime(elapsed)}</Metric><Metric label="手数">{game.moves}</Metric></div>
    <div ref={grid} className="puzzle" tabIndex={0} aria-label="スライドパズルの盤面"
      style={{ gridTemplateColumns: 'repeat(' + game.size + ',minmax(0,1fr))' }}
      onKeyDown={event => {
        const offsets = { ArrowUp: -game.size, ArrowDown: game.size, ArrowLeft: -1, ArrowRight: 1 };
        if (!(event.key in offsets)) return;
        event.preventDefault();
        move(game.blank + offsets[event.key]);
      }}>
      {game.board.map((piece, i) => {
        if (!piece) return <div key={piece} className="blank" aria-label="空きマス" />;
        const adjacent = neighbors(i, game.blank, game.size);
        return <button key={piece} className={i === hint ? 'hint' : adjacent ? 'ready' : undefined}
          aria-label={String(piece) + (i === hint ? '、ヒント' : '')} disabled={game.won || !adjacent} onClick={() => move(i)}>{piece}</button>;
      })}
    </div>
    <p className="status" aria-live="polite">{status}</p>
  </section>;
}

const prefixes=['月舟','青雲','明日葉','星浜','白樹','凪野','風見','橙川'];
const industries=[
  {code:'TRN',name:'モビリティ',good:'新型バッテリー車の受注が伸びました。',bad:'部品不足で生産計画が縮小しました。'},
  {code:'ENG',name:'エナジー',good:'新しい蓄電設備の契約を獲得しました。',bad:'発電設備の稼働が遅れました。'},
  {code:'FOD',name:'フーズ',good:'新商品の売り上げが好調です。',bad:'原材料の調達費が上昇しました。'},
  {code:'TEC',name:'テクノロジー',good:'法人向け新製品の導入が広がりました。',bad:'新製品の発売を延期しました。'},
  {code:'SPC',name:'スペース',good:'小型衛星の打ち上げに成功しました。',bad:'試験機のテストを延期しました。'}
];
const initialCash=1000000;

function openMarket() {
  const names = shuffle(prefixes);
  const companies = industries.map((industry, i) => {
    const price = Math.round(random(750, 4800));
    return { ...industry, company: names[i] + industry.name, price, previous: price, shares: 0, cost: 0, history: [{ tick: 0, price }] };
  });
  return { cash: initialCash, realized: 0, companies, tick: 0, news: ['市場が取引を開始しました。'], message: '', error: false };
}

function moveMarket(market, newsChance, newsIndex, rises, changes) {
  const tick = market.tick + 1;
  const active = tick === 1 || newsChance < .52;
  const event = market.companies[newsIndex];
  const news = active ? [tick + '期　' + event.company + '：' + (rises ? event.good : event.bad), ...market.news].slice(0, 7) : market.news;
  const companies = market.companies.map((company, i) => {
    const impact = active && i === newsIndex ? (rises ? .08 : -.08) : 0;
    const price = clamp(Math.round(company.price * (1 + changes[i] + impact)), 25, 1000000);
    return { ...company, price, previous: company.price, history: [...company.history, { tick, price }].slice(-36) };
  });
  return { ...market, tick, news, companies };
}

const signed = value => value > 0 ? '+' + yen(value) : yen(value);

function PriceChart({ company }) {
  const quotes = company.history;
  const prices = quotes.map(entry => entry.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const pad = Math.max(10, Math.ceil((max - min) * .1));
  const bottom = Math.max(0, min - pad);
  const top = max + pad;
  const x = i => 71 + i * (445 / Math.max(quotes.length - 1, 1));
  const y = price => 24 + (top - price) / (top - bottom) * 146;
  const last = quotes.at(-1);
  return <svg className="chart" viewBox="0 0 550 215" role="img" aria-label={company.company + 'の株価チャート'}>
    {[0, .25, .5, .75, 1].map(fraction => {
      const price = bottom + (top - bottom) * fraction;
      return <React.Fragment key={fraction}>
        <line x1="70" x2="518" y1={y(price)} y2={y(price)} stroke="#d3dded" />
        <text x="65" y={y(price) + 4} textAnchor="end" fontSize="12" fill="#4f5e76">{yen(price)}</text>
      </React.Fragment>;
    })}
    <polyline points={quotes.map((quote, i) => x(i) + ',' + y(quote.price)).join(' ')} fill="none" stroke="#2456be" strokeWidth="2.5" />
    <circle cx={x(quotes.length - 1)} cy={y(last.price)} r="4" fill="#2456be" />
    <text x="70" y="198" fontSize="13" fill="#4f5e76">{quotes[0].tick}期</text>
    {quotes.length > 1 && <text x="518" y="198" textAnchor="end" fontSize="13" fill="#4f5e76">{last.tick}期</text>}
  </svg>;
}

export function Market() {
  const [market, setMarket] = useState(openMarket);
  const [selected, setSelected] = useState(0);
  const [quantity, setQuantity] = useState('10');
  const [auto, setAuto] = useState(true);
  const { cash, realized, companies, news, message, error } = market;
  const equity = cash + companies.reduce((sum, company) => sum + company.shares * company.price, 0);
  const holdings = companies.filter(company => company.shares > 0);
  const company = companies[selected];

  function advance() {
    const chance = Math.random();
    const newsIndex = Math.floor(Math.random() * industries.length);
    const rises = Math.random() < .5;
    const changes = industries.map(() => random(-.036, .036));
    setMarket(previous => moveMarket(previous, chance, newsIndex, rises, changes));
  }

  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(advance, 5000);
    return () => clearInterval(timer);
  }, [auto]);

  function order(event) {
    event.preventDefault();
    const count = Number(quantity);
    if (!Number.isInteger(count) || count < 1 || count > 100000) return;
    const selling = event.nativeEvent.submitter?.value === 'sell';
    setMarket(previous => {
      const stock = previous.companies[selected];
      const cost = count * stock.price;
      if (selling && count > stock.shares) return { ...previous, error: true, message: '保有株数が不足しています。' };
      if (!selling && cost > previous.cash) return { ...previous, error: true, message: '購入資金が不足しています。' };
      const basis = selling ? stock.cost * count / stock.shares : 0;
      const shares = stock.shares + (selling ? -count : count);
      const updated = { ...stock, shares, cost: shares === 0 ? 0 : stock.cost + (selling ? -basis : cost) };
      return {
        ...previous,
        cash: previous.cash + (selling ? cost : -cost),
        realized: previous.realized + (selling ? cost - basis : 0),
        companies: previous.companies.map((item, i) => i === selected ? updated : item),
        error: false,
        message: stock.company + 'を ' + count + ' 株、' + yen(cost) + 'で' + (selling ? '売却' : '購入') + 'しました。',
      };
    });
  }

  function reset() {
    setMarket(openMarket());
    setSelected(0);
    setQuantity('10');
    setAuto(true);
  }

  return <>
    <div className="metrics">
      <Metric label="資産総額">{yen(equity)}</Metric><Metric label="現金">{yen(cash)}</Metric>
      <Metric label="通算損益">{signed(equity - initialCash)}</Metric><Metric label="実現損益">{signed(realized)}</Metric>
    </div>
    <div className="split">
      <section className="panel stack">
        <h2>仮想取引</h2>
        <form className="stack" onSubmit={order}>
          <Field label="架空銘柄"><select value={selected} onChange={event => setSelected(Number(event.target.value))}>
            {companies.map((item, i) => <option key={item.code} value={i}>{item.company}</option>)}
          </select></Field>
          <Field label="数量（株）"><input type="number" min={1} max={100000} required value={quantity} onChange={event => setQuantity(event.target.value)} /></Field>
          <div className="row">
            <button className="primary" type="submit" value="buy">購入</button>
            <button type="submit" value="sell">売却</button>
          </div>
        </form>
        <div className="row">
          <button onClick={advance}>相場を進める</button>
          <button aria-pressed={auto} onClick={() => setAuto(!auto)}>自動更新</button>
          <button onClick={reset}>初期化</button>
        </div>
        <p className="muted">自動更新は5秒ごと。価格、企業、ニュースはすべて架空です。</p>
        <p className={'status' + (error ? ' warn' : '')} aria-live="polite">{message}</p>
      </section>
      <section className="panel">
        <h2>{company.company} {yen(company.price)}</h2>
        <PriceChart company={company} />
        <div className="scroll" tabIndex={0}><table>
          <thead><tr><th>銘柄</th><th>株価</th><th>前期比</th></tr></thead>
          <tbody>{companies.map(item => {
            const change = item.price - item.previous;
            return <tr key={item.code}><td>{item.code}　{item.company}</td><td>{yen(item.price)}</td>
              <td className={change > 0 ? 'good' : change < 0 ? 'warn' : undefined}>{signed(change)}</td></tr>;
          })}</tbody>
        </table></div>
      </section>
    </div>
    <div className="split equal">
      <section className="panel">
        <h2>保有銘柄</h2>
        {holdings.length ? <div className="scroll" tabIndex={0}><table>
          <thead><tr><th>銘柄</th><th>株数</th><th>平均取得</th><th>評価額</th><th>評価損益</th></tr></thead>
          <tbody>{holdings.map(item => {
            const value = item.price * item.shares;
            return <tr key={item.code}><td>{item.company}</td><td>{item.shares}</td><td>{yen(item.cost / item.shares)}</td>
              <td>{yen(value)}</td><td className={value < item.cost ? 'warn' : 'good'}>{signed(value - item.cost)}</td></tr>;
          })}</tbody>
        </table></div> : <p className="muted">保有株はありません。</p>}
      </section>
      <section className="panel"><h2>架空ニュース</h2><ul className="news">{news.map(item => <li key={item}>{item}</li>)}</ul></section>
    </div>
  </>;
}
