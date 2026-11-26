"""Read-only audit of the supplied scaffold against the recorded map.
Usage: python3 scripts/verify-scaffold-map.py --source <reference-root>
Checks provenance and inventory, not semantic equivalence of adapted policies.
"""
import argparse
import hashlib
from pathlib import Path
import xml.etree.ElementTree as ET

parser = argparse.ArgumentParser()
parser.add_argument('--source', type=Path, required=True)
args = parser.parse_args()
repo = Path(__file__).resolve().parents[1]
root = ET.parse(repo / 'docs/research/scaffold-rule-map.xml').getroot()
errors, seen, count = [], set(), 0
for source in root.findall('source'):
    file = source.attrib['file']
    raw = (args.source / file).read_bytes()
    if hashlib.sha256(raw).hexdigest() != source.attrib['sha256']:
        errors.append(f'{file}: source changed; semantic review required')
    lines, covered = raw.decode().splitlines(), set()
    for item in source.findall('item'):
        identity, line = item.attrib['id'], int(item.attrib['line'])
        if identity in seen or line < 1 or line > len(lines):
            errors.append(f'{identity}: duplicate or invalid location')
        seen.add(identity)
        covered.add(line)
        count += 1
        excerpt = item.findtext('excerpt') or ''
        if excerpt not in lines[line - 1].strip():
            errors.append(f'{identity}: excerpt no longer matches')
        for target in item.findall('target'):
            if not (repo / target.attrib['file']).is_file():
                errors.append(f'{identity}: missing target')
    if source.get('coverage') == 'all-nonempty-lines':
        missing = {i for i, value in enumerate(lines, 1) if value.strip()} - covered
        if missing:
            errors.append(f'{file}: unmapped lines {sorted(missing)}')
expected = {'README.md', 'AGENTS.md', 'CLAUDE.md', '.claude/agents/developer.md',
            'cmd/starter/desc/api-contract.md', 'cmd/starter/web/README.md',
            'cmd/starter/web/CLAUDE.md', 'docs/README.md', 'docs/新项目指南.md',
            'docs/开发与实测流程.md', 'docs/架构.md', 'docs/系统设计.md', 'docs/playbook.md'}
if expected != {s.attrib['file'] for s in root.findall('source')}:
    errors.append('source inventory differs from reviewed documents')
for error in errors:
    print(error)
if errors:
    raise SystemExit(1)
print(f'Verified {len(expected)} source documents / {count} mapped entries; semantics require review.')
