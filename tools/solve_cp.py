# Count solutions (stops at 2) of a SUDOKU v1 killer/thermo/arrow/whisper/between/renban/diagonal/slow-thermo/kropki/zipper/palindrome/entropic/quadruple file with OR-Tools CP-SAT. Usage: python solve_cp.py file.txt
import sys
from ortools.sat.python import cp_model
cages=[];renbans=[];oooflags=[];thermos=[];arrows=[];whispers=[];betweens=[];zippers=[];palindromes=[];lockouts=[];entropics=[];nabners=[];quads=[];xsums=[];sandwich=[];lks=[];dots=[];rsls=[];xv=[];odd=[];even=[];neg=False;antiknight=False;diagonal=False;xvNegX=False;xvNegV=False;giv=[0]*81;sol=None
for l in open(sys.argv[1]).read().splitlines():
    t=l.split('#')[0].split()
    if not t:continue
    if t[0]=='givens':giv=[0 if ch=='.' else int(ch) for ch in ''.join(t[1:])]
    if t[0]=='solution':sol=''.join(t[1:])
    if t[0]=='thermo':
        slowflag=len(t)>1 and t[1]=='slow';thermos.append((slowflag,[(int(x[1])-1)*9+int(x[3])-1 for x in t[2 if slowflag else 1:]]))
    if t[0]=='kropki' and len(t)==4:dots.append((t[1].lower(),)+tuple((int(x[1])-1)*9+int(x[3])-1 for x in t[2:4]))
    if t[0]=='kropki-negative':neg=True
    if t[0] in('antiknight','anti-knight'):antiknight=True
    if t[0] in('diagonal','diagonals','x-sudoku'):diagonal=(t[1] if len(t)>1 else 'both')
    if t[0]=='xv' and len(t)==4:xv.append((t[1].lower(),)+tuple((int(x[1])-1)*9+int(x[3])-1 for x in t[2:4]))
    if t[0] in('xv-negative','xvnegative'):
        rest=t[1].lower() if len(t)>1 else 'xv'
        if rest in('x',): xvNegX=True
        elif rest in('v',): xvNegV=True
        else: xvNegX=xvNegV=True
    if t[0]=='odd':odd += [(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]]
    if t[0]=='even':even += [(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]]
    if t[0]=='renban':
        ooo=t[1] in('ooo','out-of-order');renbans.append([(int(x[1])-1)*9+int(x[3])-1 for x in (t[2:] if ooo else t[1:])]);oooflags.append(ooo)
    if t[0] in('between','betweens','btw'):betweens.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0] in('whisper','whispers','gw'):whispers.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0]=='arrow':
        tk=t[1:];parts=[];cur=[]
        for x in tk:
            if x=='|':
                parts.append(cur);cur=[]
            else: cur.append(x)
        parts.append(cur)
        first=parts[0];g=first.index('>') if '>' in first else 1
        cc=lambda x:(int(x[1])-1)*9+int(x[3])-1
        circ=[cc(x) for x in first[:g]]
        shafts=[[cc(x) for x in first[g+(1 if '>' in first else 0):]]]
        for part in parts[1:]:
            shafts.append([cc(x) for x in part if x!='>'])
        arrows.append((circ,shafts))
    if t[0]=='cage':
        if t[1][0] in 'rR.-': cages.append((None,[(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]]))
        else: cages.append((int(t[1]),[(int(x[1])-1)*9+int(x[3])-1 for x in t[2:]]))
    if t[0] in('rsl','regionsum','region-sum','region_sum'):rsls.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0] in('zipper','zippers','zip'):zippers.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0] in('quad','quadruple','quads'):quads.append(((int(t[1][1])-1)*9+int(t[1][3])-1,[int(d) for d in t[2:]]))
    if t[0] in('nabner','nabners','nabner-line'):nabners.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0] in('entropic','entropy','ent'):entropics.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0] in('lockout','lockouts','lockout-line'):lockouts.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0] in('palindrome','palindromes','pal'):palindromes.append([(int(x[1])-1)*9+int(x[3])-1 for x in t[1:]])
    if t[0] in('xsum','xsums','x-sum','x-sums'):xsums.append((t[1].lower(),int(t[2]),int(t[3])))
    if t[0] in('sandwich','sandwiches'):sandwich.append((t[1].lower(),int(t[2]),int(t[3])))
    if t[0] in('littlekiller','little-killer','lk'):
        import re as _re;_m=_re.match(r'r(\d+)c(\d+)$',t[1].lower());lks.append((int(_m.group(1)),int(_m.group(2)),t[2].lower(),int(t[3])))
