import zipfile
import xml.etree.ElementTree as ET

z = zipfile.ZipFile(r'c:\Users\asus\Desktop\ziraat\Hesap_Hareketleri_09032026.xlsx')
print("Files in xlsx:", z.namelist())

tree = ET.parse(z.open('xl/worksheets/sheet1.xml'))
ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
rows = tree.findall('.//s:row', ns)

print(f'Total rows: {len(rows)}')
print('='*80)

for idx, row in enumerate(rows[:15]):
    cells = []
    for c in row.findall('s:c', ns):
        ref = c.get('r', '')
        t = c.get('t', '')
        s_attr = c.get('s', '')
        inline = c.find('s:is', ns)
        if inline is not None:
            texts = inline.findall('.//s:t', ns)
            val = ''.join([tx.text or '' for tx in texts])
        else:
            v = c.find('s:v', ns)
            val = v.text if v is not None else ''
        cells.append(f'[{ref} t={t} s={s_attr}] {repr(val)}')
    print(f'Row {idx}:')
    for cell in cells:
        print(f'  {cell}')
    print()

print('='*80)
print('Checking rows with amounts >= 1000...')
count = 0
for idx, row in enumerate(rows):
    cells_data = []
    for c in row.findall('s:c', ns):
        ref = c.get('r', '')
        t = c.get('t', '')
        inline = c.find('s:is', ns)
        if inline is not None:
            texts = inline.findall('.//s:t', ns)
            val = ''.join([tx.text or '' for tx in texts])
        else:
            v = c.find('s:v', ns)
            val = v.text if v is not None else ''
        cells_data.append((ref, t, val))
    
    for ref, t, val in cells_data:
        if ref.startswith('D') and val:
            try:
                num = float(val)
                if abs(num) >= 1000:
                    print(f'Row {idx}: {cells_data}')
                    count += 1
                    break
            except:
                pass
    if count >= 10:
        break
