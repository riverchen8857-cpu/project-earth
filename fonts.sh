# 只留下網站用到的字。改了文案要重跑：bash fonts.sh <放原始字型的資料夾>
D=${1:-../work/fonts}; T=$(mktemp); python3 - "$T" <<'PY'
import re,sys
s=open('public/index.html',encoding='utf-8').read()+open('src/sound.js',encoding='utf-8').read()+open('src/main.js',encoding='utf-8').read()+' 0123456789:%秒分,.()#'
open(sys.argv[1],'w',encoding='utf-8').write(''.join(sorted(set(s))))
PY
mkdir -p public/f
pyftsubset $D/CactusClassicalSerif-Regular.ttf --text-file=$T --flavor=woff2 --layout-features='vert,vrt2,kern' --output-file=public/f/serif.woff2
pyftsubset $D/ChocolateClassicalSans-Regular.ttf --text-file=$T --flavor=woff2 --layout-features='vert,vrt2,kern' --output-file=public/f/sans.woff2
