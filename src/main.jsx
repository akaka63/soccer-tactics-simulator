import React from 'react';
import { createRoot } from 'react-dom/client';
import { Tactics } from './app.jsx';
import './style.css';

function App() {
  return <>
    <main className="wrap">
      <header className="apphead">
        <span className="icon" aria-hidden="true" style={{ '--tint': "#dff5e5", '--tone': "#226743" }}>⚽</span>
        <div><h1>サッカー戦術シミュレーター</h1><p>選手を動かし、パスやランの経路を描く。</p></div>
      </header>
      <Tactics />
    </main>
    <footer className="wrap footer">入力や進行状況はページの再読み込みでリセットされます。</footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
