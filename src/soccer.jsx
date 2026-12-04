import React, { useRef, useState } from 'react';
import { clamp, Field, Metric, random, yen } from './ui.jsx';

const boardFormations = {
  '4-4-2': [4, 4, 2], '4-3-3': [4, 3, 3], '3-5-2': [3, 5, 2],
  '4-2-3-1': [4, 2, 3, 1], '3-4-3': [3, 4, 3],
};
const teamName = { home: '自チーム', away: '相手チーム' };
const numbering = () => Array.from({ length: 11 }, (_, i) => String(i + 1));

function placeTeam(formation, team, phase) {
  const positions = [{ x: 50, y: team === 'away' ? 7 : 93 }];
  const lines = boardFormations[formation];
  lines.forEach((count, line) => {
    const depth = 20 + line * (27 / (lines.length - 1));
    for (let i = 0; i < count; i++) {
      const y = team === 'away' ? depth : Math.min(93, 100 - depth + (phase === 'defense' ? 8 : 0));
      positions.push({ x: 100 * (i + 1) / (count + 1), y });
    }
  });
  return positions;
}

function newBoards() {
  return Object.fromEntries(['attack', 'defense'].map(phase => [phase, {
    formations: { home: '4-4-2', away: '4-3-3' },
    home: placeTeam('4-4-2', 'home', phase),
    away: placeTeam('4-3-3', 'away', phase),
    arrows: [],
  }]));
}

const direction = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };

export function Tactics() {
  const [phase, setPhase] = useState('attack');
  const [mode, setMode] = useState('select');
  const [boards, setBoards] = useState(newBoards);
  const [names, setNames] = useState(numbering);
  const [selected, setSelected] = useState(0);
  const [showAway, setShowAway] = useState(true);
  const [start, setStart] = useState(null);
  const drag = useRef(null);
  const board = boards[phase];

  function changeBoard(update) {
    setBoards(previous => ({ ...previous, [phase]: update(previous[phase]) }));
  }

  function selectFormation(team, formation) {
    changeBoard(previous => ({
      ...previous,
      formations: { ...previous.formations, [team]: formation },
      [team]: placeTeam(formation, team, phase),
    }));
    setStart(null);
  }

  function movePlayer(team, index, { x, y }) {
    const point = { x: clamp(x, 4, 96), y: clamp(y, 4, 96) };
    changeBoard(previous => ({
      ...previous,
      [team]: previous[team].map((position, i) => i === index ? point : position),
    }));
  }

  function pickRoutePoint(point) {
    if (!start) {
      setStart(point);
      return;
    }
    if (Math.hypot(start.x - point.x, start.y - point.y) > 1) {
      changeBoard(previous => ({ ...previous, arrows: [...previous.arrows, { from: start, to: point, type: mode }] }));
    }
    setStart(null);
  }

  function coordinates(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * 100,
      y: (event.clientY - rect.top) / rect.height * 100,
    };
  }

  function pointerDown(event) {
    if (event.button !== 0) return;
    const token = event.target.closest('[data-team]');
    const initial = coordinates(event);
    if (!token) {
      if (mode !== 'select') pickRoutePoint({ x: clamp(initial.x, 4, 96), y: clamp(initial.y, 4, 96) });
      return;
    }
    const { team, player } = token.dataset;
    const index = Number(player);
    const point = board[team][index];
    if (mode !== 'select') {
      pickRoutePoint(point);
      return;
    }
    if (team === 'home') setSelected(index);
    drag.current = { team, index, pointer: event.pointerId, initial, point };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event) {
    const movement = drag.current;
    if (!movement || movement.pointer !== event.pointerId) return;
    const { team, index, initial, point } = movement;
    const { x, y } = coordinates(event);
    movePlayer(team, index, { x: point.x + x - initial.x, y: point.y + y - initial.y });
  }

  function keyDown(event, team, index) {
    const point = board[team][index];
    if (mode === 'select' && direction[event.key]) {
      const [dx, dy] = direction[event.key];
      event.preventDefault();
      if (team === 'home') setSelected(index);
      movePlayer(team, index, { x: point.x + dx, y: point.y + dy });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (mode !== 'select') pickRoutePoint(point);
      else if (team === 'home') setSelected(index);
    }
  }

  function reset() {
    setBoards(newBoards());
    setNames(numbering());
    setPhase('attack');
    setMode('select');
    setSelected(0);
    setShowAway(true);
    setStart(null);
  }

  const arrowColor = { pass: '#fff', run: '#fbd271' };
  const stopDrag = () => { drag.current = null; };
  return <div className="split">
    <section className="panel stack">
      <h2>戦術の設定</h2>
      <div className="row" aria-label="配置">
        {Object.entries({ attack: '攻撃時', defense: '守備時' }).map(([key, label]) =>
          <button key={key} aria-pressed={phase === key} onClick={() => { setPhase(key); setStart(null); }}>{label}</button>
        )}
      </div>
      <div className="fields">
        {Object.entries(teamName).map(([team, label]) => <Field key={team} label={label}>
          <select value={board.formations[team]} onChange={event => selectFormation(team, event.target.value)}>
            {Object.keys(boardFormations).map(name => <option key={name}>{name}</option>)}
          </select>
        </Field>)}
      </div>
      <label className="check"><input type="checkbox" checked={showAway} onChange={event => setShowAway(event.target.checked)} /> 相手チームを表示</label>
      <Field label="選手名"><input maxLength={24} value={names[selected]} onChange={event => {
        const name = event.target.value;
        setNames(previous => previous.map((value, i) => i === selected ? name : value));
      }} /></Field>
      <div className="row">
        {Object.entries({ select: '選手を動かす', pass: 'パスを描く', run: '移動を描く' }).map(([key, label]) =>
          <button key={key} aria-pressed={mode === key} onClick={() => { setMode(key); setStart(null); }}>{label}</button>
        )}
      </div>
      <div className="row">
        <button disabled={board.arrows.length === 0} onClick={() => changeBoard(previous => ({ ...previous, arrows: previous.arrows.slice(0, -1) }))}>直前の矢印を消す</button>
        <button onClick={reset}>初期化</button>
      </div>
      <p className="status" aria-live="polite">
        {mode === 'select'
          ? '選手をドラッグ。選手を選んで名前を編集できます。キーボードでは矢印キーで移動。'
          : start ? '終点をタップしてください。' : '始点をタップしてください。'}
      </p>
    </section>
    <section className="panel">
      <h2>戦術ボード</h2>
      <div className="pitch" aria-label="サッカーピッチ" onPointerDown={pointerDown} onPointerMove={pointerMove}
        onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id="grass" width="100" height="20" patternUnits="userSpaceOnUse"><rect width="100" height="10" fill="#fff" opacity=".045" /></pattern>
            {Object.entries(arrowColor).map(([type, color]) =>
              <marker key={type} id={type + '-arrow'} markerWidth="4" markerHeight="4" refX="3.4" refY="2" orient="auto" viewBox="0 0 4 4">
                <path d="M0 0 L4 2 L0 4Z" fill={color} />
              </marker>
            )}
          </defs>
          <rect width="100" height="100" fill="url(#grass)" />
          <path d="M4 4H96V96H4Z M4 50H96 M28 4V20H72V4 M39 4V10H61V4 M28 96V80H72V96 M39 96V90H61V96 M44 4V1H56V4 M44 96V99H56V96" fill="none" stroke="#bce8cb" strokeWidth=".35" />
          <ellipse cx="50" cy="50" rx="10" ry="11" fill="none" stroke="#bce8cb" strokeWidth=".35" />
          {board.arrows.map(({ from, to, type }, i) =>
            <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={arrowColor[type]} strokeWidth=".65"
              strokeDasharray={type === 'pass' ? '2 1' : undefined} markerEnd={'url(#' + type + '-arrow)'} />
          )}
          {start && <circle cx={start.x} cy={start.y} r="1.3" fill="none" stroke="#fbd271" strokeWidth=".7" />}
        </svg>
        {(showAway ? ['away', 'home'] : ['home']).flatMap(team => board[team].map((point, i) => {
          const label = team === 'home' ? names[i] || String(i + 1) : '相手 ' + (i + 1);
          const style = { left: point.x + '%', top: point.y + '%' };
          const variant = team === 'away' ? ' opponent' : selected === i ? ' selected' : '';
          return <React.Fragment key={team + i}>
            <button className={'token' + variant} style={style} data-team={team} data-player={i}
              aria-label={label} onKeyDown={event => keyDown(event, team, i)}>{i + 1}</button>
            {team === 'home' && label !== String(i + 1) && <span className="token-name" style={style}>{label}</span>}
          </React.Fragment>;
        }))}
      </div>
    </section>
  </div>;
}

