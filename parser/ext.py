import sys,json,pdfplumber,pickle,time
from fix import fix
ps=[int(x) for x in sys.argv[1:]]
with pdfplumber.open('b.pdf') as pdf:
    for p in ps:
        t=time.time();pg=pdf.pages[p-1]
        pg=pg.dedupe_chars(tolerance=1.2,extra_attrs=())
        ws=pg.extract_words(char_dir_rotated='btt',line_dir_rotated='ltr',extra_attrs=['fontname','size'],keep_blank_chars=False,x_tolerance=1.5,y_tolerance=2,use_text_flow=False)
        W=[(fix(w['text']),round(w['x0'],1),round(w['top'],1),round(w['x1'],1),round(w['bottom'],1),w['fontname'].split('+')[-1],round(w['size'],1),w['upright']) for w in ws]
        sh=[(k,round(o['x0'],1),round(o['top'],1),round(o['x1'],1),round(o['bottom'],1),o.get('stroking_color') if o.get('stroke') else None,o.get('non_stroking_color') if o.get('fill') else None) for k in('lines','rects','curves') for o in getattr(pg,k)]
        im=[(round(o['x0'],1),round(o['top'],1),round(o['x1'],1),round(o['bottom'],1)) for o in pg.images]
        pickle.dump((W,sh,im),open(f'pk/{p}.pkl','wb'));pdf.pages[p-1].close()
        print(p,len(W),len(sh),len(im),round(time.time()-t,1),flush=True)
