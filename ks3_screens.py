"""Realistic pictures of real screens for the KS3 skill cards (Zack, 2026-12-09: "real examples of where to click").

Each picture is plain HTML and CSS drawn to look like the real app (Gmail, Blender, Windows File Explorer,
Notepad), with one glowing ring round the place to click. No logos or copied artwork: just the layout,
the names of the buttons and the colours, so pupils can match it to their own screen.

A step uses it with  "screen": "<view>:<spot>"  and, if it isn't a plain click, "verb": "Right-click here".
Views and their spots are listed in VIEWS at the bottom. The picture always keeps the same shape (16 by 10),
so it never changes size on the page.
"""
from html import escape as e

def _hot(spot, name, verb):
    """Attributes for an element that could be the click target."""
    if spot != name:
        return ""
    return f' data-hot="{e(verb)}"'

# ---- the browser frame round web apps ---------------------------------------------------
def _browser(url, title, inner):
    return (f'<div class="sc-br"><div class="sc-tabs"><span class="sc-tab">{e(title)}</span><span class="sc-plus">+</span>'
            f'<span class="sc-wc"><i>&#8211;</i><i>&#9633;</i><i>&#10005;</i></span></div>'
            f'<div class="sc-addr"><span class="sc-nav">&#8592; &#8594; &#8635;</span><span class="sc-url">{e(url)}</span></div>'
            f'<div class="sc-page">{inner}</div></div>')

# ---- Gmail ---------------------------------------------------------------------------------
MAILS = [("Mrs Patel", "Homework for Friday", "Please finish the worksheet on networks...", True),
         ("School Library", "Your book is due back", "Hi, just a reminder that...", True),
         ("Sam Jones", "Group project", "I've done the first slide, can you...", False),
         ("Computing Club", "Club is on Thursday", "Bring your login details...", False),
         ("Mr Ahmed", "Trip letter", "The letter is attached. Please...", False)]

def _gmail_side(spot, verb):
    rows = [("inbox", "Inbox", "2"), ("starred", "Starred", ""), ("sent", "Sent", ""), ("drafts", "Drafts", ""), ("spam", "Spam", "")]
    li = "".join(f'<li class="{"on" if k == "inbox" else ""}"{_hot(spot, k, verb)}><span class="sc-ic">{ic}</span>{n}<b>{c}</b></li>'
                 for (k, n, c), ic in zip(rows, ["&#9993;", "&#9734;", "&#10148;", "&#9998;", "&#9888;"]))
    return (f'<div class="gm-side"><div class="gm-compose"{_hot(spot, "compose", verb)}><span>&#9998;</span>Compose</div><ul>{li}</ul></div>')

def _gmail_top(spot, verb):
    return (f'<div class="gm-top"><span class="gm-burger">&#9776;</span><span class="gm-name">Gmail</span>'
            f'<span class="gm-search"{_hot(spot, "search", verb)}>&#128269;&nbsp; Search mail</span><span class="gm-av">S</span></div>')

def gmail_inbox(spot, verb, compose=False):
    rows = "".join(f'<li class="{"unread" if u else ""}"{_hot(spot, "email" if n == 0 else "", verb)}><span class="gm-chk"></span><span class="gm-star">&#9734;</span>'
                   f'<span class="gm-from">{e(f)}</span><span class="gm-subj"><b>{e(s)}</b> - {e(p)}</span><span class="gm-time">{9 + n}:{"05" if n % 2 else "40"}</span></li>'
                   for n, (f, s, p, u) in enumerate(MAILS))
    main = (f'<div class="gm-main"><div class="gm-tool"><span class="gm-chk"></span>&#8635;&nbsp;&nbsp;&#8942;<span class="gm-pg">1-5 of 5</span></div>'
            f'<ul class="gm-list">{rows}</ul></div>')
    win = ""
    if compose:
        clip = _hot(spot, "clip", verb)
        att = '<span class="gm-att">worksheet.docx <small>(24 KB)</small> &#10005;</span>' if compose == "attached" else ""
        win = (f'<div class="gm-new"><div class="gm-newh">New message<span>&#8211; &#8599; &#10005;</span></div>'
               f'<div class="gm-f"{_hot(spot, "to", verb)}><small>To</small>{"<i>mrs.patel@school.org</i>" if compose != "empty" else ""}</div>'
               f'<div class="gm-f"{_hot(spot, "subject", verb)}><small>Subject</small>{"<i>Homework question</i>" if compose not in ("empty", "to") else ""}</div>'
               f'<div class="gm-body"{_hot(spot, "body", verb)}>{"Dear Mrs Patel," if compose not in ("empty", "to") else ""}{att}</div>'
               f'<div class="gm-bar"><span class="gm-send"{_hot(spot, "send", verb)}>Send</span><span class="gm-tools">A&nbsp;&nbsp;<span{clip}>&#128206;</span>&nbsp;&nbsp;&#128279;&nbsp;&nbsp;&#9786;&nbsp;&nbsp;&#128444;</span><span class="gm-bin">&#128465;</span></div></div>')
    return _browser("mail.google.com", "Inbox - Gmail", f'<div class="gml">{_gmail_top(spot, verb)}<div class="gm-row">{_gmail_side(spot, verb)}{main}</div>{win}</div>')

