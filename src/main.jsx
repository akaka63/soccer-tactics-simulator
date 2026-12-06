import React from 'react';
import { createRoot } from 'react-dom/client';
import { Tactics } from './app.jsx';
import './style.css';

function App() {
  return <>
    <main className="wrap">
      <header className="apphead">
        <div className="head-controls">
          <span className="icon" aria-hidden="true">⛶</span>
          <a className="source-link" href="https://github.com/akaka63/soccer-tactics-simulator">GitHub</a>
        </div>
        <div><h1>サッカー戦術シミュレーター</h1><p>選手を動かし、パスやランの経路を描く。</p></div>
      </header>
      <Tactics />
    </main>
    <footer className="wrap footer">入力や進行状況はページの再読み込みでリセットされます。</footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
