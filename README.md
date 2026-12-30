# Classic Ear

周囲で流れている音楽をマイクで読み取り、曲名とアーティスト名を表示する、クラシック音楽向けのShazam風Webアプリです。Shazamのロゴ・商標は使っていません。

## 使い方

1. 大きな「音楽を聞き取る」ボタンを押します。
2. ブラウザのマイク許可を承認し、音楽の近くで約10秒聞かせます。
3. AudD APIで解析し、曲名、作曲者・演奏者 / アーティスト、アルバム、発売日、曲リンクを表示します。
4. 音声ファイル（MP3・WAV・M4Aなど）からも認識できます。
5. 認識結果はブラウザのlocalStorageに履歴として保存されます。

クラシック音楽は、同じ曲でも演奏者・録音・編曲が多く、認識できない場合や、作曲者ではなく演奏者・アルバム名で返る場合があります。

## ローカルでの開き方

マイクを使う場合は、HTTPSまたはlocalhostが必要です。単に `index.html` をファイルとして開くと、マイクが使えない場合があります。

```bash
cd classic-shazam-game
python3 -m http.server 8000
```

ブラウザで `http://localhost:8000/` を開いてください。

## AudD APIトークン

- 初期設定ではAudDの公開 `test` トークンを使います。1日10回程度の制限があります。
- 自分のトークンは [dashboard.audd.io](https://dashboard.audd.io/) で取得できます。新規アカウントには無料トライアルがあります。
- アプリ下部の「API設定」に入力すると、ブラウザのlocalStorageに保存されます。
- このアプリは静的サイトで、ブラウザから直接AudD APIを呼びます。そのため、入力したトークンは利用者自身のブラウザから送信されます。公開サイトに自分の実トークンをコードへ埋め込まないでください。各自が自分のトークンを設定画面に入力する使い方を想定しています。

## GitHub Pagesでの公開手順

1. このフォルダの中身をGitHubリポジトリにpushします。
2. GitHubリポジトリの **Settings → Pages** を開きます。
3. **Build and deployment** の Source で **Deploy from a branch** を選びます。
4. Branch に `main`、フォルダに `/ (root)` を選んで保存します。
5. 表示された `https://<ユーザー名>.github.io/<リポジトリ名>/` を開きます。

GitHub PagesはHTTPSで配信されるため、マイク利用の条件を満たします。

## 構成

- `index.html` — 画面
- `style.css` — デザイン
- `app.js` — マイク録音、ファイル送信、AudD API呼び出し、結果・履歴表示
- `.gitignore`

外部CDNや外部音源ファイルには依存していません。音楽認識には [AudD API](https://api.audd.io/) を使います。
