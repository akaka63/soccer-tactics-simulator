import React, { useState } from 'react';
import { Field } from './ui.jsx';

const weekdays = ['月', '火', '水', '木', '金', '土', '日'];
const initialSubjects = [
  { id: 1, name: '数学', count: 3 }, { id: 2, name: '英語', count: 3 }, { id: 3, name: '理科', count: 2 },
];
const activeDays = days => weekdays.map((_, i) => i).filter(i => days.includes(i));
const slotKey = (day, period) => day + '-' + period;
const makeSlots = (days, periods) => Array.from({ length: periods }, (_, period) =>
  activeDays(days).map(day => slotKey(day, period))
).flat();
const countFor = (assignments, id) => [...assignments.values()].filter(value => value === id).length;

function timeLabel(start, minutes, offset) {
  const [hours, mins] = start.split(':').map(Number);
  const total = hours * 60 + mins + offset * minutes;
  const value = total % 1440;
  return (total >= 1440 ? '翌 ' : '') + String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
}

function makeAssignments(subjects, slots) {
  const next = new Map();
  const remaining = new Map(subjects.map(({ id, count }) => [id, count]));
  const frequency = new Map();
  for (const key of slots) {
    const day = key.split('-')[0];
    const ids = [...remaining.keys()].filter(id => remaining.get(id) > 0);
    if (ids.length === 0) break;
    ids.sort((a, b) =>
      (frequency.get(day + ':' + a) || 0) - (frequency.get(day + ':' + b) || 0) || remaining.get(b) - remaining.get(a)
    );
    const id = ids[0];
    const dailyKey = day + ':' + id;
    next.set(key, id);
    remaining.set(id, remaining.get(id) - 1);
    frequency.set(dailyKey, (frequency.get(dailyKey) || 0) + 1);
  }
  return next;
}