def gmail_read(spot, verb, fake=False):
    who, addr, subj = ("Mrs Patel", "mrs.patel@school.org", "Homework for Friday") if not fake else ("Gmail Team", "security-alert@gmai1-help.xyz", "Your account will close today!")
    body = ("Hi all, please finish the worksheet on networks by Friday. Thanks, Mrs Patel" if not fake
            else "Act now! Click the link below and type your password or your account will be closed.")
    tip = f'<span class="gm-tip">{e(addr)}</span>' if spot == "sender" else ""
    main = (f'<div class="gm-main gm-read"><div class="gm-tool"><span{_hot(spot, "back", verb)}>&#8592;</span>&nbsp;&nbsp;&#128229;&nbsp;&nbsp;&#9888;&nbsp;&nbsp;&#128465;</div>'
            f'<h4>{e(subj)}</h4><div class="gm-who"><span class="gm-av2">{who[0]}</span><span{_hot(spot, "sender", verb)}><b>{e(who)}</b> <small>&lt;{e(addr if spot != "sender" else "...")}&gt;</small>{tip}</span>'
            f'<span class="gm-rt">10:40&nbsp;&nbsp;&#9734;&nbsp;&nbsp;&#8617;&nbsp;&nbsp;<span{_hot(spot, "dots", verb)}>&#8942;</span></span></div>'
            f'<p class="gm-text">{e(body)}</p>'
            + (f'<p class="gm-link">www.gmai1-help.xyz/login</p>' if fake else "")
            + f'<div class="gm-btns"><span{_hot(spot, "reply", verb)}>&#8617; Reply</span><span{_hot(spot, "replyall", verb)}>&#8617;&#8617; Reply all</span><span{_hot(spot, "forward", verb)}>&#8618; Forward</span></div>')
    menu = ""
    if spot == "report":
        menu = ('<ul class="sc-menu gm-menu"><li>Reply</li><li>Forward</li><li>Delete this message</li><li>Block "Gmail Team"</li>'
                f'<li data-hot="{e(verb)}">Report phishing</li><li>Print</li></ul>')
    main += menu + "</div>"
    return _browser("mail.google.com", f"{subj} - Gmail", f'<div class="gml">{_gmail_top(spot, verb)}<div class="gm-row">{_gmail_side(spot, verb)}{main}</div></div>')

def gmail_signin(spot, verb):
    return _browser("gmail.com", "Gmail", f'<div class="gm-signin"><b>Sign in</b><span>to continue to Gmail</span>'
                    f'<span class="gm-in"{_hot(spot, "account", verb)}>Email or phone</span><span class="gm-next">Next</span></div>')

def file_open(spot, verb):
    files = [("&#128196;", "worksheet.docx"), ("&#128444;", "poster.png"), ("&#128196;", "notes.txt")]
    li = "".join(f'<li{_hot(spot, "file" if n == 0 else "", verb)} class="{"sel" if n == 0 and spot == "open" else ""}">{ic} {e(f)}</li>' for n, (ic, f) in enumerate(files))
    return (f'<div class="sc-dlg"><div class="sc-dlgh">Open<span>&#10005;</span></div><div class="sc-dlgb"><ul class="ex-nav"><li>Desktop</li><li>Downloads</li><li class="on">Documents</li><li>Pictures</li></ul>'
            f'<ul class="sc-files">{li}</ul></div><div class="sc-dlgf"><span class="sc-fn">File name: {"worksheet.docx" if spot == "open" else ""}</span>'
            f'<span class="sc-btn blue"{_hot(spot, "open", verb)}>Open</span><span class="sc-btn">Cancel</span></div></div>')

# ---- Blender -------------------------------------------------------------------------------
def _bl_props(spot, verb, tab, mode="Object"):
    tabs = [("tool", "#8a8a8a"), ("render", "#8a8a8a"), ("output", "#8a8a8a"), ("view", "#8a8a8a"), ("scene", "#8a8a8a"), ("world", "#d0433a"),
            ("object", "#e6993a"), ("modifier", "#4a8cd0"), ("data", "#43a047"), ("material", "#d0433a")]
    col = "".join(f'<span class="bl-tab{" on" if k == tab else ""}"{_hot(spot, k + "tab", verb)} style="--c:{c}"></span>' for k, c in tabs)
    if tab == "output":
        panel = (f'<div class="bl-pp"><div class="bl-prow"><small>Frame Start</small><span class="bl-num">1</span></div>'
                 f'<div class="bl-prow"><small>End</small><span class="bl-num"{_hot(spot, "end", verb)}>48</span></div>'
                 f'<div class="bl-prow"><small>Output</small><span class="bl-num bl-path"{_hot(spot, "path", verb)}>/tmp/ &#128193;</span></div>'
                 f'<div class="bl-prow"><small>Media Type</small><span class="bl-num"{_hot(spot, "media", verb)}>Video</span></div>'
                 f'<div class="bl-prow"><small>Container</small><span class="bl-num"{_hot(spot, "container", verb)}>MPEG-4</span></div></div>')
    elif tab == "material" and mode == "Edit":
        panel = (f'<div class="bl-pp"><div class="bl-slots"><span>&#9679; Material</span><span class="on">&#9679; Material.001</span><i{_hot(spot, "plus", verb)}>+</i></div>'
                 f'<div class="bl-abtn"><span{_hot(spot, "assign", verb)}>Assign</span><span>Select</span><span>Deselect</span></div>'
                 f'<div class="bl-prow"><small>Base Color</small><span class="bl-col b"{_hot(spot, "basecolor", verb)}></span></div></div>')
    elif tab == "material" and spot in ("new", "materialtab"):
        panel = f'<div class="bl-pp"><div class="bl-slot">Material</div><span class="bl-new"{_hot(spot, "new", verb)}>+ New</span></div>'
    elif tab == "material":
        panel = (f'<div class="bl-pp"><div class="bl-slot">Material.001</div><div class="bl-prow"><small>Surface</small> Principled BSDF</div>'
                 f'<div class="bl-prow"><small>Base Color</small><span class="bl-col"{_hot(spot, "basecolor", verb)}></span></div>'
                 f'<div class="bl-prow"><small>Metallic</small><span class="bl-num">0.000</span></div><div class="bl-prow"><small>Roughness</small><span class="bl-num">0.500</span></div></div>')
    elif tab == "data":
        panel = (f'<div class="bl-pp"><div class="bl-slot">Point</div><div class="bl-prow"><small>Color</small><span class="bl-col w"></span></div>'
                 f'<div class="bl-prow"><small>Power</small><span class="bl-num"{_hot(spot, "power", verb)}>1000 W</span></div><div class="bl-prow"><small>Radius</small><span class="bl-num">0.1 m</span></div></div>')
    else:
        panel = '<div class="bl-pp"><div class="bl-prow"><small>Location X</small><span class="bl-num">0 m</span></div><div class="bl-prow"><small>Location Y</small><span class="bl-num">0 m</span></div><div class="bl-prow"><small>Location Z</small><span class="bl-num">0 m</span></div></div>'
    return f'<div class="bl-props"><div class="bl-tabs">{col}</div>{panel}</div>'

