# Writes art/DS_Store: how Finder lays out the opened disk (picture, icon size and places). Needs: pip install ds_store mac_alias
import datetime, os, sys
from ds_store import DSStore
from mac_alias import Alias, VolumeInfo, TargetInfo, ALIAS_KIND_FILE, ALIAS_HFS_VOLUME_SIGNATURE, ALIAS_EJECTABLE_DISK
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art', 'DS_Store'); when = datetime.datetime(2026, 1, 1, tzinfo=datetime.timezone.utc); W, H = 640, 400
vol = VolumeInfo('Skybound', when, ALIAS_HFS_VOLUME_SIGNATURE, ALIAS_EJECTABLE_DISK, 0, b'\0\0'); vol.posix_path = '/Volumes/Skybound'
t = TargetInfo(ALIAS_KIND_FILE, 'disk.tiff', 0, 0, when, b'\0\0\0\0', b'\0\0\0\0'); t.folder_name = '.background'; t.carbon_path = 'Skybound:.background:disk.tiff'; t.posix_path = '/.background/disk.tiff'
if os.path.exists(out): os.remove(out)
with DSStore.open(out, 'w+') as d:
    d['.']['vSrn'] = ('long', 1); d['.']['icvl'] = ('type', b'icnv')
    d['.']['bwsp'] = {'ShowStatusBar': False, 'WindowBounds': '{{240, 160}, {%d, %d}}' % (W, H + 28), 'ContainerShowSidebar': False, 'PreviewPaneVisibility': False, 'SidebarWidth': 0, 'ShowTabView': False, 'ShowToolbar': False, 'ShowPathbar': False, 'ShowSidebar': False}
    d['.']['icvp'] = {'viewOptionsVersion': 1, 'backgroundType': 2, 'backgroundImageAlias': Alias(volume=vol, target=t).to_bytes(), 'backgroundColorRed': 1.0, 'backgroundColorGreen': 1.0, 'backgroundColorBlue': 1.0, 'gridOffsetX': 0.0, 'gridOffsetY': 0.0, 'gridSpacing': 100.0, 'arrangeBy': 'none', 'showIconPreview': False, 'showItemInfo': False, 'labelOnBottom': True, 'textSize': 13.0, 'iconSize': 128.0, 'scrollPositionX': 0.0, 'scrollPositionY': 0.0}
    d['Skybound.app']['Iloc'] = (170, 190); d['Applications']['Iloc'] = (470, 190); d['.background']['Iloc'] = (170, 900); d['.DS_Store']['Iloc'] = (320, 900); d['.VolumeIcon.icns']['Iloc'] = (470, 900)
print(out, os.path.getsize(out))
