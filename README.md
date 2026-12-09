# 文言三百・書院修復記

繁體中文單機研讀遊戲，以 3D 書院為場景，整理古今異義、通假字、高頻字及實詞共 300 筆。包含篇章研讀、四選一題目、錯題複習、答題資源及書院修復；進度只保存在瀏覽器本機。

## 開發

```sh
pnpm install
pnpm dev
```

Pages 部署 workflow 會用 `VITE_ACADEMY_MODEL_URL=./models/academy_hall.glb` 打包模型。
