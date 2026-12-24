# draws the icons of the test version: the icons of the game with an orange edge. Writes tools/test_icons/. Needs Pillow
import os
from PIL import Image, ImageDraw
T=os.path.dirname(os.path.abspath(__file__)); S=os.path.dirname(T); O=os.path.join(T,'test_icons'); os.makedirs(O,exist_ok=True)
ORANGE=(255,122,0)
for n in (180,192,512):
    im=Image.open(os.path.join(S,f'icon-{n}.png')).convert('RGB'); k=4; b=round(n*0.075)   # width of the edge
    # the phone cuts round corners itself (radius about 22% of the side), so the inner edge is round and the outer one is not
    m=Image.new('L',(n*k,n*k),0); ImageDraw.Draw(m).rounded_rectangle([b*k,b*k,(n-b)*k-1,(n-b)*k-1],radius=round(n*0.155)*k,fill=255); m=m.resize((n,n),Image.LANCZOS)
    out=Image.new('RGB',(n,n),ORANGE); s=round(n*0.90); small=Image.new('RGB',(n,n),im.getpixel((0,0))); small.paste(im.resize((s,s),Image.LANCZOS),((n-s)//2,(n-s)//2)); out.paste(small,(0,0),m); out.save(os.path.join(O,f'icon-{n}.png'))
print('icons in',O)
