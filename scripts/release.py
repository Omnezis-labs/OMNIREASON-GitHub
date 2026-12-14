"""Build source and standalone plugin archives from an explicit file list."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import argparse
import json
import re

root = Path(__file__).resolve().parents[1]
runtime = """LICENSE demo.js package.json cordis.patch.yml core.js kernel.js projection.js synthesis.js factor.js studio.js reason.js reports.js index.js diagnosis.js evidence.js checkpoint.js residual.js impact.js icon.svg
locale/en.json locale/ru.json""".split()
branding = ['assets/omnireason-banner.svg', 'assets/benchmark-synthesis.svg']
source = runtime + branding + """README.ru.md scripts/demo.mjs scripts/demo.template.html test/demo.test.js demo.html docs/preview.png docs/GUIDE.md docs/RESULTS.md .gitattributes SECURITY.md CONTRIBUTING.md CHANGELOG.md bench/hard_cases.py bench/hard_eval.py bench/kernel_eval.py bench/project_eval.py bench/transfer.py bench/words.py test/synthesis.test.js docs/hard.json docs/kernel.json docs/project.json docs/factor.json docs/hard-manifest.json docs/factor-manifest.json docs/SYNTHESIS.md bench/recheck.py docs/candidates.json test/reason.test.js bench/coding_cases.py bench/repair_cases.py bench/coding_eval.py bench/coding_context.js bench/selection.js docs/coding.json docs/repairs.json docs/selection.json docs/CODING.md test/impact.test.js bench/coverage.js docs/impact.json bench/flash_cases.py bench/flash_report.py docs/flash.json docs/FLASH.md docs/confirm.json bench/mutations.js .gitignore .github/workflows/test.yml README.md FINAL_RESEARCH_REPORT.md
bench/replay.js bench/score.js bench/local.py bench/context.js docs/local.json docs/holdout.json docs/EXPERIMENT.md docs/ARCHITECTURE.md docs/BENCHMARK.md docs/LITERATURE.md
docs/replay.json scripts/smoke.ps1 scripts/release.py test/core.test.js test/sprint00.mjs
test/probe/index.js test/probe/package.json test/probe/cordis.patch.yml""".split()

def collect(names):
    files = {}
    for name in names:
        path = root / name
        if name in files or path.is_symlink() or not path.resolve().is_relative_to(root):
            raise ValueError(f'Unexpected path {name}')
        data = path.read_bytes()
        if path.suffix != '.png':
            data = data.decode('utf-8-sig').replace('\r\n', '\n').encode()
        files[name] = data
    return files


def validate(files):
    for name, data in files.items():
        if name.endswith('.json'):
            json.loads(data)
        if name.endswith('.md'):
            for target in re.findall(r'\]\(([^)\s]+)\)', data.decode()):
                if target.startswith(('https://', 'http://', '#')):
                    continue
                dest = (root / Path(name).parent / target.split('#')[0]).resolve().relative_to(root)
                if dest.as_posix() not in files:
                    raise ValueError(f'Broken link: {name} -> {target}')
        if name.endswith('.js'):
            for ref in re.findall(r"""^import .*? from ['"](\.[^'"]+)['"]""", data.decode(), re.M):
                dest = (root / Path(name).parent / ref).resolve().relative_to(root)
                if dest.as_posix() not in files:
                    raise ValueError(f'Missing module: {ref}')
    if not {'LICENSE','README.md','README.ru.md','package.json','index.js'} <= set(files):
        raise ValueError('Missing required package files')


def build(out):
    files = collect(source)
    plugin = {name: files[name] for name in runtime + branding}
    plugin_readme = files['README.md'].decode().split('## Try it locally')[0].strip()
    plugin_readme = '\n'.join('  [Quick start](#install-on-windows) · [Русский](README.ru.md)' if line.startswith('  [Quick start]') else line for line in plugin_readme.splitlines())
    plugin['README.md'] = (plugin_readme + '\n').encode()
    ru = files['README.ru.md'].decode().split('## Разработка\n')[0]
    ru = ru.replace('[интерактивный пример](demo.html)', 'интерактивный пример demo.html')
    plugin['README.ru.md'] = ru.rstrip().encode() + b'\n'
    validate(files)
    validate(plugin)
    out.mkdir(parents=True, exist_ok=True)
    sums = []
    for label, content in [('RELEASE', files), ('PLUGIN', plugin)]:
        path = out / ('OMNIREASON_' + label + '.zip')
        temp = path.with_suffix('.zip.tmp')
        with ZipFile(temp, 'w') as archive:
            for name in sorted(content):
                entry = ZipInfo('OMNIREASON/' + name, (2026, 12, 14, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content[name], compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(temp) as archive:
            if archive.testzip() is not None or len(archive.namelist()) != len(content):
                raise ValueError('Archive integrity check failed')
            for name, data in content.items():
                if archive.read('OMNIREASON/' + name) != data:
                    raise ValueError(f'Mismatched bytes for {name}')
        temp.replace(path)
        sums.append(sha256(path.read_bytes()).hexdigest() + '  ' + path.name)
    (out / 'SHA256SUMS.txt').write_bytes(('\n'.join(sums)+'\n').encode())
    print(*sums, sep='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=root.parent)
    build(parser.parse_args().out)
, '  [Quick start](#install-on-windows) · [Русский](README.ru.md)', plugin_readme, flags=re.M)
    plugin['README.md'] = (plugin_readme + '\n').encode()
    ru = files['README.ru.md'].decode().split('## Разработка\n')[0]
    ru = ru.replace('[интерактивный пример](demo.html)', 'интерактивный пример demo.html')
    plugin['README.ru.md'] = ru.rstrip().encode() + b'\n'
    validate(files)
    validate(plugin)
    out.mkdir(parents=True, exist_ok=True)
    sums = []
    for label, content in [('RELEASE', files), ('PLUGIN', plugin)]:
        path = out / ('OMNIREASON_' + label + '.zip')
        temp = path.with_suffix('.zip.tmp')
        with ZipFile(temp, 'w') as archive:
            for name in sorted(content):
                entry = ZipInfo('OMNIREASON/' + name, (2026, 12, 14, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, content[name], compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(temp) as archive:
            if archive.testzip() is not None or len(archive.namelist()) != len(content):
                raise ValueError('Archive integrity check failed')
            for name, data in content.items():
                if archive.read('OMNIREASON/' + name) != data:
                    raise ValueError(f'Mismatched bytes for {name}')
        temp.replace(path)
        sums.append(sha256(path.read_bytes()).hexdigest() + '  ' + path.name)
    (out / 'SHA256SUMS.txt').write_bytes(('\n'.join(sums)+'\n').encode())
    print(*sums, sep='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=root.parent)
    build(parser.parse_args().out)
