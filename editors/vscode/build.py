"""Packs this folder into saralscript-<version>.vsix: python3 build.py"""
import json, pathlib, zipfile

root = pathlib.Path(__file__).parent
info = json.loads((root / 'package.json').read_text())
version = info['version']

manifest = f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="{info['name']}" Version="{version}" Publisher="{info['publisher']}"/>
    <DisplayName>{info['displayName']}</DisplayName>
    <Description xml:space="preserve">{info['description']}</Description>
    <Categories>Programming Languages</Categories>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="{info['engines']['vscode']}"/>
    </Properties>
    <License>extension/LICENSE.txt</License>
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code"/>
  </Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true"/>
  </Assets>
</PackageManifest>
'''
types = '''<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension=".json" ContentType="application/json"/>
  <Default Extension=".md" ContentType="text/markdown"/>
  <Default Extension=".txt" ContentType="text/plain"/>
  <Default Extension=".vsixmanifest" ContentType="text/xml"/>
</Types>
'''

target = root / f"{info['name']}-{version}.vsix"
with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as vsix:
    vsix.writestr('extension.vsixmanifest', manifest)
    vsix.writestr('[Content_Types].xml', types)
    for name in ['package.json', 'language-configuration.json', 'syntaxes/saralscript.tmLanguage.json', 'README.md']:
        vsix.write(root / name, f'extension/{name}')
    vsix.write(root / '../../LICENSE', 'extension/LICENSE.txt')
print(target.name)
