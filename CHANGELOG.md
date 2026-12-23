# Changelog

## v1.1.0 (2026-12-23)

### 不具合修正
- デモページ（GitHub Pages）で `smartanchor.js` が 404 になり、補正が一切動いていなかった問題を修正（`docs/smartanchor.js` を同梱）
- `selector` オプションが実際には使われていなかった問題を修正
- リサイズ時（スマホでアドレスバーが伸縮する場合を含む）に、ユーザーがスクロールした後でも最後のアンカー位置へ引き戻される問題を修正
- アニメーション中に別のリンクを押すと 2 つのアニメーションが競合する問題を修正。ホイール／タッチ／キー操作でアニメーションを中断するように変更
- `html { scroll-behavior: smooth }` が指定されたサイトでアニメーションが崩れる問題を修正
- フォーカス直後に `tabindex` を外していたため、最近のブラウザでフォーカスが `<body>` に戻ってしまう問題を修正（blur 時に削除）
- `preventScroll` 非対応ブラウザで、フォーカス時に見出しがヘッダの下へ隠れる問題を修正
- スクロール量の上限をページ末尾に制限（従来は事実上無制限）
- 同じリンクを連続クリックすると履歴が積み重なる問題を修正
- `<base href>` がある場合に別ページへのリンクを誤って処理する問題を修正
- `name` 属性での検索がフォーム部品などにも一致していた問題を修正（`<a name>` のみ）
- `target="_blank"` / `download` 付きリンクを処理しないように修正
- 横スクロール位置が 0 にリセットされる問題を修正
- デモ: 「設定を適用」が反映されない、コピー失敗時も「コピーしました」と表示される問題を修正

### 新機能
- JavaScript API: `scrollTo()` / `update()` / `refresh()` / `destroy()`、`smartAnchor.instance` / `smartAnchor.version`
- `<script>` タグの `data-*` 属性による設定（CSP でインラインスクリプトが使えない環境向け）
- `offset` に関数を指定可能、`easing` に関数を指定可能
- `handleHashChange`: `location.hash` の変更やURL直接入力によるジャンプも補正
- `exclude`: Bootstrap のタブ／アコーディオン等 `href="#id"` を使う UI を既定で除外
- 同一ページを指すフルURLリンク（`/page.html#section`）にも対応
- `#top` へのリンクに対応（HTML 仕様準拠）
- `onBeforeScroll` で `false` を返すと処理を中止
- ページ読み込み完了（画像読み込みによるレイアウト変化）後に位置を再補正
- `smartAnchor()` の再呼び出し時に前のインスタンスを自動破棄（二重登録防止）

### セキュリティ
- `window.SMARTANCHOR_CONFIG` がDOM Clobbering（同名 id の要素）で差し替えられた場合は無視するように変更
- 設定のマージで `__proto__` 等のキーを無視
- デモページの Bootstrap CDN に SRI（integrity）を付与

### 互換性に関する注意
- `smartAnchor()` の戻り値が設定オブジェクトからインスタンスに変わりました。設定は `instance.config` で参照できます
- `selector` の既定値が `a[href^="#"]` から `a[href*="#"], area[href*="#"]` に変わりました（同一ページを指すリンクのみ処理）

## v1.0.0 (2026-01-30)
- 初回リリース
