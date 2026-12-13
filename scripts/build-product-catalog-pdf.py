"""Build the customer PDF from the website's published catalog and assets.

Run with a Python environment containing reportlab, Pillow, beautifulsoup4,
and PyMuPDF. No website or server configuration is changed.
"""
import json
import math
from io import BytesIO
from pathlib import Path
from html import escape

from bs4 import BeautifulSoup
from PIL import Image, ImageOps
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output/pdf/Near-Fastener-Product-Catalog.pdf'
TMP = ROOT / 'tmp/pdfs'
OUT.parent.mkdir(parents=True, exist_ok=True)
TMP.mkdir(parents=True, exist_ok=True)
FONT = Path('/System/Library/Fonts/Supplemental')
pdfmetrics.registerFont(TTFont('Arial', str(FONT / 'Arial.ttf')))
pdfmetrics.registerFont(TTFont('Arial-Bold', str(FONT / 'Arial Bold.ttf')))
W, H = 595.276, 841.89
INK, MUTED, ORANGE, LIGHT, LINE = [HexColor(x) for x in ['#172633', '#526371', '#EA8C23', '#F2F5F7', '#DCE3E8']]
SITE = 'https://www.nearfastener.com'
data = json.loads((ROOT / 'content/catalog.json').read_text())
cats = {x['id']: x for x in data['categories']}
products = [p for p in data['products'] if p['status'] == 'published']
groups = {}
for p in products:
    cat = cats[p['primaryCategoryId']]
    while cat['parentId']:
        cat = cats[cat['parentId']]
    groups.setdefault(cat['id'], []).append(p)
c = canvas.Canvas(str(OUT), pagesize=(W, H), pageCompression=1)
c.setTitle('Near Fastener | Product Catalog')
c.setAuthor('Near Fastener')
c.setSubject('Industrial fasteners: 50 published products, manufacturing and RFQ guide')
page = 0


def clean(s):
    return str(s).replace('\u2013', '-').replace('\u2014', '-').replace('\u2011', '-').replace('\u00a0', ' ')


def text(s, x, y, size=10, color=INK, bold=False):
    c.setFillColor(color)
    c.setFont('Arial-Bold' if bold else 'Arial', size)
    c.drawString(x, y, clean(s))


def para(s, x, top, width, size=10, color=INK, bold=False, maxh=None):
    style = ParagraphStyle('p', fontName='Arial-Bold' if bold else 'Arial', fontSize=size,
                           leading=size * 1.42, textColor=color)
    p = Paragraph(escape(clean(s)), style)
    _, height = p.wrap(width, H)
    if maxh is not None:
        assert height <= maxh, (page, s, height, maxh)
    p.drawOn(c, x, top - height)
    return top - height


def box(x, y, w, h, fill=LIGHT):
    c.setFillColor(fill)
    c.rect(x, y, w, h, stroke=0, fill=1)


def photo(path, x, y, w, h, contain=False):
    path = ROOT / 'public' / path.lstrip('/')
    with Image.open(path) as src:
        im = src.convert('RGB')
        if contain:
            im.thumbnail((int(w * 2.5), int(h * 2.5)))
            iw, ih = im.size
            scale = min(w / iw, h / ih)
            buffer = BytesIO()
            im.save(buffer, format='JPEG', quality=88, optimize=True)
            buffer.seek(0)
            c.drawImage(ImageReader(buffer), x + (w-iw*scale)/2, y+(h-ih*scale)/2, iw*scale, ih*scale)
        else:
            im = ImageOps.fit(im, (int(w*2.3), int(h*2.3)))
            buffer = BytesIO()
            im.save(buffer, format='JPEG', quality=88, optimize=True)
            buffer.seek(0)
            c.drawImage(ImageReader(buffer), x, y, w, h)


def link(label, url, x, y, size=9, color=ORANGE):
    text(label, x, y, size, color, True)
    c.linkURL(url, (x, y-3, x+pdfmetrics.stringWidth(label, 'Arial-Bold', size), y+size+2), relative=0)


def start(section, title, subtitle=''):
    global page
    page += 1
    c.bookmarkPage('p' + str(page))
    c.addOutlineEntry(title, 'p'+str(page), 0)
    box(0, H-12, W, 12, INK)
    text('NEAR FASTENER', 36, H-44, 11, INK, True)
    text('PRODUCT CATALOG  /  2026', 374, H-43, 8, MUTED)
    text(section.upper(), 36, H-84, 9, ORANGE, True)
    para(title, 36, H-98, W-72, 27, bold=True, maxh=78)
    if subtitle:
        para(subtitle, 36, H-140, W-72, 9.5, MUTED, maxh=41)
    c.setStrokeColor(LINE)
    c.line(36, 41, W-36, 41)
    link('www.nearfastener.com', SITE, 36, 25, 8, MUTED)
    text(f'{page:02d}', W-50, 25, 9, INK, True)


