# project-earth 配樂：清真寺吟唱的氣氛。希賈茲音階（D Eb F# G A Bb C）、沒有和弦，只有持續低音。64 秒、六軌等長、可無縫循環。
# 獨唱男聲（自由拉長、轉音）、男聲齊唱回應、低音持續、奈伊笛、烏德琴、遠處慢半拍又低一點的第二個獨唱（怪的來源）。
# 全部是沒有歌詞的母音，旋律自己寫的，不引用喚拜或經文。不要低鼓、轟鳴（試過，太可怕）。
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
N['Fs']=6
def key(nn):  # 希賈茲的音準：第二音略高、第三音略低
    a=nn.rstrip('0123456789'); return m(nn)+{'Eb':.18,'Fs':-.14}.get(a,0)
P=[(1,[('A3',2.8),('Bb3',.5),('A3',.9),('G3',.45),('Fs3',1.1),('G3',.3),('Fs3',.35),('Eb3',.9),('D3',3.6)]),
   (16.5,[('D3',.6),('A3',1.3),('C4',.6),('D4',3.3),('C4',.28),('D4',.28),('C4',.3),('Bb3',.8),('A3',3.6)]),
   (33,[('D4',1.6),('Eb4',.5),('Fs4',1.6),('G4',.35),('Fs4',.4),('Eb4',.5),('D4',2.3),('C4',.35),('Bb3',.35),('C4',.28),('Bb3',.35),('A3',3.3)]),
   (49,[('A3',1.0),('Bb3',.4),('A3',.3),('G3',.3),('A3',.9),('G3',.5),('Fs3',1.3),('G3',.3),('Fs3',.3),('Eb3',1.2),('Fs3',.35),('Eb3',.5),('D3',3.8)])]
def contour(p,tail=1.2,slide=.075,vib=.42,rate=5.2):
    T=sum(d for _,d in p); n=int((T+tail)*SR); t=np.arange(n)/SR; cv=np.zeros(n); am=np.ones(n); v=np.zeros(n); a=0
    for q,(nn,d) in enumerate(p):
        k=key(nn); cv[t>=a]=k
        if d>1 and q>0: cv[(t>=a)&(t<a+.09)]=k+1.1   # 長音前先碰一下上面的音
        if d>1: v=np.where((t>=a)&(t<a+d+tail),np.clip((t-a-.55)/1.1,0,1)*(1-.35*np.clip((t-a-2)/2,0,1)),v)
        if q>0: am*=1-.2*np.exp(-((t-a)/.045)**2)
        a+=d
    w=int(slide*2*SR); kr=np.hanning(w); kr/=kr.sum(); cv=np.convolve(np.pad(cv,w,'edge'),kr,'same')[w:-w]
    ph=np.cumsum(rate*(1+.08*np.interp(t,np.linspace(0,t[-1],20),rng.standard_normal(20))))/SR
    cv=cv+vib*v*np.sin(2*np.pi*ph)+.035*np.interp(t,np.linspace(0,t[-1],int(T*7)),rng.standard_normal(int(T*7)))
    return cv,am*(1+.16*v*np.sin(2*np.pi*ph+.6)),t
AH=((660,95,1),(1130,120,.62),(2500,170,.30),(2950,190,.26)); OH=((470,85,1),(860,100,.5),(2450,170,.2),(2900,190,.16))
def sing(p,detune=0,vib=.42):  # 一個人的聲音：母音在 a、o 之間慢慢換，帶一點氣音
    cv,am,t=contour(p,vib=vib); f=440*2**((cv+detune-69)/12); f0=float(np.median(f)); n=len(t)
    ph=(np.cumsum(f)/SR+rng.random())*TN; i=ph.astype(np.int64); fr=ph-i; mixv=.5+.5*np.sin(2*np.pi*t/5.3+rng.random()*6)
    x=0; st=rng.bit_generator.state
    for F,w in ((AH,mixv),(OH,1-mixv)):
        rng.bit_generator.state=st; tb=table(f0,lambda h,q:h**-.85*(.05*np.exp(-q/900)+sum(a*np.exp(-((q-c)/b)**2/2) for c,b,a in F)+.16*(h<3))); x=x+(tb[i%TN]*(1-fr)+tb[(i+1)%TN]*fr)*w
    br=np.convolve(rng.standard_normal(n),np.hanning(26)/13,'same')*.02
    return (x+br*(1+x))*am*env(n,.35,1.5)
