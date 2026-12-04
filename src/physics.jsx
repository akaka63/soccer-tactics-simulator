import React, { useEffect, useRef, useState } from 'react';
import { clamp, Field, Metric } from './ui.jsx';

const definitions = [
  ['gravity', '重力（m/s²）', 0, 25, .1, 9.8],
  ['mass', '質量（kg）', .1, 12, .1, 2],
  ['speed', '初速度（m/s）', 1, 28, .5, 18],
  ['angle', '発射角（°）', 0, 85, 1, 48],
  ['friction', '摩擦係数', 0, 1, .01, .12],
];
const defaults = Object.fromEntries(definitions.map(([name, , , , , value]) => [name, value]));
const notes = {
  projectile: '再生中に重力・質量・摩擦を変更できます。初速度と角度は次の発射に反映します。',
  fall: '高さ約28 mから落とします。重力、質量、摩擦を再生中に変更できます。',
  collision: '青い物体を静止した橙色の物体に衝突させます。青の質量、重力、床の摩擦を再生中に変更できます。',
};
const radius = 1.15;
const width = 80;
const height = 36;
const point = ({ x, y }) => [28 + x * 9.25, 352 - y * 9.25];

function setup(mode, params) {
  const angle = params.angle * Math.PI / 180;
  const bodies = {
    collision: [{ x: 13, y: radius, vx: params.speed, vy: 0 }, { x: 43, y: radius, vx: 0, vy: 0 }],
    fall: [{ x: 40, y: 29, vx: 0, vy: 0 }],
    projectile: [{ x: 6, y: radius, vx: params.speed * Math.cos(angle), vy: params.speed * Math.sin(angle) }],
  }[mode];
  return {
    elapsed: 0, peak: bodies[0].y - radius, hits: 0, lastTrace: 0, collisionLatch: false, bodies,
    trace: bodies.map(({ x, y }) => [{ x, y }]),
  };
}

function step(scene, mode, params, dt) {
  const { bodies } = scene;
  scene.elapsed += dt;
  if (mode === 'collision') {
    for (const body of bodies) {
      const deceleration = params.friction * params.gravity * dt;
      body.vx = Math.sign(body.vx) * Math.max(0, Math.abs(body.vx) - deceleration);
      body.x += body.vx * dt;
      if (body.x < radius || body.x > width - radius) {
        body.x = clamp(body.x, radius, width - radius);
        body.vx *= -.73;
      }
    }
    const [a, b] = bodies;
    if (b.x - a.x <= 2 * radius) {
      const overlap = 2 * radius - (b.x - a.x);
      a.x -= overlap / 2;
      b.x += overlap / 2;
      if (a.vx > b.vx) {
        const otherMass = 3;
        const impulse = 1.85 * (a.vx - b.vx) / (1 / params.mass + 1 / otherMass);
        a.vx -= impulse / params.mass;
        b.vx += impulse / otherMass;
        if (!scene.collisionLatch) scene.hits++;
        scene.collisionLatch = true;
      }
    } else scene.collisionLatch = false;
  } else {
    const body = bodies[0];
    const resistance = Math.exp(-params.friction * dt / params.mass);
    body.vx *= resistance;
    body.vy = body.vy * resistance - params.gravity * dt;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    scene.peak = Math.max(scene.peak, body.y - radius);
    if (body.x < radius || body.x > width - radius) {
      body.x = clamp(body.x, radius, width - radius);
      body.vx *= -.70;
    }
    if (body.y < radius) {
      body.y = radius;
      body.vy *= -.57;
      body.vx *= 1 - params.friction * .65;
      if (body.vy < .65) {
        body.vy = 0;
        if (Math.abs(body.vx) < .65 || mode === 'fall') body.vx = 0;
      }
    }
  }
  if (scene.elapsed - scene.lastTrace >= .045) {
    bodies.forEach(({ x, y }, i) => {
      const path = scene.trace[i];
      path.push({ x, y });
      if (path.length > 600) path.shift();
    });
    scene.lastTrace = scene.elapsed;
  }
}

function settled(scene) {
  return scene.bodies.every(body => Math.abs(body.vx) + Math.abs(body.vy) < .001 && body.y <= radius);
}

function measurements(scene) {
  const { elapsed, peak, hits, bodies: [{ vx, vy }] } = scene;
  return { elapsed, peak, hits, speed: Math.hypot(vx, vy) };
}

