'use strict';

const lab = {
  apps: {},
  catalog: [
    ['tactics', 'サッカー戦術シミュレーター', '選手を動かし、パスやランの経路を描く。', '⚽', '#dff5e5', '#226743'],
    ['manager', 'サッカー監督・チーム経営ゲーム', '編成と補強を決め、リーグ優勝を目指す。', '♜', '#e4edff', '#254e9f'],
    ['budget', '旅行予算最適化アプリ', '費用を自動配分し、旅行プランを比べる。', '✈', '#dff5f5', '#096065'],
    ['personality', '性格診断アプリ', '20問に答え、5つの性格傾向を見る。', '◉', '#fae7f4', '#833970'],
    ['physics', '物理現象シミュレーター', '条件を変え、落下・放物運動・衝突を観察する。', '◌', '#f1e8ff', '#613a9f'],
    ['schedule', '自動時間割作成アプリ', '科目と空き時間から週間時間割を作る。', '▦', '#ffeccf', '#815109'],
    ['puzzle', 'インタラクティブパズルゲーム', 'ピースを滑らせ、少ない手数でそろえる。', '▤', '#f9eadc', '#924329'],
    ['market', '架空株式市場シミュレーター', '架空の株価を見ながら仮想資金で売買する。', '⌁', '#e8f2ce', '#456118']
  ],
  yen: value => new Intl.NumberFormat('ja-JP',{style:'currency',currency:'JPY'}).format(value),
  num: (value, decimals = 1) => new Intl.NumberFormat('ja-JP',{maximumFractionDigits:decimals}).format(value),
  clamp: (value,min,max) => Math.min(max, Math.max(min,value)),
  random: (min,max) => min + Math.random() * (max-min),
  escape: value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])),
  shuffle(items) {
    for (let i=items.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  },
  field: (label, input) => '<label class="field">'+label+input+'</label>',
  metric: (label, value) => '<div class="metric"><span>'+label+'</span><strong>'+value+'</strong></div>',
  icon: app => '<span class="icon" aria-hidden="true" style="--tint:'+app[4]+';--tone:'+app[5]+'">'+app[3]+'</span>'
};

window.addEventListener('DOMContentLoaded', () => {
  const main = document.querySelector('#app');
  const homeLink = document.querySelector('#home-link');
  const sessions = new Map();
  let current;
  function route() {
    current?.pause?.();
    const id = location.hash.slice(1);
    const app = lab.catalog.find(item => item[0] === id);
    homeLink.hidden = !app;
    document.title = app ? app[1] + ' | アプリ実験室' : 'アプリ実験室';
    if (!app) {
      current = undefined;
      main.innerHTML = '<section class="hero"><div class="hero-copy"><h1>アプリ実験室</h1><p>サッカーの戦術から週間時間割まで、ブラウザですぐ使える8つのアプリ。</p></div><div class="hero-art" aria-hidden="true"></div></section><h2 class="home-label">アプリ一覧</h2><div class="cards">'+lab.catalog.map(item => '<a class="card" href="#'+item[0]+'">'+lab.icon(item)+'<h3>'+item[1]+'</h3><p>'+item[2]+'</p></a>').join('')+'</div>';
    } else {
      main.innerHTML = '<div class="apphead">'+lab.icon(app)+'<div><h1>'+app[1]+'</h1><p>'+app[2]+'</p></div></div>';
      if (!sessions.has(id)) {
        const root = document.createElement('div');
        sessions.set(id, {root, ...lab.apps[id](root)});
      }
      current = sessions.get(id);
      main.append(current.root);
      current.resume?.();
    }
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange', route);
  route();
});