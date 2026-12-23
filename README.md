# SmartAnchor

**SmartAnchor** は、  
**固定ヘッダ（position: fixed / sticky）があるサイトでも正しく動作する、超軽量アンカーリンク補正ライブラリ**です。

既存サイトに **後付けで 1 ファイル読み込むだけ** で、

- #anchor ジャンプがヘッダに隠れる問題
- 目次リンクのスクロール位置ズレ

を一括で解決します。

---

## デモ

以下のURLより、実際の動作を確認できるデモページをご覧いただけます。

[https://monou-jp.github.io/smartanchor/](https://monou-jp.github.io/smartanchor/)


ローカルで確認する場合は、`docs/index.html` をブラウザで開いてください。

----

## 特徴

- Vanilla JavaScript（依存ライブラリなし）
- 1ファイル完結
- `<script src="smartanchor.js" defer></script>` だけで動作
- ES5 寄りで古めのブラウザでも壊れにくい
- CSP が厳しいサイトでも使いやすい設計（`data-*` 属性だけで設定でき、インラインスクリプト不要）
- `html { scroll-behavior: smooth; }` が指定されたサイトでもアニメーションが崩れない
- HTML / CSS をほぼ変更せずに導入可能
- LP / コーポレート / WordPress / 静的サイト向け

---

## なぜこの問題が起きるのか（fixed header 問題）

ブラウザ標準のアンカーリンク（`#anchor`）は、

> **対象要素の上端を viewport の上端に合わせる**

という仕様で動作します。

しかし、`position: fixed` や `position: sticky` のヘッダがある場合、  
viewport の上端は **ヘッダに覆われている**ため、

- ジャンプ先の見出しが隠れる
- 目次リンクの位置がズレる

といった問題が発生します。

---

## CSS での対処（scroll-margin-top 等）との違い

### CSS での対処例

```
h2 {
scroll-margin-top: 72px;
}
```

**メリット**
- JavaScript 不要
- シンプル

**デメリット**
- 既存 HTML / CSS の修正が必要
- 全見出しに適用するのが難しいケースがある
- WordPress や既存 LP では導入コストが高い
- 後付けで一括対応しにくい

---

## SmartAnchor（JS）で解決するメリット / デメリット

### メリット

- 既存 HTML / CSS をほぼ触らずに導入可能
- 1ファイル後付けで全アンカーを一括補正
- サイト構成・CMSを問わず使える
- 特定リンクのみ除外など、制作現場向けの逃げ道がある

### デメリット

- JavaScript に依存する
- ヘッダの高さが動的に変わる場合は `offset` に関数を渡すか `autoOffset` を使う必要がある

---

## なぜ SPA 前提ではないのか

SmartAnchor は、

- LP
- コーポレートサイト
- WordPress
- 静的サイト

といった **「既存サイトに後付けで入れる」用途**を最優先に設計されています。

SPA（React / Vue など）では、

- ルーティング
- スクロール制御
- 描画タイミング

がフレームワーク側の責務になるため、  
本ライブラリの「軽量・単機能」という思想から対象外としています。

---

## インストール

### 最小構成（推奨）

```html
<script>
  window.SMARTANCHOR_CONFIG = {
    offset: 72,
    autoInit: true
  };
</script>
<script src="smartanchor.js" defer></script>
```

### CSP が厳しいサイト（インラインスクリプト不可）

`<script>` タグの `data-*` 属性で設定できます。オプション名はケバブケースにします（`headerSelector` → `data-header-selector`）。

```html
<script src="smartanchor.js" data-offset="72" data-auto-init defer></script>
```

真偽値は、属性があるだけ（または `"true"`）で `true`、`"false"` で `false` になります。
関数を渡すオプション（`onBeforeScroll` など）は属性では指定できません。

### CDN（jsDelivr / GitHub 経由）

```html
<script src="https://cdn.jsdelivr.net/gh/monou-jp/smartanchor@v1.1.0/smartanchor.js" data-offset="72" data-auto-init defer></script>
```

> 本番では自サイト配信（`'self'`）を推奨します。CDN を使う場合はバージョンを固定してください。

---

## 使い方

### 基本

```js
var sa = smartAnchor({
  offset: 72,
  duration: 300,
  easing: "easeOut"
});
```

`smartAnchor()` を再度呼ぶと、前のインスタンスは自動で破棄されます（二重登録を防止）。

### JavaScript API（v1.1.0〜）

```js
var sa = smartAnchor({ offset: 72 });

sa.scrollTo('#contact');             // ハッシュ or 要素を指定してスクロール
sa.scrollTo(el, { immediate: true }); // アニメーションなし
sa.update({ offset: 96 });           // 設定を後から変更
sa.refresh();                        // レイアウト変化後に位置を再補正
sa.destroy();                        // 全リスナーを解除

smartAnchor.instance;                // 現在のインスタンス（autoInit 時の取得用）
smartAnchor.version;                 // "1.1.0"
```

`scrollTo` のオプション: `immediate`（アニメーションなし）、`updateHash`（既定は設定値）、`focus`（既定は設定値）。

### ヘッダ高さが変わる場合

```js
smartAnchor({
  offset: function (target) {
    var header = document.querySelector('.site-header');
    return (header ? header.offsetHeight : 0) + 16; // 16px の余白
  }
});
```

---

## 設定オプション

| option | type | default | 説明 |
|------|------|---------|------|
| offset | number / function | 0 | 固定ヘッダの高さ。関数なら `(target) => number` |
| selector | string | `a[href*="#"], area[href*="#"]` | 対象リンク（同一ページを指すものだけを処理） |
| exclude | string | `[data-bs-toggle], [data-toggle], [role="tab"]` | 対象外にするリンク（タブ・アコーディオン等） |
| animate | boolean | true | スクロールアニメーション |
| duration | number | 280 | アニメーション時間（ms） |
| easing | string / function | easeOut | linear / easeOut / easeInOut / `(t) => number` |
| respectReducedMotion | boolean | true | OS の「視差効果を減らす」設定時はアニメーションしない |
| updateHash | boolean | true | URLハッシュを更新 |
| historyMode | string | push | push / replace（同じハッシュの連続クリックは常に replace） |
| focus | boolean | true | スクロール後にフォーカス（a11y） |
| autoOffset | boolean | false | ヘッダ高さ自動推定 |
| headerSelector | string | header | autoOffset 用 |
| ignoreAttr | string | data-smartanchor-ignore | 個別除外用 |
| ignoreWithin | string | (空) | このセレクタ内のリンクは除外（例: `.modal, .drawer`） |
| handleHashChange | boolean | true | `location.hash` の変更やURL直接入力によるジャンプも補正 |
| autoInit | boolean | false | 自動初期化 |
| onBeforeScroll | function | null | スクロール前フック。`false` を返すと中止（通常ジャンプ） |
| onAfterScroll | function | null | スクロール完了後フック |

フックには `{ hash, target, top, offset }` が渡されます。

### 自動で除外されるリンク

- `target="_blank"` など別ウィンドウで開くリンク、`download` 属性付きリンク
- 別ページ・別クエリ（`?a=1`）を指すリンク
- Ctrl / Shift / Cmd / Alt を押しながらのクリック、中クリック

---

## よくあるケース

### 固定ヘッダ

```js
window.SMARTANCHOR_CONFIG = {
  offset: 72,
  autoInit: true
};
```

### sticky ヘッダ

```js
smartAnchor({
  offset: 56
});
```

### 特定リンクを無効化

```html
<a href="#section" data-smartanchor-ignore>通常ジャンプ</a>
```

### フォーカス時のアウトラインが気になる場合

`focus: true` のとき、見出しなどフォーカスできない要素には一時的に `tabindex="-1"` が付きます（フォーカスが外れると削除）。

```css
[tabindex="-1"]:focus:not(:focus-visible) { outline: none; }
```

### 注意: `:target` 疑似クラス

`updateHash` は History API でURLを更新するため、ブラウザの仕様上 CSS の `:target` は更新されません。
`:target` でハイライトしている場合は `onAfterScroll` でクラスを付け替えてください。

---

## 開発メモ

GitHub Pages は `docs/` のみを公開するため、デモ用に `docs/smartanchor.js`（ルートの `smartanchor.js` のコピー）を置いています。
本体を変更したら `cp smartanchor.js docs/smartanchor.js` で同期してください（CI で差分をチェックしています）。

---

## ライセンス

BSD 3-Clause License

---

## コンセプト

SmartAnchor は、

> **後付け・軽量・制作現場向け**

という思想を最優先に設計されています。

既存サイトで「アンカーがズレる」  
その **一点だけを確実に解決する**ための小さな道具です。
