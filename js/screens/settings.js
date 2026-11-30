// ⑤ せってい：一覧の見た目・QR表示中のふるまい・公式コーデリスト・バックアップ・見出しフォント・保存容量
import { db, getSettings, setSettings, exportBackup, importBackup } from '../db.js';
import { h, fill, icon, header, pickFile, toast, busy, fmtDate } from '../ui.js';
import { importCatalog, getCatalog } from '../catalog.js';
import { getSyncConfig, setSyncConfig, syncNow, syncReady, DEFAULT_REPO } from '../sync.js';
import { loadHeadingFont } from '../fonts.js';

// 「おねがい1〜4だん・リング1〜6だん・1〜6だん」のように、シリーズごとにまとめて短く書く
function pagesText(pages = []) {
  const m = new Map();
  const other = [];
  for (const p of pages) {
    // カードリストのスペシャルなど、だんの無いもの。プリマジは章が多いので「プリマジ」1つにまとめる
    if (p.dan == null) { const l = p.series === 'プリマジ' ? 'プリマジ' : p.label; if (!other.includes(l)) other.push(l); }
    else m.set(p.series, [...(m.get(p.series) || []), p.dan]);
  }
  return [...[...m].map(([s, ds]) => `${s}${Math.min(...ds)}〜${Math.max(...ds)}だん`), ...other].join('・');
}

