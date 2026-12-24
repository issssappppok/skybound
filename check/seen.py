# compares the window of the disk image on the screen with its background picture: seen.py screen.png picture.png left top
import struct,subprocess,sys,tempfile,os
def bmp(f):
    t=os.path.join(tempfile.mkdtemp(),'a.bmp'); subprocess.run(['sips','-s','format','bmp',f,'--out',t],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); b=open(t,'rb').read()
    o,=struct.unpack('<I',b[10:14]); w,h=struct.unpack('<ii',b[18:26]); n=struct.unpack('<H',b[28:30])[0]//8; row=(w*n+3)//4*4; up=h>0; h=abs(h)
    return w,h,lambda x,y:tuple(b[o+(h-1-y if up else y)*row+x*n+k] for k in(2,1,0))
W,H,S=bmp(sys.argv[1]); w,h,P=bmp(sys.argv[2]); L,T=int(sys.argv[3]),int(sys.argv[4]); d=[];white=[]
for y in range(4,h-4,7):
    for x in range(4,w-4,7):
        if 100<y<300 and (70<x<270 or 370<x<570): continue # the icons and their names
        a=S(L+x,T+y); p=P(x,y); d.append(sum(abs(i-j) for i,j in zip(a,p))/3); white.append(sum(255-i for i in a)/3)
print(f'screen {W}x{H}, picture {w}x{h}: average difference {sum(d)/len(d):.1f} of 255, the window differs from plain white by {sum(white)/len(white):.1f}, picture sample {P(320,60)} screen {S(L+320,T+60)}')
