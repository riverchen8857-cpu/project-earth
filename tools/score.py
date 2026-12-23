# project-earth 配樂：神聖、好聽，但哪裡怪怪的。64 秒、六軌等長、可無縫循環，網站依捲動位置混音。
# 怪的來源只有三個：和弦突然跳到不相干的調、獨唱的回音每次低一點點、倒放的鐘。
# 柔和的管風琴、男聲聖詠、弦樂、教堂鐘、合唱。另有三個單次音效。不要低鼓、大幅滑音、刺耳的不和諧音（試過，太可怕）。
import numpy as np, subprocess, wave
SR=44100; L=64*SR; rng=np.random.default_rng(6)
hz=lambda n:440*2**((n-69)/12)
N=dict(C=0,D=2,Eb=3,E=4,F=5,G=7,A=9,Bb=10,Cs=1,B=11)
def m(s): 
    k=s.rstrip('0123456789'); return N[k]+12*(int(s[len(k):])+1)
def add(buf,x,t,g,pan):
    i=(int(t*SR)+np.arange(len(x)))%L; a=(pan+1)*np.pi/4
    np.add.at(buf[0],i,x*g*np.cos(a)); np.add.at(buf[1],i,x*g*np.sin(a))
TN=4096
def table(f,amp):
    t=np.zeros(TN,np.float64); ph=np.arange(TN)*2*np.pi/TN
    for h in range(1,60):
        if h*f>9000: break
        t+=amp(h,h*f)*np.sin(ph*h+rng.random()*6.28)
    return (t/np.abs(t).max()).astype(np.float32)
def voice(tab,f,n,det,vr,vd,vdelay=0.8):
    t=np.arange(n)/SR; vib=1+vd*np.sin(2*np.pi*vr*t+rng.random()*6.28)*np.clip(t/vdelay-.3,0,1)
    dr=1+0.0012*np.interp(t,np.linspace(0,n/SR,9),rng.standard_normal(9))
    ph=(np.cumsum(f*2**(det/1200)*vib*dr)/SR+rng.random())*TN; i=ph.astype(np.int64); fr=ph-i
    return tab[i%TN]*(1-fr)+tab[(i+1)%TN]*fr
def env(n,a,r):
    e=np.ones(n); A=int(a*SR); R=int(r*SR); e[:A]=.5-.5*np.cos(np.linspace(0,np.pi,A)); e[-R:]*=.5+.5*np.cos(np.linspace(0,np.pi,R)); return e
def reverb(b,sec,wet,dark):
    n=int(sec*SR*1.6); t=np.arange(n)/SR; out=np.empty_like(b)
    for c in range(2):
        no=rng.standard_normal(n); F=np.fft.rfft(no); fq=np.fft.rfftfreq(n,1/SR); lo=np.fft.irfft(F/(1+(fq/dark)**2)**.75*(fq>90),n); hi=np.fft.irfft(F/(1+(fq/(dark*3))**2)*(fq>dark),n)
        ir=lo*np.exp(-t*6.9/sec)+.5*hi*np.exp(-t*6.9/(sec*.45)); ir*=np.clip(t/.03,0,1); ir/=np.sqrt((ir**2).sum()); h=np.zeros(L); h[:n]=ir
        out[c]=b[c]+wet*np.fft.irfft(np.fft.rfft(b[c]*.75+b[1-c]*.25)*np.fft.rfft(h),L)
    return out
Z=lambda:np.zeros((2,L))
def glide(tab,f):  # f：每個取樣點的頻率
    ph=(np.cumsum(f)/SR+rng.random())*TN; i=ph.astype(np.int64); fr=ph-i
    return tab[i%TN]*(1-fr)+tab[(i+1)%TN]*fr
