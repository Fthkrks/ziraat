"""
Ziraat Bank hesap hareketleri Excel -> JSON converter
Parses the xlsx file's raw XML to avoid openpyxl style compatibility issues.
Outputs data.js with all transactions as a JavaScript variable.
"""
import zipfile
import xml.etree.ElementTree as ET
import json
import re
from datetime import datetime

XLSX_FILE = 'Hesap_Hareketleri_09032026.xlsx'
OUTPUT_FILE = 'data.js'

# Turkish character fix mapping (from broken XML encoding)
CHAR_FIXES = {
    '²': 'ı',
    '¦': 'İ',  # or 'Ş' depending on context
    'Ì': 'Ş',
    '■': 'ş',
    '¯': 'ğ',
    '÷': 'ö',
    '³': 'ü',
    'Ã': 'Ç',
    '▄': 'Ü',
    '­': 'ğ',
    'Ä': 'ç',  
}

def fix_turkish(text):
    """Fix broken Turkish characters."""
    if not text:
        return text
    # Specific word-level fixes
    replacements = {
        'ALIÌVER¦Ì': 'ALIŞVERİŞ',
        'YURT¦Ã¦': 'YURTİÇİ',
        'YURTDIÌI': 'YURTDIŞI',
        '¦ÌYER¦': 'İŞYERİ',
        '¦■LEM': 'İŞLEM',
        'i■lemi': 'işlemi',
        'i■lem': 'işlem',
        'Ì': 'Ş',
        '▄': 'Ü',
        '²': 'ı',
        '¦': 'İ',
        '■': 'ş',
        '÷': 'ö',
        '³': 'ü',
        'Ã': 'Ç',
        '­': 'ğ',
        'Ä': 'ç',
    }
    for old, new in replacements.items():
        text = text.replace(old, new)
    return text

def parse_xlsx(filepath):
    """Parse xlsx file directly from XML to extract transaction data."""
    z = zipfile.ZipFile(filepath)
    
    # Find the sheet file
    files = z.namelist()
    sheet_file = None
    for f in files:
        if 'worksheets/sheet' in f:
            sheet_file = f
            break
    
    if not sheet_file:
        raise FileNotFoundError("No worksheet found in xlsx file")
    
    tree = ET.parse(z.open(sheet_file))
    ns = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    rows = tree.findall('.//s:row', ns)
    
    transactions = []
    
    for row in rows:
        cells = []
        for c in row.findall('s:c', ns):
            inline = c.find('s:is', ns)
            if inline is not None:
                texts = inline.findall('.//s:t', ns)
                val = ''.join([tx.text or '' for tx in texts])
            else:
                v = c.find('s:v', ns)
                val = v.text if v is not None else ''
            cells.append(val)
        
        # We need exactly 5 columns: Date, FişNo, Açıklama, Tutar, Bakiye
        if len(cells) < 5:
            continue
        
        date_str = cells[0].strip()
        fis_no = cells[1].strip()
        aciklama = cells[2].strip()
        tutar_str = cells[3].strip()
        bakiye_str = cells[4].strip()
        
        # Validate date format (DD.MM.YYYY)
        if not re.match(r'^\d{2}\.\d{2}\.\d{4}$', date_str):
            continue
        
        # Parse amount
        try:
            tutar = round(float(tutar_str), 2)
        except (ValueError, TypeError):
            continue
        
        # Parse balance
        try:
            bakiye = round(float(bakiye_str), 2)
        except (ValueError, TypeError):
            bakiye = 0
        
        # Fix Turkish characters
        aciklama = fix_turkish(aciklama)
        
        # Categorize transaction
        category = categorize(aciklama, tutar)
        
        transactions.append({
            'date': date_str,
            'fisNo': fis_no,
            'description': aciklama,
            'amount': tutar,
            'balance': bakiye,
            'category': category
        })
    
    return transactions

