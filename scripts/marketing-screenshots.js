const { chromium } = require('playwright');
function iso(d){const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;}
(async () => {
  const b = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
    const p = await ctx.newPage();
    await p.clock.install({ time: new Date(2027, 3, 14, 10) });
    await p.goto('http://localhost:8090/');
    const days = {}; const now = new Date(2027, 3, 14, 10);
    for (let i = 0; i < 24; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12); const k = iso(d);
      days[k] = { h: Object.fromEntries(['h1','h2','h3'].filter((_, j) => (i + j) % 3 !== 0 || i === 0).map(h => [h, true])),
        top: [{ t: i === 0 ? 'Long walk with Mum' : 'Finished the first draft', d: false }, { t: '', d: false }, { t: '', d: false }],
        en: 5 + ((i * 3) % 5), ar: { a1: 3 + (i % 2), a2: 3 + (i % 3 === 0 ? 1 : 0), a3: 4 + (i % 2), a4: 3 + (i % 2), a5: 2 + (i % 3) },
        jr: i % 2 === 0 ? 'Slow morning, coffee by the window. Finished the first draft and felt light for the rest of the day.' : '',
        gr: i % 3 === 0 ? 'Sunlight, a good book, Mum’s voice' : '',
        tr: { water: i === 0 ? 4 : 4 + (i % 4), reading: i === 0 ? 14 : 15 + (i % 3) * 5, steps: 6000 + (i % 4) * 1200 }, calm: { c1: true, c2: i % 2 === 0 } };
    }
    const mon = new Date(now); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    const prev = new Date(mon); prev.setDate(prev.getDate() - 7);
    const set = { today: { one: true, energy: true, areas: false, calm: false, people: false }, word: 'Bloom', statement: 'I feel strong, calm and proud of what I made.', sample: false,
      habits: [{ id: 'h1', name: 'Morning stretch', area: 'a2' }, { id: 'h2', name: 'Read 20 pages', area: 'a4' }, { id: 'h3', name: 'Deep work block', area: 'a1' }],
      goals: [{ id: 'g1', title: 'Read 24 books', area: 'a4', cur: 7, target: 24, unit: 'books', due: '2027-12-31', ms: [{ id: 'm1', t: 'Six by March', d: true }] },
              { id: 'g2', title: 'Run a 10K', area: 'a2', cur: 6, target: 10, unit: 'km', due: '2027-09-30', ms: [] },
              { id: 'g3', title: 'Emergency fund', area: 'a5', cur: 2100, target: 5000, unit: '€', due: '2027-12-31', ms: [] }],
      people: [{ id: 'p1', name: 'Mum', every: 7, last: iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 8)) }],
      checkins: { [iso(prev)]: { mood: 3, good: 'Morning walks', hard: 'Late nights', next: 'Sleep by 11' }, [iso(mon)]: { mood: 4, good: 'Slept well and wrote every day', hard: '', next: 'Read more' } } };
    await p.evaluate(([s, d]) => {
      localStorage.clear();
      localStorage.setItem('plumo.previewAccount', JSON.stringify({ id: 'local-s', name: 'Ana', email: 'a@e.st', pw: 'x', signedIn: true }));
      localStorage.setItem('plumo.previewPremium.local-s', JSON.stringify({ plan: 'yearly' }));
      localStorage.setItem('plumo.data.local-s', JSON.stringify({ set: s, days: d }));
      localStorage.setItem('plumo.vault.local-s', JSON.stringify({ dk: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=', code: 'SAMPL-E0000-00000-00000', codeSaved: true }));
    }, [set, days]);
    await p.reload(); await p.getByText('Year of').waitFor(); await p.waitForTimeout(500);
    const out = (n) => require('path').join(__dirname, '..', 'marketing', 'img', `${n}-${scheme}.png`);
    await p.screenshot({ path: out('today') });
    await p.getByRole('tab', { name: 'Week' }).click(); await p.waitForTimeout(400);
    await p.mouse.wheel(0, 640); await p.waitForTimeout(400);
    await p.screenshot({ path: out('week') });
    await p.getByRole('tab', { name: 'Goals' }).click(); await p.waitForTimeout(400); await p.screenshot({ path: out('goals') });
    await p.getByRole('tab', { name: 'Journal' }).click(); await p.waitForTimeout(400); await p.screenshot({ path: out('journal') });
    await ctx.close();
  }
  await b.close();
})();