const teamNames=['みなとFC','北丘ユナイテッド','青葉シティ','白波アスレチック','東雲SC','西峰ローヴァーズ'];
const surnames=['朝倉','井沢','瀬戸','相原','南野','橘','桐山','若松','野上','黒瀬','石渡','神崎','木戸','藤沢','大庭','榎本','水原','坂井','百瀬','新田','秋月','松永','柳瀬','高城','有馬','宮前','片岡','葉山','藤野','成瀬','高峰','雨宮','桜庭','今井','川瀬','北原','山城','飯島'];
const positions=['GK','DF','MF','FW'];
const formations={'4-4-2':[1,4,4,2],'4-3-3':[1,4,3,3],'3-5-2':[1,3,5,2]};
const tactics={'balanced':'バランス','press':'前線プレス','counter':'カウンター'};

function playerPrice(player) {
  return Math.round((player.skill - 28) * 90000);
}

function pickLineup(squad, formation) {
  return positions.flatMap((pos, i) => squad
    .filter(player => player.pos === pos)
    .sort((a, b) => (b.skill - b.fatigue * .45) - (a.skill - a.fatigue * .45))
    .slice(0, formations[formation][i])
    .map(player => player.id));
}

function leagueFixtures(numberOfTeams) {
  const rotation = Array.from({ length: numberOfTeams }, (_, i) => i);
  const first = [];
  for (let turn = 0; turn < rotation.length - 1; turn++) {
    first.push(rotation.slice(0, rotation.length / 2).map((a, i) => {
      const b = rotation[rotation.length - 1 - i];
      return (turn + i) % 2 ? [b, a] : [a, b];
    }));
    rotation.splice(1, 0, rotation.pop());
  }
  return [...first, ...first.map(matches => matches.map(([a, b]) => [b, a]))];
}

