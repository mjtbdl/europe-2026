# Puts the governments, parties, shares and election dates of 20 December 2026 into a world.json. Changes only w.pol of the countries named here.
# python3 tools/facts_world.py [world.json]     after every build_world.py. A second run changes nothing. tests/r1_facts.js checks the result.
import json, sys
f=sys.argv[1] if len(sys.argv)>1 else '/home/claude/dev/game/world.json'; raw=open(f,encoding='utf-8').read(); W=json.loads(raw)
print('same style', json.dumps(W,ensure_ascii=False,separators=(',',':'))==raw)
C={c['a3']:c for c in W['countries']} if 'a3' in W['countries'][0] else None
if C is None: print(W['countries'][0].keys()); sys.exit()
def pol(a, lead=None, name=None, title=None, next=None, gov=None, shares=None, ren=None, hand=None):
    p=C[a]['pol']; P={x['n']:x for x in p['parties']}
    if ren:
        for o,(n,fam) in ren.items():
            if o not in P: continue   # done already
            x=P.pop(o); x['n']=n; x['f']=fam or x['f']; P[n]=x
    if shares:
        assert set(shares)==set(P),(a,set(shares)^set(P)); assert abs(sum(shares.values())-100)<1e-9,(a,sum(shares.values()))
        for n,s in shares.items(): P[n]['s']=s
    if gov is not None:
        assert set(gov)<=set(P),(a,gov)
        for n,x in P.items(): x['g']=1 if n in gov else 0
    if name: p['leader'][1]=name
    if title: p['leader'][0]=title
    if lead: p['leader'][2]=[x['n'] for x in p['parties']].index(lead)
    if next: p['next']=next
    if hand: p['hand']=hand
# part 1
pol('ROU',gov=['PSD'],next='2028-11')
pol('DNK',gov=['Social Democrats','SF','Moderates'],next='2030-03')
pol('SRB',lead='SNS coalition',title='Caretaker Prime Minister',ren={'Student-backed opposition':('Student List',None)},shares={'SNS coalition':39.5,'Student List':53.7,'SPS':2,'Others':4.8},gov=['SNS coalition','SPS'],next='2030-10',
    hand={'on':'2027-01-20','lead':'Student List','gov':['Student List'],'title':'Prime Minister'})
pol('ESP',ren={'Sumar':('Broad Front',None)},shares={'PP':33,'PSOE':28.9,'Vox':16.1,'Broad Front':5.3,'Regional parties':12,'Others':4.7},next='2030-11',
    hand={'on':'2027-01-15','lead':'PP','gov':['PP'],'title':'Prime Minister'})
pol('MLT',shares={'Labour':51.8,'Nationalist Party':44.7,'Others':3.5},next='2031-05')
pol('KOS',shares={'Vetëvendosje':47.1,'PDK':19.4,'LDK':16.7,'AAK':6.7,'Others':10.1},next='2030-06')
pol('AZE',next='2031-02')
# part 2a, 2b
pol('EST',lead='Reform Party')
pol('BIH',lead='HDZ BiH')
pol('CYP',lead='DIKO',shares={'DISY':27.2,'AKEL':23.9,'ELAM':10.9,'DIKO':10,'Others':28},gov=['DIKO'])
pol('SOS',name='Marat Kambolov')
pol('PMR',name='Vitaly Nyagu')
# part 2c, 2d
pol('LVA',lead='United List',ren={'Union of Greens and Farmers':('Latvia First','nat')},shares={'United List':35.8,'New Unity':6.5,'Latvia First':13.3,'National Alliance':9,'Progressives':8,'Others':27.4},gov=['United List','National Alliance'])
pol('SWE',gov=['Moderates','Christian Democrats','Others'],shares={'Social Democrats':28,'Moderates':19.9,'Sweden Democrats':17.5,'Left Party':8.4,'Christian Democrats':6.2,'Others':20})
pol('BGR',gov=['Progressive Bulgaria'],shares={'Progressive Bulgaria':43.9,'GERB–SDS':13.2,'PP–DB':12.4,'Vazrazhdane':4.2,'DPS':7,'Others':19.3})
pol('LTU',gov=['Social Democrats','Union of Democrats'])
pol('NOR',gov=['Labour'])
pol('ARM',ren={'I Have Honor':('Strong Armenia',None)},shares={'Civil Contract':49.9,'Armenia Alliance':9.9,'Strong Armenia':23.3,'Others':16.9})
pol('CYN',shares={'National Unity Party':31.2,'Republican Turkish Party':40.2,'Democratic Party':8,'Others':20.6},next='2031-12',
    hand={'on':'2027-01-10','lead':'Republican Turkish Party','gov':['Republican Turkish Party']})
# part 2e
pol('NLD',next='2030-05'); pol('BLR',next='2030-03'); pol('MDA',next='2028-11')
open(f,'w',encoding='utf-8').write(json.dumps(W,ensure_ascii=False,separators=(',',':')))