def vow(f,F,tilt=1.0): return table(f,lambda h,q:h**-tilt*(.05*np.exp(-q/900)+sum(a*np.exp(-((q-c)/b)**2/2) for c,b,a in F)+.22*(h<3)))
O=((420,90,1),(820,110,.45),(2600,200,.05)); U_=((340,80,1),(760,110,.22),(2500,220,.03)); A_=((680,110,1),(1080,130,.5),(2650,220,.12),(3300,260,.05))
N['Fs']=6; N['Gs']=8; CH=[['D2','A2','D3','Fs3','A3'],['Bb1','F3','Bb3','D4','F4'],['G2','D3','G3','Bb3','D4'],['D2','A2','D3','Fs3','A3'],['Fs2','Cs3','A3','Cs4','Fs4'],['C2','G3','C4','E4','Fs4'],['G2','D3','G3','Bb3','E4'],['A2','E3','A3','Cs4','E4']]
N['Ab']=8; CH=[[m(x) for x in c] for c in CH]
def pipe(f,n,bright):  # 一根音管：幾排音栓，每排略為走音，加上風聲
    t=np.arange(n)/SR; x=np.zeros(n)
    for mul,g in ((1,1),(2,.5*bright),(3,.16*bright),(4,.22*bright),(6,.05*bright),(8,.06*bright)):
        q=f*mul
        if q>5000: break
        for d in (-2.6,2.1): x+=g*np.sin(2*np.pi*q*2**((d+rng.normal(0,1.2))/1200)*t+rng.random()*6.28)*(1+.03*np.sin(2*np.pi*(.7+rng.random())*t))
    return x
def organ():
    b=Z()
    for k,c in enumerate(CH):
        for j,nn in enumerate([c[0]]+c):
            if nn<38 and j>0: nn+=12
            n=int(9.6*SR); add(b,pipe(hz(nn),n,.5 if j>1 else .3)*env(n,1.6+.2*j,2.2),k*8-.2+j*.07,[.34,.26,.2,.16,.13,.1][j],(j-2.5)*.22)
    return reverb(b,7.5,1.0,1500)
def chant():  # 句子：(音, 長度)；句尾那個音會慢慢沉下去
    b=Z(); ph=[(0,[('D3',2.2),('D3',1),('E3',1.4),('Fs3',1.2),('D3',1.2),('D3',5.5)]),(16,[('D3',1.6),('G3',1.4),('Bb3',1.8),('A3',1.2),('G3',1.2),('Fs3',5)]),(32,[('A3',2.4),('B3',1.2),('A3',1.4),('Fs3',1.2),('E3',1.2),('G3',5)]),(48,[('D3',1.4),('G3',1.4),('Bb3',1.4),('A3',1.6),('E3',6.5)])]
    for t0,p in ph:
        T=sum(d for _,d in p); n=int((T+1.2)*SR); t=np.arange(n)/SR; st=np.cumsum([0]+[d for _,d in p])
        cv=np.zeros(n)
        for (a,d),s0 in zip(p,st): cv[t>=s0]=m(a)
        w=int(.22*SR); kr=np.hanning(w); kr/=kr.sum(); cv=np.convolve(np.pad(cv,w,'edge'),kr,'same')[w:-w]
        cv-=0*np.clip((t-(T-3))/3.5,0,1)**2
        am=np.ones(n)
        for s0 in st[1:-1]: am*=1-.35*np.exp(-((t-s0)/.09)**2)
        for iv,g,cnt in ((0,1,9),(-5,.7,7),(-12,.75,6)):
            for v in range(cnt):
                off=rng.normal(0,.045); wob=.05*np.interp(t,np.linspace(0,n/SR,14),rng.standard_normal(14)); vib=.08*np.sin(2*np.pi*(4.7+rng.random())*t+rng.random()*6)*np.clip(t-1,0,1)
                f=440*2**((cv+iv+off+wob+vib-69)/12); add(b,glide(vow(float(np.median(f)),O),f)*am*env(n,.5,2),t0+1+rng.random()*.09,g/cnt*.8,rng.uniform(-.7,.7))
    return reverb(b,8,1.4,1500)
