#!/usr/bin/env python3
"""Captures each screen of the 005 inventory (FR-038).

Usage: tools/audit/capture.py OUT_DIR [--only STATE,STATE] [--lang en] [--theme light] [--size 800x600]

The script builds the app and the fixture seeder. Then it runs the app in Xephyr :99 on a
private session bus, with a scratch XDG_DATA_HOME, and saves one PNG for each case.
It needs: Xephyr, xinput, wails, nvm, python3-gi (Atspi), Pillow, libX11, and libXtst.
"""
import argparse
import ctypes as C
import json
import os
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DISPLAY = ':99'
SCREEN = (1280, 800)
SIZES = ['800x600', '1280x800']
WAILS = os.path.expanduser('~/.local/bin/wails')
# The text of the interface, to find controls by their name.
I18N = {lang: json.load(open(f'{ROOT}/frontend/src/lib/i18n/{lang}.json', encoding='utf-8'))
        for lang in ('en', 'ar')}


def build(work):
    """Builds the audit binary and the seeder. No file of the app changes."""
    # The only difference from the release build: a variable can hide the system dictionaries.
    spell = f'{ROOT}/internal/platform/spell/spell.go'
    source = open(spell, encoding='utf-8').read()
    changed = source.replace(
        '[]string{"/usr/share/hunspell", ', '[]string{auditHunspell(getenv), ').replace(
        'func searchDirs(',
        'func auditHunspell(getenv func(string) string) string {\n'
        '\tif dir := getenv("ESSAY_AUDIT_HUNSPELL"); dir != "" {\n\t\treturn dir\n\t}\n'
        '\treturn "/usr/share/hunspell"\n}\n\nfunc searchDirs(')
    if changed.count('auditHunspell') != 2:
        sys.exit('capture: spell.go changed. Update the overlay in build().')
    open(f'{work}/spell.go', 'w', encoding='utf-8').write(changed)
    json.dump({'Replace': {spell: f'{work}/spell.go'}}, open(f'{work}/overlay.json', 'w'))
    env = dict(os.environ, GOTOOLCHAIN='local')
    subprocess.run(
        ['bash', '-c', 'source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && '
         f'{WAILS} build -tags webkit2_41 -o essayapp-audit'],
        cwd=ROOT, env=dict(env, GOFLAGS=f'-overlay={work}/overlay.json'), check=True,
        stdout=subprocess.DEVNULL)
    shutil.move(f'{ROOT}/build/bin/essayapp-audit', f'{work}/essayapp')
    subprocess.run(['go', 'build', '-tags', 'webkit2_41', '-o', f'{work}/seed', './tools/audit/seed'],
                   cwd=ROOT, env=env, check=True)