const fixtures = leagueFixtures(teamNames.length);
const rank = teams => [...teams].sort((a, b) => b.points - a.points ||
  (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.id - b.id);

function newSeason() {
  let nextId = 0;
  const makePlayers = counts => counts.flatMap((count, j) => Array.from({ length: count }, () => ({
    name: surnames[nextId], id: ++nextId, pos: positions[j], skill: Math.round(random(52, 81)), fatigue: 0, xp: 0,
  })));
  const squad = makePlayers([2, 6, 6, 4]);
  const market = makePlayers([1, 2, 2, 2]);
  const teams = teamNames.map((name, id) => ({ id, name, skill: Math.round(random(59, 74)), wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 }));
  return { squad, market, teams, funds: 12000000, formation: '4-4-2', tactic: 'balanced', selected: pickLineup(squad, '4-4-2'), logs: [], message: '' };
}

function goals(expected) {
  const threshold = Math.exp(-expected);
  let count = 0;
  let chance = Math.random();
  while (chance > threshold) {
    count++;
    chance *= Math.random();
  }
  return count;
}

function playMatch(season) {
  const { logs, formation, tactic, selected } = season;
  if (logs.length >= fixtures.length) return season;
  const lineup = season.squad.filter(player => selected.includes(player.id));
  if (positions.some((pos, i) => lineup.filter(player => player.pos === pos).length !== formations[formation][i])) {
    return { ...season, message: '布陣で指定されたポジション別人数に合わせてスタメンを選んでください。' };
  }
  const teams = season.teams.map(team => ({ ...team }));
  const skill = lineup.reduce((sum, player) => sum + player.skill - player.fatigue * .35, 0) / 11;
  const attack = { balanced: 0, press: .38, counter: .10 }[tactic];
  const concede = { balanced: 0, press: .21, counter: -.22 }[tactic];
  let score;
  for (const [home, away] of fixtures[logs.length]) {
    const diff = ((home === 0 ? skill : teams[home].skill) - (away === 0 ? skill : teams[away].skill)) / 24;
    const h = goals(clamp(1.40 + diff + (home === 0 ? attack : away === 0 ? concede : 0), .25, 3.6));
    const a = goals(clamp(1.19 - diff + (away === 0 ? attack : home === 0 ? concede : 0), .25, 3.6));
    for (const [id, gf, ga] of [[home, h, a], [away, a, h]]) {
      const team = teams[id];
      team.gf += gf;
      team.ga += ga;
      if (gf > ga) { team.wins++; team.points += 3; }
      else if (gf === ga) { team.draws++; team.points++; }
      else team.losses++;
    }
    if (home === 0 || away === 0) {
      score = { own: home === 0 ? h : a, opponent: home === 0 ? a : h, club: teams[home === 0 ? away : home].name };
    }
  }

  const won = score.own > score.opponent;
  const squad = season.squad.map(player => {
    if (!selected.includes(player.id)) return { ...player, fatigue: Math.max(0, player.fatigue - 21) };
    const xp = player.xp + (won ? 3 : 2);
    const fatigue = Math.min(90, player.fatigue + (tactic === 'press' ? 19 : 13));
    return { ...player, fatigue, xp: xp % 6, skill: Math.min(99, player.skill + Math.floor(xp / 6)) };
  });
  const reward = won ? 1800000 : score.own === score.opponent ? 1200000 : 750000;
  const round = logs.length + 1;
  const log = '第' + round + '節　' + teamNames[0] + ' ' + score.own + '–' + score.opponent + ' ' + score.club + '　収入 ' + yen(reward);
  const place = rank(teams).findIndex(team => team.id === 0) + 1;
  const message = round === fixtures.length
    ? (place === 1 ? 'リーグ優勝！' : 'シーズン終了。最終順位は' + place + '位です。')
    : '';
  return { ...season, squad, teams, funds: season.funds + reward, logs: [log, ...logs], message };
}

export function Manager() {
  const [season, setSeason] = useState(newSeason);
  const { squad, market, teams, funds, formation, tactic, selected, logs, message } = season;
  const standings = rank(teams);
  const nextMatch = fixtures[logs.length]?.find(pair => pair.includes(0));
  const opponent = nextMatch && teams[nextMatch.find(id => id !== 0)].name;
  const breakdown = positions.map((pos, i) => pos + ' ' +
    squad.filter(player => player.pos === pos && selected.includes(player.id)).length + '/' + formations[formation][i]).join('　');

  function selectLineup(value) {
    setSeason({ ...season, formation: value, selected: pickLineup(squad, value), message: '' });
  }

  function trade(player, selling) {
    const price = playerPrice(player);
    if (!selling && funds < price) {
      setSeason({ ...season, message: '獲得資金が不足しています。' });
      return;
    }
    if (selling) {
      const minimum = Math.min(...Object.values(formations).map(counts => counts[positions.indexOf(player.pos)]));
      if (squad.filter(teammate => teammate.pos === player.pos).length <= minimum) {
        setSeason({ ...season, message: '試合に必要な選手数を確保してください。' });
        return;
      }
      setSeason({ ...season, funds: funds + Math.round(price * .65),
        squad: squad.filter(member => member.id !== player.id), market: [...market, player],
        selected: selected.filter(id => id !== player.id), message: player.name + 'を売却しました。' });
    } else {
      setSeason({ ...season, funds: funds - price, squad: [...squad, player],
        market: market.filter(member => member.id !== player.id), message: player.name + 'を獲得しました。' });
    }
  }

  return <>
    <div className="metrics">
      <Metric label="節">{logs.length} / {fixtures.length}</Metric>
      <Metric label="クラブ資金">{yen(funds)}</Metric>
      <Metric label="順位">{standings.findIndex(team => team.id === 0) + 1} 位</Metric>
    </div>
    <section className="panel stack">
      <h2>{opponent ? '次の試合 · ' + opponent : 'シーズン終了'}</h2>
      <div className="fields">
        <Field label="フォーメーション"><select value={formation} onChange={event => selectLineup(event.target.value)}>
          {Object.keys(formations).map(name => <option key={name}>{name}</option>)}
        </select></Field>
        <Field label="戦術"><select value={tactic} onChange={event => setSeason({ ...season, tactic: event.target.value })}>
          {Object.entries(tactics).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select></Field>
      </div>
      <div className="row">
        <button className="primary" disabled={!nextMatch} onClick={() => setSeason(playMatch(season))}>試合を進める</button>
        <button onClick={() => selectLineup(formation)}>スタメン自動選択</button>
        <button onClick={() => setSeason(newSeason())}>新シーズン</button>
      </div>
      <p className="muted">{breakdown}</p>
      <p className="status" aria-live="polite">{message || logs[0] || 'リーグ戦は全10節です。'}</p>
    </section>
    <div className="split equal">
      <section className="panel">
        <h2>所属選手</h2>
        <div className="scroll" tabIndex={0}><table>
          <thead><tr><th>先発</th><th>選手</th><th>位置</th><th>能力</th><th>疲労</th><th>売却</th></tr></thead>
          <tbody>{squad.map(player => {
            const sale = yen(Math.round(playerPrice(player) * .65));
            return <tr key={player.id}>
              <td><input type="checkbox" aria-label={player.name + 'を先発'} checked={selected.includes(player.id)} onChange={event =>
                setSeason({ ...season, selected: event.target.checked ? [...selected, player.id] : selected.filter(id => id !== player.id) })
              } /></td><td>{player.name}</td><td>{player.pos}</td><td>{player.skill}</td><td>{player.fatigue}%</td>
              <td><button aria-label={player.name + 'を' + sale + 'で売却'} onClick={() => trade(player, true)}>{sale}</button></td>
            </tr>;
          })}</tbody>
        </table></div>
      </section>
      <div>
        <section className="panel">
          <h2>順位表</h2>
          <div className="scroll" tabIndex={0}><table>
            <thead><tr><th>位</th><th>クラブ</th><th>勝点</th><th>勝</th><th>分</th><th>負</th><th>得失差</th></tr></thead>
            <tbody>{standings.map((team, i) => <tr key={team.id}>
              <td>{i + 1}</td><td>{team.id === 0 ? <strong>{team.name}</strong> : team.name}</td><td>{team.points}</td>
              <td>{team.wins}</td><td>{team.draws}</td><td>{team.losses}</td><td>{team.gf - team.ga}</td>
            </tr>)}</tbody>
          </table></div>
        </section>
        <section className="panel">
          <h2>補強市場</h2>
          {market.length ? <div className="scroll" tabIndex={0}><table>
            <thead><tr><th>選手</th><th>位置</th><th>能力</th><th>獲得</th></tr></thead>
            <tbody>{market.map(player => {
              const cost = yen(playerPrice(player));
              return <tr key={player.id}><td>{player.name}</td><td>{player.pos}</td><td>{player.skill}</td>
                <td><button aria-label={player.name + 'を' + cost + 'で獲得'} onClick={() => trade(player, false)}>{cost}</button></td>
              </tr>;
            })}</tbody>
          </table></div> : <p className="muted">獲得できる選手はいません。</p>}
        </section>
      </div>
    </div>
    {logs.length > 0 && <section className="panel"><h2>試合履歴</h2><ul className="news">{logs.map(log => <li key={log}>{log}</li>)}</ul></section>}
  </>;
}
