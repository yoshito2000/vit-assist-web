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