def categorize(desc, amount):
    """Categorize a transaction based on its description."""
    desc_upper = desc.upper()
    
    # Investment account transfers
    if 'YATIRIM' in desc_upper or 'PORTFÖY' in desc_upper or 'HALKA ARZ' in desc_upper:
        return 'yatirim'
    
    # Dollar / Foreign currency
    if 'DÖVİZ' in desc_upper or 'USD' in desc_upper or 'DOLAR' in desc_upper or 'EUR' in desc_upper:
        return 'doviz'
    
    # ATM withdrawals
    if 'ATM' in desc_upper and ('PARA ÇEKME' in desc_upper or 'ÇEK' in desc_upper or 'PARA ÃEKME' in desc_upper):
        return 'atm'
    
    # EFT / FAST / Havale transfers
    if 'EFT' in desc_upper or 'FAST' in desc_upper or 'HAVALE' in desc_upper or 'VİRMAN' in desc_upper or 'VIRMAN' in desc_upper:
        return 'transfer'
    
    # POS purchases
    if 'POS' in desc_upper or 'ALIŞVERİŞ' in desc_upper or 'ALIÌVERÌŞ' in desc_upper:
        return 'pos'
    
    # Salary / Income
    if 'MAAŞ' in desc_upper or 'MAAS' in desc_upper or 'ÜCRET' in desc_upper:
        return 'maas'
    
    # Bills / Fees
    if 'FATURA' in desc_upper or 'AİDAT' in desc_upper or 'BSMV' in desc_upper or 'KOMİSYON' in desc_upper or 'KOMISYON' in desc_upper:
        return 'fatura'
    
    # SMS / Message fees
    if 'MESAJ' in desc_upper:
        return 'fatura'
    
    # Incoming money
    if amount > 0:
        return 'gelir'
    
    return 'diger'

def main():
    print(f"Parsing {XLSX_FILE}...")
    transactions = parse_xlsx(XLSX_FILE)
    
    # Sort by date (newest first)
    transactions.sort(key=lambda t: datetime.strptime(t['date'], '%d.%m.%Y'), reverse=True)
    
    print(f"Found {len(transactions)} transactions")
    
    # Calculate summary stats
    total_income = sum(t['amount'] for t in transactions if t['amount'] > 0)
    total_expense = sum(t['amount'] for t in transactions if t['amount'] < 0)
    
    print(f"Total Income: {total_income:,.2f} TL")
    print(f"Total Expense: {total_expense:,.2f} TL")
    
    # Monthly breakdown
    monthly = {}
    for t in transactions:
        dt = datetime.strptime(t['date'], '%d.%m.%Y')
        key = dt.strftime('%Y-%m')
        if key not in monthly:
            monthly[key] = {'income': 0, 'expense': 0, 'count': 0}
        if t['amount'] > 0:
            monthly[key]['income'] += t['amount']
        else:
            monthly[key]['expense'] += t['amount']
        monthly[key]['count'] += 1
    
    print(f"\nMonthly breakdown ({len(monthly)} months):")
    for month in sorted(monthly.keys()):
        m = monthly[month]
        print(f"  {month}: Income={m['income']:,.2f}  Expense={m['expense']:,.2f}  ({m['count']} txns)")
    
    # Category breakdown
    categories = {}
    for t in transactions:
        cat = t['category']
        if cat not in categories:
            categories[cat] = {'income': 0, 'expense': 0, 'count': 0}
        if t['amount'] > 0:
            categories[cat]['income'] += t['amount']
        else:
            categories[cat]['expense'] += t['amount']
        categories[cat]['count'] += 1
    
    print(f"\nCategory breakdown:")
    for cat, data in sorted(categories.items()):
        print(f"  {cat}: Income={data['income']:,.2f}  Expense={data['expense']:,.2f}  ({data['count']} txns)")
    
    # Write JavaScript data file
    js_content = f"// Auto-generated from {XLSX_FILE}\n"
    js_content += f"// Generated on {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\n"
    js_content += f"var TRANSACTIONS = {json.dumps(transactions, ensure_ascii=False, indent=2)};\n"
    
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        f.write(js_content)
    
    print(f"\nData written to {OUTPUT_FILE}")

if __name__ == '__main__':
    main()