export default async function settings() {
  let s = await getSettings();
  const root = h('div', { class: 'screen' });
  const usage = h('span', { class: 'muted' }, '…');
  navigator.storage?.estimate?.().then((e) => { usage.textContent = `${(e.usage / 1024 / 1024).toFixed(1)} MB 使用中`; }).catch(() => { usage.textContent = ''; });

  async function doExport() {
    const data = await busy('書き出し中…', exportBackup);
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const d = new Date();
    const name = `aipri-wallet-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    // iPhone では共有シート（AirDrop・ファイルに保存）を出す。使えなければダウンロード
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
  }
  async function doImport() {
    const file = await pickFile({ accept: 'application/json,.json' });
    if (!file) return;
    try {
      const r = await busy('読み込み中…', async () => importBackup(JSON.parse(await file.text())));
      toast(`読み込んだよ（ついか ${r.added}・こうしん ${r.updated}）`);
    } catch (e) {
      toast(e.message || '読み込めなかったよ');
    }
  }
  async function doCatalog() {
    const file = await pickFile({ accept: '.zip,application/zip' });
    if (!file) return;
    try {
      const r = await busy('公式リストを取り込み中…', () => importCatalog(file));
      toast(`${r.count}コーデを取り込んだよ` + (r.linked ? `（登録ずみの ${r.linked}こ にも画像がついたよ）` : ''));
    } catch (e) {
      console.error(e);
      toast(e.message || '取り込めなかったよ');
    }
    draw();
  }
  async function doSync() {
    try {
      const r = await busy('同期中…', syncNow);
      toast(r.added || r.updated || r.removed ? `同期したよ（ついか ${r.added}・こうしん ${r.updated}・けした ${r.removed}）` : '同期したよ（かわりなし）');
    } catch (e) { toast(e.message || '同期できなかったよ'); }
    draw();
  }
  async function saveSyncCfg(repo, token) {
    await setSyncConfig({ repo: repo.trim() || DEFAULT_REPO, token: token.trim() });
    toast('ほぞんしたよ');
    draw();
  }
  async function doFont() {
    const file = await pickFile({ accept: '.otf,.ttf,.woff,.woff2,font/*' });
    if (!file) return;
    await db.put('kv', file, 'headingFont');
    const ok = await loadHeadingFont();
    toast(ok ? '見出しフォントを取り込んだよ' : 'フォントを読み込めなかったよ');
    draw();
  }

  async function draw() {
    const hasFont = !!(await db.get('kv', 'headingFont'));
    const cat = await getCatalog();
    const sync = (await getSyncConfig()) || { repo: DEFAULT_REPO };
    const ready = syncReady(sync);
    const repoIn = h('input', { class: 'text-input', value: sync.repo || DEFAULT_REPO, placeholder: 'ユーザー名/リポジトリ名', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'リポジトリ' });
    const tokenIn = h('input', { class: 'text-input', type: 'password', value: sync.token || '', placeholder: 'github_pat_…', autocomplete: 'off', 'aria-label': 'トークン' });
    const opt = (key, cls, label, desc) => h('button', { class: 'view-opt' + (s.libraryView === key ? ' on' : ''), 'aria-pressed': String(s.libraryView === key), onclick: async () => { s = await setSettings({ libraryView: key }); draw(); } },
      h('div', { class: `pv ${cls}` }, ...(cls === 'grid'
        ? ['#FFE0EE', '#DFF0FF', '#EDE3FF', '#DDF6EF', '#FFF4D6', '#FFE0EE'].map((c) => h('i', { style: `background:${c}` }))
        : ['#FF7EB9', '#FFC2DD', '#FF7EB9', '#FFC2DD'].map((c, i) => h('i', { style: `background:${c};width:${i % 2 ? 60 : 90}%` })))),
      h('span', { class: 'lbl' }, h('span', { class: 'radio', 'aria-hidden': 'true' }), label),
      h('span', { class: 'desc' }, desc));
    const check = (key, label, small) => h('label', { class: 'check-row' },
      h('span', {}, label, small ? h('small', {}, small) : null),
      h('input', { type: 'checkbox', checked: s[key], onchange: async (e) => { s = await setSettings({ [key]: e.target.checked }); } }));

    const appVersion = await currentVersion();
    fill(root, 
      header({ title: 'せってい' }),
      h('section', { class: 'card' },
        h('h2', { class: 'sec-title', style: 'margin:0 0 12px' }, 'コーデいちらんの見た目'),
        h('div', { class: 'view-opts' }, opt('grid', 'grid', 'ならべる', '3列でたくさん見る'), opt('list', 'list', 'リスト', '1列でくわしく見る'))),
      h('section', { class: 'card' },
        h('h2', { class: 'sec-title', style: 'margin:0' }, 'QRを表示するとき'),
        // iPhone の Web アプリからは画面の明るさを変えられないため、案内を出す設定にしている
        check('brightHint', '明るさを上げる案内を出す', 'Webアプリでは明るさを自動で変えられないので、コントロールセンターで上げてね'),
        check('keepAwake', '表示中はスリープしない')),
      h('section', { class: 'card' },
        h('h2', { class: 'sec-title', style: 'margin:0 0 6px' }, '公式コーデリスト'),
        h('p', { class: 'muted', style: 'font-size:13px;margin:0 0 12px;line-height:1.6' },
          cat
            ? `${cat.items.length}コーデ（${pagesText(cat.pages)}）。${fmtDate(Date.parse(cat.createdAt))} に作ったリストだよ。`
            : 'パソコンで作った catalog.zip を取り込むと、コーデ名をリストからえらべて、コーデの画像も出るよ。画像はこの端末の中だけに保存されるよ。'),
        h('button', { class: 'btn outline block', onclick: doCatalog }, icon('upload'), cat ? '新しいリストに入れかえる' : 'catalog.zip を取り込む')),
      h('section', { class: 'card' },
        h('h2', { class: 'sec-title', style: 'margin:0 0 6px' }, 'パソコンと同期（GitHub）'),
        h('p', { class: 'muted', style: 'font-size:13px;margin:0 0 12px;line-height:1.6' },
          ready
            ? (sync.lastSyncAt ? `さいごに同期：${fmtDate(sync.lastSyncAt)} ${new Date(sync.lastSyncAt).toTimeString().slice(0, 5)}。アプリを開いたときにも自動で同期するよ。` : 'まだ同期していないよ。')
            : '自分の「非公開」リポジトリと、そこだけ読み書きできるトークンを入れると、パソコンとスマホで登録したQRが行き来するよ。トークンはこの端末の中だけに保存されるよ。'),
        h('div', { class: 'set-btns' },
          h('label', { class: 'field-label' }, 'リポジトリ', repoIn),
          h('label', { class: 'field-label' }, 'トークン', tokenIn),
          h('button', { class: 'btn outline block', onclick: () => saveSyncCfg(repoIn.value, tokenIn.value) }, 'ほぞん'),
          ready ? h('button', { class: 'btn primary block', onclick: doSync }, icon('refresh'), '今すぐ同期する') : null)),
      h('section', { class: 'card' },
        h('h2', { class: 'sec-title', style: 'margin:0 0 6px' }, 'データ'),
        h('p', { class: 'muted', style: 'font-size:13px;margin:0 0 12px;line-height:1.6' }, '機種変更のときや、パソコンで登録したものをスマホに送るときに使うよ。読み込むと、いまのデータに追加されるよ。'),
        h('div', { class: 'set-btns' },
          h('button', { class: 'btn outline block', onclick: doExport }, icon('download'), 'バックアップを書き出す'),
          h('button', { class: 'btn outline block', onclick: doImport }, icon('upload'), 'バックアップを読み込む')),
        h('p', { style: 'font-size:13px;margin:12px 0 0;text-align:right' }, usage)),
      h('section', { class: 'card' },
        h('h2', { class: 'sec-title', style: 'margin:0 0 6px' }, 'アプリの更新'),
        h('p', { class: 'muted', style: 'font-size:13px;margin:0 0 12px;line-height:1.6' },
          `いまのバージョン：${appVersion || 'ふめい'}。新しいバージョンがあれば入れて、開きなおすよ。登録したQRなどのデータは消えないよ。`),
        h('div', { class: 'set-btns' },
          h('button', { class: 'btn primary block', onclick: doUpdate }, icon('refresh'), '最新にする'),
          h('button', { class: 'link-btn', style: 'font-size:13px', onclick: doHardReload }, 'うまくいかないとき：アプリ本体を読みなおす'))),
      h('section', { class: 'card' },
        h('h2', { class: 'sec-title', style: 'margin:0 0 6px' }, '見出しフォント'),
        h('p', { class: 'muted', style: 'font-size:13px;margin:0 0 12px;line-height:1.6' },
          hasFont ? 'N-うたミン を使っているよ。' : 'N-うたミン（.otf）を取り込むと、見出しがかわいくなるよ。フォントはこの端末の中だけに保存されるよ。'),
        h('button', { class: 'btn outline block', onclick: doFont }, hasFont ? 'フォントを取り込みなおす' : 'フォントを取り込む')),
    );
  }
  await draw();
  return root;
}

// ---- アプリの更新（ホーム画面に追加したアプリは、自分では更新されにくいため） ----
// いま使っている版：サービスワーカーのキャッシュ名 shell-vNN から読む
async function currentVersion() {
  try { return (await caches.keys()).find((k) => k.startsWith('shell-'))?.slice(6) || ''; } catch { return ''; }
}
// sw.js を取りなおし、新しい版があれば入るのを待って開きなおす
async function doUpdate() {
  const reg = 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistration());
  if (!reg) { location.reload(); return; }
  const before = await currentVersion();
  const found = await busy('たしかめ中…', async () => {
    try { await reg.update(); } catch { return 'offline'; }
    const sw = reg.installing || reg.waiting;
    if (sw) {
      // 新しい版は入るとすぐ切りかわる（sw.js の skipWaiting）。activated になるまで待つ
      await new Promise((ok) => {
        if (sw.state === 'activated') return ok();
        sw.addEventListener('statechange', () => { if (sw.state === 'activated' || sw.state === 'redundant') ok(); });
        setTimeout(ok, 20000); // 電波が弱くて止まったときも、くるくるが出たままにならないように
      });
      return 'new';
    }
    // 画面を開いたときにもう入っていた（まだ古い画面のまま）場合
    return (await currentVersion()) !== before ? 'new' : 'same';
  });
  if (found === 'offline') toast('つながらなかったよ。電波のあるところでもう一度ためしてね');
  else if (found === 'new') { toast('新しいバージョンにしたよ'); setTimeout(() => location.reload(), 600); }
  else toast(`もう最新だよ（${before}）`);
}
// 最後の手段：アプリ本体のキャッシュとサービスワーカーを消して読みなおす（データ・フォント・公式リストは残る）
async function doHardReload() {
  if (!confirm('アプリ本体を読みなおす？（登録したデータは消えないよ）')) return;
  try {
    for (const k of await caches.keys()) if (k.startsWith('shell-')) await caches.delete(k);
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  } catch { /* 消せなくても読みなおしはする */ }
  location.reload();
}