def end():
    c.showPage()


def specs(p):
    soup = BeautifulSoup((ROOT / ('content/pages' + p['path'] + '.html')).read_text(), 'html.parser')
    rows = []
    for tr in soup.select('table tr'):
        td = tr.find_all('td')
        if len(td) == 2:
            rows.append(tuple(t.get_text(' ', strip=True) for t in td))
    if not rows:
        for div in soup.select('dl.product-specs > div'):
            rows.append((div.dt.get_text(' ', strip=True), div.dd.get_text(' ', strip=True)))
    return {k.lower(): v for k, v in rows}


def card(p, x, top, w):
    photo(p['image'], x, top-109, w, 109, contain=True)
    y = top-120
    y = para(p['title'], x, y, w, 11.2, bold=True, maxh=34)-4
    std = 'To drawing / agreed specification' if p['standard'] == 'Drawing / specification' else p['standard']
    y = para(std, x, y, w, 8.5, ORANGE, True, maxh=25)-7
    s = specs(p)
    if 'diameter' in s:
        lines = [('Diameter', s['diameter']), ('Grade', s.get('grade', 'To specification')),
                 ('Material', s.get('material', 'To specification')), ('Finish', s.get('finish', 'To specification'))]
        for k, v in lines:
            y = para(k + ': ' + v, x, y, w, 8.2, MUTED, maxh=25)-3
    else:
        y = para(p['description'], x, y, w, 8.7, MUTED, maxh=63)-5
        material = s.get('material')
        if material:
            material = material.replace('; selection subject to technical review', '')
            y = para('Material: '+material, x, y, w, 8.1, MUTED, maxh=36)-3
        y = para('Dimensions and finish: to drawing or agreed specification.', x, y, w, 8.1, MUTED, maxh=24)-3
    assert y >= top-251, (p['id'], y, top-251)
    link('View product / enquire', SITE+p['path'], x, top-265, 8)


# 01 - Cover
page = 1
c.bookmarkPage('p1')
c.addOutlineEntry('Product catalog', 'p1', 0)
box(0, 0, W, H, INK)
photo('/assets/products/custom-fasteners/custom-fastener-family-hero-v2.jpg', 0, 0, W, 390)
box(0, 390, W, 5, ORANGE)
text('NEAR FASTENER', 38, 775, 23, white, True)
text('INDUSTRIAL FASTENING SOLUTIONS', 39, 747, 9, ORANGE, True)
text('PRODUCT', 35, 650, 53, white, True)
text('CATALOG', 35, 589, 53, white, True)
para('Bolts. Screws. Nuts. Studs. Washers.\n', 39, 551, W-78, 13, white)
para('Standard fasteners and drawing-based manufacturing for industrial applications worldwide.', 39, 511, 450, 12, HexColor('#C7D2DB'))
text('EST. 1991   /   NANJING, CHINA', 39, 429, 10, white, True)
box(35, 26, W-70, 48, INK)
link('www.nearfastener.com', SITE, 49, 45, 11, white)
text('2026 EDITION', W-152, 46, 9, ORANGE, True)
end()

# 02 - Company + contents
start('Company & directory', 'Built around bolts since 1991', 'Industrial fasteners for construction, machinery and general engineering.')
photo('/assets/company/factory-1.jpg', 36, 438, 523, 213)
para('Near Fastener was established in 1991 with bolt manufacturing at the heart of the business. Based in Shiqiu Industrial Zone, Nanjing, China, the company supplies industrial fasteners and exports to over 50 countries.', 36, 418, 523, 11)
for x, big, small in [(36,'1991','Established'),(214,'50+','Export countries'),(392,'50','Catalog products')]:
    box(x, 296, 167, 65)
    text(big,x+13,330,23,INK,True)
    text(small,x+13,310,9,MUTED)
