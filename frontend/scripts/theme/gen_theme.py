"""Sinh frontend/src/theme.css: các token màu cho 6 theme (Trắng, Kem ấm, Bạc hà, Xanh êm, Tối, Đen).

Cách dùng (chạy ở bất kỳ đâu):  python frontend/scripts/theme/gen_theme.py
- Sửa màu nền/chữ/viền của một theme: sửa bảng THEMES bên dưới (Kem ấm nằm trong cream.json).
- Sửa màu nhấn: sửa ACCENTS. Theme tối dùng chung DARK_ACCENT cho lỗi/thành công/vàng.
- Sau khi sinh: kiểm tra tương phản chữ >= 4.5:1 và cập nhật bảng màu trong docs/design/DESIGN.md.
Không sửa tay theme.css: lần sinh sau sẽ ghi đè.
"""
import json, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
cream = json.load(open(HERE / 'cream.json', encoding='utf-8'))
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent.parent / 'src' / 'theme.css'
def hx(h): h=h.lstrip('#'); return ' '.join(str(int(h[i:i+2],16)) for i in (0,2,4))
LIGHT_ACCENT = {k: cream[k] for k in cream if k.startswith(('primary','on-primary','tertiary','on-tertiary','error','on-error','success','on-success','surface-tint','inverse-primary','blue-link'))}
DARK_ACCENT = {k: hx(v) for k, v in {
 'primary':'#A9ADF8','primary-container':'#C0C3FB','primary-fixed':'#2F3463','primary-fixed-dim':'#40467F',
 'on-primary':'#17194A','on-primary-container':'#17194A','on-primary-fixed':'#E6E7FB','on-primary-fixed-variant':'#C8CBF5',
 'surface-tint':'#A9ADF8','inverse-primary':'#5258C4','blue-link':'#C0C3FB',
 'tertiary':'#E6C65C','tertiary-container':'#F0BF00','tertiary-fixed':'#4A3F10','tertiary-fixed-dim':'#665624',
 'on-tertiary':'#2A2000','on-tertiary-container':'#3D2E00','on-tertiary-fixed':'#F9E37A','on-tertiary-fixed-variant':'#F5DD8A',
 'error':'#FFB4AB','error-container':'#472126','on-error':'#690005','on-error-container':'#FFC7CC',
 'success':'#86D69B','success-container':'#1E3A27','on-success-container':'#B7EBC3'}.items()}
def build(sf, dark):
    lowest,bg,low,cont,high,highest,dim,bright,on,var_,outline,ov,inv_s,inv_on,secondary = [hx(x) for x in sf]
    t = {
     'surface-container-lowest':lowest,'surface-container-low':low,'surface-container':cont,'surface-container-high':high,
     'surface-container-highest':highest,'surface-bright':bright,'surface-dim':dim,'surface-variant':highest,
     'surface':bg,'background':bg,'on-background':on,'on-surface':on,'on-surface-variant':var_,'outline':outline,
     'outline-variant':ov,'inverse-surface':inv_s,'inverse-on-surface':inv_on,
     'secondary':secondary,'secondary-container':high,'secondary-fixed':high,'secondary-fixed-dim':highest,
     'on-secondary':bg if dark else hx('#FFFFFF'),'on-secondary-container':var_,'on-secondary-fixed':on,'on-secondary-fixed-variant':var_,
     'paper-cream':bg,'parchment-floor':bg,'parchment-sidebar':low,'parchment-border':ov,'parchment-hover':cont,'parchment-active':high,
     'stone-dark':on,
    }
    t.update(DARK_ACCENT if dark else LIGHT_ACCENT)
    missing = set(cream) - set(t); assert not missing, missing
    return t
THEMES = {
 #          lowest    bg        low       container high      highest   dim       bright    on        variant   outline   o-variant inv-surf  inv-on    secondary
 'white': (['#FFFFFF','#FFFFFF','#F7F7F7','#F1F1F1','#EBEBEB','#E4E4E4','#DADADA','#FFFFFF','#191919','#4A4A4A','#666666','#E6E6E6','#191919','#FFFFFF','#5E5E5E'], False),
 'mint':  (['#F6FBF7','#E8F3EB','#E2EEE5','#DBE9DF','#D3E4D8','#CADDCF','#C1D6C7','#E8F3EB','#17211A','#3B4A40','#536559','#C6D9CB','#17211A','#E8F3EB','#53605A'], False),
 'blue':  (['#F5FAFE','#E6F1FA','#DFEBF6','#D8E6F3','#D0E1EF','#C6DAEA','#BCD1E3','#E6F1FA','#14202B','#3A4856','#536373','#C3D5E5','#14202B','#E6F1FA','#525E6A'], False),
 'dark':  (['#30302E','#262624','#2B2B29','#30302E','#3A3A37','#44443F','#1F1E1D','#30302E','#F5F4EF','#C2C0B6','#A8A69E','#3E3E3A','#F5F4EF','#262624','#B5B3AA'], True),
 'navy':  (['#111213','#08090A','#0F1011','#141516','#1C1C1F','#232326','#050506','#141516','#F7F8F8','#D0D6E0','#8A8F98','#23252A','#F7F8F8','#08090A','#8A8F98'], True),
}