def blender(spot, verb, tab="object", shading=1, menu="", selected=True, light=False, mode="Object", time=False, sidebar=False):
    balls = "".join(f'<span class="bl-ball{" on" if i == shading else ""}"{_hot(spot, "shade" + str(i), verb)}></span>' for i in range(4))
    names = ["View", "Select", "Add", "Mesh", "Edge", "Face"] if mode == "Edit" else ["View", "Select", "Add", "Object"]
    menus = "".join(f'<span{_hot(spot, "m-" + m.lower(), verb)}>{m}</span>' for m in names)
    if mode == "Edit":
        menus += ('<span class="bl-selm">' + "".join(f'<i class="{k}{" on" if k == "face" else ""}"{_hot(spot, k, verb)}><s></s></i>' for k in ("vert", "edge", "face")) + "</span>"
                  + f'<span class="bl-prop"{_hot(spot, "propedit", verb)}>&#9673;</span>')
    out = "".join(f'<li>{"&nbsp;&nbsp;" if n != "Collection" else ""}<span{_hot(spot, "out-" + n.lower(), verb)}>{n}</span></li>' for n in ["Collection", "Camera", "Cube", "Light"])
    drop = ""
    if menu == "add":
        items = ["Plane", "Cube", "Circle", "UV Sphere", "Ico Sphere", "Cylinder", "Cone"]
        want = {"plane": "Plane", "cube": "Cube", "cylinder": "Cylinder", "cone": "Cone", "ico": "Ico Sphere"}.get(spot, "UV Sphere")
        drop = ('<ul class="sc-menu bl-menu" style="left:26%;top:22%"><li class="on">Mesh &#9656;</li><li>Curve</li><li>Light &#9656;</li><li>Camera</li></ul>'
                '<ul class="sc-menu bl-menu" style="left:47%;top:22%">' + "".join(f'<li{_hot(want, i, verb)}>{i}</li>' for i in items) + "</ul>")
    elif menu == "lastop":   # the small "Adjust Last Operation" box at the bottom left after adding a shape
        what = spot or "vertices"
        drop = (f'<div class="bl-lastop"><b>&#9662; Add Cone</b><div class="bl-prow"><small>Vertices</small><span class="bl-num"{_hot(what, "vertices", verb)}>4</span></div>'
                f'<div class="bl-prow"><small>Radius 1</small><span class="bl-num">1 m</span></div><div class="bl-prow"><small>Depth</small><span class="bl-num">2 m</span></div></div>')
    elif menu == "light":
        drop = ('<ul class="sc-menu bl-menu" style="left:26%;top:22%"><li>Mesh &#9656;</li><li>Curve</li><li class="on">Light &#9656;</li><li>Camera</li></ul>'
                '<ul class="sc-menu bl-menu" style="left:47%;top:34%">' + "".join(f'<li{_hot(spot or "point", k.lower(), verb)}>{k}</li>' for k in ("Point", "Sun", "Spot", "Area")) + "</ul>")
    elif menu == "view":
        drop = ('<ul class="sc-menu bl-menu" style="left:2%;top:13%"><li>Sidebar</li><li>Frame All</li><li class="on">Align View &#9656;</li><li>Cameras &#9656;</li></ul>'
                f'<ul class="sc-menu bl-menu" style="left:23%;top:30%"><li data-hot="{e(verb)}">Align Active Camera to View</li><li>Align View to Active</li></ul>')
    elif menu == "edge":
        drop = f'<ul class="sc-menu bl-menu" style="left:34%;top:13%"><li>Extrude Edges</li><li>Bevel Edges</li><li data-hot="{e(verb)}">Subdivide</li><li>Bridge Edge Loops</li></ul>'
    elif menu == "keyed":
        drop = f'<ul class="sc-menu bl-menu" style="left:30%;top:52%"><li>Constant</li><li data-hot="{e(verb)}">Linear</li><li>Bezier</li></ul>'
    elif menu == "right":
        drop = f'<ul class="sc-menu bl-menu" style="left:52%;top:46%"><li>Object</li><li data-hot="{e(verb)}">Shade Smooth</li><li>Shade Flat</li><li>Duplicate Objects</li><li>Delete</li></ul>'
    cube = f'<div class="bl-cube{" sel" if selected else ""}{" edit" if mode == "Edit" else ""}"{_hot(spot, "cube", verb)}>' + ('<i></i><i></i><i></i><i></i><b' + _hot(spot, "aface", verb) + '></b>' if mode == "Edit" else "") + "</div>"
    if spot == "loop":
        cube += f'<div class="bl-loop" data-hot="{e(verb)}"></div>'
    if spot == "knife":
        cube += f'<div class="bl-knife" data-hot="{e(verb)}"></div>'
    side_n = ""
    if sidebar:
        side_n = (f'<div class="bl-npanel"><div class="bl-ntabs"><span>Item</span><span>Tool</span><span class="on">View</span></div><b>View Lock</b>'
                  f'<label><span class="bl-chk"{_hot(spot, "camlock", verb)}></span>Camera to View</label><label><span class="bl-chk"></span>Lock to 3D Cursor</label></div>')
    view = (f'<div class="bl-vp{" solid" if shading == 1 else " mat"}"><div class="bl-vph"><span class="bl-mode{" ed" if mode == "Edit" else ""}"{_hot(spot, "mode", verb)}>{mode} Mode</span>{menus}<span class="bl-shade">{balls}</span></div>'
            f'<div class="bl-grid"></div>{cube}'
            + ('<div class="bl-light"></div>' if light else "")
            + f'<div class="bl-giz"><span class="x">X</span><span class="y">Y</span><span class="z">Z</span></div>'
            f'<div class="bl-vtools"><span>&#128269;</span><span>&#9995;</span><span{_hot(spot, "camera", verb)}>&#127909;</span></div>'
            f'<div class="bl-empty"{_hot(spot, "viewport", verb)}></div>{side_n}{drop}</div>')
    rmenu = ""
    if menu == "render":
        rmenu = f'<ul class="sc-menu bl-menu" style="left:14%;top:7%"><li>Render Image <small>F12</small></li><li data-hot="{e(verb)}">Render Animation <small>Ctrl F12</small></li><li>View Render</li></ul>'
    top = (f'<div class="bl-top"><span class="bl-logo">&#9679;</span><span>File</span><span>Edit</span><span{_hot(spot, "m-render", verb)}>Render</span><span>Window</span><span>Help</span>'
           '<span class="bl-ws on">Layout</span><span class="bl-ws">Modeling</span><span class="bl-ws">Shading</span><span class="bl-ws">Animation</span></div>')
    side = f'<div class="bl-right"><ul class="bl-out">{out}</ul>{_bl_props(spot, verb, tab, mode)}</div>'
    if time:
        ticks = "".join(f'<span style="left:{4 + i * 3.6:.1f}%">{i * 10 if i else 1}</span>' for i in range(0, 26) if i % 2 == 0)
        keys = "".join(f'<i style="left:{4 + f / 10 * 3.6:.1f}%"></i>' for f in (1, 12, 24))
        tl = (f'<div class="bl-time big"><div class="bl-tlh"><span{_hot(spot, "play", verb)}>&#9654;</span><span>Start <b>1</b></span>'
              f'<span{_hot(spot, "end", verb)}>End <b>24</b></span><span class="bl-cur">Frame <b>12</b></span></div>'
              f'<div class="bl-tlr">{ticks}{keys}<em style="left:{4 + 1.2 * 3.6:.1f}%"{_hot(spot, "playhead", verb)}>12</em></div></div>')
    else:
        tl = '<div class="bl-time">&#9654; Frame 1</div>'
    return f'<div class="bl">{top}<div class="bl-row">{view}{side}</div>{tl}{rmenu}</div>'

