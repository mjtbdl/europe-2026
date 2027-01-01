# the drawings of the cards (data/art): python3 tools/draw.py writes them all
import random,re,os
W,H=320,100
def P(d,f,**k): return f'<path d="{d}" fill="{f}"'+''.join(f' {a.replace("_","-")}="{v}"' for a,v in k.items())+'/>'
def R(x,y,w,h,f,**k): return P(f'M{x:g} {y:g}h{w:g}v{h:g}h{-w:g}z',f,**k)
def L(d,s,w=1,cap='round',**k): return f'<path d="{d}" fill="none" stroke="{s}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="round"'+''.join(f' {a.replace("_","-")}="{v}"' for a,v in k.items())+'/>'
def C(x,y,r,f,**k): return f'<circle cx="{x:g}" cy="{y:g}" r="{r:g}" fill="{f}"'+''.join(f' {a.replace("_","-")}="{v}"' for a,v in k.items())+'/>'
def grad(i,*st,x2=0,y2=1): return f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">'+''.join(f'<stop offset="{o}" stop-color="{c}"'+(f' stop-opacity="{a}"' if a<1 else '')+'/>' for o,c,a in st)+'</linearGradient>'
def ridge(y,amp,f,seed,step=20,**k):
    r=random.Random(seed); d=f'M0 {H}V{y}'; x=0
    ys=[y+r.uniform(-amp,amp) for _ in range(0,W//step+2)]
    d=f'M0 {H}V{ys[0]:.1f}'
    for i in range(1,len(ys)):
        d+=f'Q{(i-1)*step+step/2:g} {ys[i-1]:.1f} {i*step-step/2+step/2:g} {(ys[i-1]+ys[i])/2:.1f}'
    return P(d+f'V{H}z',f,**k)
def cloud(x,y,w,f,o): return P(f'M{x} {y}q{w*.12:g} {-w*.09:g} {w*.26:g} {-w*.05:g}q{w*.1:g} {-w*.1:g} {w*.28:g} {-w*.03:g}q{w*.14:g} {-w*.05:g} {w*.22:g} {w*.04:g}q{w*.16:g} 0 {w*.24:g} {w*.05:g}q{-w*.5:g} {w*.04:g} {-w:g} {-w*.01:g}z',f,opacity=o)
def house(x,b,w,h,wall,roof,r,lit=.5,shade=True):
    rh=w*.42; s=R(x,b-h,w,h,wall)+(R(x+w*.68,b-h,w*.32,h,'#1d1f22',opacity=.16) if shade else '')
    s+=P(f'M{x-1.2:g} {b-h:g}L{x+w/2:g} {b-h-rh:g}L{x+w+1.2:g} {b-h:g}z',roof)
    if w>9: s+=R(x+w*.68,b-h-rh*.78,2,rh*.5,roof)
    n=max(1,int(w//5)); 
    for i in range(n):
        for j in range(max(1,int(h//7))):
            c='#ffdf96' if r.random()<lit else '#33393f'; s+=R(x+w*(i+.5)/n-1,b-h+2.4+j*6.2,2,3,c)
    return s
def man(x,b,h,coat,skin='#c99a76',cap=None,arm=None):
    r=h*.115; s=''; k=int(x*7+b*3+h)%5
    # two of five have long hair
    if k<2 and not cap: s=P(f'M{x-r*1.25:g} {b-h+r*3:g}V{b-h+r:g}a{r*1.25:g} {r*1.25:g} 0 0 1 {r*2.5:g} 0V{b-h+r*3:g}z',('#3a2a22','#8a5a34')[k])
    s+=C(x,b-h+r,r,skin)
    if k<2 and not cap: s+=P(f'M{x-r*1.1:g} {b-h+r*.8:g}a{r*1.1:g} {r*1.05:g} 0 0 1 {r*2.2:g} 0q{-r:g} {-r*.5:g} {-r*2.2:g} 0z',('#3a2a22','#8a5a34')[k])
    if cap: s+=P(f'M{x-r*1.15:g} {b-h+r*.9:g}a{r*1.15:g} {r*1.1:g} 0 0 1 {r*2.3:g} 0z',cap)
    s+=P(f'M{x-h*.17:g} {b-h*.3:g}V{b-h*.62:g}q0 {-h*.15:g} {h*.17:g} {-h*.15:g}t{h*.17:g} {h*.15:g}V{b-h*.3:g}z',coat)
    s+=P(f'M{x-h*.13:g} {b-h*.32:g}h{h*.11:g}V{b:g}h{-h*.1:g}zM{x+h*.02:g} {b-h*.32:g}h{h*.11:g}V{b:g}h{-h*.1:g}z','#24282c')
    if arm: s+=L(f'M{x+h*.12*(1 if arm>0 else -1):g} {b-h*.62:g}L{x+arm:g} {b-h*1.02:g}',coat,h*.09)
    return s
def svg(defs,body): 
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice"><defs>{defs}</defs>{body}</svg>'
    return re.sub(r'(\d+\.\d)\d+',r'\1',s)

def square():
    r=random.Random(4); d=grad('a',(0,'#3f5a70',1),(.6,'#9aa39d',1),(1,'#e6c795',1))+grad('b',(0,'#e4d3ae',1),(1,'#ab9372',1),x2=1,y2=0)+grad('c',(0,'#6b6459',1),(1,'#45423d',1))
    s=R(0,0,W,H,'url(#a)')+cloud(8,26,120,'#dcd5c2',.45)+cloud(150,17,150,'#c9c8bd',.4)+ridge(57,4,'#80908a',2,opacity=.8)
    for x,w,h in [(0,13,24),(13,11,19),(24,14,27),(38,12,21),(50,15,25),(65,11,18),(76,14,23),(90,12,19),(102,13,22)]: s+=house(x,75,w,h,r.choice(['#a5765f','#8f7a64','#a38a6d','#7d7268']),'#574640',r,.35)
    # parliament
    x=148; s+=R(x,43,134,33,'url(#b)')+R(x-3,40,140,4,'#8b7758')
    s+=P(f'M{x+38} 40L{x+67} 25L{x+96} 40z','#d9c69d')+L(f'M{x+37} 40L{x+67} 24.6L{x+97} 40','#8b7758',2)
    s+=R(x+52,22,30,5,'#d9c69d')+P(f'M{x+54} 22q0-15 13-16 13 1 13 16z','#5d8475')+P(f'M{x+67} 6q13 1 13 16h-7q1-12-6-16z','#1d1f22',opacity=.18)+L(f'M{x+67} 6V-1','#2c2d2f',1)
    for i in range(12):
        if 3<i<8: continue
        for y in (47,60): s+=R(x+5+i*10.9,y,4.4,8,'#4e4a45')+R(x+5+i*10.9,y,4.4,1,'#f1e4c4')
    s+=R(x+42,44,50,28,'#5a4a40')
    for i in range(7): s+=R(x+42+i*7.6,43,4,30,'#f3e6c8')+R(x+44.6+i*7.6,43,1.4,30,'#b9a37d')
    for i in range(3): s+=R(x+38-i*3,72+i*2,58+i*6,2,['#cdb98f','#bda87f','#a8946e'][i])
    s+=R(0,77,W,23,'url(#c)')+R(0,77,W,1.4,'#8d8373',opacity=.7)+L('M0 86H320M0 94H320','#7d7466',.5,opacity=.6)
    for i in range(16): s+=man(190+i*5.6,82,11,'#22303d','#22303d','#22303d')
    # the crowd: small behind, large in front
    for i in range(26): s+=man(8+i*6.1+r.uniform(-1,1),86+r.uniform(-1,1),14+r.uniform(-1.5,1.5),r.choice(['#7b4b3f','#41584c','#3e4d5e','#6d5b3f','#5b4560']),r.choice(['#c99a76','#b9835f','#d7ae8c']),r.choice([None,'#332c28','#5b4a33']),r.choice([None,None,3,-3]))
    s+=L('M44 80V50M100 80V50','#3a332c',1.6)+P('M44 49q28 6 56 0v15q-28 6-56 0z','#f3ecdc')+L('M51 55.5l5 .8M59 56.7l12 .7M74 57.4l8-.3M85 56.8l7-.8M57 61l9 .9M69 62.1l12 0M84 61.6l5-.6','#7a2f28',2.4,cap='butt')
    s+=L('M128 94L124 77','#374a5c',4)+C(123.8,75.4,2.2,'#b9835f')
    for i,(x,c,h) in enumerate([(14,'#8c4a3b','#4d3c2b'),(36,'#35493f','#2b2522'),(62,'#54465a','#8a5a34'),(113,'#6e5636','#2f2a27'),(136,'#374a5c','#6a4630'),(158,'#7d4a3d','#3a322d')]): s+=C(x,83.5,4.6,h)+R(x-1.6,86,3.2,4,'#b9835f')+P(f'M{x-10} 104q-.500-14 7-15.500h6q7.500 1.500 7 15.500z',c)+P(f'M{x+4} 89q6.500 1.500 6 15h-4q.500-9-2-15z','#1d1f22',opacity=.2)
    s=s.replace('@@','')
    s+=L('M20 92V56','#3a332c',1.3)+R(13,46,16,11,'#d9a441')+L('M16 50h10M16 53.4h7','#3a332c',1.4)
    return svg(d,s)

def border():
    r=random.Random(9); d=grad('a',(0,'#26364a',1),(.5,'#6d6f7d',1),(.78,'#d08c62',1),(1,'#f0be7c',1))+grad('f',(0,'#5d6549',1),(1,'#2b312a',1))+grad('m',(0,'#e9b98a',0),(1,'#e9b98a',.55))
    s=R(0,0,W,H,'url(#a)')+C(212,56,24,'#ffd894',opacity=.25)+C(212,56,13,'#ffe3a8',opacity=.95)
    s+=cloud(20,20,130,'#8d8591',.5)+cloud(170,30,140,'#e0a079',.45)+cloud(110,12,90,'#5a6474',.6)
    s+=ridge(56,5,'#7d6f74',3)+ridge(63,4,'#5e6163',7)+R(0,50,W,20,'url(#m)')
    # a village with its tower on the other side, smoke
    for x,w,h in [(178,8,6),(187,7,5),(236,9,6),(249,8,5)]: s+=house(x,68,w,h,'#4a4a4c','#393a3d',r,.6,False)
    s+=R(195,52,5,16,'#4a4a4c')+P('M194 52l3.5-10 3.5 10z','#393a3d')
    s+=P('M288 66q-4-14 4-22t0-20q12 8 8 20t4 22z','#2d3138',opacity=.6)+P('M306 66q-2-9 3-15t0-14q8 6 5 14t2 15z','#2d3138',opacity=.45)
    s+=ridge(70,2,'url(#f)',12)
    s+=P('M150 100L196 71h7L196 100z','#8c7a5c',opacity=.8)
    # barrier and sentry box
    s+=R(120,58,13,20,'#e9e1cf')+P('M118 58l8.5-6 8.5 6z','#7a2f28')+R(123,63,7,15,'#33393f')
    s+=R(140,64,3,16,'#33393f')+L('M141 67L214 61','#f1ead9',2.6)
    for i in range(6): s+=L(f'M{150+i*12} {66.2-i*.98:.1f}L{155+i*12} {65.8-i*.98:.1f}','#b8392d',2.6,cap='butt')
    # wire
    for y in (76,80,84): s+=L(f'M214 {y}H320','#1f2429',.6)
    for i in range(8): s+=L(f'M{218+i*14} 72V89','#1f2429',1.4)
    for i in range(20): s+=L(f'M{216+i*5.4:.1f} {78+(i%3)*4-2.6}l1.6 1.4','#1f2429',.7)
    # tanks: dark against the light, one large, two behind
    def tank(x,y,k,c,hi):
        q=lambda *a:' '.join(f'{v*k:.1f}' for v in a)
        g=P(f'M0 14L5 8H50L60 11 64 16 60 24H6L0 19z',c)+P('M14 8L19 -1H40L46 3 48 8z',c)+P('M14 8L19 -1H40L41 1H21L17 8z',hi)+P('M0 14L5 8H50L60 11 61 12H4z',hi)
        g+=P('M44 1.4L88 -2.4V.6L45 4.6z',c)+R(82,-3.3,7,4.4,c)+R(26,-5,8,4,c)+L('M36 -1V-20',c,.8)
        g+=P('M4 17H60Q66 21 58 27H8Q0 25 4 17z','#15181b')+''.join(C(10+i*8.6,22,3.6,'#3d4240')+C(10+i*8.6,22,1.4,'#15181b') for i in range(6))
        return f'<g transform="translate({x} {y}) scale({k})">{g}</g>'
    s+=tank(83,67,.36,'#3d4438','#77704f')+tank(58,69,.48,'#363d33','#7d7350')+tank(4,68,.95,'#2f372f','#8a7b52')
    for x,h in [(104,20),(113,21)]: s+=man(x,97,h,'#2c352c','#a77c5d','#2c352c')+L(f'M{x-4} {97-h*.45}L{x+6} {97-h*.72}','#15181b',1.5)
    s+=P('M0 100V94q40-4 90-1t120 2 110-3v8z','#20251f')
    for i in range(46):
        x=r.uniform(0,W); s+=L(f'M{x:.1f} 97l{r.uniform(-1.4,1.4):.1f} {-r.uniform(3,6):.1f}','#20251f',.9)
    return svg(d,s)

def flood():
    r=random.Random(21); d=grad('a',(0,'#2f4152',1),(1,'#93a3a3',1))+grad('w',(0,'#7f938f',1),(.5,'#5b7277',1),(1,'#33474f',1))
    s=R(0,0,W,H,'url(#a)')+cloud(-20,20,190,'#4c5d6b',.8)+cloud(120,14,230,'#435362',.85)+cloud(60,30,170,'#6d7e88',.6)+ridge(50,5,'#71847f',5)+ridge(56,3,'#566b64',8)
    def refl(x,w,y,h,c): return R(x,y,w,h,c,opacity=.28)
    T=[(6,20,24),(27,16,19),(44,22,28),(150,18,24),(169,24,32),(194,17,21),(212,21,27),(254,22,20),(298,24,28)]
    for x,w,h in T:
        c=r.choice(['#b0765d','#c2a57c','#8d9a8c','#a88668']); s+=house(x,66,w,h-6,c,'#6b4238',r,.12)+refl(x,w,66,13,c)
    # the town hall with its clock, water at its door: no sign of a religion, it stands for towns everywhere
    s+=R(92,34,17,32,'#cfc0a0')+R(104,34,5,32,'#1d1f22',opacity=.16)+R(89.5,32,22,3,'#8b7758')+P('M91 32L95 24H106L110 32z','#5d8475')+L('M100.500 24V18','#2c2d2f',1)+C(100.5,42,3.4,'#f1e8d2')+L('M100.500 42V39.600M100.500 42H102.400','#2b2d2f',.8)+R(109,47,30,19,'#c0b08f')+P('M107 47L113 39H136L141 47z','#6b4238')
    for i in range(3): s+=R(114+i*8,53,4,7,'#3b4247')
    s+=refl(92,17,66,20,'#cfc0a0')+R(0,66,W,34,'url(#w)',opacity=.86)
    for i in range(70):
        y=68+r.random()**1.4*30; k=(y-62)/14; x=r.uniform(-10,W); s+=L(f'M{x:.0f} {y:.1f}q{4*k:.1f} {-1.1*k:.1f} {9*k:.1f} 0',r.choice(['#b9c8c3','#8fa5a4','#d5ddd4']),.4+.25*k,opacity=round(r.uniform(.25,.6),2))
    # lamps, a sign, a tree, a car under water
    for x,b in ((76,72),(146,73),(246,72)): s+=L(f'M{x} {b}V46h5','#23282d',1.5)+R(x+3.5,45.5,5,2,'#23282d')
    s+=L('M286 78V60','#23282d',1.6)+R(278,52,16,9,'#33689a')+L('M281 56.500h9M287.500 54.300l3 2.200-3 2.200','#f1ead9',1.2)
    s+=P('M196 80q3-7 11-7h12q8 0 13 7z','#a04537')+P('M203 79.500q2-4.500 6-4.500h3v4.500zM214 75h5q5 0 7 4.500h-12z','#26343c')+L('M190 80.500h50','#d5ddd4',1,opacity=.7)
    # the boat: a rescuer, a family, a dog
    s+=''+L('M12 98q40 5 92 0','#d5ddd4',1.4,opacity=.7)
    s+=man(30,91,24,'#c9482f','#c99a76','#f1ead9')+man(48,90,19,'#41586b','#b9835f','#2b2320')+man(58,90,12,'#d3a83f','#d7ae8c','#6a3b2a')+man(69,90,20,'#6d4a62','#d7ae8c','#3a2a22')
    s+=P('M76 85v-5q-1-4 3-4l1.500-1.500 1 1.500 2.500 1-2 2v6z','#5a4632')
    s+=P('M18 84H92L84 95Q80 97 74 97H30Q24 97 22 93z','#d9772f')+P('M18 84H92L90.500 86.500H20z','#f3a259')+L('M36 74L14 96','#5a4632',1.7)
    # rain
    for i in range(80): x,y=r.uniform(-5,W),r.uniform(-4,88); s+=L(f'M{x:.0f} {y:.0f}l-2 7','#dbe5e6',.5,opacity=.33)
    return svg(d,s)

def table():
    r=random.Random(2); d=grad('a',(0,'#4a3b34',1),(1,'#7a5f4c',1))+grad('v',(0,'#5f7d92',1),(1,'#e3c9a0',1))+grad('t',(0,'#8a5a3c',1),(1,'#5a3826',1))
    s=R(0,0,W,H,'url(#a)')
    for x in (20,86,152,218,284): s+=P(f'M{x} 62V20q14-16 28 0v42z','url(#v)')+P(f'M{x} 62v-10q8-5 14-2t14-1v13z','#5d7466',opacity=.8)+L(f'M{x+14} 12V62M{x} 36h28','#d8c39a',1.4)+L(f'M{x} 62V20q14-16 28 0v42','#d8c39a',1.8)
    for x in (53,119,185,251): s+=R(x+3,8,15,60,'#6b5142')+R(x+3,8,3,60,'#856853')
    s+=R(0,64,W,36,'#3f312b')+R(0,64,W,2,'#8a6d56')
    for x,a,b in ((60,'#3f6c8f','#e8dfcb'),(126,'#a8473a','#e8dfcb'),(192,'#5d8475','#e2bf63'),(258,'#d9a441','#3f4f63')): s+=L(f'M{x} 70V20','#cbb07a',1.3)+C(x,19,1.7,'#e6cf94')+P(f'M{x} 22q10 6 7 22-2 9-7 11z',a)+P(f'M{x} 33q8 3 7.500 11-2 9-7.500 11z',b,opacity=.9)
    for i,c in enumerate(['#2d3b4a','#4b3f52','#33483f','#5a4433','#2d3b4a','#54333a','#3b4650','#4a4436']):
        x=34+i*36; s+=R(x-7,58,14,24,'#8a3f35')+(P(f'M{x-5.2} 66V57a5.2 5.2 0 0 1 10.4 0V66z',['#3a2a22','#8d8b86','#5a3a22','#c9b08a'][i%4]) if i in (1,3,4,6) else '')+C(x,57.5,4.4,['#c99a76','#d7ae8c','#b9835f'][i%3])+P(f'M{x-4.700} 57q0-6 4.700-6t4.700 6q-4-3-9.400 0z',['#3a2a22','#8d8b86','#5a3a22','#c9b08a'][i%4])+P(f'M{x-9} 82v-10q0-8 7-9h4q7 1 7 9v10z',c)+P(f'M{x-2} 63h4l-2 7z','#f1ead9')+R(x-.7,64.5,1.4,6,'#9c3b30' if i%2 else '#34597a')
    s+=P('M0 80H320V88H0z','url(#t)')+P('M0 80H320V81.500H0z','#b67f57')+R(0,88,W,12,'#2e211b')
    for i in range(8): x=22+i*36; s+=P(f'M{x} 79.500l3-3h12l-1 3z','#f3ecdc')+R(x+19,74,2,5.5,'#cfe0e2',opacity=.8)
    s+=L('M150 79L156 71','#1f2429',1.3)+P('M136 79.800l4-4.500h16l-2 4.500z','#a8473a')
    return svg(d,s)

def field():
    r=random.Random(5); d=grad('a',(0,'#7aa0ad',1),(.6,'#e4d0a0',1),(1,'#f2c98a',1))+grad('g',(0,'#d8b063',1),(1,'#a37433',1))
    s=R(0,0,W,H,'url(#a)')+C(74,30,30,'#fff0c0',opacity=.25)+C(74,30,14,'#fff3cf')+cloud(200,20,100,'#f6ead0',.5)+ridge(52,4,'#9aa27f',4)+ridge(58,3,'#8b8f5e',6)+P('M0 62q80-6 160-2t160-1v41H0z','url(#g)')
    for i in range(18): x=i*22-30; s+=L(f'M160 58L{x} 100','#8d6229',.8+abs(i-9)*.05,opacity=.55)
    for x,h in ((226,17),(234,22),(241,18),(249,21),(256,15)): s+=P(f'M{x-3} 62q-1-{h*.7:g} 3-{h}q4 {h*.3:g} 3 {h}z','#4d6248')
    s+=house(262,63,20,9,'#d9c39a','#8f4a38',r,.1)+house(284,63,13,14,'#b98a63','#6b4238',r,0)+P('M300 63V44q4-5 8 0v19z','#a9a79a')
    s+=P('M98 92l5-4 9 3 12-4 8 5M168 94l10-5 6 4 12-3','none')+L('M96 90l7 3 4 5M103 93l12-4 6 4 9-2M121 93l1 6M200 86l9 3 6-3 8 5M209 89l-1 6','#6a4419',1)
    # combine
    s+=P('M34 88V73h9l3-9h15l2 9h12v15z','#b0432f')+P('M46 72l2.500-6.500h11L61 72z','#2c4450')+P('M75 76l15-9 2 2.500L77 83z','#8a3324')+R(63,68,9,6,'#d9a441')+P('M20 92l10-10h7v12H20z','#8a3324')+L('M16 94h26M16 90h22','#e8d5a8',1)
    for x,q in ((44,8),(68,5.5)): s+=C(x,90,q,'#22262a')+C(x,90,q*.45,'#d9a441')
    s+=P('M92 70q6 4 8 14l-3 1q-2-9-6-12z','#e2be6b',opacity=.7)
    for i in range(90): x=r.uniform(0,W); y=r.uniform(90,101); s+=L(f'M{x:.0f} {y:.0f}l{r.uniform(-1.5,1.5):.1f} -8','#e2be6b' if i%3 else '#8d6229',1)
    s+=man(134,95,22,'#4a6072','#c99a76','#d8c08a')+man(147,96,20,'#7b4b3f','#b9835f','#d8c08a')
    return svg(d,s)

def bank():
    r=random.Random(8); d=grad('a',(0,'#54606b',1),(1,'#b3aa9b',1))+grad('b',(0,'#cdbd9d',1),(1,'#94826a',1),x2=1,y2=0)
    s=R(0,0,W,H,'url(#a)')+cloud(-10,18,150,'#73808a',.6)+cloud(190,12,140,'#73808a',.6)
    for x,w,h in [(0,20,40),(20,18,46),(240,22,50),(262,18,38),(280,20,47),(300,22,41)]: s+=house(x,78,w,h,r.choice(['#7d6f62','#8d7a68','#6f6a68']),'#46403d',r,.2)
    s+=R(44,28,190,50,'url(#b)')+R(40,24,198,5,'#7a6a53')+P('M98 24L139 8l41 16z','#c9b793')+L('M97 24L139 7.500 181 24','#7a6a53',2)+C(139,18,4,'#7a6a53')
    s+=''.join(R(52+i*22,30,6,46,'#e6d9ba')+R(56+i*22,30,2,46,'#a89678') for i in range(9))+''.join(R(62+i*22,38,8,13,'#3a4147')+R(62+i*22,58,8,14,'#3a4147') for i in range(8) if i not in(3,4))
    s+=R(126,46,26,32,'#3b332d')+L('M139 46v32','#5d5147',1)+R(121,40,36,8,'#8e2f26')+L('M126 44h6M135 44h8M146 44h6','#f3ecdc',1.8,cap='butt')+L('M128 62h22','#c8ccd0',1.6)+R(136,60,6,6,'#c79a3c')
    s+=R(0,78,W,22,'#5a5651')+R(0,78,W,1.4,'#8a857d')+L('M0 88h320','#6d6963',.6)
    # the board with the line going down
    s+='<g transform="translate(-250 -2)">'+L('M264 90V46M306 90V46','#23282d',2)+R(256,34,58,30,'#1f262c')+L('M260 40l8 3 6-2 8 8 6-1 8 9 10 4','#e0523f',2.2)+L('M260 59h50','#46525c',.8)+P('M307 63.500l5 .500-3-4.600z','#e0523f')+'</g>'
    for i in range(24): s+=man(10+i*6.4+r.uniform(-.8,.8),88+r.uniform(-.8,.8),16+r.uniform(-1.5,1.5),r.choice(['#3f4a55','#5b4a3f','#46574c','#6b3f3a','#50455c']),r.choice(['#c99a76','#b9835f','#d7ae8c']),r.choice(['#2b2522','#4d3c2b','#8d8b86',None]))
    for x,c,h,k in ((180,'#3f4a55','#c99a76','#2b2522'),(196,'#6b3f3a','#d7ae8c','#8d8b86'),(24,'#46574c','#b9835f','#4d3c2b'),(238,'#50455c','#c99a76','#3a2a22')): s+=man(x,99,25,c,h,k)
    s+=R(200,87,7,6,'#4d3626')+P('M150 96l6-2 4 3-6 2zM100 97l5 1-1 2-5-1z','#e8dfcb')
    return svg(d,s)

def factory():
    r=random.Random(3); d=grad('a',(0,'#5b6a78',1),(1,'#d3a77d',1))
    s=R(0,0,W,H,'url(#a)')+cloud(30,20,150,'#a59a94',.45)+ridge(58,3,'#8b8279',5)
    for x,h in ((52,50),(74,56),(214,46)): s+=P(f'M{x} 74l2-{h}h6l2 {h}z','#8f5542')+R(x+1.6,74-h+4,6.8,3.4,'#e6d9ba')+P(f'M{x+2} {74-h}q-6-7 0-12 6-3 12-2 8-5 20-2-8 2-10 7-10 1-13 5-3 1-3 4z','#cfc4bb',opacity=.55 if x!=74 else .2)
    s+=R(20,48,250,30,'#9b6a52')+''.join(P(f'M{20+i*31} 48V36l31 12z','#7c4f3e')+P(f'M{22+i*31} 46v-6l14 6z','#bcd0d2') for i in range(8))
    s+=''.join(R(28+i*20,56,10,9,'#ffdf96' if r.random()<.25 else '#39424a')+L(f'M{33+i*20} 56v9M{28+i*20} 60.500h10','#9b6a52',1) for i in range(12))
    s+=R(270,42,50,36,'#7b6a5e')+''.join(R(275+i*11,48+j*10,6,5,'#39424a') for i in range(4) for j in range(3))
    s+=R(0,77,W,23,'#5c564f')+R(0,77,W,1.5,'#8f867b')
    # fence and closed gate
    s+=L('M0 70h130M190 70h130M0 82h130M190 82h130','#23282d',1.2)+''.join(L(f'M{i*8+2} 67V84','#23282d',1) for i in list(range(16))+list(range(24,40)))+R(126,58,5,27,'#e6d9ba')+R(189,58,5,27,'#e6d9ba')+''.join(L(f'M{133+i*6} 62V84','#23282d',1.5) for i in range(10))+L('M131 63h58M131 80h58','#23282d',1.6)+L('M152 72h16','#c8ccd0',2)+R(157,70,6,6,'#c79a3c')
    for i,(x,c,h,a) in enumerate([(40,'#c97a2b','#e2bf63',4),(54,'#3f5a70','#f1ead9',None),(68,'#c97a2b','#e2bf63',-4),(92,'#54465a','#e2bf63',None),(108,'#3f5a70','#d9a441',4),(212,'#c97a2b','#f1ead9',None),(226,'#3f5a70','#e2bf63',4),(246,'#46574c','#e2bf63',None),(262,'#c97a2b','#d9a441',-4)]): s+=man(x,97,24+i%3,c,['#c99a76','#b9835f','#d7ae8c'][i%3],h,a)
    # fire in a barrel
    s+=R(144,84,12,14,'#3a3430')+L('M144 88h12M144 94h12','#5a514b',1)+P('M144 84q-1-8 4-10 0-6 4-9 0 6 4 9 2 5 0 10z','#e88a34')+P('M147 84q0-5 3-8 3 3 3 8z','#ffd76a')+C(150,80,16,'#ffb95a',opacity=.16)
    return svg(d,s)

def night():
    r=random.Random(12); d=grad('a',(0,'#111a28',1),(1,'#3d4c60',1))+grad('g',(0,'#c3d0da',1),(1,'#7f93a5',1))
    s=R(0,0,W,H,'url(#a)')+''.join(C(r.uniform(0,W),r.uniform(0,42),r.uniform(.3,.8),'#dfe8ee',opacity=round(r.uniform(.4,.9),1)) for _ in range(60))+C(205,20,8,'#e9eef0')+C(208.500,18,7,'#1a2433')
    s+=ridge(58,5,'#2a3646',4)
    for i in range(24): x=i*13.6-4; h=r.uniform(16,38); s+=house(x,76,12.5,h,r.choice(['#1d2733','#222d3a','#1a232e']),'#151c26',r,.03,False)
    s+=P('M0 74q80-5 160-1t160-2v29H0z','url(#g)')
    def py(x,b,h): return L(f'M{x-h*.16:g} {b}L{x} {b-h}L{x+h*.16:g} {b}M{x-h*.24:g} {b-h*.7:g}h{h*.48:g}M{x-h*.19:g} {b-h*.86:g}h{h*.38:g}M{x-h*.12:g} {b-h*.3:g}L{x+h*.07:g} {b-h*.6:g}M{x+h*.12:g} {b-h*.3:g}L{x-h*.07:g} {b-h*.6:g}M{x-h*.12:g} {b-h*.3:g}h{h*.24:g}','#0e141c',1.3)
    s+=py(60,92,74)+py(170,82,48)+py(238,78,32)+L('M42 40Q110 66 158 48.500M78 40Q130 64 182 48.500M158 48.500Q206 62 230 55.500M182 48.500Q216 62 246 55.500M42 40Q16 50 -4 38M230 55.500Q280 64 322 52','#0e141c',.8)
    # one house with a candle, a man with a lamp
    s+=house(272,88,26,17,'#2b3541','#eef3f5',r,0)+R(277,76,5,6,'#ffcf6a')+C(279.5,79,9,'#ffcf6a',opacity=.2)+P('M112 97L150 88v10z','#ffe9b0',opacity=.35)+man(108,98,21,'#5a3a34','#c99a76','#3b4650')+C(112.500,89.500,1.6,'#fff3cf')+man(97,98,14,'#3f5a70','#d7ae8c','#a8473a')
    for i in range(70): s+=C(r.uniform(0,W),r.uniform(0,H),r.uniform(.4,1),'#f3f7f8',opacity=.7)
    return svg(d,s)

def ruins():
    r=random.Random(31); d=grad('a',(0,'#4a4a50',1),(.7,'#a5826a',1),(1,'#c89a6c',1))
    s=R(0,0,W,H,'url(#a)')+P('M60 60q-14-20 6-34t-6-34h56q20 18 2 34t4 34z','#2e2e33',opacity=.55)+P('M226 60q-10-14 4-26t0-40h40q12 20 2 36t2 30z','#2e2e33',opacity=.45)+ridge(60,3,'#7b6a5f',4)
    def wall(x,b,w,h,c,seed):
        q=random.Random(seed); pts=f'M{x} {b}V{b-h}'; n=6
        for i in range(1,n+1): pts+=f'L{x+w*i/n-w/n*.4:.1f} {b-h*q.uniform(.45,1):.1f}L{x+w*i/n:.1f} {b-h*q.uniform(.4,1):.1f}'
        t=P(pts+f'V{b}z',c)
        for i in range(int(w//9)):
            for j in range(int(h*.45//9)): t+=R(x+3+i*9,b-9-j*9,4.5,5.5,'#26282c' if q.random()<.75 else '#c89a6c')
        return t
    for a in ((2,80,40,44,'#77675c',1),(46,80,34,36,'#8a705d',2),(84,80,30,52,'#6a5f59',3),(196,80,36,46,'#82695a',4),(236,80,40,34,'#75665c',5),(280,80,40,50,'#8a705d',6)): s+=wall(*a)
    s+=P('M0 82q40-8 70-3t60 2 60-3 60 2 70-3v23H0z','#4d4640')
    for i in range(80): x,y=r.uniform(0,W),r.uniform(82,99); w=r.uniform(3,9); s+=P(f'M{x:.0f} {y:.0f}l{w*.4:.1f} {-w*.5:.1f} {w*.6:.1f} {w*.2:.1f} -{w*.1:.1f} {w*.4:.1f}z',r.choice(['#7a6d62','#8f7d6c','#5e554e','#9c5b45']))
    s+=P('M196 78q-4-9 3-14 0-6 4-9 1 6 5 9 5 7 1 14z','#e0782f')+P('M200 78q-1-6 3-9 4 3 3 9z','#ffd76a')
    # helpers
    s+=man(140,95,23,'#c9482f','#c99a76','#f1ead9')+man(158,96,22,'#d3a83f','#b9835f','#f1ead9')+R(140,82,20,2,'#e8dfcb')+man(122,94,20,'#4a5a4c','#d7ae8c','#3b4a3f')+man(172,95,13,'#5b6f86','#d7ae8c','#4d3c2b')
    s+=L('M176 90L186 80','#2b2f33',1.4)
    return svg(d,s)

def vote():
    r=random.Random(6); d=grad('a',(0,'#8b9b97',1),(1,'#cbbf9f',1))+grad('l',(0,'#fff0c8',.55),(1,'#fff0c8',0))
    s=R(0,0,W,H,'url(#a)')
    for x in (14,74,196,256): s+=R(x,10,42,40,'#dfe7e2')+R(x+2,12,38,36,'#9fb9c1')+L(f'M{x+21} 10v40M{x} 30h42','#f1ead9',1.8)+P(f'M{x} 50L{x-34} 100h60L{x+42} 50z','url(#l)')
    s+=R(134,8,46,30,'#4f6b5f')+L('M140 16h20M140 22h32M140 28h26','#dfe7e2',1.6)+R(0,66,W,34,'#9a7450')+R(0,66,W,2,'#c79c70')
    # booths
    for i,c in enumerate(['#3f5f7d','#3f5f7d','#3f5f7d']): x=212+i*34; s+=R(x,42,30,40,c)+R(x,42,30,3,'#e8dfcb')+R(x+4,62,22,20,'#2a3f54')+(P(f'M{x+10} 82v-14h9v14z','#2c2f33') if i!=1 else '')
    s+=R(98,64,112,6,'#7a5638')+R(102,70,4,24,'#5e412a')+R(202,70,4,24,'#5e412a')
    s+=R(138,42,34,22,'#e3ecec',opacity=.75)+L('M138 42h34v22h-34z','#4a5a62',1.2)+R(149,41,12,2,'#23282d')+P('M141 63v-7l6 1 5-3 7 3 6-2 4 3v5z','#f7f3e8')+P('M152 30l8 2-2 11h-7z','#fbf7ec')+L('M154.500 35l3 .600M154 38l3 .600','#7a2f28',.8)
    s+=''
    for x,c,h,k in ((186,'#54465a','#d7ae8c','#8d8b86'),(118,'#46574c','#b9835f','#4d3c2b')): s+=C(x,45.5,4,h)+P(f'M{x-4.400} 45q0-5.500 4.400-5.500t4.400 5.500q-4-2.500-8.800 0z',k)+P(f'M{x-8} 64v-6q0-7 6-8h4q6 1 6 8v6z',c)
    for i,(x,c,h,k) in enumerate([(12,'#7b4b3f','#c99a76','#3a2a22'),(30,'#3f5a70','#d7ae8c','#c9b08a'),(48,'#6e5636','#b9835f','#2b2522'),(66,'#54465a','#c99a76','#8d8b86'),(86,'#35493f','#d7ae8c','#5a3a22')]): s+=man(x,96,33-i%2*3,c,h,k)
    return svg(d,s)

def road():
    r=random.Random(14); d=grad('a',(0,'#5d6b78',1),(1,'#d9b48c',1))+grad('g',(0,'#7f8263',1),(1,'#55573f',1))
    s=R(0,0,W,H,'url(#a)')+cloud(140,22,160,'#8a8f95',.6)+cloud(0,16,110,'#8a8f95',.5)+ridge(52,6,'#8d8a80',5)+ridge(60,3,'#74745f',9)+P('M22 58q-6-14 4-24t0-24h26q8 14 0 24t3 24z','#3b3f45',opacity=.45)+P('M0 64q90-5 170-1t150-2v39H0z','url(#g)')+P('M44 62h10q60 14 150 22l116 10v8H120Q60 80 44 62z','#a89877')
    for x in (262,292): s+=L(f'M{x} 74V44',"#4a4034",2)+P(f'M{x-9} 52q-3-10 6-14 8-4 12 4 6 8-2 13-9 4-16-3z','#5f6a45')
    for i in range(22): 
        t=i/21; x=50+t*t*110+t*16; y=64+t*15; s+=man(x,y,5+t*11,r.choice(['#54465a','#7b4b3f','#3f5a70','#46574c','#6e5636']),r.choice(['#c99a76','#b9835f','#d7ae8c']),r.choice(['#2b2522','#4d3c2b','#a8473a','#d8c8a4']))
    s+=P('M206 90l4-14h26l3 14z','#7d5a3c')+P('M208 78q6-10 26-4l2 4z','#a88a5e')+C(214,92,5,'#2b2b2d')+C(232,92,5,'#2b2b2d')+C(214,92,2,'#8a7a60')+C(232,92,2,'#8a7a60')+L('M238 82l12 2','#4a3626',1.6)
    s+=man(254,97,27,'#3f5a70','#c99a76','#2b2522')+man(274,98,26,'#a8473a','#d7ae8c','#d8c8a4')+man(288,98,16,'#d3a83f','#d7ae8c','#5a3a22')+man(190,95,23,'#54465a','#b9835f','#8d8b86')+R(196,85,8,7,'#4d3626')+R(277,87,9,7,'#5d4632')+L('M279 87v-2h5v2','#2b2522',1)
    return svg(d,s)

def peace():
    r=random.Random(17); d=grad('a',(0,'#5f86a0',1),(.65,'#cfd6c0',1),(1,'#f2dca6',1))+grad('g',(0,'#93a56c',1),(1,'#5d7748',1))
    s=R(0,0,W,H,'url(#a)')+C(96,50,30,'#fff2c4',opacity=.35)+C(96,50,14,'#fff5d6')+cloud(150,20,140,'#f3ecda',.6)+cloud(10,14,90,'#f3ecda',.4)+ridge(55,5,'#8fa598',3)+ridge(61,3,'#7d9672',8)
    s+=house(206,68,16,11,'#e2cfa6','#a3553f',r,.1)+house(226,68,13,9,'#cdb088','#8f4a38',r,.1)+house(258,68,17,12,'#d9c39a','#a3553f',r,.1)+R(242,46,9,22,'#efe3c6')+P('M240.500 46l6-14 6 14z','#5d8475')+C(246.500,52,2,'#6b4238')
    s+=P('M0 68q90-5 170-1t150-1v34H0z','url(#g)')+P('M236 68h8q-30 14-70 32h-44q60-20 106-32z','#d2be8d')
    # an old tank with flowers
    s+=P('M20 90V80l8-6h34l10 6v10z','#5b664c')+P('M34 74l4-9h16l5 9z','#6b7659')+L('M56 69l26 5','#5b664c',3)+R(17,86,58,9,'#363c33')+''.join(C(23+i*9.2,90.5,3.3,'#5b664c') for i in range(6))
    for i in range(70): x=r.uniform(4,W); y=r.uniform(84,100); s+=C(x,y,r.uniform(.8,1.5),r.choice(['#d9483a','#f3ecdc','#e2bf63','#d9483a']))
    for i in range(12): s+=C(26+i*4.2,75-abs(6-i)*.3+r.uniform(-3,2),1.3,r.choice(['#d9483a','#e2bf63','#f3ecdc']))
    # home again
    s+=man(168,95,26,'#56624a','#c99a76','#56624a',5)+man(188,95,24,'#a8473a','#d7ae8c','#5a3a22',-5)+man(200,95,14,'#d3a83f','#d7ae8c','#4d3c2b',-3)+man(150,92,20,'#56624a','#b9835f','#56624a')
    for x,y,k in ((130,26,1),(146,34,.8),(118,38,.7),(160,22,.6)): s+=P(f'M{x} {y}q{-5*k:g} {-6*k:g} {-10*k:g} {-5*k:g}q{5*k:g} {2*k:g} {7*k:g} {7*k:g}q{4*k:g} {3*k:g} {9*k:g} 0q{4*k:g} {-6*k:g} {9*k:g} {-7*k:g}q{-6*k:g} {-2*k:g} {-11*k:g} {4*k:g}z','#fdfaf0')
    return svg(d,s)

def fire():
    r=random.Random(23); d=grad('a',(0,'#4b2f2c',1),(.6,'#c25c2f',1),(1,'#f0a045',1))
    s=R(0,0,W,H,'url(#a)')+cloud(-20,30,220,'#3a2a2a',.7)+cloud(110,22,240,'#33262a',.75)+cloud(40,12,200,'#2b2126',.7)+ridge(52,7,'#7d3a28',4)
    def pine(x,b,h,c): return P(f'M{x} {b-h}l{h*.16:g} {h*.36:g}h{-h*.06:g}l{h*.12:g} {h*.3:g}h{-h*.07:g}l{h*.13:g} {h*.34:g}h{-h*.56:g}l{h*.13:g} {-h*.34:g}h{-h*.07:g}l{h*.12:g} {-h*.3:g}h{-h*.06:g}z',c)
    def fl(x,b,h): return P(f'M{x-h*.3:g} {b}q{-h*.15:g} {-h*.4:g} {h*.12:g} {-h*.6:g}q0 {h*.2:g} {h*.08:g} {h*.1:g}q{-h*.05:g} {-h*.3:g} {h*.15:g} {-h*.5:g}q{h*.02:g} {h*.3:g} {h*.18:g} {h*.45:g}q{h*.05:g} {-h*.1:g} {h*.04:g} {-h*.2:g}q{h*.2:g} {h*.4:g} {h*.02:g} {h*.75:g}z','#ee7a2a')+P(f'M{x-h*.14:g} {b}q{-h*.05:g} {-h*.3:g} {h*.13:g} {-h*.52:g}q{h*.2:g} {h*.25:g} {h*.14:g} {h*.52:g}z','#ffd76a')
    for i in range(26): x=i*13+r.uniform(-4,4); s+=(fl(x+6,74,r.uniform(16,34)) if i%2 else '')+pine(x,76,r.uniform(22,36),'#3a211f')
    s+=P('M0 74q80-4 160 0t160-2v28H0z','#2b1d1c')
    for i in range(9): x=i*13+190; s+=fl(x,80,r.uniform(8,18))
    s+=P('M18 92V78h26l4-10h16l8 10v14z','#c9382b')+P('M50 77l3-7h10l5 7z','#2c4450')+R(18,81,30,3,'#f3ecdc')+C(29,93,5.5,'#17191c')+C(62,93,5.5,'#17191c')+C(29,93,2.4,'#b9b4aa')+C(62,93,2.4,'#b9b4aa')+L('M20 76L56 64','#d8d3c8',1.6)+R(56,65,4,2.6,'#5fb0e0')
    for x in (92,106,124): s+=man(x,97,23,'#2f3a44','#c99a76','#e2bf63')+L(f'M{x-5} {97-10.5}h10','#e2e08a',1)
    s+=L('M128 86Q160 58 196 72','#cfe6ee',2.4,opacity=.85)+L('M128 87Q160 64 190 76','#cfe6ee',1.2,opacity=.6)
    for i in range(50): s+=C(r.uniform(0,W),r.uniform(6,80),r.uniform(.4,1),'#ffc766',opacity=.8)
    return svg(d,s)
OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'data','art'); os.makedirs(OUT,exist_ok=True)
ALL=dict(square=square,border=border,flood=flood,table=table,field=field,bank=bank,factory=factory,night=night,ruins=ruins,vote=vote,road=road,fire=fire) # peace() waits for a card that says the war is over
for n,f in ALL.items():
    t=f(); open(os.path.join(OUT,n+'.svg'),'w').write(t)