def lead():
    b=Z()
    for t0,p in P: add(b,sing(p),t0,.3,-.05)
    return reverb(b,8,1.15,2300)
def echo():
    b=Z()
    for t0,p in P:
        add(b,sing(p,-.3,.55),t0+2.9,.2,.7); add(b,sing(p,-12.12,.4),t0+5.2,.12,-.8)
    return reverb(b,11,2.6,1700)
def men():  # 大家一起回應
    b=Z()
    for t0,p in ((12.2,[('D3',1.3),('Eb3',.8),('D3',3)]),(28.2,[('A3',1.2),('Bb3',.7),('A3',3)]),(45.6,[('A3',1.1),('G3',.6),('Fs3',.9),('D3',2.6)]),(60.6,[('D3',1.3),('Eb3',.8),('D3',3)])):
        for v in range(16): add(b,sing(p,rng.normal(0,.07)+(-12 if v%4==3 else 0),.16),t0+rng.random()*.1,.045,rng.uniform(-.9,.9))
    return reverb(b,8.5,1.5,1700)
def drone():
    b=Z()
    for k in range(8):
        for nn,g in (('D2',.3),('A2',.22),('D3',.2),('D2',.2)):
            f=hz(m(nn))
            for v in range(6):
                n=int(12.5*SR); tab=vow(f,U_ if v%2 else OH,1.0); add(b,voice(tab,f,n,rng.normal(0,6),4.6,.0016,2)*env(n,3.6,3.8),k*8-2+rng.random()*.6,g/6,rng.uniform(-.7,.7))
    return reverb(b,8,1.1,1300)
def ney():  # 奈伊笛：氣音很重的蘆笛
    b=Z()
    for t0,p in ((11.5,[('A4',1.6),('Bb4',.35),('A4',.5),('G4',.4),('Fs4',2.4)]),(27.8,[('D5',2.0),('C5',.35),('Bb4',.5),('A4',2.6)]),(44.6,[('A4',.8),('Bb4',.4),('A4',.4),('G4',.5),('A4',2.6)]),(59.6,[('G4',.6),('Fs4',1.2),('Eb4',.8),('D4',3)])):
        cv,am,t=contour(p,vib=.3,slide=.06); f=440*2**((cv-69)/12); n=len(t); ph=2*np.pi*np.cumsum(f)/SR; nz=rng.standard_normal(n); br=np.convolve(nz,np.hanning(18)/9,'same')
        x=np.sin(ph)+.32*np.sin(2*ph+.4)+.12*np.sin(3*ph)+.05*np.sin(4*ph); x=x*(1+.10*br)+.16*br*np.sin(ph)**2+.05*br
        add(b,x*am*env(n,.28,1.0),t0,.12,.35)
    return reverb(b,8,1.5,2600)
def oud():
    b=Z()
    def pl(nn,t0,g,pan=-.3):
        f=hz(key(nn)); n=int(3.4*SR); t=np.arange(n)/SR; x=np.zeros(n)
        for h in range(1,22):
            if f*h>5000: break
            for d in (-1.5,1.7): x+=np.sin(np.pi*h*.18)/h**.85*np.exp(-t*(1.0+.42*h))*np.sin(2*np.pi*f*h*2**(d/1200)*t)
        add(b,x*(1-np.exp(-t*500))*np.clip((3.4-t)/.4,0,1),t0,g,pan)
    for t0,q in ((0,['D2','A2','D3']),(8.5,['D3','Eb3','Fs3','D3']),(15.6,['D2','A2','D3']),(24,['A2','D3','A2']),(32,['D2','D3','A3']),(40.5,['C3','Bb2','A2']),(48.2,['D2','A2','D3']),(56,['Fs3','Eb3','D3','D2'])):
        for i,nn in enumerate(q): pl(nn,t0+i*.42+rng.random()*.03,.3*(1-.12*i))
    return reverb(b,6,.8,2400)
