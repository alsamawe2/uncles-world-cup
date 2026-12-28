import random,re,sys,json,collections
R='/home/user/uncles-world-cup/data/'
random.seed(7)
def tri(s):
    p=[x.strip() for x in s.split('/')]
    assert len(p)<=3 and all(p),s
    if len(p)==1:p=p*3
    if len(p)==2:p=[p[0],p[1],p[1]]
    return p
out=[]
def num(n):
    n0=int(n);yr=n0>=1400 and n0<2030 and n0!=1024
    c=set()
    while len(c)<3:
        d=random.choice([2,3,4,6,8,10,12,15,20] if yr else [1,2,3,5,10] if n0<150 else [16,24,100,200])*random.choice([-1,1])
        if n0+d>0 and n0+d!=n0 and (not yr or n0+d<2026):c.add(n0+d)
    return [[str(x)]*3 for x in c]
for f in 'abc':
    blk=None;blocks=[]
    for l in open(f+'.txt',encoding='utf8').read().splitlines():
        if not l:continue
        if l[0]=='#':
            p=l[1:].split('|');assert len(p)==4,l;blk=(int(p[0]),p[1:],[]);blocks.append(blk);continue
        p=l.split(';');assert len(p)==3,l
        blk[2].append((int(p[0]),tri(p[1]),tri(p[2])))
    for c,q,rows in blocks:
        for i,(d,s,a) in enumerate(rows):
            if re.fullmatch(r'\d+',a[0]):w=num(a[0])
            else:
                pool=[];
                for r in sorted(rows,key=lambda r:(abs(r[0]-d),random.random())):
                    x=r[2]
                    if all(x[k]!=a[k] and all(x[k]!=y[k] for y in pool) for k in range(3)):pool.append(x)
                pool=pool[:7];w=random.sample(pool,3)
            out.append((c,d,[q[k].replace('{}',s[k]) for k in range(3)],a,w))
for l in open('d.txt',encoding='utf8').read().splitlines():
    p=l.split('|');assert len(p)==9,(len(p),l)
    out.append((int(p[0]),int(p[1]),p[2:5],tri(p[5]),[tri(x) for x in p[6:]]))
files=[R+'questions.js',R+'lang/en.js',R+'lang/es.js'];mark=['Data.questions=`','q:`','q:`']
src=[open(f,encoding='utf8').read() for f in files];new=[]
old=set()
i=src[0].index(mark[0])+len(mark[0]);j=src[0].index('`',i)
for l in src[0][i:j].strip().split('\n'):old.add(l.split('|')[2])
keep=[]
for o in out:
    if o[2][0] in old:print('dup',o[2][0]);continue
    old.add(o[2][0]);keep.append(o)
print(len(keep),collections.Counter(o[0] for o in keep),collections.Counter(o[1] for o in keep))
for k in range(3):
    i=src[k].index(mark[k])+len(mark[k]);j=src[k].index('`',i)
    rows=[]
    for c,d,q,a,w in keep:
        o=[a[k]]+[x[k] for x in w]
        assert len(set(x.lower() for x in o))==4,(q[k],o)
        r='|'.join([str(c),str(d),q[k]]+o);assert r.count('|')==6 and '`' not in r and '${' not in r and '\\' not in r,r;rows.append(r)
    s=src[k][:j].rstrip('\n')+'\n'+'\n'.join(rows)+src[k][j:]
    if len(sys.argv)>1:open(files[k],'w',encoding='utf8').write(s)
