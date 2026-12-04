import React, { Activity, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Tactics, Manager } from './soccer.jsx';
import { Budget, Personality } from './daily.jsx';
import { Physics } from './physics.jsx';
import { Schedule } from './schedule.jsx';
import { Puzzle, Market } from './games.jsx';
import '../style.css';

const catalog = [
  ['tactics', 'サッカー戦術シミュレーター', '選手を動かし、パスやランの経路を描く。', '⚽', '#dff5e5', '#226743', Tactics],
  ['manager', 'サッカー監督・チーム経営ゲーム', '編成と補強を決め、リーグ優勝を目指す。', '♜', '#e4edff', '#254e9f', Manager],
  ['budget', '旅行予算最適化アプリ', '費用を自動配分し、旅行プランを比べる。', '✈', '#dff5f5', '#096065', Budget],
  ['personality', '性格診断アプリ', '20問に答え、5つの性格傾向を見る。', '◉', '#fae7f4', '#833970', Personality],
  ['physics', '物理現象シミュレーター', '条件を変え、落下・放物運動・衝突を観察する。', '◌', '#f1e8ff', '#613a9f', Physics],
  ['schedule', '自動時間割作成アプリ', '科目と空き時間から週間時間割を作る。', '▦', '#ffeccf', '#815109', Schedule],
  ['puzzle', 'インタラクティブパズルゲーム', 'ピースを滑らせ、少ない手数でそろえる。', '▤', '#f9eadc', '#924329', Puzzle],
  ['market', '架空株式市場シミュレーター', '架空の株価を見ながら仮想資金で売買する。', '⌁', '#e8f2ce', '#456118', Market],
].map(([id, title, description, symbol, tint, tone, Component]) => ({
  id, title, description, symbol, tint, tone, Component,
}));

function Icon({ app }) {
  return <span className="icon" aria-hidden="true" style={{ '--tint': app.tint, '--tone': app.tone }}>{app.symbol}</span>;
}

function Home() {
  return <>
    <section className="hero">
      <div className="hero-copy"><h1>アプリ実験室</h1><p>サッカーの戦術から週間時間割まで、ブラウザですぐ使える8つのアプリ。</p></div>
      <div className="hero-art" aria-hidden="true" />
    </section>
    <h2 className="home-label">アプリ一覧</h2>
    <div className="cards">
      {catalog.map(app => <a key={app.id} className="card" href={'#' + app.id}>
        <Icon app={app} /><h3>{app.title}</h3><p>{app.description}</p>
      </a>)}
    </div>
  </>;
}

function App() {
  const [navigation, setNavigation] = useState(() => {
    const hash = window.location.hash.slice(1);
    return { hash, visited: catalog.some(app => app.id === hash) ? new Set([hash]) : new Set() };
  });
  const { hash, visited } = navigation;
  const current = catalog.find(app => app.id === hash);

  useEffect(() => {
    function syncLocation() {
      const next = window.location.hash.slice(1);
      setNavigation(previous => {
        if (previous.hash === next) return previous;
        const known = catalog.some(app => app.id === next);
        return {
          hash: next,
          visited: known && !previous.visited.has(next) ? new Set([...previous.visited, next]) : previous.visited,
        };
      });
    }
    window.addEventListener('hashchange', syncLocation);
    syncLocation();
    return () => window.removeEventListener('hashchange', syncLocation);
  }, []);

  useEffect(() => {
    document.title = current ? current.title + ' | アプリ実験室' : 'アプリ実験室';
    window.scrollTo(0, 0);
  }, [current]);

  return <>
    <header className="top"><div className="wrap topinner">
      <a className="brand" href="#"><span className="mark" aria-hidden="true">✳</span> アプリ実験室</a>
      {current && <a className="quiet" href="#">アプリ一覧</a>}
    </div></header>
    <main className="wrap">
      {!current && <Home />}
      {current && <div className="apphead">
        <Icon app={current} /><div><h1>{current.title}</h1><p>{current.description}</p></div>
      </div>}
      {catalog.filter(app => visited.has(app.id) || app === current).map(({ id, Component }) =>
        <Activity key={id} mode={id === current?.id ? 'visible' : 'hidden'}><div><Component /></div></Activity>
      )}
    </main>
    <footer className="wrap footer">アプリ実験室 <span>入力や進行状況はページの再読み込みでリセットされます。</span></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
