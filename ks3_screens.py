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
        drop = ('<ul class="sc-menu bl-menu" style="left:26%;top:22%"><li class="on">Mesh &#9656;</li><li>Curve</li><li>Light &#9656;</li><li>Camera</li></ul>'
                f'<ul class="sc-menu bl-menu" style="left:47%;top:22%"><li>Plane</li><li>Cube</li><li>Circle</li><li data-hot="{e(verb)}">UV Sphere</li><li>Cylinder</li><li>Cone</li></ul>')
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