def choir():  # 女聲與童聲合唱：高高在上，和弦乾淨
    b=Z(); up=[['A4','D5','Fs5'],['Bb4','D5','F5'],['Bb4','D5','G5'],['A4','D5','Fs5'],['A4','Cs5','Fs5'],['G4','C5','E5'],['Bb4','D5','G5'],['A4','Cs5','E5']]
    for k,c in enumerate(up):
        for j,a in enumerate(c+[c[0]]):
            nn=m(a)-(12 if j==3 else 0); n=int(11*SR); t=np.arange(n)/SR
            for v in range(9):
                f=hz(nn+rng.normal(0,.05)+.05*np.interp(t,np.linspace(0,11,10),rng.standard_normal(10)))*(1+.0042*np.sin(2*np.pi*(4.9+.8*rng.random())*t+rng.random()*6)*np.clip((t-1)/2,0,1))
                add(b,glide(vow(hz(nn),A_,1.1),f)*env(n,2.2,3.2),k*8-1.2+rng.random()*.4,[.3,.27,.2,.24][j]/9,rng.uniform(-.95,.95))
    return reverb(b,9,1.7,3000)
def strings():  # 溫暖的弦樂，慢慢推
    b=Z()
    for k,c in enumerate(CH):
        for j,nn in enumerate(c+[c[2]+12]):
            f=hz(nn); tab=table(f,lambda h,q:1/h/(1+(q/1300)**2)); n=int(11.5*SR)
            for d in range(7): add(b,voice(tab,f,n,rng.normal(0,6),4.8+rng.random(),.0022)*env(n,3.2,3.6),k*8-1.6+rng.random()*.3,[.34,.3,.28,.24,.2,.13][j]/7,rng.uniform(-.8,.8))
    return reverb(b,6,1.0,2400)
def bellnote(f,sec):
    n=int(sec*SR); t=np.arange(n)/SR; x=np.zeros(n)
    for r,g,d in ((.5,.9,1),(1,1,.75),(1.19,.8,.6),(1.5,.35,.45),(2,.75,.4),(2.52,.3,.28),(2.66,.25,.25),(3.01,.28,.2),(4.1,.2,.12),(5.4,.1,.08)):
        for e in (-.0011,.0013): x+=g*np.exp(-t*3.2/(sec*d))*np.sin(2*np.pi*f*r*(1+e)*t+rng.random()*6.28)
    return x*(1-np.exp(-t*220))
def thud(f,sec,air):
    n=int(sec*SR); t=np.arange(n)/SR; nz=np.convolve(rng.standard_normal(n),np.hanning(300)/60,'same')
    return np.sin(2*np.pi*(f*t+f*.05*(1-np.exp(-t/.05))))*np.exp(-t*3.4)*(1-np.exp(-t*160))+air*nz*np.exp(-t*6)*(1-np.exp(-t*90))
def toll():
    b=Z()
    for t0,nn,g in ((0,'D4',1),(16,'D4',.7),(24,'A3',.6),(32,'A3',.8),(48,'G3',.7)): add(b,bellnote(hz(m(nn)),11)*np.clip(np.arange(11*SR)/SR/.02,0,1),t0,.2*g,rng.uniform(-.3,.3))
    return reverb(b,8,1.4,2200)
def veil():  # 遠處的獨唱。第二個、第三個聲音晚一點進來，也低一點點
    b=Z()
    for t0,p in ((2,[('D5',2.5),('Fs5',3.2),('F5',5)]),(18,[('Bb4',2),('D5',2.2),('Cs5',2.6),('D5',4)]),(34,[('Cs5',2.5),('E5',3.2),('G5',5)]),(50,[('D5',2),('Bb4',3.4),('Cs5',5)])):
        T=sum(d for _,d in p); n=int((T+1.5)*SR); t=np.arange(n)/SR; cv=np.zeros(n); a=0
        for nn,d in p: cv[t>=a]=m(nn); a+=d
        w=int(.3*SR); kr=np.hanning(w); kr/=kr.sum(); cv=np.convolve(np.pad(cv,w,'edge'),kr,'same')[w:-w]
        for lag,flat,g,pan in ((0,0,1,-.25),(1.7,.22,.55,.6),(3.4,.42,.32,-.75)):
            for v in range(2):
                f=440*2**((cv-flat+rng.normal(0,.03)+.13*np.sin(2*np.pi*(4.9+.4*v)*t+rng.random()*6)*np.clip((t-.6)/2,0,1)-69)/12)
                br=np.convolve(rng.standard_normal(n),np.hanning(20)/10,'same')*.018
                add(b,(glide(vow(hz(m('D5')),U_,1.2),f)+br)*env(n,1.4,2.4),t0+lag,.16*g,pan)
    for t0,nn in ((8,'F4'),(40,'E4'),(63.5,'D4')):  # 倒放的鐘：先有回音，最後才有聲音
        x=bellnote(hz(m(nn)),7)[::-1]*np.clip((np.arange(7*SR)[::-1]/SR)/.05,0,1); add(b,x,(t0-7)%64,.06,.3)
    return reverb(b,10,1.9,2600)