m=cp_model.CpModel();x=[m.NewIntVar(1,9,f'x{i}') for i in range(81)]
# v85 X-sums: the clue is the sum of the first X cells from its side, X = the first cell
# v88 little killer: the clue is the sum of the digits along its diagonal (repeats allowed)
for r0,c0,dd,sm in lks:
    dr,dc={'ul':(-1,-1),'ur':(-1,1),'dl':(1,-1),'dr':(1,1)}[dd];r,c=r0+dr,c0+dc;L=[]
    while 1<=r<=9 and 1<=c<=9:L.append((r-1)*9+c-1);r+=dr;c+=dc
    m.Add(sum(x[i] for i in L)==sm)
# v87 sandwich: the clue is the sum of the digits between the 1 and the 9
for sd,n,sm in sandwich:
    k=n-1
    L=[k*9+i for i in range(9)] if sd in('left','right') else [i*9+k for i in range(9)]
    bs=[]
    for a in range(9):
        for b in range(9):
            if a==b:continue
            lo,hi=min(a,b),max(a,b)
            t=m.NewBoolVar(f'sw{sd}{n}_{a}_{b}')
            m.Add(x[L[a]]==1).OnlyEnforceIf(t);m.Add(x[L[b]]==9).OnlyEnforceIf(t)
            if hi-lo>1:m.Add(sum(x[L[j]] for j in range(lo+1,hi))==sm).OnlyEnforceIf(t)
            elif sm!=0:m.Add(t==0)
            bs.append(t)
    m.Add(sum(bs)==1)
for sd,n,sm in xsums:
    k=n-1
    L={'left':[k*9+i for i in range(9)],'right':[k*9+8-i for i in range(9)],'top':[i*9+k for i in range(9)],'bottom':[(8-i)*9+k for i in range(9)]}[sd]
    bs=[]
    for X in range(1,10):
        b=m.NewBoolVar(f'xs{sd}{n}_{X}');m.Add(x[L[0]]==X).OnlyEnforceIf(b);m.Add(x[L[0]]!=X).OnlyEnforceIf(b.Not())
        m.Add(sum(x[L[j]] for j in range(X))==sm).OnlyEnforceIf(b);bs.append(b)
    m.Add(sum(bs)==1)
