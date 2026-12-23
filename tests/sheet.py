import sys
from PIL import Image
out=sys.argv[1];cols=int(sys.argv[2]);w=int(sys.argv[3]);f=sys.argv[4:]
ims=[Image.open(x).convert('RGB') for x in f];ims=[i.resize((w,round(i.height*w/i.width)),Image.LANCZOS) for i in ims];h=max(i.height for i in ims);r=(len(ims)+cols-1)//cols
o=Image.new('RGB',(w*cols,h*r))
for k,i in enumerate(ims):o.paste(i,((k%cols)*w,(k//cols)*h))
o.save(out,quality=92)