class Screen:
    """Input and window control through libX11 and XTest."""

    def __init__(self):
        self.x = C.CDLL('libX11.so.6')
        self.t = C.CDLL('libXtst.so.6')
        self.x.XOpenDisplay.restype = C.c_void_p
        self.x.XDefaultRootWindow.restype = C.c_ulong
        self.x.XKeysymToKeycode.restype = C.c_ubyte
        self.d = C.c_void_p(self.x.XOpenDisplay(DISPLAY.encode()))
        self.root = C.c_ulong(self.x.XDefaultRootWindow(self.d))

    def window(self):
        r, p, n = C.c_ulong(), C.c_ulong(), C.c_uint()
        children = C.POINTER(C.c_ulong)()
        self.x.XQueryTree(self.d, self.root, C.byref(r), C.byref(p), C.byref(children), C.byref(n))

        class Attributes(C.Structure):
            _fields_ = [('x', C.c_int), ('y', C.c_int), ('w', C.c_int), ('h', C.c_int),
                        ('pad', C.c_int * 40)]
        for i in range(n.value):
            a = Attributes()
            self.x.XGetWindowAttributes(self.d, C.c_ulong(children[i]), C.byref(a))
            if a.w >= 600 and a.h >= 400:
                return C.c_ulong(children[i])
        return None

    def place(self, width, height):
        w = self.window()
        self.x.XMoveResizeWindow(self.d, w, 0, 0, width, height)
        self.x.XSetInputFocus(self.d, w, 2, C.c_ulong(0))
        self.x.XSync(self.d, 0)

    def key(self, combo):
        names = {'Ctrl': 0xffe3, 'Shift': 0xffe1, 'Tab': 0xff09, 'Return': 0xff0d, 'End': 0xff57,
                 'Home': 0xff50, 'Escape': 0xff1b, ',': 0x2c}
        codes = [self.x.XKeysymToKeycode(self.d, C.c_ulong(names.get(k) or ord(k)))
                 for k in combo.split('+')]
        for code, down in [(c, 1) for c in codes] + [(c, 0) for c in reversed(codes)]:
            self.t.XTestFakeKeyEvent(self.d, code, down, 0)
        self.x.XSync(self.d, 0)
        time.sleep(0.15)

    def move(self, x, y):
        self.t.XTestFakeMotionEvent(self.d, 0, x, y, 0)
        self.x.XSync(self.d, 0)

    def click(self, x, y, button=1):
        self.move(x, y)
        for down in (1, 0):
            self.t.XTestFakeButtonEvent(self.d, button, down, 0)
        self.x.XSync(self.d, 0)
        time.sleep(0.3 if button == 1 else 0.05)

    def release(self):
        keys = (C.c_char * 32)()
        self.x.XQueryKeymap(self.d, keys)
        for code in range(8, 256):
            if keys.raw[code // 8] >> (code % 8) & 1:
                self.t.XTestFakeKeyEvent(self.d, code, 0, 0)
        self.x.XSync(self.d, 0)


def own_text(node):
    from gi.repository import Atspi
    return Atspi.Text.get_text(node, 0, -1)


class Case:
    """One running app: the writer's actions of one screen."""

    def __init__(self, screen, lang, size, data):
        self.screen, self.lang, self.data = screen, lang, data
        self.width, self.height = map(int, size.split('x'))
        self.db = None

    def text(self, key):
        return I18N[self.lang][key]

    def nodes(self):
        from gi.repository import Atspi

        def walk(node):
            yield node
            for i in range(node.get_child_count()):
                child = node.get_child_at_index(i)
                if child:
                    yield from walk(child)
        desktop = Atspi.get_desktop(0)
        desktop.clear_cache()
        yield from walk(desktop)

    def find(self, match, what, wait=8):
        end = time.time() + wait
        while time.time() < end:
            for node in self.nodes():
                try:
                    if match(node):
                        return node
                except Exception:  # A node can go away during the walk.
                    pass
            time.sleep(0.3)
        raise LookupError(what)

    def button(self, key=None, name=None):
        name = name or self.text(key)
        return self.find(lambda n: 'button' in n.get_role_name() and n.get_name() == name, name)

    def box(self, node):
        from gi.repository import Atspi
        return node.get_component_iface().get_extents(Atspi.CoordType.SCREEN)

    def activate(self, node):
        node.get_action_iface().do_action(0)
        time.sleep(0.6)

    def text_box(self, part):
        """The box of the first characters of part. The editor is one AT-SPI text."""
        from gi.repository import Atspi
        node = self.find(lambda n: 'Text' in n.get_interfaces() and part in own_text(n), part)
        start = own_text(node).index(part)
        return Atspi.Text.get_range_extents(node, start, start + 3, Atspi.CoordType.SCREEN)

    def click_node(self, node, dx=None):
        b = self.box(node)
        self.screen.click(b.x + (b.width // 2 if dx is None else dx), b.y + min(b.height // 2, 14))

    def scroll_to(self, part):
        """Turns the wheel over the essay until the text is at the top of the writing area."""
        bar = self.box(self.find(lambda n: n.get_role_name() == 'tool bar', 'toolbar'))
        x, top = bar.x + bar.width // 2, bar.y + bar.height
        y = top + (self.height - top) // 2
        self.screen.move(x, y)
        last, still = None, 0
        for _ in range(150):
            found = self.text_box(part).y
            still = still + 1 if found == last else 0
            if found <= top + 40 or still == 3:
                return
            last = found
            self.screen.click(x, y, button=5)
            time.sleep(0.2)

    def type(self, text):
        for ch in text:
            self.screen.key(ch)


def essay_word(c, en, ar):
    return en if c.lang == 'en' else ar


def lead(c):
    """A point in the first line of the essay."""
    return c.text_box(essay_word(c, 'A city street in August', 'يختزن شارع المدينة'))


def click_box(c, b):
    c.screen.click(b.x + b.width // 2, b.y + b.height // 2)


def act_blocks(c):
    c.scroll_to(essay_word(c, 'Three changes a district', 'ثلاثة تغييرات يستطيع'))


def act_quote(c):
    c.scroll_to(essay_word(c, 'An older handbook', 'ويلخص دليل قديم'))


def act_selection(c):
    c.scroll_to(essay_word(c, 'A city street in August', 'يختزن شارع المدينة'))
    click_box(c, lead(c))
    c.screen.key('Home')
    c.screen.key('Shift+End')


def act_footnote(c):
    c.scroll_to(essay_word(c, 'A city street in August', 'يختزن شارع المدينة'))
    # The marker of the first footnote is a superscript digit in the first paragraph.
    marker = c.find(lambda n: n.get_role_name() == 'superscript' and own_text(n).strip() == '1', 'marker')
    click_box(c, c.box(marker))


def act_link(c):
    c.scroll_to(essay_word(c, 'This essay compares', 'يقارن هذا المقال'))
    c.click_node(c.find(lambda n: n.get_role_name() == 'link', 'link'))


def act_link_dialog(c):
    act_link(c)
    c.screen.key('Ctrl+k')


def act_row_actions(c):
    c.activate(c.button('list.actions'))


def group_more(c):
    return c.button(name=f"{c.text('group.actions')}: Urban heat")


def act_group_actions(c):
    c.activate(group_more(c))


def act_group_delete(c):
    act_group_actions(c)
    c.activate(c.button('group.delete'))


def act_view_only(c):
    title = essay_word(c, 'Old notes on public', 'مسودة قديمة')
    c.activate(c.find(lambda n: 'button' in n.get_role_name() and title in n.get_name(), title))


def act_delete_forever(c):
    act_view_only(c)
    c.activate(c.button('trash.delete'))


def act_save_failure(c):
    lead(c)
    c.db = sqlite3.connect(f'{c.data}/essayapp/library.db', isolation_level=None)
    c.db.execute('BEGIN IMMEDIATE')
    click_box(c, lead(c))
    c.screen.key('End')
    c.type('x')
    c.find(lambda n: n.get_role_name() in ('alert', 'notification'), 'save banner', wait=20)


def act_filter(c):
    c.screen.key('Ctrl+f')
    c.type('qqqq')


def act_tooltip(c):
    b = c.box(c.button('toolbar.bold'))
    c.screen.move(b.x + b.width // 2, b.y + b.height // 2)
    time.sleep(0.3)
    c.screen.move(b.x + b.width // 2 + 2, b.y + b.height // 2)
    time.sleep(1.5)


def act_focus(c):
    c.screen.key('Ctrl+f')
    for _ in range(3):
        c.screen.key('Tab')


# State name, seed flags, actions.
STATES = [
    ('01-main', {}, None),
    ('02-essay-other-language', {'open': 'other'}, None),
    ('03-blocks-lists', {}, act_blocks),
    ('04-blocks-quote', {}, act_quote),
    ('05-selection', {}, act_selection),
    ('06-footnote', {}, act_footnote),
    ('07-link-cursor', {}, act_link),
    ('08-link-dialog', {}, act_link_dialog),
    ('09-toolbar-tooltip', {}, act_tooltip),
    ('10-keyboard-focus', {}, act_focus),
    ('11-panes-closed', {'panes': 'none'}, None),
    ('12-row-actions', {}, act_row_actions),
    ('13-group-actions', {}, act_group_actions),
    ('14-new-group', {}, lambda c: c.screen.key('Ctrl+Shift+n')),
    ('15-trash-view', {'scope': 'trash', 'open': 'none'}, None),
    ('16-view-only', {'scope': 'trash', 'open': 'none'}, act_view_only),
    ('17-settings', {}, lambda c: (lead(c), c.screen.key('Ctrl+,'))),
    ('18-confirm-delete', {'scope': 'trash', 'open': 'none'}, act_delete_forever),
    ('19-confirm-group-delete', {}, act_group_delete),
    ('20-banner-save-failure', {}, act_save_failure),
    ('21-banner-no-dictionary', {'dictionary': 'none'}, None),
    ('22-empty-library', {'variant': 'empty', 'open': 'none'}, None),
    ('23-empty-group', {'scope': 'group', 'open': 'none'}, None),
    ('24-empty-starred', {'variant': 'bare', 'scope': 'starred', 'open': 'none'}, None),
    ('25-empty-trash', {'variant': 'bare', 'scope': 'trash', 'open': 'none'}, None),
    ('26-no-filter-match', {}, act_filter),
    ('27-no-essay-open', {'open': 'none'}, None),
]


def run_case(screen, work, out, state, lang, theme, size):
    from PIL import ImageGrab
    name, seed, act = state
    case_dir = f'{work}/case'
    shutil.rmtree(case_dir, ignore_errors=True)
    for sub in ('data', 'config', 'cache'):
        os.makedirs(f'{case_dir}/{sub}')
    env = dict(os.environ, XDG_DATA_HOME=f'{case_dir}/data', XDG_CONFIG_HOME=f'{case_dir}/config',
               XDG_CACHE_HOME=f'{case_dir}/cache')
    flags = [f'-{key}={value}' for key, value in seed.items() if key != 'dictionary']
    subprocess.run([f'{work}/seed', f'-ui={lang}', f'-theme={theme}', *flags], env=env, check=True)
    if seed.get('dictionary') == 'none':
        env['ESSAY_AUDIT_HUNSPELL'] = f'{case_dir}/none'
    case = Case(screen, lang, size, env['XDG_DATA_HOME'])
    with open(f'{work}/app.log', 'a') as log:
        app = subprocess.Popen([f'{work}/essayapp'], env=env, stdout=log, stderr=log)
    try:
        end = time.time() + 15
        while not screen.window():
            if time.time() > end:
                raise LookupError('no window')
            time.sleep(0.2)
        screen.release()
        screen.move(SCREEN[0] - 1, SCREEN[1] - 1)
        screen.place(case.width, case.height)
        # The page is ready when the settings button has a name in the interface language.
        case.button('settings.open')
        time.sleep(1.2)
        if act:
            act(case)
            time.sleep(0.8)
        ImageGrab.grab(bbox=(0, 0, case.width, case.height), xdisplay=DISPLAY).save(
            f'{out}/{name}_{lang}_{theme}_{size}.png', optimize=True)
    finally:
        if case.db:
            case.db.close()
        app.kill()
        app.wait()
        screen.release()


def portal():
    """A settings portal with no value. It stops the start of the real portal, which is slow."""
    from gi.repository import Gio, GLib
    xml = '''<node><interface name="org.freedesktop.portal.Settings">
    <method name="Read"><arg type="s" direction="in"/><arg type="s" direction="in"/>
    <arg type="v" direction="out"/></method></interface></node>'''
    bus = Gio.bus_get_sync(Gio.BusType.SESSION)

    def call(*args):
        args[-1].return_value(GLib.Variant('(v)', (GLib.Variant('u', 0),)))
    bus.register_object('/org/freedesktop/portal/desktop',
                        Gio.DBusNodeInfo.new_for_xml(xml).interfaces[0], call, None, None)
    Gio.bus_own_name_on_connection(bus, 'org.freedesktop.portal.Desktop',
                                   Gio.BusNameOwnerFlags.NONE, None, None)
    GLib.MainLoop().run()


def inner(args):
    """Runs on the private session bus, with Xephyr ready."""
    import gi
    gi.require_version('Atspi', '2.0')
    fake = subprocess.Popen([sys.executable, os.path.abspath(__file__), args.out, '--portal'])
    time.sleep(1)
    screen = Screen()
    failed = []
    for lang in args.lang.split(','):
        for theme in args.theme.split(','):
            for size in args.size.split(','):
                for state in STATES:
                    if args.only and state[0] not in args.only.split(','):
                        continue
                    label = f'{state[0]}_{lang}_{theme}_{size}'
                    try:
                        run_case(screen, args.work, args.out, state, lang, theme, size)
                        print('ok', label, flush=True)
                    except Exception as error:  # Continue, and report at the end.
                        failed.append(label)
                        print('FAIL', label, repr(error), flush=True)
    fake.kill()
    print(f'capture: {len(failed)} failed', *failed)
    return 1 if failed else 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('out')
    parser.add_argument('--only')
    parser.add_argument('--lang', default='en,ar')
    parser.add_argument('--theme', default='light,dark')
    parser.add_argument('--size', default=','.join(SIZES))
    parser.add_argument('--work')
    parser.add_argument('--portal', action='store_true')
    args = parser.parse_args()
    args.out = os.path.abspath(args.out)
    if args.portal:
        sys.exit(portal())
    if args.work:
        sys.exit(inner(args))

    os.makedirs(args.out, exist_ok=True)
    work = tempfile.mkdtemp(prefix='essay-audit-')
    build(work)
    os.makedirs(f'{work}/bin')
    with open(f'{work}/bin/xdg-open', 'w') as fake:
        fake.write('#!/bin/sh\nexit 0\n')
    os.chmod(f'{work}/bin/xdg-open', 0o755)

    env = {k: v for k, v in os.environ.items()
           if k not in ('LC_ALL', 'LC_MESSAGES', 'WAYLAND_DISPLAY', 'XMODIFIERS', 'NO_AT_BRIDGE')}
    env.update(PATH=f'{work}/bin:{os.environ["PATH"]}', DISPLAY=DISPLAY, GDK_BACKEND='x11',
               GTK_IM_MODULE='gtk-im-context-simple', GTK_THEME='Adwaita', LANG='en_US.UTF-8',
               GDK_SCALE='1')
    xephyr = subprocess.Popen(
        ['Xephyr', DISPLAY, '-screen', f'{SCREEN[0]}x{SCREEN[1]}', '-nolisten', 'tcp'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1.5)
        if xephyr.poll() is not None:
            sys.exit(f'capture: Xephyr did not start on {DISPLAY}. Is the display in use?')
        # The pointer and keyboard of the host must not reach the app.
        for device in ('Xephyr virtual mouse', 'Xephyr virtual keyboard'):
            subprocess.run(['xinput', 'disable', device], env=env, check=False)
        subprocess.run(['xset', 'r', 'off'], env=env, check=False)
        command = ['dbus-run-session', '--', sys.executable, os.path.abspath(__file__), args.out,
                   '--work', work, '--lang', args.lang, '--theme', args.theme, '--size', args.size]
        if args.only:
            command += ['--only', args.only]
        code = subprocess.run(command, env=env).returncode
    finally:
        xephyr.send_signal(signal.SIGTERM)
        xephyr.wait()
    shutil.rmtree(work, ignore_errors=True)
    sys.exit(code)


if __name__ == '__main__':
    main()