for k in range(9):
    m.AddAllDifferent([x[k*9+j] for j in range(9)]);m.AddAllDifferent([x[j*9+k] for j in range(9)])
    m.AddAllDifferent([x[(k//3*3+j//3)*9+k%3*3+j%3] for j in range(9)])
# v77 diagonal (X): both main diagonals hold 1-9 once each
if diagonal in('both','down'):m.AddAllDifferent([x[i*10] for i in range(9)])
if diagonal in('both','up'):m.AddAllDifferent([x[i*8+8] for i in range(9)])
if antiknight:
    for i in range(81):
        r,c=divmod(i,9)
        for dr,dc in ((1,-2),(1,2),(2,-1),(2,1)):
            R,C=r+dr,c+dc
            if 0<=R<9 and 0<=C<9: m.Add(x[i]!=x[R*9+C])
for s,cs in cages:
    m.AddAllDifferent([x[i] for i in cs])
    if s is not None: m.Add(sum(x[i] for i in cs)==s)
for i in odd: m.AddAllowedAssignments([x[i]],[(1,),(3,),(5,),(7,),(9,)])
for i in even: m.AddAllowedAssignments([x[i]],[(2,),(4,),(6,),(8,)])
for t,a,b in xv:
    if t=='x': m.Add(x[a]+x[b]==10)
    else: m.Add(x[a]+x[b]==5)
if xvNegX or xvNegV:
    have={(min(a,b),max(a,b)) for _,a,b in xv}
    for i in range(81):
        for j in (i+1,i+9):
            if (j==i+1 and i%9==8) or j>80 or (min(i,j),max(i,j)) in have: continue
            if xvNegX: m.Add(x[i]+x[j]!=10)
            if xvNegV: m.Add(x[i]+x[j]!=5)
for slowflag,th in thermos:
    for a,b in zip(th,th[1:]):m.Add(x[a]<=x[b] if slowflag else x[a]<x[b])
for circ,shafts in arrows:
    circv=sum(x[c]*10**(len(circ)-1-k) for k,c in enumerate(circ))
    for sh in shafts:
        m.Add(circv==sum(x[i] for i in sh))
for rbk,rb in enumerate(renbans):
    v=[x[i] for i in rb];m.AddAllDifferent(v);mx=m.NewIntVar(1,9,'');mn=m.NewIntVar(1,9,'');m.AddMaxEquality(mx,v);m.AddMinEquality(mn,v);m.Add(mx-mn==len(rb)-1)
    if oooflags[rbk]:
        # v74 out-of-order renban: the sequence may not be strictly increasing or strictly decreasing
        ups=[m.NewBoolVar('') for _ in range(len(rb)-1)];dns=[m.NewBoolVar('') for _ in range(len(rb)-1)]
        for k in range(len(rb)-1):
            m.Add(v[k]<v[k+1]).OnlyEnforceIf(ups[k]);m.Add(v[k]>=v[k+1]).OnlyEnforceIf(ups[k].Not())
            m.Add(v[k]>v[k+1]).OnlyEnforceIf(dns[k]);m.Add(v[k]<=v[k+1]).OnlyEnforceIf(dns[k].Not())
        m.AddBoolOr([b.Not() for b in ups]);m.AddBoolOr([b.Not() for b in dns])
# v75 between lines: every interior cell strictly between the two circle digits (either order)
for bl in betweens:
    a,b=x[bl[0]],x[bl[-1]];lo=m.NewIntVar(1,9,'');hi=m.NewIntVar(1,9,'');m.AddMinEquality(lo,[a,b]);m.AddMaxEquality(hi,[a,b])
    for c in bl[1:-1]:m.Add(x[c]>=lo+1);m.Add(x[c]<=hi-1)
for wl in whispers:
    for a,b in zip(wl,wl[1:]):m.AddForbiddenAssignments([x[a],x[b]],[(p,q) for p in range(1,10) for q in range(1,10) if abs(p-q)<5])
def box(i): return (i//9)//3*3+(i%9)//3
def segs(cs):
    if not cs: return []
    out=[[cs[0]]]
    for a,b in zip(cs,cs[1:]):
        if box(a)==box(b): out[-1].append(b)
        else: out.append([b])
    return out
# v73: joined region-sum lines, as in the app (v72): paths sharing a cell are one line; its
# segments are the connected pieces of the drawn line inside each box (edges = consecutive cells).
def joined_lines(paths):
    par=list(range(len(paths)))
    def f(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    owner={}
    for k,pth in enumerate(paths):
        for c in pth:
            if c in owner:
                a,b=f(k),f(owner[c])
                if a!=b: par[max(a,b)]=min(a,b)
            else: owner[c]=k
    groups={}
    for k in range(len(paths)): groups.setdefault(f(k),[]).append(k)
    out=[]
    for ks in groups.values():
        cells=[];edges=set()
        for k in ks:
            for c in paths[k]:
                if c not in cells: cells.append(c)
            for a,b in zip(paths[k],paths[k][1:]):
                if a!=b: edges.add((min(a,b),max(a,b)))
        if len(ks)==1:
            out.append(segs(paths[ks[0]]));continue
        comp={};sg=[]
        for c in cells:
            if c in comp: continue
            mem=[c];comp[c]=mem;q=[c]
            while q:
                x=q.pop()
                for a,b in edges:
                    y=b if a==x else a if b==x else -1
                    if y<0 or y in comp or box(y)!=box(x): continue
                    comp[y]=mem;mem.append(y);q.append(y)
            sg.append(mem)
        out.append(sg)
    return out
for sg in joined_lines(rsls):
    if len(sg)<2: continue
    sm=sum(x[i] for i in sg[0])
    for s in sg[1:]:
        m.Add(sum(x[i] for i in s)==sm)
# Zipper lines: pairs equidistant from the centre sum to the same total.
# For odd-length lines that total is the centre digit. Even-length lines
# have no centre cell; every such pair still shares one common total.
for zl in zippers:
    n=len(zl)
    if n<2: continue
    if n%2==1:
        mid=n//2
        T=x[zl[mid]]
        for d in range(1, mid+1):
            m.Add(x[zl[mid-d]]+x[zl[mid+d]]==T)
    else:
        T=m.NewIntVar(2,18,'')
        half=n//2
        for d in range(half):
            m.Add(x[zl[d]]+x[zl[n-1-d]]==T)
# v90 lockout lines: the diamond ends differ by at least 4; digits between them on the line are below both or above both (never equal).
for lo in lockouts:
    a,b=x[lo[0]],x[lo[-1]]
    dd=m.NewIntVar(0,9,'');m.AddAbsEquality(dd,a-b);m.Add(dd>=4)
    l_=m.NewIntVar(1,9,'');h_=m.NewIntVar(1,9,'');m.AddMinEquality(l_,[a,b]);m.AddMaxEquality(h_,[a,b])
    for c in lo[1:-1]:
        bl=m.NewBoolVar('');m.Add(x[c]<l_).OnlyEnforceIf(bl);m.Add(x[c]>h_).OnlyEnforceIf(bl.Not())
# Palindrome: digits an equal distance from the ends are equal.
for pl in palindromes:
    n=len(pl)
    for d in range(n//2):
        m.Add(x[pl[d]]==x[pl[n-1-d]])
# v103 Nabner lines: no two digits anywhere on the line are equal or consecutive.
for nb in nabners:
    for a in range(len(nb)):
        for b in range(a+1,len(nb)):
            d=m.NewIntVar(0,8,'')
            m.AddAbsEquality(d,x[nb[a]]-x[nb[b]]);m.Add(d>=2)
# v81 entropic lines: every three consecutive cells hold one low (1-3), one middle (4-6) and one high (7-9) digit.
for el in entropics:
    g=[]
    for c in el:
        v=m.NewIntVar(0,2,'')
        m.AddAllowedAssignments([x[c],v],[(d,(d-1)//3) for d in range(1,10)]);g.append(v)
    for a,b,c in zip(g,g[1:],g[2:]):m.AddAllDifferent([a,b,c])
# v82 quadruples: each digit in the circle appears in the 2x2 block (top-left cell named) at least as often as it is listed.
for tl,ds in quads:
    blk=[tl,tl+1,tl+9,tl+10]
    for d in set(ds):
        bs=[]
        for c in blk:
            b=m.NewBoolVar('');m.Add(x[c]==d).OnlyEnforceIf(b);m.Add(x[c]!=d).OnlyEnforceIf(b.Not());bs.append(b)
        m.Add(sum(bs)>=ds.count(d))

def rel(a,b,kind):
    # bool var: kind 'w' consecutive, 'b' ratio 1:2
    allowed=[(p,q) for p in range(1,10) for q in range(1,10) if (abs(p-q)==1 if kind=='w' else (p==2*q or q==2*p))]
    return allowed
for kind,a,b in dots:m.AddAllowedAssignments([x[a],x[b]],rel(a,b,kind))
if neg:
    have={(min(a,b),max(a,b)) for _,a,b in dots}
    bad=[(p,q) for p in range(1,10) for q in range(1,10) if abs(p-q)==1 or p==2*q or q==2*p]
    for i in range(81):
        for j in (i+1,i+9):
            if (j==i+1 and i%9==8) or j>80 or (i,j) in have:continue
            m.AddForbiddenAssignments([x[i],x[j]],bad)
for i,v in enumerate(giv):
    if v:m.Add(x[i]==v)
class CB(cp_model.CpSolverSolutionCallback):
    def __init__(s):super().__init__();s.sols=[]
    def on_solution_callback(s):
        s.sols.append([s.Value(v) for v in x])
        if len(s.sols)>=2:s.StopSearch()
sv=cp_model.CpSolver();sv.parameters.enumerate_all_solutions=True;sv.parameters.max_time_in_seconds=120;cb=CB()
st=sv.Solve(m,cb)
print('status',sv.StatusName(st),'solutions found (stops at 2):',len(cb.sols))
for s in cb.sols:print(' '.join(''.join(map(str,s[r*9:r*9+9])) for r in range(9)))
if sol and cb.sols:print('matches solution line:',''.join(map(str,cb.sols[0]))==sol)

