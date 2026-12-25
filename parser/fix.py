import re
def fix(s):
    # Avanti glyph text: cp1251 bytes exposed as latin-1
    def r(m):
        try: return m.group(0).encode('latin-1').decode('cp1251')
        except Exception: return m.group(0)
    return re.sub(r'[\xa8\xb8\xc0-\xff]+',r,s)