export function Schedule() {
  const [subjects, setSubjects] = useState(initialSubjects);
  const [newName, setNewName] = useState('');
  const [nextId, setNextId] = useState(4);
  const [days, setDays] = useState([0, 1, 2, 3, 4]);
  const [periods, setPeriods] = useState(5);
  const [start, setStart] = useState('09:00');
  const [minutes, setMinutes] = useState(50);
  const [exclusions, setExclusions] = useState(() => new Set());
  const [assignments, setAssignments] = useState(() => new Map());
  const [error, setError] = useState('');
  const remaining = subjects.map(({ id, name, count }) => [name, count - countFor(assignments, id)]).filter(([, count]) => count > 0);
  const status = !subjects.length ? '科目を追加してください。'
    : remaining.length ? '残り ' + remaining.map(([name, count]) => name + ' ' + count + '回').join('、')
    : '指定された授業回数を満たしています。';

  function addSubject(event) {
    event.preventDefault();
    const name = newName.trim();
    if (!name || subjects.some(subject => subject.name === name)) {
      setError(!name ? '科目名を入力してください。' : '同じ名前の科目が登録されています。');
      return;
    }
    setSubjects([...subjects, { id: nextId, name, count: 1 }]);
    setNextId(nextId + 1);
    setNewName('');
    setError('');
  }

  function updateCount(id, count) {
    setSubjects(subjects.map(subject => subject.id === id ? { ...subject, count } : subject));
    const overflow = [...assignments].filter(([, value]) => value === id).slice(count).map(([key]) => key);
    setAssignments(new Map([...assignments].filter(([key]) => !overflow.includes(key))));
    setError('');
  }

  function updateAvailable(nextDays, nextPeriods) {
    const visible = new Set(makeSlots(nextDays, nextPeriods));
    setAssignments(new Map([...assignments].filter(([key]) => visible.has(key))));
    setDays(nextDays);
    setPeriods(nextPeriods);
    setError('');
  }

  function editSlot(key, value) {
    const previous = assignments.get(key);
    const id = Number(value);
    const subject = subjects.find(item => item.id === id);
    if (subject && id !== previous && countFor(assignments, id) >= subject.count) {
      setError('指定回数を超えています。先に移動元の枠を空きにしてください。');
      return;
    }
    const nextExclusions = new Set(exclusions);
    const nextAssignments = new Map(assignments);
    nextExclusions.delete(key);
    nextAssignments.delete(key);
    if (value === 'blocked') nextExclusions.add(key);
    if (subject) nextAssignments.set(key, id);
    setExclusions(nextExclusions);
    setAssignments(nextAssignments);
    setError('');
  }

  function generate() {
    const slots = makeSlots(days, periods).filter(key => !exclusions.has(key));
    const required = subjects.reduce((sum, { count }) => sum + count, 0);
    if (!required || required > slots.length) {
      setError(!required ? '科目を追加してください。'
        : '作成できません。必要 ' + required + '枠・利用可能 ' + slots.length + '枠。曜日や除外枠を調整してください。');
      return;
    }
    setAssignments(makeAssignments(subjects, slots));
    setError('');
  }

  return <>
    <div className="split equal">
      <section className="panel stack">
        <h2>科目</h2>
        <form className="row" onSubmit={addSubject}>
          <Field label="科目名"><input maxLength={30} required value={newName} onChange={event => setNewName(event.target.value)} placeholder="例：国語" /></Field>
          <button type="submit">追加</button>
        </form>
        <table><thead><tr><th>科目</th><th>週の回数</th><th>操作</th></tr></thead><tbody>
          {subjects.map(({ id, name, count }) => <tr key={id}>
            <td>{name}</td><td><NumberField label={name + 'の週回数'} min={1} max={84} value={count} update={value => updateCount(id, value)} invalid={setError} /></td>
            <td><button aria-label={name + 'を削除'} onClick={() => {
              setSubjects(subjects.filter(subject => subject.id !== id));
              setAssignments(new Map([...assignments].filter(([, value]) => value !== id)));
              setError('');
            }}>削除</button></td>
          </tr>)}
        </tbody></table>
      </section>
      <section className="panel stack">
        <h2>授業枠</h2>
        <div className="row">
          {weekdays.map((day, i) => <label key={day} className="check">
            <input type="checkbox" checked={days.includes(i)} onChange={event =>
              updateAvailable(event.target.checked ? [...days, i] : days.filter(value => value !== i), periods)
            } /> {day}
          </label>)}
        </div>
        <div className="fields">
          <Field label="1日の授業数"><NumberField label="1日の授業数" min={1} max={12} value={periods} update={value => updateAvailable(days, value)} invalid={setError} /></Field>
          <Field label="開始時刻"><input type="time" value={start} onChange={event => {
            if (event.target.value) setStart(event.target.value);
            setError('');
          }} /></Field>
          <Field label="1コマの長さ（分）"><NumberField label="1コマの長さ（分）" min={5} max={120} value={minutes} update={value => {
            setMinutes(value);
            setError('');
          }} invalid={setError} /></Field>
        </div>
        <div className="row">
          <button className="primary" onClick={generate}>時間割を生成</button>
          <button onClick={() => { setAssignments(new Map()); setError(''); }}>配置をクリア</button>
        </div>
        <p className={'status' + (error ? ' warn' : '')} aria-live="polite">{error || status}</p>
      </section>
    </div>
    <section className="panel">
      <h2>週間時間割</h2>
      <p className="muted">「除外」を選ぶと、その枠には配置されません。科目は各枠で編集できます。</p>
      {days.length ? <div className="scroll" tabIndex={0}><table className="schedule">
        <thead><tr><th>時限</th>{activeDays(days).map(day => <th key={day}>{weekdays[day]}</th>)}</tr></thead>
        <tbody>{Array.from({ length: periods }, (_, period) => <tr key={period}>
          <th>{period + 1}限<br />{timeLabel(start, minutes, period)}–{timeLabel(start, minutes, period + 1)}</th>
          {activeDays(days).map(day => {
            const key = slotKey(day, period);
            const blocked = exclusions.has(key);
            const value = blocked ? 'blocked' : assignments.get(key) ?? '';
            return <td key={key} className={blocked ? 'blocked' : undefined}>
              <select aria-label={weekdays[day] + '曜 ' + (period + 1) + '限'} value={value} onChange={event => editSlot(key, event.target.value)}>
                <option value="">空き</option><option value="blocked">除外</option>
                {subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
              </select>
            </td>;
          })}
        </tr>)}</tbody>
      </table></div> : <p>利用する曜日を選んでください。</p>}
    </section>
  </>;
}

function NumberField({ label, min, max, value, update, invalid }) {
  const [draft, setDraft] = useState(null);
  function commit(input) {
    const number = input.valueAsNumber;
    if (!input.value || !input.checkValidity()) {
      invalid(label + 'は' + min + '〜' + max + 'の整数で入力してください。');
    } else if (number !== value) update(number);
    setDraft(null);
  }
  return <input aria-label={label} type="number" min={min} max={max} value={draft ?? value}
    onChange={event => setDraft(event.target.value)}
    onBlur={event => commit(event.target)}
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />;
}