def shot(b,sec):  # 單次音效：不循環，尾巴自然收掉
    n=int(sec*SR); x=b[:,:n]; x=x*np.clip((sec-np.arange(n)/SR)/2.5,0,1)**1.5; return x/np.abs(x).max()*.8
def drop():  # 投放：光落下來，合唱慢慢張開，一聲鐘
    b=Z(); add(b,thud(48,2.4,.15),0,.16,0); add(b,bellnote(hz(m('D4')),9),.0,.16,0)
    for nn in ('D3','A3','D4','Fs4','A4','D5'):
        for v in range(7):
            n=int(6.5*SR); t=np.arange(n)/SR; f=hz(m(nn)+rng.normal(0,.06))*(1+.004*np.sin(2*np.pi*(4.8+rng.random())*t+rng.random()*6))
            add(b,glide(vow(hz(m(nn)),A_),f)*(1-np.exp(-t*2.6))**2*np.exp(-np.clip(t-1.4,0,9)*.7),rng.random()*.1,.06,rng.uniform(-.9,.9))
    return shot(reverb(b,8,1.4,2600),9)
def fall():  # 毀滅：一聲嘆息，安靜地散掉
    b=Z(); add(b,thud(50,2.6,.2),0,.22,0); n=int(6*SR); t=np.arange(n)/SR
    for nn in ('B2','Fs3','B3','D4','Fs4'):
        for v in range(6): add(b,glide(vow(hz(m(nn)),O),hz(m(nn)+rng.normal(0,.06))*(1+.004*np.sin(2*np.pi*5*t+rng.random()*6)))*(1-np.exp(-t*3))*np.exp(-t*.75),rng.random()*.1,.07,rng.uniform(-.8,.8))
    return shot(reverb(b,8,1.2,1800),8)
def bell1():
    b=Z(); add(b,bellnote(hz(m('D4')),11),0,.3,0); return shot(reverb(b,8,1.4,2000),10)
import os
os.makedirs('out',exist_ok=True)
def save(name,y,rate):
    w=wave.open(f'out/{name}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T,-1,1)*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'out/{name}.wav','-c:a','libmp3lame','-b:a',rate,f'out/{name}.mp3'],check=True)
    F=np.abs(np.fft.rfft(y[0]))**2; q=np.fft.rfftfreq(y.shape[1],1/SR); cs=np.cumsum(F)/F.sum(); print(name,'peak',round(np.abs(y).max(),2),'rms',round(float(np.sqrt((y**2).mean())),3),'能量中位 %d Hz、95%% 在 %d Hz 以下'%(q[np.searchsorted(cs,.5)],q[np.searchsorted(cs,.95)]),os.path.getsize(f'out/{name}.mp3')//1024,'KB')
for name,fn,rms in (('organ',organ,.08),('chant',chant,.08),('choir',choir,.075),('strings',strings,.07),('toll',toll,.045),('veil',veil,.05)):
    x=fn(); x-=x.mean(1,keepdims=True); x*=rms/np.sqrt((x**2).mean()); x=np.tanh(x/.85)*.85; pad=SR//2; save(name,np.concatenate([x[:,-pad:],x,x[:,:pad]],1),'96k')
for name,fn in (('drop',drop),('fall',fall),('bell',bell1)): save(name,fn(),'112k')