def shot(b,sec):  # 單次音效：不循環，尾巴自然收掉
    n=int(sec*SR); x=b[:,:n]; x=x*np.clip((sec-np.arange(n)/SR)/2.5,0,1)**1.5; return x/np.abs(x).max()*.8
def drop():  # 投放：眾人的聲音從圓頂上慢慢張開
    b=Z()
    for nn in ('D3','A3','D4','A4'):
        for v in range(9):
            n=int(6.5*SR); t=np.arange(n)/SR; k=m(nn)+rng.normal(0,.07); f=hz(k)*2**(1.18*np.exp(-((t-.55)/.22)**2)/12*(nn in('A3','A4')))*(1+.004*np.sin(2*np.pi*(4.8+rng.random())*t+rng.random()*6))
            add(b,glide(vow(hz(m(nn)),AH),f)*(1-np.exp(-t*3))**2*np.exp(-np.clip(t-1.4,0,9)*.7),rng.random()*.1,.06,rng.uniform(-.9,.9))
    return shot(reverb(b,9,1.6,2200),9)
def fall():  # 毀滅：一聲往下的嘆息
    b=Z()
    for v in range(12): add(b,sing([('A3',.7),('G3',.4),('Fs3',.6),('Eb3',.7),('D3',2.6)],rng.normal(0,.07)+(-12 if v%3==2 else 0),.2),rng.random()*.1,.06,rng.uniform(-.8,.8))
    return shot(reverb(b,9,1.5,1700),8)
def pluck():
    b=Z(); f=hz(m('D2')); n=int(5*SR); t=np.arange(n)/SR
    for nn,o in (('D2',0),('A2',.05),('D3',.1)):
        f=hz(m(nn)); x=sum(np.sin(np.pi*h*.18)/h**.85*np.exp(-t*(.7+.35*h))*np.sin(2*np.pi*f*h*t) for h in range(1,20)); add(b,x*(1-np.exp(-t*400)),o,.3,0)
    return shot(reverb(b,8,1.2,2000),8)
import os
os.makedirs('out',exist_ok=True)
def save(name,y,rate):
    w=wave.open(f'out/{name}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T,-1,1)*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'out/{name}.wav','-c:a','libmp3lame','-b:a',rate,f'out/{name}.mp3'],check=True)
    F=np.abs(np.fft.rfft(y[0]))**2; q=np.fft.rfftfreq(y.shape[1],1/SR); cs=np.cumsum(F)/F.sum(); print(name,'peak',round(np.abs(y).max(),2),'rms',round(float(np.sqrt((y**2).mean())),3),'能量中位 %d Hz、95%% 在 %d Hz 以下'%(q[np.searchsorted(cs,.5)],q[np.searchsorted(cs,.95)]),os.path.getsize(f'out/{name}.mp3')//1024,'KB')
for name,fn,rms in (('drone',drone,.07),('lead',lead,.075),('men',men,.06),('ney',ney,.045),('oud',oud,.04),('echo',echo,.05)):
    x=fn(); x-=x.mean(1,keepdims=True); x*=rms/np.sqrt((x**2).mean()); x=np.tanh(x/.85)*.85; pad=SR//2; save(name,np.concatenate([x[:,-pad:],x,x[:,:pad]],1),'96k')
for name,fn in (('drop',drop),('fall',fall),('pluck',pluck)): save(name,fn(),'112k')
