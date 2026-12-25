"""Точки узлов на 3D-схеме типа: проценты от левой половины исходной картинки (need_type_showers).
Кадр схемы img/n<id>.webp: вся левая половина, по высоте 7..91 %."""
from PIL import Image
W=[(33,27),(33,73)];R=[(82.5,23.5),(82.5,67.5)];C=[(66,32),(66,81)];BK=[(51.5,19),(51.5,61)]
N={
1:dict(hinge_180=[(34,27),(34,73.5)],clamp_wall=R+[(46,19),(46,60)],clamp_90=C+[(26.5,26),(26.5,72)],handle=[(53,53)],rod=[(46,22.7)],rod_fix_glass=[(33,21),(58,25)],seal_magnetic=[(56.3,40)],seal_bottom=[(45,82)]),
2:dict(hinge_180=[(39.5,28.5),(39.5,75)],clamp_wall=R+W,clamp_90=C,handle=[(55,53.5)],rod=[(68.5,21)],rod_fix_wall=[(77,17)],rod_fix_glass=[(60,25)],seal_magnetic=[(58,40)],seal_bottom=[(49,83)]),
3:dict(hinge_wall=W,clamp_wall=R,clamp_90=C,handle=[(51,52.5)],seal_magnetic=[(54,40)],seal_bottom=[(43,82)]),
4:dict(hinge_90=[(32.5,27),(32.5,73),(65.5,32),(65.5,81)],clamp_wall=R+BK,handle=[(46.5,51.5),(50.5,52)],rod=[(50,23)],rod_fix_glass=[(33,20.5),(67,25.5)],seal_magnetic=[(48,38)],seal_bottom=[(40,81),(57,85.5)]),
5:dict(hinge_wall=W+[(66,32),(66,81)],hinge_180=[(40.5,28.5),(40.5,75),(58,31),(58,79)],handle=[(46,52),(51,53)],seal_magnetic=[(48.5,40)],seal_bottom=[(44,82),(36,80),(53,84),(62,86.5)]),
6:dict(hinge_wall=W,clamp_wall=[(65.5,32),(65.5,81)],handle=[(52,52.5)],seal_magnetic=[(55,40)],seal_bottom=[(43,82)]),
7:dict(hinge_wall=W+[(65.5,32),(65.5,81)],handle=[(46.5,51.5),(50.5,52.5)],seal_magnetic=[(48.3,38)],seal_bottom=[(40,81),(57,85.5)]),
8:dict(hinge_180=[(44.5,29),(44.5,76)],clamp_wall=R+W,handle=[(76,48.5)],rod=[(44,19.5)],rod_fix_wall=[(38,17)],rod_fix_glass=[(41.5,23.5)],seal_magnetic=[(77,37)],seal_bottom=[(59,84)]),
9:dict(hinge_135=[(45,30.5),(45,81),(76,28.5),(76,77.5)],clamp_wall=[(30.5,28),(30.5,77.5),(83.5,24),(83.5,71)],handle=[(59.5,53),(63,53)],rod=[(60,21.7)],rod_fix_glass=[(43,23.5),(77.5,21)],seal_magnetic=[(61,38)],seal_bottom=[(53,86.5),(69,84.5)]),
10:dict(hinge_180=[(32,27),(32,73)],clamp_wall=[(20.5,25.5),(20.5,70),(66,32),(66,81)],handle=[(51,52.5)],seal_magnetic=[(53,38)],seal_bottom=[(42,81)]),
11:dict(hinge_135=[(75.5,27.5),(75.5,73)],clamp_wall=W+R,handle=[(49.5,51.3)],rod=[(77.5,16.2)],rod_fix_wall=[(71.5,15)],rod_fix_glass=[(78.5,20.9)],seal_magnetic=[(46.5,38)],seal_bottom=[(61,81)]),
12:dict(hinge_wall=W,clamp_wall=R,handle=[(63,54.5)],rod=[(50,22.8)],rod_fix_wall=[(34,20.3)],rod_fix_glass=[(67,25.5)],seal_magnetic=[(66.3,40)],seal_bottom=[(49,83)]),
13:dict(clamp_wall=W,rod=[(64,21)],rod_fix_wall=[(71,17.5)],rod_fix_glass=[(56,24.8)]),
14:dict(clamp_floor=[(35.5,79.3),(62,86)],rod=[(43,18),(72.5,22)],rod_fix_wall=[(53,14.8),(81,18)],rod_fix_glass=[(34,21.5),(64,25.7)]),
15:dict(hinge_wall=W,handle=[(63,54.5)],seal_magnetic=[(66,40)],seal_bottom=[(49,83)]),
16:dict(hinge_90=[(65.5,32),(65.5,81)],clamp_wall=R+BK,clamp_90=[(32.5,27),(32.5,73)],handle=[(46.5,51.7)],rod=[(50,23)],rod_fix_glass=[(33,20.5),(67,25.5)],seal_magnetic=[(44,38)],seal_bottom=[(55,85)]),
17:dict(hinge_180=[(44.5,28.8),(44.5,76),(77,26.5),(77,72)],clamp_wall=W+R,handle=[(63,54.5),(68,54)],seal_magnetic=[(66,40)],seal_bottom=[(55,85),(71.5,82)]),
18:dict(hinge_wall=W,hinge_180=[(48,26),(48,71.5)],handle=[(54,53)],seal_magnetic=[(54.5,38)],seal_bottom=[(40,78),(51.5,81)]),
19:dict(hinge_wall=[(14,27.5),(14,62.5)],clamp_wall=[(51.5,25),(51.5,45.5)],clamp_90=[(39,30.5),(39,54.5)],handle=[(28,46.7)],seal_magnetic=[(30.3,37)],seal_bottom=[(22,69)]),
20:dict(hinge_180=[(44.5,29),(44.5,76),(77,26.5),(77,72)],clamp_wall=W+R,handle=[(61.5,52.5),(65.5,52)],rod=[(44,19.5),(77,16.2)],rod_fix_wall=[(38,17),(71.5,15)],rod_fix_glass=[(41.5,23.5),(78.5,20.7)],seal_magnetic=[(63.5,38)],seal_bottom=[(53,83.5),(71,81.5)]),
21:dict(hinge_wall=[(14,27.5),(14,62.5)],clamp_wall=[(51.5,25),(51.5,45.5)],handle=[(36.5,48.7)],rod=[(28,23.9)],rod_fix_wall=[(15.5,21.8)],rod_fix_glass=[(40.5,26.3)],seal_magnetic=[(39,36)],seal_bottom=[(26,70.5)]),
22:dict(hinge_180=[(27,27.3),(27,70.3),(60,32.3),(60,78)],clamp_wall=[(16,25.7),(16,67.5),(73.5,34.3),(73.5,81.5)],handle=[(41,50.2),(45,51)],seal_magnetic=[(43,38)],seal_bottom=[(35,78),(51.5,82)])}
def points(tid,slot): return [[x,round((y-7)/84*100,1)] for x,y in N[tid][slot]]
def apply(types):
    for t in types:
        assert set(N[t['id']])=={s['slot'] for s in t['slots']},(t['id'],set(N[t['id']])^{s['slot'] for s in t['slots']})
        for s in t['slots']:
            s['points']=points(t['id'],s['slot'])
            if s['slot'][:4]!='seal' and len(s['points'])!=s['qty']: print('кол-во',t['id'],s['slot'],s['qty'],len(s['points']))
def pics(out):
    for n in N:
        im=Image.open(f'types/image{n}.jpg').convert('RGB');w,h=im.size
        im.crop((0,round(h*.07),w//2,round(h*.91))).resize((760,851),Image.LANCZOS).save(f'{out}/n{n}.webp',quality=84,method=4)
if __name__=='__main__':
    import os,shutil
    pics('site/img');os.makedirs('dist/images/schemes',exist_ok=True)
    for n in N: shutil.copy(f'site/img/n{n}.webp','dist/images/schemes/')
