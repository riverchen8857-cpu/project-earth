# project-earth 配樂：D 小調，60 BPM，16 小節 64 秒。四軌等長、可無縫循環，網站依捲動位置混音。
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
# 每 8 秒一個和弦：Dm9 Bbmaj7 Gm9 A | Dm/F Ebmaj7 Gm6 A
CH=[['D2','A2','E3','F3','A3'],['Bb1','F2','D3','F3','A3'],['G1','D2','Bb2','F3','A3'],['A1','E2','A2','D3','E3'],['F1','C2','A2','E3','A3'],['Eb2','Bb2','D3','G3','Bb3'],['G1','D2','Bb2','E3','G3'],['A1','E2','Cs3','E3','A3']]
CH=[[m(x) for x in c] for c in CH]
def strings():
    b=Z()
    for k,c in enumerate(CH):
        for j,nn in enumerate(c+[c[-1]+12]):
            f=hz(nn); tab=table(f,lambda h,q:1/h/(1+(q/900)**2)); n=int(11.5*SR); g=[.5,.42,.3,.26,.24,.07][j]
            for d in range(6): add(b,voice(tab,f,n,rng.normal(0,7),4.6+rng.random(),.0022)*env(n,3.2,3.6),k*8-1.6+rng.random()*.3,g/6,rng.uniform(-.8,.8))
    return reverb(b,5.5,.9,1800)
def piano():
    b=Z()
    # 孤單的動機：四個音，每次少說一點
    ev=[(0,'D5',.8),(1.5,'E5',.5),(3,'F5',.75),(4.5,'A4',.5), (8,'D5',.7),(9.5,'F5',.5),(11,'E5',.7), (16,'Bb4',.65),(17.5,'D5',.5),(19,'A5',.85),(21,'G5',.5), (24,'E5',.6),(27,'D5',.4),
        (32,'D5',.75),(33.5,'E5',.5),(35,'F5',.75),(36.5,'C6',.7), (40,'Bb5',.8),(42,'G5',.5),(44,'D5',.5), (48,'E5',.6),(51,'D5',.45), (56,'Cs5',.55),(60,'A4',.35)]
    ev+=[(k*8+o,None,.4,x) for k,c in enumerate(CH) for o,x in ((0,c[0]+12),(4,c[1]+12))]
    for e in ev:
        nn=m(e[1]) if e[1] else e[3]; f=hz(nn); n=int(7*SR); t=np.arange(n)/SR; x=np.zeros(n)
        for h in range(1,13):
            q=f*h*np.sqrt(1+.00035*h*h)
            if q>8000: break
            for d in (-.6,.7): x+=np.exp(-(h-1)*.62)*np.sin(2*np.pi*q*2**(d/1200)*t+rng.random()*.5)*(.72*np.exp(-t*(.9+.45*h)*(f/420)**.4)+.28*np.exp(-t*(.33+.16*h)))
        nz=rng.standard_normal(n)*np.exp(-t*70); nz=np.convolve(nz,np.ones(60)/60,'same')
        x=x*(1-np.exp(-t*260))+nz*.35; x*=np.clip((n/SR-t)/1.5,0,1)
        add(b,x,e[0]+rng.random()*.025,.2*e[2],np.clip((nn-67)/40,-.5,.5))
    return reverb(b,4.8,.95,2600)
def pulse():
    b=Z()
    for beat in range(64): # 心跳般的低鼓，兩拍一次
        if beat%2==0:
            for o,g in ((0,.95),(.34,.45)):
                n=int(1.1*SR); t=np.arange(n)/SR; add(b,np.sin(2*np.pi*(41*t+26*.05*(1-np.exp(-t/.05))))*np.exp(-t*5)*(1-np.exp(-t*400)),beat+o,g*.8,0)
    for k,c in enumerate(CH):  # 大提琴固定音型
        r=c[0]+12 if c[0]<38 else c[0]; pat=[0,12,7,12,0,12,8 if k in(3,7) else 7,12]
        for i in range(16):
            nn=r+pat[i%8]; f=hz(nn); tab=table(f,lambda h,q:1/h**.9/(1+(q/1300)**2)*(1+1.2*np.exp(-((q-320)/140)**2))); n=int(.62*SR); t=np.arange(n)/SR
            for d in range(3): add(b,voice(tab,f,n,rng.normal(0,5),5,.001)*(1-np.exp(-t*55))*np.exp(-t*5.2)*np.clip((n/SR-t)/.08,0,1),k*8+i*.5+rng.random()*.012,(.17 if i%4==0 else .11),rng.uniform(-.4,.4))
        f=hz(c[0]); n=int(8.6*SR); add(b,voice(table(f,lambda h,q:1/h/(1+(q/260)**2)),f,n,0,4,.001)*env(n,.8,1),k*8,.26,0)
    return reverb(b,3.2,.45,1200)
def choir():
    b=Z(); up=[['D4','A4'],['D4','F4'],['D4','Bb4'],['D4','A4'],['C4','A4'],['Bb3','G4'],['Bb3','G4'],['Cs4','E4']]
    F=((650,110,1),(1080,130,.5),(2650,220,.16),(3300,260,.08))
    for k,c in enumerate(CH):
        for nn,g in [(c[1]+12 if c[1]<45 else c[1],.3),(c[2]+(12 if c[2]<50 else 0),.26)]+[(m(x),.3) for x in up[k]]:
            f=hz(nn); tab=table(f,lambda h,q:h**-1.0*(.06*np.exp(-q/900)+sum(a*np.exp(-((q-c0)/bw)**2/2) for c0,bw,a in F)+.25*(h<3)))
            n=int(10.6*SR)
            for d in range(8): add(b,voice(tab,f,n,rng.normal(0,11),4.9+rng.random()*1.1,.006,1.6)*env(n,2.4,3),k*8-1.2+rng.random()*.5,g/8,rng.uniform(-.95,.95))
    return reverb(b,7,1.3,2200)
import os
os.makedirs('out',exist_ok=True)
for name,fn,rms in (('strings',strings,.075),('piano',piano,.05),('pulse',pulse,.085),('choir',choir,.07)):
    x=fn(); x-=x.mean(1,keepdims=True); x*=rms/np.sqrt((x**2).mean()); pk=np.abs(x).max(); x=np.tanh(x*1.0/.85)*.85
    pad=SR//2; y=np.concatenate([x[:,-pad:],x,x[:,:pad]],1); w=wave.open(f'out/{name}.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T,-1,1)*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'out/{name}.wav','-c:a','libmp3lame','-b:a','96k',f'out/{name}.mp3'],check=True)
    j=np.abs(np.diff(y[0]))[pad-3:pad+3].max(); print(name,'peak',round(pk,2),'joint step',round(j,4),'typ',round(np.abs(np.diff(y[0])).mean(),4),os.path.getsize(f'out/{name}.mp3')//1024,'KB')