function draw(canvas, scene, showTrace) {
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#f4f8ff';
  ctx.fillRect(0, 0, 800, 380);
  ctx.strokeStyle = '#d6e1ef';
  ctx.fillStyle = '#465776';
  ctx.font = '13px sans-serif';
  for (let x = 0; x <= width; x += 10) {
    const [px, y] = point({ x, y: 0 });
    ctx.beginPath();
    ctx.moveTo(px, 20);
    ctx.lineTo(px, y);
    ctx.stroke();
    ctx.fillText(x + ' m', px - 9, y + 19);
  }
  for (let y = 5; y <= height; y += 5) {
    const [px, py] = point({ x: 0, y });
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(768, py);
    ctx.stroke();
  }
  ctx.strokeStyle = '#526682';
  ctx.beginPath();
  ctx.moveTo(28, 352);
  ctx.lineTo(769, 352);
  ctx.stroke();
  if (showTrace) {
    scene.trace.forEach((path, i) => {
      ctx.strokeStyle = i ? '#bf631e' : '#2456be';
      ctx.lineWidth = 2;
      ctx.beginPath();
      path.forEach((position, j) => {
        const [x, y] = point(position);
        if (j) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.stroke();
      ctx.lineWidth = 1;
    });
  }
  scene.bodies.forEach((body, i) => {
    const [x, y] = point(body);
    ctx.beginPath();
    ctx.arc(x, y, radius * 9.25, 0, Math.PI * 2);
    ctx.fillStyle = i ? '#e38939' : '#2456be';
    ctx.fill();
  });
}

export function Physics() {
  const [mode, setMode] = useState('projectile');
  const [values, setValues] = useState(defaults);
  const [showTrace, setShowTrace] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState('再生すると実験が始まります。');
  const [reading, setReading] = useState(() => measurements(setup('projectile', defaults)));
  const canvas = useRef(null);
  const scene = useRef(null);
  const params = useRef(defaults);

  useEffect(() => {
    if (scene.current === null) scene.current = setup(mode, params.current);
    draw(canvas.current, scene.current, showTrace);
    if (!playing) return;
    let frame;
    let lastTime;
    let lastReadingTime = -1;
    function tick(now) {
      const current = scene.current;
      if (lastTime !== undefined) {
        const dt = Math.min((now - lastTime) / 1000, .055);
        const samples = Math.max(1, Math.ceil(dt / .008));
        for (let i = 0; i < samples; i++) step(current, mode, params.current, dt / samples);
      }
      lastTime = now;
      draw(canvas.current, current, showTrace);
      const done = current.elapsed >= 40 || settled(current);
      if (done || current.elapsed - lastReadingTime >= .04) {
        setReading(measurements(current));
        lastReadingTime = current.elapsed;
      }
      if (done) {
        setPlaying(false);
        setStatus(current.elapsed >= 40 ? '40秒の測定を終了しました。' : '物体が静止しました。');
      } else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, playing, showTrace]);

  function reset(nextMode = mode) {
    scene.current = setup(nextMode, params.current);
    setMode(nextMode);
    setPlaying(false);
    setReading(measurements(scene.current));
    setStatus('再生すると実験が始まります。');
    draw(canvas.current, scene.current, showTrace);
  }

  function togglePlayback() {
    if (playing) {
      setReading(measurements(scene.current));
      setPlaying(false);
      setStatus('一時停止中');
      return;
    }
    if (!scene.current || scene.current.elapsed >= 40 || settled(scene.current)) reset();
    setPlaying(true);
    setStatus('測定中');
  }

  return <div className="split">
    <section className="panel stack">
      <h2>実験条件</h2>
      <Field label="現象"><select value={mode} onChange={event => reset(event.target.value)}>
        <option value="projectile">放物運動</option><option value="fall">自由落下</option><option value="collision">衝突</option>
      </select></Field>
      {definitions.filter(([id]) =>
        mode === 'fall' ? id !== 'speed' && id !== 'angle' : mode !== 'collision' || id !== 'angle'
      ).map(([id, label, min, max, stepSize]) => <label key={id} className="field">
        <span>{label} <output htmlFor={'physics-' + id}>{values[id]}</output></span>
        <input type="range" id={'physics-' + id} min={min} max={max} step={stepSize} value={values[id]} onChange={event => {
          const next = { ...params.current, [id]: Number(event.target.value) };
          params.current = next;
          setValues(next);
          if (!playing && !scene.current?.elapsed) reset();
        }} />
      </label>)}
      <label className="check"><input type="checkbox" checked={showTrace} onChange={event => setShowTrace(event.target.checked)} /> 軌跡を表示</label>
      <div className="row"><button className="primary" onClick={togglePlayback}>{playing ? '停止' : '再生'}</button><button onClick={() => reset()}>初期化</button></div>
      <p className="muted">{notes[mode]}</p>
    </section>
    <section className="panel">
      <h2>運動の観察</h2>
      <div className="metrics">
        <Metric label="経過時間">{reading.elapsed.toFixed(2)} s</Metric>
        <Metric label="青い物体の速さ">{reading.speed.toFixed(1)} m/s</Metric>
        {mode === 'collision' ? <Metric label="物体同士の衝突">{reading.hits} 回</Metric>
          : <Metric label="最高点（地面基準）">{reading.peak.toFixed(1)} m</Metric>}
      </div>
      <canvas ref={canvas} className="canvas" width={800} height={380} aria-label="物体の運動と軌跡" />
      <p className="status" aria-live="polite">{status}</p>
    </section>
  </div>;
}