def blender_splash(spot, verb):
    return (f'<div class="bl"><div class="bl-top"><span class="bl-logo">&#9679;</span><span>File</span><span>Edit</span></div><div class="bl-row"><div class="bl-vp"><div class="bl-grid"></div></div></div>'
            f'<div class="bl-splash"><div class="bl-sph">Blender 5</div><div class="bl-spb"><div><b>New File</b><span{_hot(spot, "general", verb)}>&#9633; General</span><span>&#9633; 2D Animation</span>'
            f'<span>&#9633; Sculpting</span></div><div><b>Recent Files</b><span>room.blend</span><span>robot.blend</span></div></div></div></div>')

def blender_render(spot, verb):
    menu = ""
    if spot == "saveas":
        menu = f'<ul class="sc-menu bl-menu" style="left:8%;top:12%"><li>Open...</li><li>Save</li><li data-hot="{e(verb)}">Save As...</li></ul>'
    return (f'<div class="bl"><div class="bl-top"><span{_hot(spot, "image", verb)}>Image</span><span>View</span><span class="bl-ws on">Blender Render</span></div>'
            f'<div class="bl-row"><div class="bl-vp bl-renderimg"><div class="bl-cube sel mat"></div>{menu}</div></div></div>')

# ---- Windows --------------------------------------------------------------------------------
def _win(title, inner, spot, verb, cls=""):
    return (f'<div class="wn {cls}"><div class="wn-bar"{_hot(spot, "titlebar", verb)}><span class="wn-t">{e(title)}</span>'
            f'<span class="wn-b"><i{_hot(spot, "min", verb)}>&#8211;</i><i{_hot(spot, "max", verb)}>&#9633;</i><i class="x"{_hot(spot, "close", verb)}>&#10005;</i></span></div>'
            f'<div class="wn-in">{inner}</div><span class="wn-corner"{_hot(spot, "corner", verb)}></span></div>')

def _taskbar(spot, verb):
    return (f'<div class="wn-task"><span class="wn-start"{_hot(spot, "start", verb)}>&#8862;</span><span class="wn-ts">&#128269; Search</span>'
            f'<span class="wn-ti">&#128193;</span><span class="wn-ti on"{_hot(spot, "taskicon", verb)}>&#9998;</span><span class="wn-ti">&#127760;</span><span class="wn-clock">10:40</span></div>')

