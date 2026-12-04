# VIT Assist Web版

GitHub Pages用の静的Webアプリです。既存バックエンド・状態台帳・LINE Secrets・履歴は非公開リポジトリに残します。

## 公開設定
Settings → Pages → Deploy from a branch → main → / (root) → Save。

## 利用方法
Safariで自分の公開URLを開き、対象 `vit-assist` のみに限定した有効期限付き Fine-grained PAT（Actions: Read and write）で接続してください。トークンはサイトのソースやブラウザの永続ストレージには保存しません。ページを信頼できることを確認してから入力し、利用後は接続解除してください。
劇場・鑑賞日 → 上映候補 → 作品・上映回 → 人数・券種・座席希望 → CHECK または CONFIRM → 実行。結果は既存LINE通知で確認します。購入・決済は公式サイトで本人が操作します。AUTOの実験的仮押さえ機能は公開Web版からは起動しません。

候補ZIPがCORS制約で自動取得できない場合は、同じActions実行のArtifactsからcatalogをダウンロードし、画面のファイル選択で読み込んでください。通信エラー時は自動再送しません。

## 検証範囲
条件生成・入力検証14件、模擬操作9件、JavaScript構文確認。実機・公開URL・GitHub API通信・LINE受信は未検証です。非公式の個人用ツールです。

## 購入照合（開発ブランチ）
座席番号指定のみコピー可能。iPhoneの映画購入照合はテスト用JSONで実機成功済み。Webからの独立した条件コピーは未検証。自動選択・決済は行わない。今回の追加模擬検証8件。mainへの反映前に確認が必要。


## checkout-integration：販売開始前の条件登録（本番未反映）

`preregistration.js` と事前登録UIを追加。上映情報が未掲載でも正式作品名・希望日時・券種・座席条件を端末に保存できます。時刻未定なら保存のみで、起動は拒否します。通常/会員先行/特別販売の時刻をJSTで表示します。保存だけでは自動起動されません。

標準1回、選択時は最大3回・15秒間隔の公開販売状況確認をbackendへ依頼します。公式許可頻度を確認したものではありません。曖昧な作品・上映回、HTTPエラー・待機列は停止します。公式購入操作・座席確保・決済はこのWebから行いません。

GitHub受付応答が不明なら端末に記録し、ページを再読み込みしても再送を停止します。Actions一覧で結果を確認した後だけ明示的に解除してください。保存済み実行を再確認でき、接続トークンは保存しません。

CONFIRM成功後の `purchase-handoff/handoff.json` はrun_idと元条件を照合して取り込みます。ゲスト・座席番号指定で最終照合JSONをコピーできます。会員先行は公式ログインを伴う手動経路であり、現行ゲスト用の購入照合契約へ偽装しません。

テスト：`node test-preregistration.cjs`。画面操作は `python -m pip install playwright==1.62.0`、`python -m playwright install chromium` の後 `python tests/test_ui.py`。HTTPサーバーはlocalhostのみ、外部通信を遮断したChromium・幅393pxで実施し、iPhone Safari実機試験ではありません。

本番反映にはbackendとWeb両方のレビュー・承認が必要です。backendを先に反映してください。詳細・残課題・iPhone手順は非公開backendの `docs/development-handoff-2026-12-03.md` を参照。