# Màu nhấn riêng từng theme (thay cho một màu chàm chung)
ACCENTS = {
 'white': dict(primary='#0070D6', container='#005BAD', fixed='#E3F0FC', fixed_dim='#B9D8F5', on='#FFFFFF', on_fixed='#002A52', on_fixed_var='#005BAD', inverse='#9CC8F2'),
 'cream': dict(primary='#A3471F', container='#86391A', fixed='#F8E1D3', fixed_dim='#EFC2A8', on='#FFFFFF', on_fixed='#3A1405', on_fixed_var='#86391A', inverse='#F2B08F'),
 'mint':  dict(primary='#1F6B45', container='#185737', fixed='#D4EBDD', fixed_dim='#A9D3B9', on='#FFFFFF', on_fixed='#0B2E1C', on_fixed_var='#1A5A3A', inverse='#8FD1AC'),
 'blue':  dict(primary='#5A3E9E', container='#4A3285', fixed='#E7E0F6', fixed_dim='#CDBFEE', on='#FFFFFF', on_fixed='#22124A', on_fixed_var='#4A3285', inverse='#CDBFEE'),
 'dark':  dict(primary='#E08463', container='#E99A7D', fixed='#4A2E24', fixed_dim='#6B3F30', on='#1A1513', on_fixed='#F7D9CD', on_fixed_var='#F0B9A5', inverse='#B4533A'),
 'navy':  dict(primary='#828FFF', container='#9CA6FF', fixed='#18182F', fixed_dim='#2A2A55', on='#08090A', on_fixed='#D6D9FF', on_fixed_var='#B4BAFF', inverse='#5E6AD2'),
}
def accent(name, t):
    a = ACCENTS[name]
    t.update({k: hx(v) for k, v in {
        'primary': a['primary'], 'surface-tint': a['primary'], 'primary-container': a['container'], 'blue-link': a['container'],
        'primary-fixed': a['fixed'], 'primary-fixed-dim': a['fixed_dim'], 'on-primary': a['on'], 'on-primary-container': a['on'],
        'on-primary-fixed': a['on_fixed'], 'on-primary-fixed-variant': a['on_fixed_var'], 'inverse-primary': a['inverse'],
    }.items()})
    return t

def block(sel, t, dark):
    # Từ chưa khớp trong bài đọc dùng hồng dịu, có cặp chữ/nền riêng cho theme tối.
    t = {**t, **{k: hx(v) for k, v in (
        {'reading-mismatch': '#532D46', 'on-reading-mismatch': '#FFE1F0'} if dark else
        {'reading-mismatch': '#FADCEB', 'on-reading-mismatch': '#632442'}
    ).items()}}
    lines = [f'{sel} {{', f'  color-scheme: {"dark" if dark else "light"};']
    # Bóng theo theme: sáng = xám nhạt; tối = đen đậm gấp ~4 lần + viền sáng 1px (kiểu Linear) để thẻ tách khỏi nền.
    if dark:
        lines += ['  --shadow-ink: 0 0 0;', '  --shadow-k: 4;', '  --shadow-ring: 0 0 0 1px rgb(255 255 255 / 0.07);', '  --state-hover: rgb(255 255 255 / 0.08);']
    else:
        lines += ['  --shadow-ink: 31 32 36;', '  --shadow-k: 1;', '  --shadow-ring: 0 0 #0000;', '  --state-hover: rgb(var(--c-surface-container));']
    lines += [f'  --c-{k}: {v};' for k, v in t.items()]
    lines.append('}')
    return '\n'.join(lines)
out = ['/* Bộ màu web theo theme trang đọc (THEMES trong DisplaySettingsProvider).\n'
       ' * Sinh từ cùng tên token trong tailwind.config.js; giá trị là "R G B" để dùng được /opacity.\n'
       ' * Theme được gắn bằng thuộc tính data-theme trên <html> (xem applySiteTheme).\n'
       ' * Khối :root (theme Trắng mặc định) phải đứng ĐẦU: :root và [data-theme] cùng độ ưu tiên,\n'
       ' * khối nào viết sau sẽ thắng, nên mọi theme khác phải nằm sau nó. */']
for name, (sf, dark) in THEMES.items():
    # Theme Trắng là mặc định: gắn vào :root để trang chưa có data-theme vẫn đúng màu.
    sel = ':root,\n[data-theme="white"]' if name == 'white' else f'[data-theme="{name}"]'
    out.append(block(sel, accent(name, build(sf, dark)), dark))
    if name == 'white':
        out.append(block('[data-theme="cream"]', accent('cream', dict(cream)), False))
OUT.write_text('\n\n'.join(out) + '\n', encoding='utf-8', newline='\n')
print('Da ghi', OUT)
