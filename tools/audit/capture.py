#!/usr/bin/env python3
"""Captures each screen of the 005 inventory (FR-038).

Usage: tools/audit/capture.py OUT_DIR [--only STATE,STATE] [--lang en] [--theme light] [--size 800x600]
       [--essay same,other] [--library demo]

--essay sets the language of the open essay, compared with the interface. "other" adds "_other"
to the file name.

--library demo makes the demo library (tools/demo) in place of the audit seed. Its states are
"tour-01" to "tour-22" (007 contracts/tour-ui.md "Window checks").

The "gallery" states show the component gallery. They run only with --only, without app states.

The script builds the app and the fixture seeder. Then it runs the app in Xephyr :99 on a
private session bus, with a scratch XDG_DATA_HOME, and saves one PNG for each case.
It needs: Xephyr, xinput, xclip, wails, nvm, python3-gi (Atspi), Pillow, libX11, and libXtst.
"""
import argparse
import contextlib
import ctypes as C
import json
import os
import re
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DISPLAY = os.environ.get('ESSAY_AUDIT_DISPLAY', ':99')  # Change it if :99 is in use.
SCREEN = (1280, 800)
SIZES = ['800x600', '1280x800']
WAILS = os.path.expanduser('~/.local/bin/wails')
# The text of the interface, to find controls by their name.
I18N = {lang: json.load(open(f'{ROOT}/frontend/src/lib/i18n/{lang}.json', encoding='utf-8'))
        for lang in ('en', 'ar')}