def explorer(spot, verb, place="Documents", menu=False, files=None):
    places = ["Home", "Desktop", "Downloads", "Documents", "Pictures", "Computing"]
    nav = "".join(f'<li class="{"on" if p == place else ""}"{_hot(spot, "p-" + p.lower(), verb)}>{"&#128193;" if p != "Home" else "&#8962;"} {p}</li>' for p in places)
    files = files or ([("&#128193;", "Computing"), ("&#128193;", "English"), ("&#128196;", "Science homework.docx")] if place == "Documents"
                      else [("&#128196;", "worksheet.docx"), ("&#128444;", "IMG_2041.png"), ("&#128196;", "letter.pdf")])
    li = "".join(f'<li{_hot(spot, "f" + str(n), verb)}><span class="fi">{ic}</span><span>{e(f)}</span></li>' for n, (ic, f) in enumerate(files))
    ctx = ""
    if menu:
        ctx = ('<ul class="sc-menu" style="left:52%;top:40%"><li>View &#9656;</li><li>Sort by &#9656;</li><li class="on">New &#9656;</li><li>Properties</li></ul>'
               f'<ul class="sc-menu" style="left:74%;top:52%"><li data-hot="{e(verb)}">&#128193; Folder</li><li>Shortcut</li><li>Text Document</li></ul>')
    inner = (f'<div class="ex-top"><span{_hot(spot, "back", verb)}>&#8592;</span> &#8594; &#8593;<span class="ex-addr">This PC &#8250; {e(place)}</span>'
             f'<span class="ex-search"{_hot(spot, "search", verb)}>&#128269; Search {e(place)}</span></div>'
             f'<div class="ex-row"><ul class="ex-nav">{nav}</ul><div class="ex-main"><ul class="sc-files big">{li}</ul><div class="ex-gap"{_hot(spot, "empty", verb)}></div>{ctx}</div></div>')
    return f'<div class="wn-desk">{_win("File Explorer", inner, spot, verb, "ex")}{_taskbar(spot, verb)}</div>'

def notepad(spot, verb, text="My games", sel=False, menu=False):
    t = f'<span class="np-sel">{e(text)}</span>' if sel else e(text)
    inner = (f'<div class="np-menu"><span>File</span><span>Edit</span><span>View</span></div><div class="np-text">{t}<span class="np-cur"></span></div>')
    return f'<div class="wn-desk">{_win("Untitled - Notepad", inner, spot, verb, "np")}{_taskbar(spot, verb)}</div>'

def desktop(spot, verb, snap=False):
    if snap:
        inner = (f'<div class="wn-desk"><div class="wn-half l">{_win("MadeByZack - Browser", "<div class=np-text>Skill card</div>", "", verb)}</div>'
                 f'<div class="wn-half r"><div class="wn-pick"{_hot(spot, "pick", verb)}>{_win("Notepad", "<div class=np-text>Notes</div>", "", verb)}</div></div>{_taskbar(spot, verb)}</div>')
        return inner
    return f'<div class="wn-desk"><div class="wn-float">{_win("Notepad", "<div class=np-text>Hello</div>", spot, verb)}</div>{_taskbar(spot, verb)}</div>'

# ---- views a step can name ---------------------------------------------------------------------

# ---- Inkscape 1.4 (Zack, 2026-12-10: Y8 vector graphics unit) ------------------------------------
INK_TOOLS = [("select", "&#11009;", "Selector (S)"), ("node", "&#9671;", "Node (N)"), ("rect", "&#9645;", "Rectangle (R)"), ("ellipse", "&#9711;", "Ellipse (E)"),
             ("star", "&#9734;", "Star (*)"), ("pen", "&#10002;", "Pen (B)"), ("pencil", "&#9998;", "Pencil (P)"), ("text", "A", "Text (T)"),
             ("fill", "&#9832;", "Paint bucket"), ("zoom", "&#128269;", "Zoom")]
INK_MENUS = ["File", "Edit", "View", "Layer", "Object", "Path", "Text", "Filters", "Extensions", "Help"]
INK_PAL = ["#000000", "#ffffff", "#808080", "#e5484d", "#ff8a3d", "#f2c94c", "#3fb950", "#2bb3b0", "#3f7ee0", "#a46be0", "#e05aa8", "#8b5a2b",
           "#ffd6d6", "#ffe8c2", "#fff6c2", "#d9f5dd", "#d6eaff", "#eadcff"]
