import React, { useRef, useState } from 'react';
import { clamp, Field } from './ui.jsx';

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
  const pitch = useRef(null);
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
  function exportBoard() {
    const svg = pitch.current?.querySelector('svg')?.cloneNode(true);
    if (!svg) return;
    svg.setAttribute('width', '840');
    svg.setAttribute('height', '840');
    svg.removeAttribute('preserveAspectRatio');
    const element = (name, attributes) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', name);
      Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
      return node;
    };
    svg.prepend(element('rect', { width: 100, height: 100, fill: '#214936' }));
    for (const team of showAway ? ['away', 'home'] : ['home']) {
      board[team].forEach(({ x, y }, index) => {
        svg.append(element('circle', { cx: x, cy: y, r: 2.6, fill: team === 'away' ? '#f5b1a1' : '#b7efab' }));
        const number = element('text', { x, y: y + .8, fill: '#182b22', 'font-size': 2.2, 'text-anchor': 'middle', 'font-family': 'sans-serif' });
        number.textContent = String(index + 1);
        svg.append(number);
        if (team === 'home' && names[index] && names[index] !== number.textContent) {
          const label = element('text', { x, y: y + 5.5, fill: 'white', 'font-size': 2.1, 'text-anchor': 'middle', 'font-family': 'sans-serif' });
          label.textContent = names[index];
          svg.append(label);
        }
      });
    }
    const href = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    Object.assign(document.createElement('a'), { href, download: 'tactics-' + phase + '.svg' }).click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  return <div className="split stage-first tactics-workbench">
    <section className="panel stage">
      <div className="panel-head">
        <h2>戦術ボード</h2>
        <button type="button" className="quiet-action" onClick={exportBoard}>SVGで保存</button>
        <div className="legend"><span>自チーム</span>{showAway && <span className="away">相手チーム</span>}</div>
      </div>
      <div className="segmented" role="group" aria-label="ボードの操作">
        {Object.entries({ select: '選手を動かす', pass: 'パスを描く', run: '移動を描く' }).map(([key, label]) =>
          <button key={key} aria-pressed={mode === key} onClick={() => { setMode(key); setStart(null); }}>{label}</button>
        )}
      </div>

      <div ref={pitch} className="pitch" aria-label="サッカーピッチ" onPointerDown={pointerDown} onPointerMove={pointerMove}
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
    <section className="panel stack">
      <h2>戦術の設定</h2>
      <div className="segmented" role="group" aria-label="配置">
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
        <button disabled={board.arrows.length === 0} onClick={() => changeBoard(previous => ({ ...previous, arrows: previous.arrows.slice(0, -1) }))}>直前の矢印を消す</button>
        <button onClick={reset}>初期化</button>
      </div>
      <p className="status" aria-live="polite">
        {mode === 'select'
          ? '選手をドラッグ。選手を選んで名前を編集できます。キーボードでは矢印キーで移動。'
          : start ? '終点をタップしてください。' : '始点をタップしてください。'}
      </p>
    </section>
  </div>;
}
