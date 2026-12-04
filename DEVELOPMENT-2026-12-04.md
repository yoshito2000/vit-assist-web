# 開発記録 2026-12-04 JST

開発先checkout-integration、実装基点6b501734c515b6f6c940b4c1a26f5e40030a7945。Actions47205394035成功。main/Pages未反映。

変更：index.html、app.js、preregistration.js、test-preregistration.cjs、tests/test_ui.py。
希望条件保存→公式上映回選択→販売確認を分離。未掲載でも作品・時間帯・形式・券種・人数・予算・席を保存。保存は実行予約ではなく、未掲載selection_idは生成しない。複数候補は本人選択。
特別販売日時と公式根拠URL・本人確認日時、会員先行対象、販売ルール、販売経路を保持。本人記録はシステム検証済みと表示しない。対象不明会員は通常販売扱い。外部/抽選/不明経路と未確認の特別・会員先行は実行停止。反復アクセスは1回固定。

検証：29 assertions、モバイル幅Chromiumで保存復元・未確定時刻停止・混合券種・結果のrun/条件一致・複数候補の本人選択・横幅の検証成功。Safari/iPhone本番一貫検証は未実施。

backendはvit-assist checkout-integration ed8adb2c9ecc6a30f369159e6e4bffa3e35fe068と組み合わせ、Pythonクロスリポジトリ試験成功。公開はレビュー承認後、backend→Webの順序。最新backend進捗 docs/progress-2026-12-04.mdを参照。

所有模擬ページはまだ本公開していない。vit-assist/ios/extension/tools/build.pyでZIP生成可能。公開承認とAppleアカウントの本人判断後、Web Packager/TestFlight/iPhoneで検証する。TOHO公式操作は許諾が確認されるまで有効化しない。