INK_CONTROLS = {
    "select": '<span>X <b>120</b></span><span>Y <b>80</b></span><span>W <b>90</b></span><span>H <b>60</b></span>',
    "rect": '<span>W <b>90</b></span><span>H <b>60</b></span><span{rx}>Rx <b>0</b></span><span>Ry <b>0</b></span>',
    "ellipse": '<span>Rx <b>40</b></span><span>Ry <b>30</b></span><span{arc}>Start <b>0</b>&#176; End <b>0</b>&#176;</span>',
    "star": '<span{poly}>&#11040; Polygon</span><span class="on">&#9734; Star</span><span{corners}>Corners <b>5</b></span><span>Spoke ratio <b>0.5</b></span>',
    "pen": '<span>Mode: <b>Regular B&#233;zier</b></span><span>Shape: <b>None</b></span>',
    "pencil": '<span>Smoothing <b{smooth}>40</b></span>',
    "node": '<span>Insert node</span><span>Delete node</span><span>Join</span><span>Break</span>',
    "text": '<span{font}>Font <b>Sans</b></span><span{size}>Size <b>30</b></span><span>B</span><span>I</span>',
}
INK_DIALOGS = {
    "fill": lambda h: (f'<b class="ik-dh">Fill and Stroke</b><div class="ik-dtabs"><span class="on"{h("filltab")}>Fill</span><span{h("stroketab")}>Stroke paint</span><span{h("styletab")}>Stroke style</span></div>'
                       f'<div class="ik-ptypes"><i>&#10005;</i><i class="on"{h("flat")}>&#9632;</i><i>&#9638;</i><i>&#9673;</i></div>'
                       f'<div class="ik-wheel"{h("wheel")}></div><div class="ik-prow"><small>RGBA</small><span class="ik-in"{h("rgba")}>3f7ee0ff</span></div>'
                       f'<div class="ik-prow"><small>Width</small><span class="ik-in"{h("width")}>4 px</span></div>'),
    "align": lambda h: (f'<b class="ik-dh">Align and Distribute</b><div class="ik-prow"><small>Relative to</small><span class="ik-in"{h("relative")}>Page</span></div>'
                        '<small>Align</small><div class="ik-abtns">' + "".join(f'<i{h(k)}>{g}</i>' for k, g in [("aleft", "&#9703;"), ("acenter", "&#9707;"), ("aright", "&#9704;"), ("atop", "&#9700;"), ("amiddle", "&#9636;"), ("abottom", "&#9701;")]) + "</div>"
                        '<small>Distribute</small><div class="ik-abtns">' + "".join(f'<i{h(k)}>{g}</i>' for k, g in [("dh", "&#8660;"), ("dv", "&#8661;")]) + "</div>"),
    "xml": lambda h: (f'<b class="ik-dh">XML Editor</b><ul class="ik-xml"><li>&lt;svg:svg&gt;</li><li>&nbsp;&nbsp;&lt;svg:g id="layer1"&gt;</li>'
                      f'<li class="on"{h("node")}>&nbsp;&nbsp;&nbsp;&nbsp;&lt;svg:circle id="circle1"&gt;</li><li>&nbsp;&nbsp;&nbsp;&nbsp;&lt;svg:rect id="rect1"&gt;</li></ul>'
                      f'<div class="ik-attrs"><span>cx</span><span>120</span><span>cy</span><span>90</span><span>r</span><span{h("r")}>40</span>'
                      f'<span>style</span><span{h("style")}>fill:#e5484d;stroke:#000</span></div>'),
    "export": lambda h: (f'<b class="ik-dh">Export</b><div class="ik-dtabs"><span class="on">Single Image</span><span>Batch</span></div>'
                         f'<div class="ik-abtns ik-what"><i>Document</i><i class="on"{h("page")}>Page</i><i{h("selection")}>Selection</i></div>'
                         f'<div class="ik-prow"><small>DPI</small><span class="ik-in">96</span></div>'
                         f'<div class="ik-prow"><small>File</small><span class="ik-in ik-file"{h("file")}>badge.png &#128193;</span></div>'
                         f'<div class="ik-prow"><small>Type</small><span class="ik-in"{h("type")}>PNG</span></div>'
                         f'<span class="ik-btn"{h("export")}>Export</span>'),
    "trace": lambda h: (f'<b class="ik-dh">Trace Bitmap</b><div class="ik-dtabs"><span class="on"{h("single")}>Single scan</span><span{h("multi")}>Multiple scans</span></div>'
                        f'<div class="ik-prow"><small>Detection</small><span class="ik-in">Brightness cutoff</span></div>'
                        f'<div class="ik-prow"><small>Threshold</small><span class="ik-in"{h("threshold")}>0.45</span></div>'
                        f'<span class="ik-btn"{h("apply")}>Apply</span>'),
}
INK_DROPS = {
    "file": ["New", "Open...", "Save", "Save As...", "Import...", "Export..."],
    "object": ["Fill and Stroke...", "Align and Distribute...", "Group", "Ungroup", "Raise to Top", "Lower to Bottom"],
    "path": ["Object to Path", "Stroke to Path", "Union", "Difference", "Intersection", "Trace Bitmap..."],
    "edit": ["Undo", "Redo", "Copy", "Paste", "Duplicate", "Select All", "XML Editor..."],
}
INK_ART = {
    "none": "",
    "shapes": '<i class="ik-o ik-r" style="left:20%;top:22%;width:26%;height:30%"></i><i class="ik-o ik-c" style="left:52%;top:30%;width:22%;height:36%"></i>',
    "rect": '<i class="ik-o ik-r sel" style="left:30%;top:26%;width:36%;height:38%"></i>',
    "rround": '<i class="ik-o ik-r sel" style="left:30%;top:26%;width:36%;height:38%;border-radius:1.4em"></i>',
    "circle": '<i class="ik-o ik-c sel" style="left:36%;top:22%;width:26%;height:44%"></i>',
    "star": '<i class="ik-o ik-s sel" style="left:34%;top:18%;width:30%;height:50%"></i>',
    "group": '<i class="ik-o ik-c" style="left:22%;top:30%;width:18%;height:30%"></i><i class="ik-o ik-r" style="left:42%;top:30%;width:18%;height:30%"></i><i class="ik-o ik-s" style="left:62%;top:28%;width:16%;height:34%"></i><i class="ik-selbox" style="left:20%;top:26%;width:60%;height:38%"></i>',
    "overlap": '<i class="ik-o ik-r" style="left:28%;top:24%;width:28%;height:38%"></i><i class="ik-o ik-c sel" style="left:44%;top:34%;width:24%;height:40%"></i>',
    "path": '<svg class="ik-svg" viewBox="0 0 100 62"><polyline points="20,48 38,16 58,40 80,14" fill="none" stroke="#111" stroke-width="1.2"/><g fill="#fff" stroke="#111" stroke-width=".8"><rect x="18" y="46" width="4" height="4"/><rect x="36" y="14" width="4" height="4"/><rect x="56" y="38" width="4" height="4"/><rect x="78" y="12" width="4" height="4"/></g></svg>',
    "nodes": '<svg class="ik-svg" viewBox="0 0 100 62"><path d="M28,50 L36,14 L68,18 L76,50 Z" fill="#a8d8ff" stroke="#111" stroke-width="1"/><g fill="#ccc" stroke="#111" stroke-width=".7"><rect x="26" y="48" width="4" height="4" transform="rotate(45 28 50)"/><rect x="66" y="16" width="4" height="4" transform="rotate(45 68 18)"/><rect x="74" y="48" width="4" height="4" transform="rotate(45 76 50)"/></g><rect x="34" y="12" width="4" height="4" transform="rotate(45 36 14)" fill="#ff8a3d" stroke="#111" stroke-width=".7"/></svg>',
    "text": '<span class="ik-txt">My Badge<i></i></span>',
    "photo": '<i class="ik-photo" style="left:18%;top:20%;width:30%;height:44%"></i><i class="ik-o ik-c" style="left:58%;top:26%;width:20%;height:34%;background:#f29e17"></i>',
}


