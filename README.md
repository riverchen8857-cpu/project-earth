# project-earth：神不是神

捲動式 3D 敘事網站。一顆紅點是「你」，只在跟你有關的時刻出現，其餘二十六萬顆光點是同一批塵埃，輪流聚成星系、地球、六批生命的遺骸、巴別塔、合十的手、「神」，再散掉。

- `src/main.js`：十八幕的時間軸、點雲著色器、後製、互動
- `src/shapes.js`：程式生成的形體（宇宙網、星系、火花、眼睛、眾多的眼睛）與標本解碼
- `src/sound.js`：即時合成的聲音
- `public/m/*.bin`：標本與形體的點雲（座標、法線、亮度，gzip）
- `public/f/`：只含用到的字。改文案後要重跑 `bash fonts.sh <原始字型資料夾>`
- 建置：`npx esbuild src/main.js --bundle --minify --format=esm --outfile=public/app.js`
- 檢查單一畫面：網址加 `?still`，在主控台呼叫 `__still(捲動位置)`

標本授權（CC BY 4.0）列在網站結尾的「標本來源」。字型：Cactus Classical Serif、Chocolate Classical Sans（OFL）。
舊版在 `v1` 分支。

## 2026-12-23 改版：實驗場
- 主線：地球是實驗場 → 每一批都走「清空、光柱投放、觀察、毀滅」→ 人是第六批 → 下一個會是誰？
- 文案由 ChatGPT 編輯，口語直白，不用經文。
- 光點：電腦 768²（約 59 萬）、手機 400²（16 萬）。標本 `public/m` 是 23 萬點，手機讀 `public/m/lo`（11 萬點）。
- 配樂：`tools/score.py` 產生五軌 64 秒循環（管風琴、男聲聖詠、弦樂、鐘、合唱）；換音檔時把 sound.js 裡的 ?v= 加一和三個單次音效（投放、毀滅、鐘），`src/sound.js` 的 `MIX` 決定每一幕各軌音量。第一次點擊或按鍵後開始播放。
- 投放：一隻手（`hand`，`public/m/hand.bin`）捏著滴管（`pip`），一滴光落下，碰到地球後盪開漣漪（`uAwake`、`rip`），光點再聚成下一批。`drop` 是碰到地球的時刻。結尾不出現手，改成第一視角：手舉起望遠鏡對準地球（`grip`、`tube`），目鏡往自己倒過來再湊到眼前（照 River 的示範影片）、對焦、看到遠遠的地球（`scope`），看網站的人就是那個神。
- 開場要點一下才開始，音樂同時響起；瀏覽器允許自動出聲時會直接進場。
- 第六批的大畫面用頭骨（River 選的）。
- 備案：培養皿版在 `dish` 分支。
- 地球：彩色（`public/earth.jpg`，NASA Blue Marble）。清空時褪成灰，光滴下去顏色跟著漣漪回來（`uCl`、`uBase`）。