text('IN THIS CATALOG',36,270,10,ORANGE,True)
toc=[('Bolts','03-07'),('Screws','08-13'),('Nuts','14'),('Studs & threaded rods','15'),('Washers','16'),('Custom manufacturing','17'),('Manufacturing capabilities','18'),('Quality & documentation','19'),('Ordering & contact','20')]
for i,(label,num) in enumerate(toc):
    col,row=divmod(i,5); x=36+col*275; y=245-row*29
    text(label,x,y,10)
    text(num,x+216,y,10,ORANGE,True)
    c.linkRect('', 'p'+str(int(num.split('-')[0])), (x,y-4,x+249,y+12), relative=0, thickness=0)
end()

# 03-16 - All 50 products, in website category order
for group in ['bolts','screws','nuts','studs-and-rods','washers']:
    items=groups[group]
    chunks=[items[i:i+4] for i in range(0,len(items),4)]
    for i,chunk in enumerate(chunks):
        title=cats[group]['title']
        start('Product range', title, f'{cats[group]["description"]}  |  {i+1:02d} / {len(chunks):02d}')
        for j,p in enumerate(chunk):
            card(p,36+(j%2)*270,651-(j//2)*300,253)
        if len(chunk) == 2:
            box(36,125,523,180)
            text('SPECIFY THE COMPLETE ASSEMBLY',52,280,12,INK,True)
            guidance = ('For studs and threaded rods, include thread form, diameter, overall length, material grade, finish and quantity. Confirm matching nuts and washers, inspection requirements and packing instructions in the inquiry.' if group == 'studs-and-rods' else 'For screws, include head style, drive type, thread form, diameter, length, material and finish. Share your drawing, application, batch quantity and any assembly or inspection requirements with the inquiry.')
            para(guidance,52,257,483,11)
            link('Request a quotation',SITE+'/rfq',52,153,10)
        para('Images are appearance references, including AI-generated visualizations; not dimensional drawings.\nListed ranges are from the website. Final specifications and supply terms are confirmed at quotation.',36,70,523,7.2,MUTED,maxh=22)
        end()

# 17 - Custom
start('OEM & bulk supply', 'Made to your drawing', 'Custom screws, bolts and assemblies for factory purchasing and repeat production.')
photo('/assets/capabilities/cnc-lathe-precision-machining-f468418a.jpg',36,440,333,210)
photo(next(p['image'] for p in products if p['id']=='sems-screw'),381,440,178,210,contain=True)
text('DRAWING-BASED PRODUCTION',36,414,12,INK,True)
para('Specify the head shape, drive, thread, material, property class and finish. Manufacturing feasibility, samples, order quantity, inspection and delivery are agreed after technical review.',36,395,523,11)
blocks=[('01  Drawing review','Provide the drawing revision, dimensions, tolerances and application.'),('02  Specification & sample approval','Confirm material, finish, acceptance criteria and any sample requirements.'),('03  Batch production & inspection','Agree batch quantity, annual demand and inspection documentation.'),('04  Packing & delivery','Define carton or pallet packing, marking, delivery destination and schedule.')]
for i,(title,body) in enumerate(blocks):
    y=309-i*57
    text(title,36,y,11,ORANGE,True)
    para(body,36,y-10,523,9.5,MUTED)
para('Custom SEMS assemblies: confirm washer type, dimensions, material and assembly details in your drawing. Product images are appearance references, including generated visualizations.',36,75,523,8,MUTED)
end()

# 18 - Capabilities
start('Manufacturing', 'From forming to finished parts', 'Process selection depends on product geometry, material and the agreed specification.')
photo('/assets/capabilities/factory-workshop-cnc-machines-wide-4aa7a071.jpg',36,472,523,178)
cap=[('Cold forging','Standard fasteners up to M36; maximum length 300 mm.'),('Hot forging','Large diameter fasteners M36-M64 and custom shapes; length up to 2000 mm.'),('CNC machining','Turning and milling for precision special fasteners and non-standard parts.'),('Thread rolling','M3-M64 range; metric, UNC, UNF and BSW thread forms.'),('Heat treatment','Quenching and tempering for property classes 8.8, 10.9 and 12.9.'),('Surface treatment','Zinc plating, hot dip galvanizing, black oxide, zinc flake, phosphate and PTFE.'),('Export packaging','Cartons and pallets, woven bags, wooden cases or customer-specified packing.')]
for i,(title,body) in enumerate(cap):
    y=444-i*50
    text(title,36,y,11,INK,True)
    para(body,174,y+2,385,9.5,MUTED,maxh=29)
    c.setStrokeColor(LINE);c.line(36,y-31,559,y-31)
para('Capabilities shown reflect the website overview. Confirm applicability to the requested part during technical review.',36,75,523,8,MUTED)
end()

# 19 - Quality
start('Quality control', 'Inspection through every stage', 'Incoming material > in-process inspection > final inspection > documentation > shipment approval')
photo('/assets/quality/quality-lab-tensile-testing-machine-5a10e1fc.jpg',36,453,253,197)
photo('/assets/quality/quality-testing-lab-spectrometer-08515b2d.jpg',306,453,253,197)
text('TESTING & INSPECTION',36,425,12,ORANGE,True)
checks=[('Material verification','Chemical composition analysis and incoming raw material inspection.'),('Mechanical performance','Hardness, tensile, proof load and torque-tension testing as applicable.'),('Dimensions & threads','Dimensional checks using gauges, calipers and CMM inspection.'),('Coating performance','Coating thickness measurement and neutral salt spray testing.')]
for i,(title,body) in enumerate(checks):
    y=397-i*51
    text(title,36,y,10.5,INK,True)
    para(body,205,y+2,354,9.5,MUTED,maxh=29)
box(36,91,523,89)
text('DOCUMENTATION FOR YOUR ORDER',51,157,11,INK,True)
para('Website-listed documentation includes ISO 9001:2015, EN 10204 3.1 material certificates, dimensional and mechanical inspection reports, and third-party inspection options (SGS / BV / TUV). Request the current certificates and agree required reports with your inquiry.',51,141,493,9.5,MUTED,maxh=55)
end()

# 20 - RFQ and contacts
start('Ordering & contact', 'Send us your requirements', 'A clear specification helps us prepare an accurate quotation.')
rfq=[('Product & standard','Product name, applicable standard and edition, or drawing with revision.'),('Dimensions & threads','Diameter, length, thread form and pitch, tolerances and assembly details.'),('Material & finish','Material grade, property class, heat treatment and surface coating.'),('Quantity & quality','Batch quantity, annual demand, samples, inspection and certificates.'),('Packing & delivery','Packing, labeling, destination and requested delivery date.')]
for i,(title,body) in enumerate(rfq):
    y=638-i*55
    text(f'{i+1:02d}',36,y,15,ORANGE,True)
    text(title,72,y+2,11,INK,True)
    para(body,72,y-8,487,9.5,MUTED,maxh=28)
box(36,125,523,213,INK)
text('NEAR FASTENER',53,309,19,white,True)
link('info@nearfastener.com','mailto:info@nearfastener.com',53,277,13,white)
link('+86 138 1309 6295','https://wa.me/8613813096295',53,251,13,white)
text('Phone / WhatsApp',335,253,9,HexColor('#C7D2DB'))
para('Shiqiu Industrial Zone, Lishui District, Nanjing City, Jiangsu Province, China',53,231,480,10,white)
text('Mon-Sat, 08:00-18:00 (UTC+8)',53,183,10,white)
link('Submit an RFQ online',SITE+'/rfq',53,151,11,ORANGE)
link('Website product directory',SITE+'/products',294,151,11,ORANGE)
para('Source: Near Fastener website content and product assets, compiled 27 November 2026. Product names and standards follow website listings; referenced standards are not a declaration of interchangeability. Dimensions, materials, finish, MOQ and delivery remain subject to order confirmation.',36,102,523,7.7,MUTED,maxh=44)
end()
assert page == 20, page
c.save()

# Text and rendering checks; overview sheets for visual review.
import fitz
doc=fitz.open(OUT)
assert len(doc)==20
alltext='\n'.join(p.get_text() for p in doc)
for product in products:
    assert clean(product['title']) in alltext, product['title']
assert '\ufffd' not in alltext
thumbs=[]
for i,p in enumerate(doc):
    pix=p.get_pixmap(matrix=fitz.Matrix(1.25,1.25),alpha=False)
    pix.save(TMP/f'page-{i+1:02d}.png')
    thumb=Image.open(TMP/f'page-{i+1:02d}.png').convert('RGB')
    thumb.thumbnail((298,421))
    thumbs.append(thumb)
for startidx in range(0,len(thumbs),6):
    sheet=Image.new('RGB',(298*3,445*2),'#DCE3E8')
    for j,im in enumerate(thumbs[startidx:startidx+6]):
        sheet.paste(im,((j%3)*298,(j//3)*445))
    sheet.save(TMP/f'overview-{startidx//6+1}.jpg')
print(f'Created {OUT}: {len(doc)} pages, {len(products)} products, {OUT.stat().st_size/1048576:.2f} MB')
