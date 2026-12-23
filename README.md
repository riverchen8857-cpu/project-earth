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
