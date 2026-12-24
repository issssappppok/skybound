# compares the pictures of a flight with pictures from the same scenes that a person has looked at
import sys,glob,os
import numpy as np
from PIL import Image
for d in sys.argv[1:]:
    for n in('menu','cockpit','city'):
        f=glob.glob(f'{d}/**/{n}.png',recursive=True)
        if not f: print(d,n,'missing'); continue
        a=Image.open(f[0]).convert('RGB'); b=Image.open(f'check/{d}_{n}.jpg'); size=a.size
        A,B=(np.asarray(i.resize((180,112),Image.BOX),float) for i in(a,b)); best=min((np.abs(np.roll(A,s,0)[6:-6]-B[6:-6]).mean(),s) for s in range(-5,6)); A=np.roll(A,best[1],0)[6:-6]; B=B[6:-6]; e=np.abs(A-B).mean(2)
        print(f'{d:9} {n:8} {size[0]}x{size[1]}  difference {best[0]:5.1f} of 255, likeness {np.corrcoef(A.ravel(),B.ravel())[0,1]:.3f}, parts that differ clearly {(e>40).mean()*100:4.1f} %')