def build(work, gallery=False, demo=False):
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
    env.pop('VITE_ESSAY_GALLERY', None)
    if gallery:  # The gallery takes the place of the app (research R19).
        env['VITE_ESSAY_GALLERY'] = '1'
    env.pop('VITE_TOUR_PROBE', None)
    if demo:  # The tour layer then writes the boxes of the card and the ring.
        env['VITE_TOUR_PROBE'] = '1'
    subprocess.run(
        ['bash', '-c', 'source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && '
         f'{WAILS} build -tags webkit2_41 -o essayapp-audit'],
        cwd=ROOT, env=dict(env, GOFLAGS=f'-overlay={work}/overlay.json'), check=True,
        stdout=subprocess.DEVNULL)
    shutil.move(f'{ROOT}/build/bin/essayapp-audit', f'{work}/essayapp')
    package = './tools/demo' if demo else './tools/audit/seed'
    subprocess.run(['go', 'build', '-tags', 'webkit2_41', '-o', f"{work}/{'demo' if demo else 'seed'}",
                    package], cwd=ROOT, env=env, check=True)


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

    def window(self, top=False):
        r, p, n = C.c_ulong(), C.c_ulong(), C.c_uint()
        children = C.POINTER(C.c_ulong)()
        self.x.XQueryTree(self.d, self.root, C.byref(r), C.byref(p), C.byref(children), C.byref(n))

        class Attributes(C.Structure):
            _fields_ = [('x', C.c_int), ('y', C.c_int), ('w', C.c_int), ('h', C.c_int),
                        ('pad', C.c_int * 40)]
        order = range(n.value)  # The server gives the bottom window first.
        for i in reversed(order) if top else order:
            a = Attributes()
            self.x.XGetWindowAttributes(self.d, C.c_ulong(children[i]), C.byref(a))
            # pad[19] is map_state. A window that does not show yet (not 2) cannot take focus.
            least_w, least_h = (300, 300) if top else (600, 400)
            if a.w >= least_w and a.h >= least_h and a.pad[19] == 2:
                return C.c_ulong(children[i])
        return None

    def focus_top(self):
        """Gives the keyboard to the top window that shows. A GTK file dialog needs this."""
        self.x.XSetInputFocus(self.d, self.window(top=True), 2, C.c_ulong(0))
        self.x.XSync(self.d, 0)
        time.sleep(0.3)

    def place(self, width, height):
        w = self.window()
        self.x.XMoveResizeWindow(self.d, w, 0, 0, width, height)
        self.x.XSetInputFocus(self.d, w, 2, C.c_ulong(0))
        self.x.XSync(self.d, 0)

    def key(self, combo):
        names = {'Ctrl': 0xffe3, 'Shift': 0xffe1, 'Alt': 0xffe9, 'Tab': 0xff09, 'Return': 0xff0d, 'End': 0xff57,
                 'BackSpace': 0xff08, 'Up': 0xff52, 'Down': 0xff54, 'Left': 0xff51, 'Right': 0xff53,
                 'Home': 0xff50, 'PageUp': 0xff55, 'PageDown': 0xff56, 'Escape': 0xff1b, 'Delete': 0xffff, ',': 0x2c}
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

    def button1(self, down):
        self.t.XTestFakeButtonEvent(self.d, 1, down, 0)
        self.x.XSync(self.d, 0)
        time.sleep(0.2)

    def release(self):
        self.button1(0)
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
        self.essay = lang  # The language of the open essay.
        self.width, self.height = map(int, size.split('x'))
        self.db = None

    def text(self, key):
        return I18N[self.lang][key]

    def nodes(self):
        from gi.repository import Atspi, GLib

        def walk(node):
            yield node
            try:
                count = node.get_child_count()
            except GLib.Error:  # The node went away during the walk.
                return
            for i in range(count):
                try:
                    child = node.get_child_at_index(i)
                except GLib.Error:
                    return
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
        # WebKit gives a button with `aria-haspopup` the role "combo box".
        roles = ('button', 'combo box')
        return self.find(
            lambda n: any(r in n.get_role_name() for r in roles) and n.get_name() == name, name)

    def box(self, node):
        from gi.repository import Atspi
        return node.get_component_iface().get_extents(Atspi.CoordType.SCREEN)

    def activate(self, node):
        node.get_action_iface().do_action(0)
        time.sleep(0.6)

    def text_box(self, part):
        """The box of the first characters of part. The editor is one AT-SPI text."""
        # A preview in the sheet list has the same words. So skip the sheet list.
        sheets = self.text('list.label')

        def in_essay(n):
            while n and not (n.get_role_name() == 'landmark' and n.get_name() == sheets):
                n = n.get_parent()
            return not n

        node = self.find(
            lambda n: 'Text' in n.get_interfaces() and part in own_text(n) and in_essay(n), part)
        return self.range_box(node, own_text(node).index(part))

    def range_box(self, node, start):
        """The box of 3 characters of the text of a node."""
        from gi.repository import Atspi
        return Atspi.Text.get_range_extents(node, start, start + 3, Atspi.CoordType.SCREEN)

    def state(self, node, name):
        from gi.repository import Atspi
        return node.get_state_set().contains(getattr(Atspi.StateType, name))

    def modal(self, what):
        """Proof of an open modal dialog. An alert dialog has the role "alert"."""
        return self.find(lambda n: n.get_role_name() in ('dialog', 'alert') and self.state(n, 'MODAL'), what)

    def editor_with_focus(self, what, selection=False):
        from gi.repository import Atspi
        return self.find(
            lambda n: 'Text' in n.get_interfaces() and self.state(n, 'FOCUSED') and own_text(n)
            and (not selection or (Atspi.Text.get_n_selections(n) > 0
                 and Atspi.Text.get_selection(n, 0).end_offset > Atspi.Text.get_selection(n, 0).start_offset)),
            what)

    def writing_area(self):
        """The x center, the top, and the bottom of the area between toolbar and status bar."""
        bar = self.box(self.find(lambda n: n.get_role_name() == 'tool bar', 'toolbar'))
        top = bar.y + bar.height
        # The essay header is above the text area. A header that scrolled out of view is higher.
        name = self.text('header.topic')
        try:
            topic = self.box(self.find(lambda n: n.get_name() == name, name, wait=1))
            top = max(top, topic.y + topic.height)
        except LookupError:
            pass
        return self.width // 2 if bar.width == 0 else bar.x + bar.width // 2, top, self.height - 34

    def inside(self, box, full=True):
        """True if the box, or with full=False its center, is inside the writing area."""
        _, top, bottom = self.writing_area()
        if not full:
            return box.height > 0 and top <= box.y + box.height // 2 <= bottom
        # A line box has some space around its letters. One wheel step can leave 1 px of it out.
        return box.height > 0 and box.y >= top - 4 and box.y + box.height <= bottom + 4

    def scroll_inside(self, get_box, what, full=True):
        """Turns the wheel until the box is inside the writing area, and at rest."""
        x, top, bottom = self.writing_area()
        for _ in range(60):
            box = get_box()
            time.sleep(0.3)
            later = get_box()
            if (box.y, box.x) != (later.y, later.x):  # The scroll still moves.
                continue
            if self.inside(box, full):
                return box
            self.screen.click(x, (top + bottom) // 2, button=5 if box.y + box.height // 2 > (top + bottom) // 2 else 4)
            time.sleep(0.3)
        raise LookupError(f'{what} is not inside the writing area')

    def scroll_to(self, part):
        """Turns the wheel over the essay until the text is at the top of the writing area."""
        x, top, _ = self.writing_area()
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
    return en if c.essay == 'en' else ar


def lead(c):
    """A point in the first line of the essay."""
    return c.text_box(essay_word(c, 'A city street in August', 'يختزن شارع المدينة'))


def click_box(c, b):
    c.screen.click(b.x + b.width // 2, b.y + b.height // 2)


def show_passage(c, en, ar):
    """Scrolls to a passage. Proof: its first line shows in the writing area."""
    part = essay_word(c, en, ar)
    c.scroll_to(part)
    if not c.inside(c.text_box(part), full=False):
        raise LookupError(f'{part} does not show')


def act_blocks(c):
    show_passage(c, 'Three changes a district', 'ثلاثة تغييرات يستطيع')


def act_quote(c):
    show_passage(c, 'An older handbook', 'ويلخص دليل قديم')


def act_selection(c):
    c.scroll_to(essay_word(c, 'A city street in August', 'يختزن شارع المدينة'))
    click_box(c, lead(c))
    c.screen.key('Home')
    c.screen.key('Shift+End')
    c.editor_with_focus('selection in the editor', selection=True)


def act_footnote(c):
    c.scroll_to(essay_word(c, 'A city street in August', 'يختزن شارع المدينة'))
    # The marker of the first footnote is a superscript digit in the first paragraph.
    marker = c.find(lambda n: n.get_role_name() == 'superscript' and own_text(n).strip() == '1', 'marker')
    click_box(c, c.scroll_inside(lambda: c.box(marker), 'marker'))
    name = c.text('footnote.label')
    c.find(lambda n: n.get_name() == name, name)


def act_link(c):
    c.scroll_to(essay_word(c, 'This essay compares', 'يقارن هذا المقال'))
    link = c.find(lambda n: n.get_role_name() == 'link', 'link')
    # The box of the first 3 characters. A link that wraps has no text at its box center.
    click_box(c, c.scroll_inside(lambda: c.range_box(link, 0), 'link', full=False))
    c.editor_with_focus('focus in the editor')
    # The link dialog has a "remove" button only when the cursor is in a link. The Link button
    # of the toolbar is not a proof, because a narrow bar moves it into "More".
    c.screen.key('Ctrl+k')
    c.modal('link dialog')
    c.button('link.remove')
    c.screen.key('Escape')
    time.sleep(0.5)
    c.editor_with_focus('focus in the editor')


def act_link_dialog(c):
    act_link(c)
    c.screen.key('Ctrl+k')
    c.modal('link dialog')


def act_row_actions(c):
    c.activate(c.button('list.actions'))
    name = c.text('list.duplicate')
    c.find(lambda n: 'menu item' in n.get_role_name() and n.get_name() == name, name)


def act_sort_menu(c):
    c.activate(c.button('list.sort'))
    name = c.text('list.sort.name')
    c.find(lambda n: 'menu item' in n.get_role_name() and n.get_name() == name, name)


def group_more(c):
    return c.button(name=f"{c.text('group.actions')}: Urban heat")


def act_group_actions(c):
    c.activate(group_more(c))
    c.button('group.delete')


def act_group_delete(c):
    act_group_actions(c)
    c.activate(c.button('group.delete'))
    c.modal('group delete dialog')


def act_new_group(c):
    c.screen.key('Ctrl+Shift+n')
    name = c.text('group.name')
    c.find(lambda n: n.get_role_name() == 'entry' and n.get_name() == name, name)


def act_view_only(c):
    title = essay_word(c, 'Old notes on public', 'مسودة قديمة')
    c.activate(c.find(lambda n: 'button' in n.get_role_name() and title in n.get_name(), title))
    c.button('trash.restore')


def act_settings(c):
    lead(c)
    c.screen.key('Ctrl+,')
    c.modal('settings dialog')


def act_delete_forever(c):
    act_view_only(c)
    c.activate(c.button('trash.delete'))
    c.modal('delete dialog')


def act_save_failure(c):
    lead(c)
    c.db = sqlite3.connect(f'{c.data}/essayapp/library.db', isolation_level=None)
    c.db.execute('BEGIN IMMEDIATE')
    click_box(c, lead(c))
    c.screen.key('End')
    c.type('x')
    c.find(lambda n: n.get_role_name() in ('alert', 'notification'), 'save banner', wait=20)


def focus_filter(c):
    """Mod-F works only with the focus in the sheet list. So AT-SPI gives the focus."""
    name = c.text('list.filter')
    entry = c.find(lambda n: n.get_role_name() == 'entry' and n.get_name() == name, name)
    entry.get_component_iface().grab_focus()
    c.find(lambda n: n.get_role_name() == 'entry' and n.get_name() == name
           and c.state(n, 'FOCUSED'), 'focus in the filter')
    return entry


def act_filter(c):
    entry = focus_filter(c)
    c.type('qqqq')
    c.find(lambda n: own_text(entry) == 'qqqq', 'qqqq in the filter')
    empty = c.text('empty.filter.title').replace('{text}', '\u2068qqqq\u2069')
    c.find(lambda n: n.get_name() == empty or ('Text' in n.get_interfaces() and own_text(n) == empty), empty)


def act_tooltip(c):
    from PIL import ImageChops, ImageGrab
    b = c.box(c.button('toolbar.bold'))
    # The tooltip shows below the button. It has no AT-SPI node, so the proof is new pixels there.
    area = (max(b.x - 100, 0), b.y + b.height + 2, b.x + b.width + 100, b.y + b.height + 40)
    before = ImageGrab.grab(bbox=area, xdisplay=DISPLAY).convert('RGB')
    c.screen.move(b.x + b.width // 2, b.y + b.height // 2)
    time.sleep(0.3)
    c.screen.move(b.x + b.width // 2 + 2, b.y + b.height // 2)
    time.sleep(1.5)
    after = ImageGrab.grab(bbox=area, xdisplay=DISPLAY).convert('RGB')
    if not ImageChops.difference(before, after).getbbox():
        raise LookupError('tooltip')


def act_block_type_menu(c):
    # The name of the button holds the current type too, so match its start.
    name = c.text('toolbar.blockType')
    c.activate(c.find(lambda n: n.get_role_name() in ('button', 'combo box')
                      and n.get_name().startswith(name), name))
    heading = c.text('toolbar.heading3')
    c.find(lambda n: 'menu item' in n.get_role_name() and heading in n.get_name(), heading)


def hover(c, node):
    """Puts the pointer on the node. Two moves start the hover state in WebKit."""
    b = c.box(node)
    y = b.y + b.height // 2
    c.screen.move(b.x + b.width // 2, y)
    time.sleep(0.3)
    c.screen.move(b.x + b.width // 2 + 2, y)


def act_primary_hover(c):
    hover(c, c.button('empty.library.action'))


def act_danger_hover(c):
    act_delete_forever(c)
    # The banner behind the dialog has a button with the same name.
    name, node = c.text('trash.delete'), c.modal('delete dialog')

    def inside(n):
        while n and n != node:
            n = n.get_parent()
        return bool(n)

    hover(c, c.find(lambda n: 'button' in n.get_role_name() and n.get_name() == name and inside(n), name))


def act_gallery_hover(key):
    """Hovers the first disabled button with this name in the gallery."""
    def act(c):
        name = c.text(key)
        for _ in range(80):  # A sample can scroll the page. The buttons are at the top.
            c.screen.click(c.width // 2, c.height // 2, button=4)
        time.sleep(0.8)
        hover(c, c.find(lambda n: n.get_role_name().endswith('button') and n.get_name() == name
                        and not c.state(n, 'ENABLED'), f'disabled {name}'))
    return act


def act_shortcut_list(c):
    lead(c)
    c.screen.key('Ctrl+/')
    c.modal('shortcut list')
    name = c.text('shortcuts.open')
    c.find(lambda n: n.get_name() == name and c.state(n, 'FOCUSED'), 'focus in the list')


def act_focus(c):
    focus_filter(c)
    # One Tab goes from the filter to the first essay row.
    c.screen.key('Tab')
    # The first row is the English essay in both interface languages.
    title = 'How cities keep their cool'
    c.find(lambda n: 'button' in n.get_role_name() and title in n.get_name()
           and c.state(n, 'FOCUSED'), 'focus on the first essay row')


def act_undo_toast(c):
    act_focus(c)
    c.screen.key('Delete')
    # The toolbar has an "Undo" button too, so the proof is the message of the toast.
    start = c.text('toast.trashed').split('{title}')[0].strip()
    title = 'How cities keep their cool'
    c.find(lambda n: 'Text' in n.get_interfaces() and start in own_text(n) and title in own_text(n),
           'undo toast')


def status_text(c, key):
    """Proof: the status bar has a count that starts with the text of this key."""
    start = c.text(key).split('{')[0]
    return c.find(lambda n: start in (n.get_name() or '')
                  or ('Text' in n.get_interfaces() and start in own_text(n)), start)


def act_status_counts(c):
    lead(c)
    status_text(c, 'status.sentences')
    status_text(c, 'status.paragraphs')
    # The seed gives the long essay a target of 2,000 words.
    # WebKit gives a button with `aria-haspopup` the role "combo box".
    c.find(lambda n: n.get_role_name() in ('button', 'combo box') and '2,000' in n.get_name(),
           'target button')


def act_target_popover(c):
    lead(c)
    c.screen.key('Ctrl+Alt+g')
    name = c.text('target.title')
    c.find(lambda n: n.get_role_name() == 'dialog' and n.get_name() == name, name)


def act_selection_counts(c):
    act_selection(c)
    status_text(c, 'status.selection')


def item_text(c, en, ar, shown=True):
    """Proof: a field or a label shows this text. Without `shown`, the list can have it below."""
    part = essay_word(c, en, ar)
    return c.find(lambda n: 'Text' in n.get_interfaces() and part in own_text(n)
                  and (not shown or c.box(n).height > 0 and c.state(n, 'SHOWING')), part)


def open_outline(c):
    lead(c)
    c.screen.key('Ctrl+Shift+o')
    item_text(c, 'Old trees beat young trees', 'الأشجار القديمة أفضل')


def act_outline_empty(c):
    # A new essay has no outline.
    lead(c)
    c.screen.key('Ctrl+n')
    time.sleep(1)
    c.screen.key('Ctrl+Shift+o')
    c.button('empty.outline.action')


def act_outline_items(c):
    open_outline(c)
    # At 800x600 the last item of a list with wrapped lines is below the pane.
    item_text(c, 'What the records cannot show', 'ما لا تظهره السجلات', shown=False)


def act_outline_narrow(c):
    open_outline(c)
    # At 800x600 the method pane takes the place of the sheet list (plan D5).
    name = c.text('list.filter')
    try:
        c.find(lambda n: n.get_role_name() == 'entry' and n.get_name() == name
               and c.state(n, 'SHOWING'), name, wait=1)
        shown = True
    except LookupError:
        shown = False
    if shown != (c.width > 800):
        raise LookupError(f'the sheet list shows: {shown}')


def act_block_link_label(c):
    # The method pane is closed, so only the label has the text of the item.
    click_box(c, lead(c))
    hover_box = lead(c)
    c.screen.move(hover_box.x + 2, hover_box.y + hover_box.height // 2)
    part = essay_word(c, 'Shade lowers the heat first', 'الظل يخفض الحرارة أولا')

    # A wide margin has the label. A narrow margin has a bar with the text as its name (002 D105).
    def shows(n):
        bar = part in (n.get_name() or '')
        label = 'Text' in n.get_interfaces() and part in own_text(n)
        return (bar or label) and c.box(n).height > 0 and c.state(n, 'SHOWING')

    found = c.find(shows, part)
    if part in (found.get_name() or ''):
        box = c.box(found)
        c.screen.move(box.x + box.width // 2, box.y + box.height // 2)
        time.sleep(0.8)  # The tooltip shows after 500 ms.


def versions_text(c, count):
    """Proof: Rewrite shows this count of versions."""
    plural = 'one' if count == 1 else ('two' if c.lang == 'ar' and count == 2 else
                                       'few' if c.lang == 'ar' else 'other')
    part = c.text(f'rewrite.count.{plural}').replace('{count}', str(count))
    return c.find(lambda n: 'Text' in n.get_interfaces() and part in own_text(n), part)


def open_rewrite(c):
    """Opens Rewrite on the sentence at the cursor, which has one version."""
    c.screen.key('Ctrl+Return')
    versions_text(c, 1)


def add_version(c, count, more):
    """Adds a copy and types at its end, because identical versions do not count (FR-028)."""
    c.screen.key('Ctrl+Return')
    name = c.text('rewrite.version').replace('{number}', str(count))
    c.find(lambda n: n.get_name() == name and c.state(n, 'FOCUSED'), f'focus in {name}')
    c.type(more)
    if more.strip():
        versions_text(c, count)


def act_rewrite_versions(c):
    act_link(c)  # The sentence with the link also has a footnote.
    open_rewrite(c)
    add_version(c, 2, ' more.')
    add_version(c, 3, ' again.')


def act_rewrite_chosen_toast(c):
    act_link(c)
    open_rewrite(c)
    add_version(c, 2, ' more.')
    # The new text has no link. So the toast has the footnote line and the link line.
    c.screen.key('Ctrl+a')
    c.type('a short sentence.')
    c.screen.key('Ctrl+Shift+Return')
    part = c.text('rewrite.linkKept')
    c.find(lambda n: 'Text' in n.get_interfaces() and part in own_text(n), part)


def paste(c, text):
    subprocess.run(['xclip', '-selection', 'clipboard'], input=text.encode(), check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    c.screen.key('Ctrl+v')
    time.sleep(0.5)


def act_rewrite_foreign_term(c):
    part = 'وتسمى في المصادر'
    c.scroll_to('يختزن شارع المدينة')
    click_box(c, c.text_box(part))
    open_rewrite(c)
    add_version(c, 2, ' ')
    # A quoted English term. The keyboard of the test display has no quote marks of this kind.
    # The Arabic word keeps the two English phrases in separate left-to-right runs.
    paste(c, 'أي «urban heat island».')
    versions_text(c, 2)


def reorder_level(c, level):
    """Proof: Reorder shows this level."""
    name = c.text(f'reorder.{level}')
    c.find(lambda n: n.get_role_name() == 'page tab' and n.get_name() == name
           and c.state(n, 'SELECTED'), f'level {level}')


def reorder_rows(c):
    """The row buttons of Reorder, in the order of the screen. The first row can be out of view."""
    def inside(n):
        while n and n.get_name() != c.text('reorder.label'):
            n = n.get_parent()
        return n is not None

    def row(n):
        parent = n.get_parent()
        return ('button' in n.get_role_name() and parent is not None
                and parent.get_role_name() == 'list item' and inside(parent))

    c.find(row, 'reorder row')
    return [node for node in c.nodes() if row(node)]


def open_reorder(c):
    c.screen.key('Ctrl+Alt+r')
    reorder_level(c, 'sentences')


def grip(c, row):
    """The point of the grip of a row, on its inline-start side. AT-SPI does not show the grip."""
    box = c.box(row)
    x = box.x + box.width + 12 if c.lang == 'ar' else box.x - 12
    return x, box.y + box.height // 2


def act_reorder_sentences(c):
    act_rewrite_versions(c)  # The sentence has a link, a footnote, and versions.
    c.screen.key('Escape')
    c.editor_with_focus('focus in the editor')
    open_reorder(c)


def act_reorder_paragraphs(c):
    click_box(c, lead(c))
    open_reorder(c)
    c.screen.key('Ctrl+PageDown')
    reorder_level(c, 'paragraphs')


def act_reorder_sections(c):
    act_reorder_paragraphs(c)
    c.screen.key('Ctrl+PageDown')
    reorder_level(c, 'sections')


def act_reorder_dragging(c):
    """Holds the first paragraph below the third. The run releases the button after the image."""
    act_reorder_paragraphs(c)
    rows = reorder_rows(c)
    c.screen.move(*grip(c, rows[0]))
    c.screen.button1(1)
    third = c.box(rows[2])
    x = grip(c, rows[2])[0]
    for y in (third.y, third.y + third.height - 4):
        c.screen.move(x, y)
        time.sleep(0.3)


def open_notes(c):
    """Opens the Notes tab. Proof: the last group of the notes seed shows."""
    open_outline(c)  # The focus is in the pane, so the tab key works.
    time.sleep(0.5)
    c.screen.key('Ctrl+PageDown')
    name = c.text('method.tab.notes')
    c.find(lambda n: n.get_role_name() == 'page tab' and n.get_name() == name
           and c.state(n, 'SELECTED'), 'the Notes tab')
    group = c.text('note.group.setAside')
    c.find(lambda n: n.get_name() == group or ('Text' in n.get_interfaces() and group in own_text(n)), group)


def note_row(c, en, ar):
    """The row button of the note with this text."""
    part = essay_word(c, en, ar)
    return c.find(lambda n: 'button' in n.get_role_name() and part in (n.get_name() or ''), part)


def act_note_editor(c):
    open_notes(c)
    # The note with the lists is the oldest note of the essay.
    note_row(c, 'Before the second draft', 'قبل المسودة الثانية').get_component_iface().grab_focus()
    time.sleep(0.3)
    c.screen.key('Return')
    name = c.text('note.field')
    c.find(lambda n: n.get_name() == name and c.state(n, 'FOCUSED'), 'focus in the note')


def act_sentence_note_marker(c):
    """The markers in the essay text, and the note marks of the outline items."""
    open_outline(c)
    name = c.text('note.has')
    c.find(lambda n: n.get_name() == name and c.box(n).height > 0, name)


def open_set_aside(c):
    """Opens the Set aside tab. Proof: the oldest row of the seed shows."""
    open_notes(c)
    c.screen.key('Ctrl+PageDown')
    name = c.text('method.tab.setAside')
    c.find(lambda n: n.get_role_name() == 'page tab' and n.get_name() == name
           and c.state(n, 'SELECTED'), 'the Set aside tab')
    note_row(c, 'A fountain in a closed yard', 'النافورة في فناء مغلق')


def act_set_aside_delete(c):
    open_set_aside(c)
    # The newest row has the longest material, so the dialog cuts it.
    note_row(c, 'The old wind catchers', 'كانت ملاقف الهواء').get_component_iface().grab_focus()
    time.sleep(0.3)
    c.screen.key('Delete')
    c.modal('set-aside delete dialog')


def open_guide(c):
    lead(c)
    c.screen.key('Ctrl+4')


def guide_heading(c, n, step):
    """Proof: the step view shows this step."""
    name = c.text('guide.stepHeading').format(n=n, name=c.text(f'guide.step.{step}.name'))
    c.find(lambda x: x.get_role_name() == 'heading' and x.get_name() == name, name)


def step_row(c, n, step, *marks):
    """Proof: the step list has a row with this number, name, and marks."""
    label = ', '.join([f'{n}. {c.text(f"guide.step.{step}.name")}',
                       *[c.text(f'guide.state.{mark}') for mark in marks]])
    c.button(name=label)


def act_guide_off(c):
    open_guide(c)
    c.button('empty.guide.action')


def set_essay_language(c, lang):
    """Selects the language of the open essay in its header. English is the first option."""
    name = c.text('header.lang')
    select = c.find(lambda n: n.get_role_name() == 'combo box' and n.get_name() == name, name)
    click_box(c, c.box(select))
    time.sleep(0.6)
    c.screen.key('Down' if lang == 'ar' else 'Up')
    c.screen.key('Return')
    time.sleep(0.8)
    # Proof: the library has the new language for the newest essay.
    with contextlib.closing(sqlite3.connect(f'{c.data}/essayapp/library.db')) as db:
        found = db.execute('SELECT lang FROM sheets ORDER BY id DESC LIMIT 1').fetchone()[0]
    if found != lang:
        raise LookupError(f'the essay language is {found}, not {lang}')


def act_guide_offer(c):
    lead(c)
    c.screen.key('Ctrl+n')
    c.button('guide.action.turnOn')
    # A new essay has the interface language. `--essay other` needs the other one.
    if c.essay != c.lang:
        time.sleep(0.8)
        set_essay_language(c, c.essay)
        c.button('guide.action.turnOn')


def act_guide_intro(c):
    open_guide(c)
    c.modal('guide intro note')
    c.button('guide.intro.close')


def act_guide_restart(c):
    open_guide(c)
    c.activate(c.button('guide.menu'))
    name = c.text('guide.action.restart')
    c.activate(c.find(lambda n: n.get_role_name() == 'menu item' and n.get_name() == name, name))
    c.modal('guide restart dialog')


def act_guide_step1(c):
    open_guide(c)
    guide_heading(c, 1, 'topic')
    c.button('guide.action.markDone')


def act_guide_step_states(c):
    # The "Met" marks need the progress of the essay (T034).
    open_guide(c)
    step_row(c, 1, 'topic', 'd')
    step_row(c, 3, 'reading', 's')
    step_row(c, 4, 'outline', 'n')
    guide_heading(c, 4, 'outline')


def act_status_step_button(c):
    lead(c)
    c.button(name=c.text('guide.stepOf').format(n=4, total=9, name=c.text('guide.step.outline.name')))


def act_guide_narrow(c):
    act_guide_step1(c)
    # As for the outline: at 800x600 the method pane takes the place of the sheet list (plan D5).
    name = c.text('list.filter')
    try:
        c.find(lambda n: n.get_role_name() == 'entry' and n.get_name() == name
               and c.state(n, 'SHOWING'), name, wait=1)
        shown = True
    except LookupError:
        shown = False
    if shown != (c.width > 800):
        raise LookupError(f'the sheet list shows: {shown}')


def shows_text(c, part):
    """Proof: a label of the guide has this text."""
    return c.find(lambda n: 'Text' in n.get_interfaces() and part in own_text(n), part)


def progress_line(c, key, **values):
    return shows_text(c, c.text(f'guide.progress.{key}').format(**values))


def guide_row(c):
    """Proof: the step lists a row with "Go to"."""
    part = c.text('guide.list.goTo')
    return c.find(lambda n: 'button' in n.get_role_name() and part in (n.get_name() or ''), part)


def bring_up(c, node):
    """Turns the wheel over the guide until the node is in the top part of the pane, or stops."""
    last = None
    for _ in range(60):
        box = c.box(node)
        if box.y <= c.height * 0.6 or (box.x, box.y) == last:
            return
        last = (box.x, box.y)
        # Near the bottom, so that the wheel does not turn a text field.
        c.screen.click(box.x + box.width // 2, c.height - 60, button=5)
        time.sleep(0.3)


def act_guide_reading(c):
    open_guide(c)
    guide_heading(c, 3, 'reading')
    # The long essay has a target of 2,000 words.
    bring_up(c, progress_line(c, 'reading', count=3, min=10, max=20))


def act_guide_strip(c):
    open_outline(c)
    c.button('guide.title')
    progress_line(c, 'items', count=5, min=10, max=15)


def act_guide_missing(c):
    open_guide(c)
    guide_heading(c, 5, 'draft')
    progress_line(c, 'written', count=3, total=5)
    bring_up(c, guide_row(c))


def act_guide_short(c):
    open_guide(c)
    guide_heading(c, 6, 'edit')
    bring_up(c, guide_row(c))


def act_guide_versions(c):
    act_rewrite_versions(c)  # One sentence gets three versions.
    c.screen.key('Ctrl+4')
    guide_heading(c, 7, 'rewrite')
    # The count of all sentences depends on the essay.
    part = c.text('guide.progress.versions').split('{total}')[0].format(versions=3, count=1)
    bring_up(c, shows_text(c, part))


def act_guide_lapsed(c):
    open_guide(c)
    guide_heading(c, 5, 'draft')
    step_row(c, 3, 'reading', 'd', 'noLongerMet')
    step_row(c, 5, 'draft', 'd', 'noLongerMet')


def open_rebuild(c):
    """Step 8 with its start button. Gives the button."""
    open_guide(c)
    guide_heading(c, 8, 'rebuild')
    return c.button('guide.step.rebuild.tool')


def dialog_button(c, key):
    """A button of the open dialog. The view behind it can have a button with the same name."""
    name, box = c.text(key), c.modal(key)
    return c.find(lambda n: 'button' in n.get_role_name() and n.get_name() == name
                  and any(p == box for p in parents(n)), name)


def parents(node):
    while node := node.get_parent():
        yield node


def act_rebuild_dialog(c):
    c.activate(open_rebuild(c))
    c.modal('start rebuild dialog')


def act_rebuild_outline(c):
    act_rebuild_dialog(c)
    c.activate(dialog_button(c, 'guide.rebuild.start.title'))
    c.activate(c.button('empty.outline.action'))
    paste(c, essay_word(c, 'Shade before machines', 'الظل قبل الآلات'))
    c.screen.key('Ctrl+Return')
    second = essay_word(c, 'What a street can learn from a courtyard', 'ما يتعلمه الشارع من الفناء')
    paste(c, second)
    # Proof: the second text has its own item.
    c.find(lambda n: 'Text' in n.get_interfaces() and own_text(n) == second, second)
    c.button('guide.rebuild.outlineDone')
    # Proof: the tabs with the old material are off.
    name = c.text('method.tab.notes')
    c.find(lambda n: n.get_role_name() == 'page tab' and n.get_name() == name
           and not c.state(n, 'ENABLED'), 'the Notes tab is off')


def act_rebuild_show(c):
    act_rebuild_outline(c)
    c.activate(c.button('guide.rebuild.showEssay.title'))
    c.modal('show essay dialog')


def act_rebuild_place(c):
    act_rebuild_show(c)
    c.activate(dialog_button(c, 'guide.rebuild.showEssay.title'))
    bring_up(c, c.button('guide.rebuild.setAside'))


def act_rebuild_draft(c):
    act_rebuild_place(c)
    part = c.text('guide.rebuild.words').split('{n}')[0]
    c.activate(c.find(lambda n: 'button' in n.get_role_name() and part in (n.get_name() or ''), part))
    c.button('guide.draft.close')


def act_trial_paragraph(c):
    open_guide(c)
    guide_heading(c, 9, 'finished')
    c.activate(c.button('guide.step.finished.toolParagraph'))
    # Proof: the compare view shows. The button can be under the fold of the pane.
    bring_up(c, c.button('guide.trial.keepOriginal'))


def act_finish_question(c):
    act_trial_paragraph(c)
    c.activate(c.button('guide.trial.keepTrial'))
    bring_up(c, c.button('guide.trial.notBetter'))


def act_finished(c):
    act_finish_question(c)
    c.activate(c.button('guide.trial.notBetter'))
    # Proof: the mark has its remove button, and the status bar button says "Finished".
    bring_up(c, c.button('guide.finished.remove'))
    c.button('guide.finished.mark')


def open_find(c, combo, query):
    """Puts the cursor in the first line and opens find with a query."""
    c.scroll_to(essay_word(c, 'A city street in August', 'يختزن شارع المدينة'))
    click_box(c, lead(c))
    c.editor_with_focus('focus in the editor')
    c.screen.key(combo)
    name = c.text('find.field')
    c.find(lambda n: n.get_name() == name and c.state(n, 'FOCUSED'), 'focus in the find field')
    paste(c, query)


def act_find_open(c):
    open_find(c, 'Ctrl+f', essay_word(c, 'street', 'الشارع'))
    c.screen.key('Return')


def act_find_replace(c):
    open_find(c, 'Ctrl+h', essay_word(c, 'the', 'في'))
    # Down, then up. A step up puts the current match nearest to the bar.
    for combo, times in (('Return', 14), ('Shift+Return', 6)):
        for _ in range(times):
            c.screen.key(combo)


def act_find_footnote(c):
    open_find(c, 'Ctrl+h', essay_word(c, 'two years', 'السنتين'))
    name = c.text('footnote.label')
    c.find(lambda n: n.get_name() == name, name)


def open_history(c):
    """Opens the History tab with Mod-5. Proof: the named version of the seed shows."""
    c.screen.key('Ctrl+5')
    name = c.text('history.tab')
    # With icon-only tabs, the name is in the label of the tab.
    c.find(lambda n: n.get_role_name() == 'page tab' and n.get_name() == name
           and c.state(n, 'SELECTED'), 'the History tab')
    part = essay_word(c, 'First draft', 'المسودة الأولى')
    c.find(lambda n: part in (n.get_name() or '') or 'Text' in n.get_interfaces() and part in own_text(n), part)


def act_history_menu(c):
    open_history(c)
    # The menu button of a row shows only with the focus on the row.
    note_row(c, 'First draft', 'المسودة الأولى').get_component_iface().grab_focus()
    time.sleep(0.3)
    c.screen.key('Tab')
    c.screen.key('Return')
    item = c.text('history.delete')
    c.find(lambda n: 'menu item' in n.get_role_name() and n.get_name() == item, item)


def act_save_version(c):
    open_history(c)
    c.screen.key('Ctrl+s')
    name = c.text('history.nameLabel')
    c.find(lambda n: n.get_role_name() == 'entry' and n.get_name() == name
           and c.state(n, 'FOCUSED'), 'focus in the version name')


def act_history_preview(c):
    """Previews the named version with Enter. Proof: the focus is on "Close preview"."""
    open_history(c)
    note_row(c, 'First draft', 'المسودة الأولى').get_component_iface().grab_focus()
    time.sleep(0.3)
    c.screen.key('Return')
    name = c.text('history.closePreview')
    c.find(lambda n: 'button' in n.get_role_name() and n.get_name() == name
           and c.state(n, 'FOCUSED'), 'focus on "Close preview"')


def act_history_restore(c):
    act_history_preview(c)
    c.activate(c.button('history.restoreVersion'))
    c.modal('restore dialog')


def act_replace_not_saved(c):
    """A locked library stops the version save, so "Replace all" shows the danger banner."""
    open_find(c, 'Ctrl+h', essay_word(c, 'street', 'الشارع'))
    label = c.text('find.replaceAll').split('{')[0]
    button = c.find(lambda n: 'button' in n.get_role_name() and (n.get_name() or '').startswith(label)
                    and c.state(n, 'ENABLED'), label)
    c.db = sqlite3.connect(f'{c.data}/essayapp/library.db', isolation_level=None)
    c.db.execute('BEGIN IMMEDIATE')
    c.activate(button)
    text = c.text('find.replaceNotSaved')
    c.find(lambda n: n.get_name() == text or 'Text' in n.get_interfaces() and text in own_text(n),
           text, wait=20)


def open_search(c, query):
    """Opens the library search with Ctrl+Shift+F and types a query."""
    c.screen.key('Ctrl+Shift+f')
    name = c.text('search.title')
    c.find(lambda n: n.get_name() == name and c.state(n, 'FOCUSED'), 'focus in the search field')
    if query:
        paste(c, query)


def act_search_start(c):
    open_search(c, '')


def act_search_results(c):
    # Each essay quotes a line of the other language. So the query finds both long essays.
    open_search(c, essay_word(c, 'shade', 'الظل'))
    label = c.text('search.place.text')
    c.find(lambda n: 'button' in n.get_role_name() and (n.get_name() or '').startswith(label), label)


def act_search_empty(c):
    open_search(c, essay_word(c, 'volcano', 'بركان'))
    text = c.text('empty.searchNone.title')
    c.find(lambda n: n.get_name() == text or 'Text' in n.get_interfaces() and text in own_text(n), text)


def search_open(kind, en, ar):
    """An action that opens the first result of one kind of place."""
    def act(c):
        open_search(c, essay_word(c, en, ar))
        label = c.text(f'search.place.{kind}')
        row = c.find(lambda n: 'button' in n.get_role_name() and (n.get_name() or '').startswith(label), label)
        c.activate(row)
        time.sleep(1)
    return act


def gallery_ready(c):
    """Proof: the gallery shows, and its WebKit checks pass (005 T027)."""
    c.find(lambda n: n.get_role_name() == 'heading' and n.get_name() == 'IconButton', 'gallery')
    for line in ('Popover API: pass', 'Container query: pass'):
        c.find(lambda n: 'Text' in n.get_interfaces() and line in own_text(n), line)


def grab_pages(screen, case, path):
    """Saves one PNG for each page of the gallery. The wheel gives the next page."""
    from PIL import ImageChops, ImageGrab
    screen.move(case.width // 2, case.height // 2)
    for _ in range(80):  # A sample can scroll the page. Page 1 must be the top.
        screen.click(case.width // 2, case.height // 2, button=4)
    screen.move(SCREEN[0] - 1, SCREEN[1] - 1)
    time.sleep(0.8)
    last = ImageGrab.grab(bbox=(0, 0, case.width, case.height), xdisplay=DISPLAY)
    last.save(f'{path}.png', optimize=True)
    for page in range(2, 20):
        screen.move(case.width // 2, case.height // 2)
        for _ in range((case.height - 100) // 60):
            screen.click(case.width // 2, case.height // 2, button=5)
        screen.move(SCREEN[0] - 1, SCREEN[1] - 1)
        time.sleep(0.8)
        image = ImageGrab.grab(bbox=(0, 0, case.width, case.height), xdisplay=DISPLAY)
        if not ImageChops.difference(image.convert('RGB'), last.convert('RGB')).getbbox():
            return
        image.save(f'{path}_p{page}.png', optimize=True)
        last = image


def open_export(c):
    lead(c)
    c.screen.key('Ctrl+Shift+e')
    c.modal('export dialog')
    time.sleep(0.5)


def act_export_pdf(c):
    open_export(c)
    # The focus is on the format list. PDF is the second format (contracts/ui.md).
    for key in ('Return', 'Down', 'Return'):
        c.screen.key(key)
        time.sleep(0.5)
    name = c.text('export.paper.a4')  # The paper size shows only for PDF.
    c.find(lambda n: name in n.get_name(), 'paper size')


def file_dialog(c, path):
    """Puts a path into the GTK file dialog that opened. The keyboard has no upper case."""
    c.find(lambda n: n.get_role_name() == 'file chooser', 'file dialog')
    time.sleep(1)
    c.screen.focus_top()
    c.screen.key('Ctrl+a')  # In the save dialog, the proposed name is in the entry.
    c.screen.key('/')  # In the open dialog, this shows the location entry.
    c.screen.key('Ctrl+a')
    paste(c, path)
    c.screen.key('Return')
    time.sleep(1.5)


def act_export_error(c):
    open_export(c)
    folder = os.path.join(os.path.dirname(c.data), 'read-only')
    os.mkdir(folder, 0o500)
    c.activate(c.button('export.submit'))
    file_dialog(c, f'{folder}/essay.docx')
    c.find(lambda n: n.get_name() == c.text('export.failed'), 'export error')


def act_import_report(c):
    # One file of each kind: imported, imported with parts left out, and not imported.
    folder = os.path.join(os.path.dirname(c.data), 'import')
    os.mkdir(folder)
    for name in ('good.md', 'tables-images-comments.docx', 'protected.docx'):
        shutil.copy(f'{ROOT}/testdata/import/{name}', folder)
    lead(c)
    c.screen.key('Ctrl+o')
    file_dialog(c, f'{folder}/')
    c.screen.key('Ctrl+a')  # All files of the folder.
    c.screen.key('Return')
    c.find(lambda n: n.get_name() == c.text('import.report.title'), 'import report', wait=20)


# Not in the default run: it needs its own build.
GALLERY = ('gallery', {}, None)
# These use the gallery build too.
GALLERY_STATES = [
    GALLERY,
    ('gallery-hover-primary-disabled', {}, act_gallery_hover('list.new')),
    ('gallery-hover-danger-disabled', {}, act_gallery_hover('trash.delete')),
]
GALLERY_NAMES = [state[0] for state in GALLERY_STATES]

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
    ('14-new-group', {}, act_new_group),
    ('15-trash-view', {'scope': 'trash', 'open': 'none'}, None),
    ('16-view-only', {'scope': 'trash', 'open': 'none'}, act_view_only),
    ('17-settings', {}, act_settings),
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
    ('28-sort-menu', {}, act_sort_menu),
    ('28-undo-toast', {}, act_undo_toast),
    ('29-shortcut-list', {}, act_shortcut_list),
    ('30-block-type-menu', {}, act_block_type_menu),
    ('31-primary-hover', {'variant': 'empty', 'open': 'none'}, act_primary_hover),
    ('32-danger-hover', {'scope': 'trash', 'open': 'none'}, act_danger_hover),
    ('33-outline-empty', {}, act_outline_empty),
    ('34-outline-items', {}, act_outline_items),
    ('35-outline-narrow', {}, act_outline_narrow),
    ('36-block-link-label', {}, act_block_link_label),
    ('37-status-counts', {}, act_status_counts),
    ('38-target-popover', {}, act_target_popover),
    ('39-status-selection-counts', {}, act_selection_counts),
    ('40-rewrite-versions', {}, act_rewrite_versions),
    ('41-rewrite-chosen-toast', {}, act_rewrite_chosen_toast),
    ('42-rewrite-foreign-term', {'essay': 'ar'}, act_rewrite_foreign_term),
    ('43-reorder-sentences', {}, act_reorder_sentences),
    ('44-reorder-paragraphs', {}, act_reorder_paragraphs),
    ('45-reorder-sections', {}, act_reorder_sections),
    ('46-reorder-dragging', {}, act_reorder_dragging),
    ('47-notes-list', {'notes': 'true'}, open_notes),
    ('48-note-editor', {'notes': 'true'}, act_note_editor),
    ('49-sentence-note-marker', {'notes': 'true'}, act_sentence_note_marker),
    ('50-set-aside-list', {'notes': 'true'}, open_set_aside),
    ('51-set-aside-delete-dialog', {'notes': 'true'}, act_set_aside_delete),
    # The 006 states. The numbers come from the 006 tasks.
    ('52-guide-offer', {}, act_guide_offer),
    ('53-guide-off', {}, act_guide_off),
    ('54-guide-step1', {'guide': 'on'}, act_guide_step1),
    ('55-guide-intro', {'guide': 'on', 'intro': 'true'}, act_guide_intro),
    ('56-guide-step-list-states', {'guide': 'steps'}, act_guide_step_states),
    ('57-status-step-button', {'guide': 'steps'}, act_status_step_button),
    ('58-guide-restart-dialog', {'guide': 'steps'}, act_guide_restart),
    ('59-guide-narrow', {'guide': 'on'}, act_guide_narrow),
    ('60-guide-step3-reading', {'guide': 'step3'}, act_guide_reading),
    ('61-guide-step4-strip', {'guide': 'step4'}, act_guide_strip),
    ('62-guide-step5-missing', {'guide': 'step5'}, act_guide_missing),
    ('63-guide-step6-short', {'guide': 'step6'}, act_guide_short),
    ('64-guide-step7-versions', {'guide': 'step7'}, act_guide_versions),
    ('65-guide-no-longer-met', {'guide': 'lapsed'}, act_guide_lapsed),
    ('66-rebuild-dialog', {'guide': 'step8'}, act_rebuild_dialog),
    ('67-rebuild-outline-hidden', {'guide': 'step8'}, act_rebuild_outline),
    ('68-rebuild-show-dialog', {'guide': 'step8'}, act_rebuild_show),
    ('69-rebuild-place', {'guide': 'step8'}, act_rebuild_place),
    ('90-rebuild-earlier-draft', {'guide': 'step8'}, act_rebuild_draft),
    ('91-trial-paragraph', {'guide': 'step9'}, act_trial_paragraph),
    ('92-finish-question', {'guide': 'step9'}, act_finish_question),
    ('93-finished', {'guide': 'step9'}, act_finished),
    ('70-find-open', {}, act_find_open),
    ('71-find-replace', {}, act_find_replace),
    ('72-find-footnote', {}, act_find_footnote),
    ('73-history-list', {'history': 'true'}, open_history),
    ('74-history-row-menu', {'history': 'true'}, act_history_menu),
    ('75-save-version-popover', {'history': 'true'}, act_save_version),
    # The version has the language that is not the interface language.
    ('76-history-preview', {'history': 'true', 'open': 'other'}, act_history_preview),
    ('77-history-restore-dialog', {'history': 'true'}, act_history_restore),
    ('78-replace-not-saved', {}, act_replace_not_saved),
    ('79-search-start', {}, act_search_start),
    ('80-search-results', {'notes': 'true'}, act_search_results),
    ('81-search-empty', {}, act_search_empty),
    ('82-search-open-title', {'notes': 'true', 'open': 'none'}, search_open('title', 'cool', 'برودتها')),
    ('83-search-open-text', {'notes': 'true', 'open': 'none'},
     search_open('text', 'sun reaches the stone', 'تصل إلى الحجر')),
    ('84-search-open-footnote', {'notes': 'true', 'open': 'none'},
     search_open('footnote', 'peak', 'تبلغان')),
    ('85-search-open-outline', {'notes': 'true', 'open': 'none'}, search_open('outline', 'roots', 'الجذور')),
    ('86-search-open-note', {'notes': 'true', 'open': 'none'},
     search_open('note', 'panel', 'طلبت')),
    ('87-search-open-set-aside', {'notes': 'true', 'open': 'none'},
     search_open('setAside', 'catchers', 'ملاقف')),
    # The 004 states. They had numbers 52-54 before the merge with main.
    ('94-export-pdf', {}, act_export_pdf),
    ('95-export-error', {}, act_export_error),
    ('96-import-report', {}, act_import_report),
]


def unmarked(text):
    """The text without the direction marks of its parameters."""
    return re.sub('[\u2066-\u2069]', '', text)


def tour_text(c, pattern, what, wait=8):
    """The match of the first AT-SPI text that has this pattern."""
    found = []

    def match(n):
        hit = 'Text' in n.get_interfaces() and re.search(pattern, unmarked(own_text(n)))
        if hit:
            found.append(hit)
        return bool(hit)
    c.find(match, what, wait)
    return found[-1]


def tour_at(c, number, wait=15):
    """Proof: the tour shows this step."""
    parts = re.split(r'\{(\w+)\}', c.text('tour.announce'))
    pattern = ''.join(re.escape(part) if i % 2 == 0 else
                      {'number': rf'(?<!\d){int(number)}(?!\d)', 'total': r'\d+'}.get(part, '.+')
                      for i, part in enumerate(parts))
    # The interface can use Arabic digits.
    digits = str(number).translate(str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩'))
    tour_text(c, f'{pattern}|{pattern.replace(str(number), digits)}', f'tour step {number}', wait)


def read_probe(c):
    """The boxes of the card and of the ring, as (x, y, w, h). It waits until they are at rest."""
    last = None
    for _ in range(10):
        hit = tour_text(c, r'tour-probe card=([-\d,]+) ring=([-\d,]+)', 'tour probe')
        boxes = [tuple(map(int, hit.group(i).split(','))) for i in (1, 2)]
        if boxes == last:
            return boxes
        last = boxes
        time.sleep(0.7)
    raise LookupError(f'the tour probe still moves: {last}')


def cover_fault(card, ring, width, height):
    """The fault of the card place, or None. The gap of 8 px is the one of placeCard.ts."""
    cx, cy, cw, ch = card
    rx, ry, rw, rh = ring
    # Only the part of the ring box in the window counts. A long view goes below the window.
    rw, rh = min(rx + rw, width) - max(rx, 0), min(ry + rh, height) - max(ry, 0)
    rx, ry = max(rx, 0), max(ry, 0)
    if cx < 0 or cy < 0 or cx + cw > width or cy + ch > height:
        return 'the card is not inside the window'
    covered = (max(0, min(cx + cw, rx + rw) - max(cx, rx))
               * max(0, min(cy + ch, ry + rh) - max(cy, ry)))
    if covered * 2 > rw * rh:
        return 'the card covers more than half of the ring box'
    room = (ry + rh + 8 + ch <= height - 8 or ry - 8 - ch >= 8
            or rx + rw + 8 + cw <= width - 8 or rx - 8 - cw >= 8)
    if covered and room:
        return 'the card covers the ring box, and a side has room'
    return None


def act_tour(number, targets):
    def act(c):
        for n in range(2, number + 1):
            c.screen.key('PageDown')
            tour_at(c, n)
        time.sleep(1)  # The screen of the step, then the move of the ring and the card.
        card, ring = read_probe(c)
        boxes = f'card={card} ring={ring}'
        print(f'probe tour-{number:02} {c.lang} {c.width}x{c.height} {boxes}', flush=True)
        if targets and not (ring[2] and ring[3]):
            return f'no ring: {boxes}'
        fault = cover_fault(card, ring, c.width, c.height)
        return f'{fault}: {boxes}' if fault else None
    return act


def tour_states():
    """The states "tour-01" to "tour-22", one for each step of steps.ts."""
    source = open(f'{ROOT}/frontend/src/lib/tour/steps.ts', encoding='utf-8').read()
    found = re.findall(r"step\(\s*'([a-z]+\.[a-z]+)',?\s*(\[[^\]]*\])?",
                       source.split('export const steps')[1])
    if len(found) != 22:
        sys.exit(f'capture: found {len(found)} steps in steps.ts, not 22. Update tour_states().')
    return [(f'tour-{n:02}', {}, act_tour(n, targets not in ('', '[]')))
            for n, (_, targets) in enumerate(found, 1)]


def demo_library(work, case_dir, lang, theme):
    """Makes the demo library in case_dir. The command has no theme flag."""
    subprocess.run([f'{work}/demo', '-out', case_dir, '-ui', lang], cwd=ROOT, check=True,
                   stdout=subprocess.DEVNULL)
    with contextlib.closing(sqlite3.connect(f'{case_dir}/data/essayapp/library.db')) as db, db:
        db.execute('INSERT OR REPLACE INTO settings VALUES (?, ?)', ('ui.theme', json.dumps(theme)))


def run_case(screen, work, out, state, lang, theme, size, essay='same', library=None):
    from PIL import ImageGrab
    name, seed, act = state
    seed = dict(seed)
    fixed = seed.pop('essay', None)  # A state can need the essay of one language.
    if fixed:
        essay = 'same' if fixed == lang else 'other'
    if essay == 'other':
        seed['open'] = 'other'
    case_dir = f'{work}/case'
    shutil.rmtree(case_dir, ignore_errors=True)
    for sub in ('cache',) if library == 'demo' else ('data', 'config', 'cache'):
        os.makedirs(f'{case_dir}/{sub}')
    env = dict(os.environ, XDG_DATA_HOME=f'{case_dir}/data', XDG_CONFIG_HOME=f'{case_dir}/config',
               XDG_CACHE_HOME=f'{case_dir}/cache')
    flags = [f'-{key}={value}' for key, value in seed.items() if key != 'dictionary']
    if library == 'demo':
        demo_library(work, case_dir, lang, theme)
    else:
        subprocess.run([f'{work}/seed', f'-ui={lang}', f'-theme={theme}', *flags], env=env, check=True)
    if seed.get('dictionary') == 'none':
        env['ESSAY_AUDIT_HUNSPELL'] = f'{case_dir}/none'
    case = Case(screen, lang, size, env['XDG_DATA_HOME'])
    if seed.get('open') == 'other':
        case.essay = 'ar' if lang == 'en' else 'en'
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
        if library == 'demo':  # The tour starts by itself, and hides the app from AT-SPI.
            tour_at(case, 1)
        elif name in GALLERY_NAMES:
            gallery_ready(case)
        else:
            case.button('settings.open')
        time.sleep(1.2)
        fault = None
        if act:
            fault = act(case)
            time.sleep(0.8)
        path = f'{out}/{name}_{lang}_{theme}_{size}'
        if essay == 'other' and not fixed:
            path += '_other'
        if name == GALLERY[0]:
            grab_pages(screen, case, path)
        else:
            ImageGrab.grab(bbox=(0, 0, case.width, case.height), xdisplay=DISPLAY).save(
                f'{path}.png', optimize=True)
        if fault:  # The image shows the fault.
            raise AssertionError(fault)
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
    states = tour_states() if args.library == 'demo' else STATES + GALLERY_STATES
    for lang in args.lang.split(','):
        for theme in args.theme.split(','):
            for size in args.size.split(','):
                for state in states:
                    if (args.only and state[0] not in args.only.split(',')
                            or not args.only and state[0] in GALLERY_NAMES):
                        continue
                    for essay in args.essay.split(','):
                        if essay == 'other' and 'essay' in state[1]:
                            continue
                        label = f'{state[0]}_{lang}_{theme}_{size}' + ('_other' if essay == 'other' else '')
                        try:
                            run_case(screen, args.work, args.out, state, lang, theme, size, essay,
                                     args.library)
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
    parser.add_argument('--essay', default='same')
    parser.add_argument('--library', choices=['demo'])
    parser.add_argument('--work')
    parser.add_argument('--portal', action='store_true')
    args = parser.parse_args()
    args.out = os.path.abspath(args.out)
    if args.portal:
        sys.exit(portal())
    if args.work:
        sys.exit(inner(args))

    only = args.only.split(',') if args.only else []
    gallery = [name for name in only if name in GALLERY_NAMES]
    if gallery and gallery != only:
        parser.error('the gallery needs its own build. Do not mix gallery and app states.')
    if args.library and (gallery or args.essay != 'same'):
        parser.error('--library demo has only the tour states, with no --essay.')
    os.makedirs(args.out, exist_ok=True)
    work = tempfile.mkdtemp(prefix='essay-audit-')
    build(work, gallery=bool(gallery), demo=args.library == 'demo')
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
                   '--work', work, '--lang', args.lang, '--theme', args.theme, '--size', args.size,
                   '--essay', args.essay]
        if args.only:
            command += ['--only', args.only]
        if args.library:
            command += ['--library', args.library]
        code = subprocess.run(command, env=env).returncode
    finally:
        xephyr.send_signal(signal.SIGTERM)
        xephyr.wait()
    shutil.rmtree(work, ignore_errors=True)
    sys.exit(code)


if __name__ == '__main__':
    main()
