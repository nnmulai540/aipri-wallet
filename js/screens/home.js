// ① ホーム：セーブ1/2・プレイリスト（コーデ／チャンス／フレンドの入り口）・種類別ボタン・登録(+)
import { db, getPlaylists, PL_KINDS } from '../db.js';
import { h, icon, go } from '../ui.js';
import { PL_LABEL } from './playlist.js';

export default async function home() {
  const pls = await getPlaylists();
  const items = new Map((await db.all('items')).map((it) => [it.id, it]));
  const count = (k) => pls[k].filter((id) => items.has(id)).length;
  const saves = new Map((await db.all('saves')).map((x) => [x.slot, x]));
  // キャラ名だけを大きく出す。名前がまだ無いときだけ「セーブ1」などを出す
  const saveLabel = (n) => h('span', { class: 'name' }, saves.get(n)?.charName || `セーブ ${n}`);

  return h('div', { class: 'screen' },
    h('header', { class: 'hdr' },
      h('div', { class: 'home-title' }, icon('heart'), h('h1', {}, 'アイプリウォレット')),
      h('button', { class: 'icon-btn', 'aria-label': 'せってい', onclick: () => go('/settings') }, icon('gear'))),

    h('h2', { class: 'sec-title' }, icon('star'), 'セーブコード'),
    h('div', { class: 'save-btns' },
      h('button', { class: 'save-btn s1', 'aria-label': 'セーブ 1', onclick: () => go('/save?slot=1') }, saveLabel(1)),
      h('button', { class: 'save-btn s2', 'aria-label': 'セーブ 2', onclick: () => go('/save?slot=2') }, saveLabel(2))),

    // プレイリストは中身を出さず、3つの入り口だけ。名前を押すと中身の画面、▶ ですぐ表示
    h('section', { class: 'card' },
      h('h2', { class: 'sec-title', style: 'margin:0 0 8px' }, icon('music'), 'プレイリスト'),
      h('div', { class: 'pl-links' }, PL_KINDS.map((k) => {
        const n = count(k);
        return h('div', { class: 'pl-link' },
          h('a', { href: `#/playlist?kind=${k}` }, h('span', { class: 'lbl' }, PL_LABEL[k]), h('span', { class: 'cnt' }, n ? `${n}こ` : 'からっぽ'), icon('next', 'width="20" height="20"')),
          h('button', { class: 'play', 'aria-label': `${PL_LABEL[k]}のプレイリストを表示`, disabled: n === 0, onclick: () => go(`/view?play=1&kind=${k}`) }, icon('play')));
      }))),

    h('div', { class: 'kind-btns' },
      h('button', { class: 'btn outline', onclick: () => go('/library?kind=coord') }, 'コーデ'),
      h('button', { class: 'btn outline', onclick: () => go('/library?kind=chance') }, 'チャンスコード'),
      h('button', { class: 'btn outline', onclick: () => go('/library?kind=friend') }, 'フレンドコード')),
    h('button', { class: 'link-btn pc-link', onclick: () => go('/register?pc=1') }, icon('upload'), 'パソコンでQR登録（画像をまとめて）'),

    h('button', { class: 'fab', 'aria-label': 'QRを登録', onclick: () => go('/register') }, icon('plus')),
  );
}
