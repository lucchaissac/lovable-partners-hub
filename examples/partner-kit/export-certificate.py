"""Export the native certificate template as a local A4 landscape PDF."""
from pathlib import Path
import base64, io, json, sys
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from pypdf import PdfReader

here=Path(__file__).resolve().parent
root=here.parent.parent
index=1 if '--dark' in sys.argv else 0
asset=json.loads((here/'collections/partner-kit-certificate.json').read_text())['assets'][index]
out=here/('exports/certificate-dark.pdf' if index else 'exports/certificate.pdf')
out.parent.mkdir(exist_ok=True)
pdfmetrics.registerFont(TTFont('CameraPlainBold',str(root/'public/fonts/CameraPlain-Bold.ttf')))
w,h=asset['dimensions']['width'],asset['dimensions']['height']
scale=(297/25.4*72)/w
pdf=canvas.Canvas(str(out),pagesize=(w*scale,h*scale),pageCompression=1)
pdf.setTitle('Lovable expert certificate - editable template')
pdf.setAuthor('Lovable Partners')
pdf.scale(scale,scale)
def color(value,stroke=False):
    if value in ('transparent','none'):return False
    value=value.lstrip('#')
    alpha=int(value[6:8],16)/255 if len(value)==8 else 1
    rgb=tuple(int(value[i:i+2],16)/255 for i in (0,2,4))
    (pdf.setStrokeColorRGB if stroke else pdf.setFillColorRGB)(*rgb,alpha=alpha)
    return True
color(asset['background']);pdf.rect(0,0,w,h,stroke=0,fill=1)
for b in asset['editor']['pages'][0]['sections'][0]['columns'][0]:
    e=b['editor'];a=e.get('appearance',{});x,y,bw,bh=e['x'],e['y'],e['widthPx'],e['height']
    pdf.saveState()
    if b['kind']=='shape':
        fill=color(a.get('fill','transparent'));stroke=bool(a.get('borderWidth',0))
        if stroke:color(a['borderColor'],True);pdf.setLineWidth(a['borderWidth'])
        pdf.roundRect(x,h-y-bh,bw,bh,a.get('radius',0),stroke=int(stroke),fill=int(fill))
    elif b['kind']=='image':
        raw=base64.b64decode(b['value']['src'].split(',',1)[1])
        pdf.drawImage(ImageReader(io.BytesIO(raw)),x,h-y-bh,bw,bh,mask='auto',preserveAspectRatio=True,anchor='c')
    elif b['kind']=='text':
        size=a['fontSize'];leading=size*a.get('lineHeight',115)/100
        # Source font hhea metrics, matching the native preview's baseline.
        ascent=2028/2048*size;descent=639/2048*size
        baseline=y+(leading-ascent-descent)/2+ascent
        color(b['value']['color']);pdf.setFont('CameraPlainBold',size)
        for i,line in enumerate(''.join(r['text'] for r in b['value']['runs']).split('\n')):
            tw=pdfmetrics.stringWidth(line,'CameraPlainBold',size)
            align=b['value']['align'];tx=x+(bw-tw)/2 if align=='center' else x+bw-tw if align=='right' else x
            pdf.drawString(tx,h-baseline-i*leading,line)
    pdf.restoreState()
pdf.showPage();pdf.save()
check=PdfReader(out)
assert len(check.pages)==1
content=check.pages[0].extract_text()
for expected in ['Certified Lovable expert','Recipient name','Credential number','[Expiry date]']:assert expected in content
print(f'Validated certificate: {out}')