def inkscape(spot, verb, tool="select", menu="", dialog="", art="shapes"):
    h = lambda k: _hot(spot, k, verb)
    menus = "".join(f'<span{h("m-" + m.lower())}>{m}</span>' for m in INK_MENUS)
    ctrl = INK_CONTROLS.get(tool, "")
    for k in ("rx", "arc", "poly", "corners", "smooth", "font", "size"):
        ctrl = ctrl.replace("{" + k + "}", h(k))
    tools = "".join(f'<i class="{"on" if k == tool else ""}" title="{t}"{h("t-" + k)}>{g}</i>' for k, g, t in INK_TOOLS)
    pal = "".join(f'<i style="background:{c}"{h("pal") if c == "#3f7ee0" else ""}></i>' for c in INK_PAL)
    drop = ""
    if menu in INK_DROPS:
        x = {"file": 1, "edit": 5, "object": 20, "path": 26}.get(menu, 10)
        want = spot.replace("i-", "") if spot.startswith("i-") else ""
        items = "".join(f'<li{" data-hot=" + chr(34) + e(verb) + chr(34) if it.lower().rstrip(".") .replace(" ", "") == want else ""}>{it}</li>' for it in INK_DROPS[menu])
        drop = f'<ul class="sc-menu ik-menu" style="left:{x}%;top:7.5%">{items}</ul>'
    dock = f'<div class="ik-dock">{INK_DIALOGS[dialog](h)}</div>' if dialog in INK_DIALOGS else ""
    return (f'<div class="ik"><div class="ik-menus">{menus}</div><div class="ik-ctrl"><b>{dict((k, t) for k, g, t in INK_TOOLS).get(tool, "")}</b>{ctrl}</div>'
            f'<div class="ik-row"><div class="ik-tools">{tools}</div><div class="ik-canvas"{h("canvas")}><div class="ik-page"{h("page")}>{INK_ART.get(art, "")}</div></div>{dock}'
            f'<div class="ik-cmds"><i>&#128190;</i><i>&#128194;</i><i>&#8634;</i><i>&#8635;</i><i>&#9881;</i></div></div>'
            f'<div class="ik-pal">{pal}</div>'
            f'<div class="ik-status"><span class="ik-fs"{h("fillind")}><small>Fill:</small><i style="background:#3f7ee0"></i><small>Stroke:</small><i style="background:#1b3d73"></i></span>'
            f'<span>Rectangle in layer <b>Layer 1</b>. Click selection to toggle scale/rotation handles.</span><span class="ik-z"{h("zoom")}>Z: 100%</span></div>{drop}</div>')


