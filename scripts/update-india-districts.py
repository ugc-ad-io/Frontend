"""Refresh the bundled district directory from the Government of India (stdlib only)."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import html
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

SOURCE = 'https://igod.gov.in/sg/district/states'
ROOT = Path(__file__).resolve().parents[1]
# IGOD's Haryana total includes Jhajjar, but its results currently omit the row.
# Confirmed with the district administration's own site.
SUPPLEMENTS = {'Haryana': {'Jhajjar': 'https://jhajjar.nic.in/'}}


def fetch(url):
    with urlopen(Request(url, headers={'User-Agent': 'UGCad district directory update'}), timeout=45) as response:
        return response.read().decode('utf-8')


def names(page):
    values = re.findall(r'<div class="search-title">(.*?)</div>', page, re.S)
    values = [html.unescape(re.sub('<[^>]+>', '', value)).strip() for value in values]
    return [value.title() if value.isupper() else value for value in values]


def state_districts(entry):
    code, label = entry
    label = html.unescape(label).replace('Andaman And Nicobar', 'Andaman and Nicobar').replace('Jammu And Kashmir', 'Jammu and Kashmir')
    base = f'https://igod.gov.in/sg/{code}/E042'
    page = fetch(base + '/organizations')
    match = re.search(r"var count = '(\d+)'", page)
    if not match:
        raise ValueError(f'No district count for {label}')
    expected = int(match.group(1))
    districts = names(page)
    # The directory returns five additional rows per request, even for a larger limit.
    for offset in range(len(districts), expected, 5):
        districts.extend(names(fetch(f'{base}/organizations_more/{offset}/5')))
    unique = sorted(set(districts) | set(SUPPLEMENTS.get(label, {})), key=str.casefold)
    if len(unique) != expected or not unique:
        raise ValueError(f'{label}: expected {expected} districts, received {len(unique)}')
    return label, unique


if __name__ == '__main__':
    states = re.findall(r'<a href="https://igod.gov.in/sg/([A-Z]+)/E042/organizations">([^<]+)</a>', fetch(SOURCE))
    if len(states) != 36:
        raise ValueError(f'Expected 36 states and union territories, received {len(states)}')
    with ThreadPoolExecutor(max_workers=4) as pool:
        districts = dict(pool.map(state_districts, states))
    result = {'source': SOURCE, 'supplementalSources': SUPPLEMENTS,
              'retrievedOn': str(date.today()), 'districtsByState': districts}
    target = ROOT / 'src/constants/indiaDistricts.json'
    target.write_bytes((json.dumps(result, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
    print(f'Saved {sum(map(len, districts.values()))} districts across {len(districts)} states/UTs')