VIEWS = {
    "gmail-signin": gmail_signin,
    "gmail-inbox": gmail_inbox,
    "gmail-compose": lambda s, v: gmail_inbox(s, v, compose="empty" if s in ("to",) else "full"),
    "gmail-compose-to": lambda s, v: gmail_inbox(s, v, compose="to"),
    "gmail-attached": lambda s, v: gmail_inbox(s, v, compose="attached"),
    "gmail-read": gmail_read,
    "gmail-fake": lambda s, v: gmail_read(s, v, fake=True),
    "file-open": file_open,
    "blender-splash": blender_splash,
    "blender": blender,
    "blender-add": lambda s, v: blender(s, v, menu="add"),
    "blender-addlight": lambda s, v: blender(s, v, menu="light"),
    "blender-lastop": lambda s, v: blender(s, v, menu="lastop"),
    "blender-view": lambda s, v: blender(s, v, menu="view"),
    "blender-right": lambda s, v: blender(s, v, menu="right"),
    "blender-mat0": lambda s, v: blender(s, v, tab="material", shading=2),
    "blender-mat": lambda s, v: blender(s, v, tab="material", shading=2),
    "blender-light": lambda s, v: blender(s, v, tab="data", light=True, selected=False),
    "blender-render": blender_render,
    "blender-edit": lambda s, v: blender(s, v, mode="Edit"),
    "blender-edgemenu": lambda s, v: blender(s, v, mode="Edit", menu="edge"),
    "blender-facemat": lambda s, v: blender(s, v, tab="material", shading=2, mode="Edit"),
    "blender-time": lambda s, v: blender(s, v, time=True),
    "blender-keyed": lambda s, v: blender(s, v, time=True, menu="keyed"),
    "blender-sidebar": lambda s, v: blender(s, v, sidebar=True),
    "blender-output": lambda s, v: blender(s, v, tab="output", selected=False),
    "blender-rendermenu": lambda s, v: blender(s, v, menu="render", selected=False),
    "inkscape": inkscape,
    "inkscape-rect": lambda s, v: inkscape(s, v, tool="rect", art="rect"),
    "inkscape-rround": lambda s, v: inkscape(s, v, tool="rect", art="rround"),
    "inkscape-ellipse": lambda s, v: inkscape(s, v, tool="ellipse", art="circle"),
    "inkscape-star": lambda s, v: inkscape(s, v, tool="star", art="star"),
    "inkscape-fill": lambda s, v: inkscape(s, v, dialog="fill", art="rect"),
    "inkscape-file": lambda s, v: inkscape(s, v, menu="file", art="none"),
    "inkscape-object": lambda s, v: inkscape(s, v, menu="object", art="overlap"),
    "inkscape-path": lambda s, v: inkscape(s, v, menu="path", art="overlap"),
    "inkscape-edit": lambda s, v: inkscape(s, v, menu="edit", art="rect"),
    "inkscape-group": lambda s, v: inkscape(s, v, art="group"),
    "inkscape-align": lambda s, v: inkscape(s, v, dialog="align", art="group"),
    "inkscape-pen": lambda s, v: inkscape(s, v, tool="pen", art="path"),
    "inkscape-node": lambda s, v: inkscape(s, v, tool="node", art="nodes"),
    "inkscape-pencil": lambda s, v: inkscape(s, v, tool="pencil", art="path"),
    "inkscape-text": lambda s, v: inkscape(s, v, tool="text", art="text"),
    "inkscape-export": lambda s, v: inkscape(s, v, dialog="export", art="text"),
    "inkscape-xml": lambda s, v: inkscape(s, v, dialog="xml", art="shapes"),
    "inkscape-photo": lambda s, v: inkscape(s, v, art="photo"),
    "inkscape-trace": lambda s, v: inkscape(s, v, dialog="trace", art="photo"),
    "explorer": explorer,
    "explorer-new": lambda s, v: explorer(s, v, menu=True),
    "explorer-downloads": lambda s, v: explorer(s, v, place="Downloads"),
    "notepad": notepad,
    "notepad-sel": lambda s, v: notepad(s, v, sel=True),
    "desktop": desktop,
    "desktop-snap": lambda s, v: desktop(s, v, snap=True),
}

def screen(ref, verb="Click here", caption=""):
    view, _, spot = ref.partition(":")
    inner = VIEWS[view](spot, verb)
    cap = f'<figcaption>{e(caption)}</figcaption>' if caption else ""
    return f'<figure class="sc" data-screen="{e(view)}"><div class="sc-box">{inner}</div>{cap}</figure>'


def shot(img, hot=None, verb="Click here", caption="", alt="", zoom=None, side=""):
    """A real screenshot (assets/ks3/<img>) with an optional ring: hot = [left, top, width, height] in % of the picture.
    zoom = [left, top, width] in % of the whole screenshot: show only that part, in a 16:10 box, so small text is readable
    (then hot is in % of that part). side = "left" / "right" puts the label beside the ring (for menus).
    A zoomed shot also gets a small "Whole screen" picture in the corner (the zoomed part boxed); tapping it swaps
    between the zoomed part and the whole screen (assets/ks3.js)."""
    def ring_html(x, y, w, h, extra=""):
        sd = f" side-{side}" if side else ""
        return f'<span class="shot-ring{sd}{extra}" style="left:{x:.2f}%;top:{y:.2f}%;width:{w:.2f}%;height:{h:.2f}%" data-hot="{e(verb)}"{" data-side" if side else ""}></span>'
    ring = ring_html(*hot) if hot else ""
    cap = f'<figcaption>{e(caption)}</figcaption>' if caption else ""
    im, cls, mini = "", "", ""
    if zoom:
        zx, zy, zw = zoom   # the screenshots are 16:10, so the part's height is in proportion
        im, cls = f' style="width:{100 * 100 / zw:.2f}%;left:{-zx * 100 / zw:.2f}%;top:{-zy * 100 / zw:.2f}%"', " zoom"
        cx, cy = 50, 50
        if hot:
            x, y, w, h = hot
            cx, cy = x + w / 2, y + h / 2
            ring += ring_html(zx + x * zw / 100, zy + y * zw / 100, w * zw / 100, h * zw / 100, " wr")
        pos = ("b" if cy < 45 else "t") + ("l" if cx > 50 else "r")
        mini = (f'<button type="button" class="shot-mini at-{pos}" aria-label="Show the whole screen">'
                f'<img src="/assets/ks3/{e(img)}" alt="" loading="lazy" decoding="async">'
                f'<i style="left:{zx}%;top:{zy}%;width:{zw}%;height:{zw}%"></i><b class="mz-a">Whole screen</b><b class="mz-b">Zoom in</b></button>')
    return (f'<figure class="sc shot{cls}"><div class="sc-box"><img src="/assets/ks3/{e(img)}" alt="{e(alt or caption or verb)}" loading="lazy" decoding="async"{im}>{ring}{mini}</div>{cap}</figure>')


def pic(p):
    """One picture in a step: {"screen": "view:spot"} (a drawn screen) or {"img": "blender/x.webp", "hot": [...]} (a real screenshot)."""
    if p.get("img"):
        return shot(p["img"], p.get("hot"), p.get("verb", "Click here"), p.get("cap", ""), p.get("alt", ""), p.get("zoom"), p.get("side", ""))
    return screen(p["screen"], p.get("verb", "Click here"), p.get("cap", ""))
