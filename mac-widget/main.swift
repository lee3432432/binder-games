// 시그널 실검 위젯 (macOS) — 바탕화면에 시그널 실시간 검색어 TOP 10을 띄운다.
// 롤링 막대 / 로고 모드, 마우스를 올리면 TOP 10 펼침, 키워드 클릭 → 시그널 의견 나누기
import AppKit
import ServiceManagement

let VERSION = 1
let API = "https://app.signal.bz"
let SITE = "https://binder-games.vercel.app/signal-widget/"
let GREEN = NSColor(srgbRed: 22/255, green: 163/255, blue: 74/255, alpha: 1)

// MARK: - 설정
enum Cfg {
    static let d = UserDefaults.standard
    static var mode: String { get { d.string(forKey: "mode") ?? "bar" } set { d.set(newValue, forKey: "mode") } }
    static var size: Int { get { let v = d.integer(forKey: "size"); return v == 0 ? 100 : max(70, min(150, v)) } set { d.set(newValue, forKey: "size") } }
    static var speed: Int { get { let v = d.integer(forKey: "speed"); return v == 0 ? 3 : max(1, min(10, v)) } set { d.set(newValue, forKey: "speed") } }
    static var theme: String { get { d.string(forKey: "theme") ?? "auto" } set { d.set(newValue, forKey: "theme") } }
    static var pinned: Bool { get { d.bool(forKey: "pinned") } set { d.set(newValue, forKey: "pinned") } }
    static var token: String? { get { d.string(forKey: "token") } set { d.set(newValue, forKey: "token") } }
    static var anchor: NSPoint? {
        get { guard d.object(forKey: "ax") != nil else { return nil }; return NSPoint(x: d.double(forKey: "ax"), y: d.double(forKey: "ay")) }
        set { if let p = newValue { d.set(p.x, forKey: "ax"); d.set(p.y, forKey: "ay") } else { d.removeObject(forKey: "ax"); d.removeObject(forKey: "ay") } }
    }
}

// MARK: - 데이터
struct Kw { let id: String; let rank: Int; let keyword: String; let state: String }

enum Api {
    static func req(_ method: String, _ path: String, token: String?, done: @escaping (Int, [String: Any]?) -> Void) {
        var r = URLRequest(url: URL(string: API + path)!)
        r.httpMethod = method; r.timeoutInterval = 15
        r.setValue("SignalDesktopWidget/1.0 (Mac)", forHTTPHeaderField: "User-Agent")
        r.setValue("application/json", forHTTPHeaderField: "Accept")
        if let t = token { r.setValue("Bearer " + t, forHTTPHeaderField: "Authorization") }
        URLSession.shared.dataTask(with: r) { data, resp, _ in
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            let j = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }
            done(code, j)
        }.resume()
    }
    static func token(force: Bool, done: @escaping (String?) -> Void) {
        if !force, let t = Cfg.token, !t.isEmpty { done(t); return }
        req("POST", "/api/v1/sessions", token: nil) { _, j in
            let t = (j?["data"] as? [String: Any])?["authToken"] as? String
            if let t = t { Cfg.token = t }
            done(t)
        }
    }
    static func fetch(_ done: @escaping ([Kw]?, Date?) -> Void) {
        let path = "/api/v1/realtime-keywords?hoursAgo=0"
        func parse(_ j: [String: Any]?) -> ([Kw]?, Date?) {
            guard let d = j?["data"] as? [String: Any], let arr = d["keywords"] as? [[String: Any]] else { return (nil, nil) }
            var list: [Kw] = []
            for k in arr {
                guard let kw = k["keyword"] as? String else { continue }
                let id = k["keywordId"].map { "\($0)" } ?? ""
                let rank = (k["rank"] as? NSNumber)?.intValue ?? list.count + 1
                list.append(Kw(id: id, rank: rank, keyword: kw, state: ((k["state"] as? String) ?? "STEADY").uppercased()))
            }
            list.sort { $0.rank < $1.rank }
            var date: Date? = nil
            let iso = ISO8601DateFormatter(); iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            let iso2 = ISO8601DateFormatter()
            for key in ["collectedAt", "anchorAt"] { if let s = d[key] as? String, let dt = iso.date(from: s) ?? iso2.date(from: s) { date = dt; break } }
            return (list.isEmpty ? nil : Array(list.prefix(10)), date)
        }
        token(force: false) { t in
            guard let t = t else { DispatchQueue.main.async { done(nil, nil) }; return }
            req("GET", path, token: t) { code, j in
                if code == 401 {
                    token(force: true) { t2 in
                        guard let t2 = t2 else { DispatchQueue.main.async { done(nil, nil) }; return }
                        req("GET", path, token: t2) { _, j2 in let r = parse(j2); DispatchQueue.main.async { done(r.0, r.1) } }
                    }
                } else { let r = parse(j); DispatchQueue.main.async { done(r.0, r.1) } }
            }
        }
    }
    static func open(_ k: Kw?) {
        let q = "utm_source=desktop_widget&utm_medium=widget&utm_campaign=mac"
        let s: String
        if let k = k, !k.id.isEmpty { s = API + "/service/explore/" + (k.id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? k.id) + "/discussion?" + q }
        else { s = API + "/service/realtime?" + q }
        if let u = URL(string: s) { NSWorkspace.shared.open(u) }
    }
}

// MARK: - 위젯 창
final class WidgetWindow: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class WidgetView: NSView {
    // 상태
    var kws: [Kw] = []; var collected: Date?; var lastOk = Date.distantPast
    var error = false, loading = true, fetching = false
    var idx = 0, retry = 0
    var slide: CGFloat = 1, slideAt = Date()
    var expanded = false, hoverIn = false, hoverSince = Date(), leaveSince = Date()
    var hoverRow = -1, hoverRefresh = false, hoverGear = false
    var anim: CGFloat = 0
    var clicked = Set<String>(), clickedDay = ""
    var dragging = false, downAt = NSPoint.zero, anchorAtDown = NSPoint.zero, mouseIsDown = false
    var anchor = NSPoint.zero // 접힌 모양의 오른쪽 아래 (화면 좌표, 원점 왼쪽 아래)
    var logo: NSImage?
    var menuOpen = false
    weak var app: AppDelegate?

    let W: CGFloat = 340, BAR: CGFloat = 52, LOGO: CGFloat = 56, HEAD: CGFloat = 64, ROW: CGFloat = 42, FOOT: CGFloat = 10, SH: CGFloat = 16
    var s: CGFloat { CGFloat(Cfg.size) / 100 }
    func sc(_ v: CGFloat) -> CGFloat { v * s }
    var logoMode: Bool { Cfg.mode == "logo" }
    var cw: CGFloat { logoMode ? sc(LOGO) : sc(W) }
    var ch: CGFloat { logoMode ? sc(LOGO) : sc(BAR) }
    var M: CGFloat { sc(SH) }
    var listH: CGFloat { sc(HEAD) + sc(ROW) * CGFloat(kws.isEmpty ? 3 : kws.count) + sc(FOOT) }
    override var isFlipped: Bool { true }

    var dark: Bool {
        switch Cfg.theme {
        case "dark": return true
        case "light": return false
        default: return NSApp.effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
        }
    }
    var cBG: NSColor { dark ? NSColor(srgbRed: 28/255, green: 29/255, blue: 31/255, alpha: 1) : .white }
    var cFG: NSColor { dark ? NSColor(srgbRed: 244/255, green: 244/255, blue: 245/255, alpha: 1) : NSColor(srgbRed: 17/255, green: 24/255, blue: 39/255, alpha: 1) }
    var cSUB: NSColor { dark ? NSColor(srgbRed: 156/255, green: 163/255, blue: 175/255, alpha: 1) : NSColor(srgbRed: 107/255, green: 114/255, blue: 128/255, alpha: 1) }
    var cLINE: NSColor { dark ? NSColor(srgbRed: 48/255, green: 50/255, blue: 54/255, alpha: 1) : NSColor(srgbRed: 238/255, green: 240/255, blue: 243/255, alpha: 1) }
    var cHOVER: NSColor { dark ? NSColor(srgbRed: 40/255, green: 42/255, blue: 46/255, alpha: 1) : NSColor(srgbRed: 243/255, green: 248/255, blue: 245/255, alpha: 1) }
    var cSOFT: NSColor { dark ? NSColor(srgbRed: 40/255, green: 42/255, blue: 46/255, alpha: 1) : NSColor(srgbRed: 243/255, green: 244/255, blue: 246/255, alpha: 1) }
    var cBTNHOVER: NSColor { dark ? NSColor(srgbRed: 22/255, green: 101/255, blue: 52/255, alpha: 1) : NSColor(srgbRed: 220/255, green: 242/255, blue: 228/255, alpha: 1) }

    var stale: Bool { !kws.isEmpty && Date().timeIntervalSince(lastOk) > 30 * 60 }

    // 위치
    func loadAnchor(reset: Bool) {
        if !reset, let a = Cfg.anchor, NSScreen.screens.contains(where: { $0.visibleFrame.contains(NSPoint(x: a.x - 10, y: a.y + 10)) }) { anchor = a; return }
        let vf = (NSScreen.main ?? NSScreen.screens[0]).visibleFrame
        anchor = NSPoint(x: vf.maxX - 24, y: vf.minY + 24)
    }
    // 현재 카드 영역 (화면 좌표)
    var content: NSRect {
        let a = ease(anim)
        let w = cw + (sc(W) - cw) * a, h = ch + (listH - ch) * a
        let vf = (NSScreen.screens.first { $0.frame.contains(NSPoint(x: anchor.x - 10, y: anchor.y + 10)) } ?? NSScreen.main ?? NSScreen.screens[0]).visibleFrame
        let up = anchor.y + ch / 2 < vf.midY        // 화면 아래쪽이면 위로 펼침
        let left = anchor.x - cw / 2 > vf.midX      // 화면 오른쪽이면 왼쪽으로 펼침
        var x = left ? anchor.x - w : anchor.x - cw
        var y = up ? anchor.y : anchor.y + ch - h
        if y + h > vf.maxY { y = vf.maxY - h }; if y < vf.minY { y = vf.minY }
        if x + w > vf.maxX { x = vf.maxX - w }; if x < vf.minX { x = vf.minX }
        return NSRect(x: x, y: y, width: w, height: h)
    }
    func ease(_ x: CGFloat) -> CGFloat { let t = max(0, min(1, x)); return 1 - pow(1 - t, 3) }

    // 창 크기·위치 갱신
    func layoutWindow() {
        guard let win = window else { return }
        let c = content
        win.setFrame(NSRect(x: c.minX - M, y: c.minY - M, width: c.width + 2 * M, height: c.height + 2 * M), display: false)
        needsDisplay = true
    }

    // 데이터
    func refetch() {
        if fetching { return }; fetching = true; needsDisplay = true
        Api.fetch { [weak self] list, date in
            guard let self = self else { return }
            self.fetching = false; self.loading = false
            if let list = list {
                self.kws = list; self.collected = date ?? Date(); self.lastOk = Date(); self.error = false; self.retry = 0
                if self.idx >= list.count { self.idx = 0 }
                self.app?.scheduleFetch(5 * 60)
            } else {
                self.error = self.kws.isEmpty
                let back: [Double] = [60, 120, 240]; self.app?.scheduleFetch(back[min(self.retry, 2)]); self.retry += 1
            }
            self.layoutWindow()
        }
    }
    func roll() {
        if !logoMode && !expanded && anim == 0 && kws.count > 1 && !hoverIn { idx = (idx + 1) % kws.count; slide = 0; slideAt = Date() }
    }

    // 루프 (60fps)
    func tick() {
        guard let win = window, win.isVisible else { return }
        let now = Date()
        let mp = NSEvent.mouseLocation
        let mine = NSWindow.windowNumber(at: mp, belowWindowWithWindowNumber: 0) == win.windowNumber
        let inside = content.contains(mp) && mine && !menuOpen
        if inside && !hoverIn { hoverIn = true; hoverSince = now }
        if !inside && hoverIn { hoverIn = false; leaveSince = now }
        if !Cfg.pinned && !dragging {
            if hoverIn && !expanded && now.timeIntervalSince(hoverSince) > 0.2 && (!kws.isEmpty || error || logoMode) { expanded = true }
            if !hoverIn && expanded && now.timeIntervalSince(leaveSince) > 0.4 && !menuOpen { expanded = false; hoverRow = -1 }
        }
        if Cfg.pinned { expanded = true }
        var changed = false
        let target: CGFloat = expanded ? 1 : 0
        if anim != target { let d = target - anim; anim += d > 0 ? min(0.09, d) : max(-0.09, d); if abs(anim - target) < 0.001 { anim = target }; changed = true }
        if slide < 1 { slide = min(1, CGFloat(now.timeIntervalSince(slideAt) / 0.38)); needsDisplay = true }
        if inside {
            let lp = local(mp)
            let r = rowAt(lp), rf = refreshRect.contains(lp) && anim == 1, gf = gearRect.contains(lp) && anim == 1
            if r != hoverRow || rf != hoverRefresh || gf != hoverGear { hoverRow = r; hoverRefresh = rf; hoverGear = gf; needsDisplay = true }
        } else if hoverRow != -1 || hoverRefresh || hoverGear { hoverRow = -1; hoverRefresh = false; hoverGear = false; needsDisplay = true }
        let f = DateFormatter(); f.dateFormat = "yyyyMMdd"; let day = f.string(from: now)
        if day != clickedDay { clickedDay = day; clicked.removeAll() }
        if changed { layoutWindow() }
    }
    // 화면 좌표 → 카드 안 좌표(왼쪽 위 원점)
    func local(_ p: NSPoint) -> NSPoint { let c = content; return NSPoint(x: p.x - c.minX, y: c.maxY - p.y) }
    var refreshRect: NSRect { NSRect(x: sc(W) - sc(48), y: sc(17), width: sc(32), height: sc(32)) }
    var gearRect: NSRect { NSRect(x: sc(W) - sc(86), y: sc(17), width: sc(32), height: sc(32)) }
    func rowAt(_ lp: NSPoint) -> Int {
        if anim < 1 || kws.isEmpty { return -1 }
        let y = lp.y - sc(HEAD); if y < 0 { return -1 }
        let r = Int(y / sc(ROW)); return r < kws.count ? r : -1
    }
    func key(_ k: Kw) -> String { k.id.isEmpty ? k.keyword : k.id }

    // 마우스
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with e: NSEvent) { mouseIsDown = true; dragging = false; downAt = NSEvent.mouseLocation; anchorAtDown = anchor }
    override func mouseDragged(with e: NSEvent) {
        let p = NSEvent.mouseLocation
        if !dragging && (abs(p.x - downAt.x) > 4 || abs(p.y - downAt.y) > 4) { dragging = true }
        if dragging { anchor = NSPoint(x: anchorAtDown.x + p.x - downAt.x, y: anchorAtDown.y + p.y - downAt.y); layoutWindow() }
    }
    override func mouseUp(with e: NSEvent) {
        guard mouseIsDown else { return }; mouseIsDown = false
        if dragging { dragging = false; Cfg.anchor = anchor; return }
        let lp = local(NSEvent.mouseLocation)
        if kws.isEmpty { if !fetching { loading = true; refetch() }; return }
        if anim >= 1 {
            if refreshRect.contains(lp) { refetch(); return }
            if gearRect.contains(lp) { app?.openSettings(); return }
            let r = rowAt(lp)
            if r >= 0 { clicked.insert(key(kws[r])); Api.open(kws[r]); needsDisplay = true }
            else if lp.y < sc(HEAD) { Api.open(nil) }
        } else if logoMode { Api.open(nil) }
        else { let k = kws[idx % kws.count]; clicked.insert(key(k)); Api.open(k); needsDisplay = true }
    }
    override func rightMouseDown(with e: NSEvent) {
        guard let m = app?.makeMenu() else { return }
        menuOpen = true
        NSMenu.popUpContextMenu(m, with: e, for: self)
        menuOpen = false; leaveSince = Date()
    }

    // 그리기
    func font(_ pt: CGFloat, _ bold: Bool) -> NSFont { NSFont.systemFont(ofSize: pt * s, weight: bold ? .bold : .regular) }
    func text(_ t: String, _ f: NSFont, _ c: NSColor, _ r: NSRect, center: Bool) {
        let p = NSMutableParagraphStyle(); p.alignment = center ? .center : .left; p.lineBreakMode = .byTruncatingTail
        let attr: [NSAttributedString.Key: Any] = [.font: f, .foregroundColor: c, .paragraphStyle: p]
        let lines = t.components(separatedBy: "\n").count
        let lh = f.ascender - f.descender + f.leading
        let th = lh * CGFloat(lines)
        let rr = NSRect(x: r.minX, y: r.minY + (r.height - th) / 2, width: r.width, height: th + 1)
        (t as NSString).draw(with: rr, options: lines > 1 ? [.usesLineFragmentOrigin] : [.usesLineFragmentOrigin, .truncatesLastVisibleLine], attributes: attr, context: nil)
    }
    func mix(_ a: NSColor, _ b: NSColor, _ t: CGFloat) -> NSColor {
        let x = a.usingColorSpace(.sRGB)!, y = b.usingColorSpace(.sRGB)!; let k = max(0, min(1, t))
        return NSColor(srgbRed: x.redComponent + (y.redComponent - x.redComponent) * k, green: x.greenComponent + (y.greenComponent - x.greenComponent) * k, blue: x.blueComponent + (y.blueComponent - x.blueComponent) * k, alpha: 1)
    }

    override func draw(_ dirtyRect: NSRect) {
        guard let g = NSGraphicsContext.current?.cgContext else { return }
        g.clear(bounds)
        let a = ease(anim)
        let card = NSRect(x: M, y: M, width: bounds.width - 2 * M, height: bounds.height - 2 * M)
        let r0 = ch / 2, rad = r0 + (sc(18) - r0) * a
        let path = NSBezierPath(roundedRect: card, xRadius: min(rad, card.height / 2), yRadius: min(rad, card.height / 2))
        // 그림자
        g.saveGState()
        g.setShadow(offset: CGSize(width: 0, height: -sc(3)), blur: M * 0.9, color: NSColor.black.withAlphaComponent(dark ? 0.55 : 0.22).cgColor)
        (logoMode ? mix(GREEN, cBG, a) : cBG).setFill(); path.fill()
        g.restoreGState()
        g.saveGState()
        path.addClip()
        g.translateBy(x: M, y: M)
        if a < 0.35 { if logoMode { paintLogo(card.width, card.height, 1 - a / 0.35) } else { paintBar(card.width, card.height, 1 - a / 0.35) } }
        else { paintList(card.width, card.height, (a - 0.35) / 0.65) }
        g.restoreGState()
        (dark ? NSColor.white.withAlphaComponent(0.24 * (logoMode ? a : 1)) : NSColor.black.withAlphaComponent(0.07 * (logoMode ? a : 1))).setStroke()
        path.lineWidth = 1; path.stroke()
    }

    func paintLogo(_ w: CGFloat, _ h: CGFloat, _ alpha: CGFloat) {
        let d = min(w, h), k: CGFloat = 42 / 41.4118
        logo?.draw(in: NSRect(x: (w - d) / 2, y: (h - d) / 2, width: d * k, height: d * k), from: .zero, operation: .sourceOver, fraction: alpha, respectFlipped: true, hints: [.interpolation: NSImageInterpolation.high.rawValue])
    }

    func paintBar(_ w: CGFloat, _ h: CGFloat, _ alpha: CGFloat) {
        let x0 = sc(18)
        if kws.isEmpty {
            text(loading || fetching ? "실시간 검색어 불러오는 중…" : "불러오지 못했어요 · 눌러서 다시 시도", font(13, false), (error ? NSColor.systemRed : cSUB).withAlphaComponent(alpha), NSRect(x: x0, y: 0, width: w - x0 - sc(16), height: h), center: false)
            return
        }
        let t = ease(slide)
        let cur = idx % kws.count, prev = (cur - 1 + kws.count) % kws.count
        if slide < 1 { barRow(kws[prev], x0, -t * h, w, h, alpha); barRow(kws[cur], x0, (1 - t) * h, w, h, alpha) }
        else { barRow(kws[cur], x0, 0, w, h, alpha) }
    }
    func barRow(_ k: Kw, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ alpha: CGFloat) {
        text("\(k.rank)", font(16, true), GREEN.withAlphaComponent(alpha), NSRect(x: x, y: y, width: sc(24), height: h), center: true)
        let right = chip(k, w - sc(16), y, h, alpha)
        let was = clicked.contains(key(k))
        text(k.keyword, font(15, true), (was ? cSUB : cFG).withAlphaComponent(alpha), NSRect(x: x + sc(28), y: y, width: right - x - sc(36), height: h), center: false)
    }

    func paintList(_ w: CGFloat, _ h: CGFloat, _ alpha: CGFloat) {
        let tx = sc(18)
        text("실시간 검색어", font(15, true), cFG.withAlphaComponent(alpha), NSRect(x: tx, y: sc(13), width: w - tx - sc(96), height: sc(24)), center: false)
        var tl = ""
        if fetching && kws.isEmpty { tl = "불러오는 중…" }
        else if let c = collected { let f = DateFormatter(); f.locale = Locale(identifier: "ko_KR"); f.dateFormat = "M월 d일 HH:mm"; tl = f.string(from: c) + " 기준" + (stale ? " · 갱신 지연" : "") }
        text(tl, font(11.5, false), cSUB.withAlphaComponent(alpha), NSRect(x: tx, y: sc(35), width: w - tx - sc(96), height: sc(18)), center: false)
        // 버튼
        (hoverRefresh ? cBTNHOVER : cSOFT).withAlphaComponent(alpha).setFill(); NSBezierPath(ovalIn: refreshRect).fill()
        drawRefresh(refreshRect, (hoverRefresh ? GREEN : (fetching ? cSUB : cFG)).withAlphaComponent(alpha))
        (hoverGear ? cBTNHOVER : cSOFT).withAlphaComponent(alpha).setFill(); NSBezierPath(ovalIn: gearRect).fill()
        drawGear(gearRect, (hoverGear ? GREEN : cFG).withAlphaComponent(alpha), (hoverGear ? cBTNHOVER : cSOFT).withAlphaComponent(alpha))
        cLINE.withAlphaComponent(alpha).setFill(); NSRect(x: sc(18), y: sc(HEAD) - 1, width: w - sc(36), height: 1).fill()

        var y = sc(HEAD)
        if kws.isEmpty {
            text(error ? "실검을 불러오지 못했어요.\n누르면 다시 시도해요." : "잠시만 기다려 주세요…", font(13, false), (error ? NSColor.systemRed : cSUB).withAlphaComponent(alpha), NSRect(x: sc(18), y: y, width: w - sc(36), height: sc(ROW) * 3), center: true)
            return
        }
        for (i, k) in kws.enumerated() {
            let rh = sc(ROW)
            if i == hoverRow { cHOVER.withAlphaComponent(alpha).setFill(); NSBezierPath(roundedRect: NSRect(x: sc(8), y: y + sc(2), width: w - sc(16), height: rh - sc(4)), xRadius: sc(10), yRadius: sc(10)).fill() }
            let bd = sc(24); let br = NSRect(x: sc(18), y: y + (rh - bd) / 2, width: bd, height: bd)
            if k.rank <= 3 {
                let bc = k.rank == 1 ? NSColor(srgbRed: 249/255, green: 115/255, blue: 22/255, alpha: 1) : k.rank == 2 ? NSColor(srgbRed: 148/255, green: 163/255, blue: 184/255, alpha: 1) : NSColor(srgbRed: 180/255, green: 104/255, blue: 52/255, alpha: 1)
                bc.withAlphaComponent(alpha).setFill(); NSBezierPath(ovalIn: br).fill()
                text("\(k.rank)", font(12, true), NSColor.white.withAlphaComponent(alpha), br, center: true)
            } else { text("\(k.rank)", font(13, true), cSUB.withAlphaComponent(alpha), br, center: true) }
            let right = chip(k, w - sc(18), y, rh, alpha)
            let was = clicked.contains(key(k))
            text(k.keyword, font(14.5, !was), (was ? cSUB : (i == hoverRow ? GREEN : cFG)).withAlphaComponent(alpha), NSRect(x: sc(18) + bd + sc(12), y: y, width: right - sc(18) - bd - sc(20), height: rh), center: false)
            y += rh
        }
    }

    // 오른쪽 상태 칩, 칩 왼쪽 x 반환
    func chip(_ k: Kw, _ right: CGFloat, _ y: CGFloat, _ h: CGFloat, _ alpha: CGFloat) -> CGFloat {
        var t = "–", bg: NSColor? = nil, fg = cSUB
        func c(_ r: Int, _ g: Int, _ b: Int) -> NSColor { NSColor(srgbRed: CGFloat(r)/255, green: CGFloat(g)/255, blue: CGFloat(b)/255, alpha: 1) }
        if stale { t = "지연"; bg = cSOFT }
        else if k.state == "NEW" { t = "NEW"; bg = dark ? c(30, 58, 138) : c(234, 242, 255); fg = dark ? c(191, 219, 254) : c(37, 99, 235) }
        else if k.state == "UP" { t = "▲ 급상승"; bg = dark ? c(87, 26, 26) : c(254, 236, 236); fg = dark ? c(252, 165, 165) : c(225, 29, 72) }
        else if k.state == "DOWN" { t = "▼"; fg = dark ? c(147, 197, 253) : c(59, 130, 246) }
        let f = font(11, true)
        let tw = (t as NSString).size(withAttributes: [.font: f]).width
        let cw = bg == nil ? tw + sc(4) : tw + sc(16), chh = sc(22)
        let r = NSRect(x: right - cw, y: y + (h - chh) / 2, width: cw, height: chh)
        if let bg = bg { bg.withAlphaComponent(alpha).setFill(); NSBezierPath(roundedRect: r, xRadius: chh / 2, yRadius: chh / 2).fill() }
        text(t, f, fg.withAlphaComponent(alpha), r, center: true)
        return r.minX
    }

    func drawRefresh(_ r: NSRect, _ c: NSColor) {
        let cx = r.midX, cy = r.midY, rad = r.width * 0.24
        let p = NSBezierPath()
        // 뒤집힌 좌표계: 각도는 시계 방향
        p.appendArc(withCenter: NSPoint(x: cx, y: cy), radius: rad, startAngle: 40, endAngle: 320, clockwise: false)
        p.lineWidth = sc(2); p.lineCapStyle = .round; c.setStroke(); p.stroke()
        let th = 320 * CGFloat.pi / 180
        let ex = cx + cos(th) * rad, ey = cy + sin(th) * rad
        let tx = -sin(th), ty = cos(th), hl = sc(4.5)
        let tri = NSBezierPath()
        tri.move(to: NSPoint(x: ex + tx * hl, y: ey + ty * hl))
        tri.line(to: NSPoint(x: ex + cos(th) * hl * 0.8, y: ey + sin(th) * hl * 0.8))
        tri.line(to: NSPoint(x: ex - cos(th) * hl * 0.8, y: ey - sin(th) * hl * 0.8))
        tri.close(); c.setFill(); tri.fill()
    }
    func drawGear(_ r: NSRect, _ c: NSColor, _ hole: NSColor) {
        let cx = r.midX, cy = r.midY, ro = r.width * 0.30, ri = r.width * 0.22
        let p = NSBezierPath(); let n = 8
        for i in 0..<n {
            let a0 = (Double(i) * 360 / Double(n) - 11) * .pi / 180, a1 = (Double(i) * 360 / Double(n) + 11) * .pi / 180
            let a2 = ((Double(i) + 0.5) * 360 / Double(n) - 12) * .pi / 180, a3 = ((Double(i) + 0.5) * 360 / Double(n) + 12) * .pi / 180
            let pts = [(ro, a0), (ro, a1), (ri, a2), (ri, a3)].map { NSPoint(x: cx + CGFloat(cos($0.1)) * $0.0, y: cy + CGFloat(sin($0.1)) * $0.0) }
            if i == 0 { p.move(to: pts[0]) } else { p.line(to: pts[0]) }
            for q in pts.dropFirst() { p.line(to: q) }
        }
        p.close(); c.setFill(); p.fill()
        let h = r.width * 0.11
        hole.setFill(); NSBezierPath(ovalIn: NSRect(x: cx - h, y: cy - h, width: h * 2, height: h * 2)).fill()
    }
}

// MARK: - 설정 창
final class SettingsController: NSObject, NSWindowDelegate {
    var win: NSWindow!
    weak var app: AppDelegate?
    var sizeVal = NSTextField(labelWithString: ""), speedVal = NSTextField(labelWithString: "")

    init(app: AppDelegate) {
        self.app = app
        super.init()
        win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 380, height: 430), styleMask: [.titled, .closable], backing: .buffered, defer: false)
        win.title = "시그널 실검 위젯 설정"; win.isReleasedWhenClosed = false; win.delegate = self
        let v = NSView(frame: win.contentRect(forFrameRect: win.frame))
        win.contentView = v
        var y: CGFloat = 430 - 44

        func head(_ t: String, _ y: CGFloat) { let l = NSTextField(labelWithString: t); l.font = .boldSystemFont(ofSize: 13); l.frame = NSRect(x: 20, y: y, width: 140, height: 20); v.addSubview(l) }
        func hint(_ t: String, _ x: CGFloat, _ y: CGFloat, right: Bool = false) { let l = NSTextField(labelWithString: t); l.font = .systemFont(ofSize: 11); l.textColor = .secondaryLabelColor; l.alignment = right ? .right : .left; l.frame = NSRect(x: x, y: y, width: 160, height: 16); v.addSubview(l) }

        head("표시 방식", y)
        let mode = NSPopUpButton(frame: NSRect(x: 160, y: y - 4, width: 200, height: 26))
        mode.addItems(withTitles: ["실검 롤링 막대", "로고만 (올리면 펼쳐짐)"]); mode.selectItem(at: Cfg.mode == "logo" ? 1 : 0)
        mode.target = self; mode.action = #selector(modeChanged(_:)); v.addSubview(mode)
        y -= 48

        head("위젯 크기", y); sizeVal.frame = NSRect(x: 260, y: y, width: 100, height: 20); sizeVal.alignment = .right; sizeVal.font = .boldSystemFont(ofSize: 13); sizeVal.textColor = GREEN; sizeVal.stringValue = "\(Cfg.size)%"; v.addSubview(sizeVal)
        y -= 30
        let size = NSSlider(value: Double(Cfg.size / 10), minValue: 7, maxValue: 15, target: self, action: #selector(sizeChanged(_:)))
        size.numberOfTickMarks = 9; size.allowsTickMarkValuesOnly = true; size.frame = NSRect(x: 18, y: y, width: 344, height: 26); v.addSubview(size)
        y -= 20; hint("작게 70%", 20, y); hint("크게 150%", 200, y, right: true)
        y -= 36

        head("롤링 속도", y); speedVal.frame = NSRect(x: 260, y: y, width: 100, height: 20); speedVal.alignment = .right; speedVal.font = .boldSystemFont(ofSize: 13); speedVal.textColor = GREEN; speedVal.stringValue = "\(Cfg.speed)초마다"; v.addSubview(speedVal)
        y -= 30
        let speed = NSSlider(value: Double(Cfg.speed), minValue: 1, maxValue: 10, target: self, action: #selector(speedChanged(_:)))
        speed.numberOfTickMarks = 10; speed.allowsTickMarkValuesOnly = true; speed.frame = NSRect(x: 18, y: y, width: 344, height: 26); v.addSubview(speed)
        y -= 20; hint("빠르게 1초", 20, y); hint("느리게 10초", 200, y, right: true)
        y -= 40

        head("테마", y)
        let theme = NSPopUpButton(frame: NSRect(x: 160, y: y - 4, width: 200, height: 26))
        theme.addItems(withTitles: ["시스템 설정 따라가기", "밝게", "어둡게"]); theme.selectItem(at: ["auto", "light", "dark"].firstIndex(of: Cfg.theme) ?? 0)
        theme.target = self; theme.action = #selector(themeChanged(_:)); v.addSubview(theme)
        y -= 40

        let pin = NSButton(checkboxWithTitle: "TOP 10 항상 펼쳐 두기", target: self, action: #selector(pinChanged(_:)))
        pin.state = Cfg.pinned ? .on : .off; pin.frame = NSRect(x: 18, y: y, width: 300, height: 20); v.addSubview(pin)
        y -= 28
        let login = NSButton(checkboxWithTitle: "로그인할 때 자동 실행", target: self, action: #selector(loginChanged(_:)))
        login.state = AppDelegate.loginEnabled ? .on : .off; login.frame = NSRect(x: 18, y: y, width: 300, height: 20); v.addSubview(login)
        y -= 46

        let reset = NSButton(title: "위치 처음으로", target: self, action: #selector(resetPos)); reset.bezelStyle = .rounded; reset.frame = NSRect(x: 14, y: y, width: 130, height: 32); v.addSubview(reset)
        let close = NSButton(title: "닫기", target: self, action: #selector(closeWin)); close.bezelStyle = .rounded; close.keyEquivalent = "\r"; close.frame = NSRect(x: 256, y: y, width: 110, height: 32); v.addSubview(close)
    }
    func show() {
        if let vf = NSScreen.main?.visibleFrame { win.setFrameOrigin(NSPoint(x: max(vf.minX + 20, vf.maxX - 380 - 340 * CGFloat(Cfg.size) / 100 - 80), y: vf.minY + 40)) }
        NSApp.activate(ignoringOtherApps: true); win.makeKeyAndOrderFront(nil)
    }
    @objc func modeChanged(_ s: NSPopUpButton) { Cfg.mode = s.indexOfSelectedItem == 1 ? "logo" : "bar"; app?.view.expanded = Cfg.pinned; app?.view.layoutWindow() }
    @objc func sizeChanged(_ s: NSSlider) { let p = Int(s.integerValue) * 10; Cfg.size = p; sizeVal.stringValue = "\(p)%"; app?.view.layoutWindow() }
    @objc func speedChanged(_ s: NSSlider) { Cfg.speed = s.integerValue; speedVal.stringValue = "\(s.integerValue)초마다"; app?.restartRoll() }
    @objc func themeChanged(_ s: NSPopUpButton) { Cfg.theme = ["auto", "light", "dark"][s.indexOfSelectedItem]; app?.view.needsDisplay = true }
    @objc func pinChanged(_ s: NSButton) { Cfg.pinned = s.state == .on; app?.view.expanded = Cfg.pinned }
    @objc func loginChanged(_ s: NSButton) { AppDelegate.setLogin(s.state == .on); s.state = AppDelegate.loginEnabled ? .on : .off }
    @objc func resetPos() { Cfg.anchor = nil; app?.view.loadAnchor(reset: true); app?.view.layoutWindow() }
    @objc func closeWin() { win.close() }
}

// MARK: - 앱
final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    var window: WidgetWindow!
    var view: WidgetView!
    var status: NSStatusItem!
    var tickT: Timer?, rollT: Timer?, fetchT: Timer?
    var settings: SettingsController?

    static var loginEnabled: Bool {
        if #available(macOS 13.0, *) { return SMAppService.mainApp.status == .enabled }
        return false
    }
    static func setLogin(_ on: Bool) {
        if #available(macOS 13.0, *) { do { if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() } } catch {} }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        view = WidgetView(frame: NSRect(x: 0, y: 0, width: 100, height: 100)); view.app = self
        if let p = Bundle.main.path(forResource: "logo", ofType: "png") { view.logo = NSImage(contentsOfFile: p) }
        window = WidgetWindow(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        window.isOpaque = false; window.backgroundColor = .clear; window.hasShadow = false
        // 바탕화면 아이콘 바로 위 층: 다른 창 위로 올라오지 않음
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]
        window.isMovable = false; window.hidesOnDeactivate = false
        window.contentView = view
        view.expanded = Cfg.pinned; view.anim = Cfg.pinned ? 1 : 0
        view.loadAnchor(reset: false); view.layoutWindow()
        window.orderFront(nil)

        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let b = status.button {
            let img = NSImage(size: NSSize(width: 18, height: 18), flipped: true) { r in
                // 시그널 로고의 두 줄무늬(템플릿 아이콘)
                NSColor.black.setStroke()
                let p1 = NSBezierPath(); p1.move(to: NSPoint(x: 6, y: 3.5)); p1.line(to: NSPoint(x: 13, y: 12.5)); p1.lineWidth = 2.6; p1.lineCapStyle = .round; p1.stroke()
                let p2 = NSBezierPath(); p2.move(to: NSPoint(x: 4.5, y: 9.5)); p2.line(to: NSPoint(x: 8, y: 14)); p2.lineWidth = 2.6; p2.lineCapStyle = .round; p2.stroke()
                let p3 = NSBezierPath(); p3.move(to: NSPoint(x: 10.5, y: 4)); p3.line(to: NSPoint(x: 13.5, y: 8)); p3.lineWidth = 2.6; p3.lineCapStyle = .round; p3.stroke()
                return true
            }
            img.isTemplate = true; b.image = img; b.toolTip = "시그널 실검"
        }
        let m = makeMenu(); m.delegate = self; status.menu = m

        tickT = Timer.scheduledTimer(withTimeInterval: 1.0 / 60, repeats: true) { [weak self] _ in self?.view.tick() }
        RunLoop.main.add(tickT!, forMode: .common)
        restartRoll()
        scheduleFetch(0.5)
        NotificationCenter.default.addObserver(forName: NSApplication.didChangeScreenParametersNotification, object: nil, queue: .main) { [weak self] _ in self?.view.loadAnchor(reset: false); self?.view.layoutWindow() }
        DistributedNotificationCenter.default().addObserver(forName: NSNotification.Name("AppleInterfaceThemeChangedNotification"), object: nil, queue: .main) { [weak self] _ in self?.view.needsDisplay = true }
        if UserDefaults.standard.object(forKey: "first") == nil { UserDefaults.standard.set(true, forKey: "first"); AppDelegate.setLogin(true) }
        Timer.scheduledTimer(withTimeInterval: 60, repeats: false) { [weak self] _ in self?.checkUpdate() }
        Timer.scheduledTimer(withTimeInterval: 6 * 3600, repeats: true) { [weak self] _ in self?.checkUpdate() }
    }
    func menuNeedsUpdate(_ menu: NSMenu) { let m = makeMenu(); menu.removeAllItems(); for it in m.items { m.removeItem(it); menu.addItem(it) } }

    func restartRoll() {
        rollT?.invalidate()
        rollT = Timer.scheduledTimer(withTimeInterval: TimeInterval(Cfg.speed), repeats: true) { [weak self] _ in self?.view.roll() }
    }
    func scheduleFetch(_ sec: Double) {
        fetchT?.invalidate()
        fetchT = Timer.scheduledTimer(withTimeInterval: sec, repeats: false) { [weak self] _ in self?.view.refetch() }
    }
    func openSettings() {
        if settings == nil { settings = SettingsController(app: self) }
        settings?.show()
    }

    func makeMenu() -> NSMenu {
        let m = NSMenu()
        func add(_ t: String, _ sel: Selector) { let it = NSMenuItem(title: t, action: sel, keyEquivalent: ""); it.target = self; m.addItem(it) }
        add(window.isVisible ? "위젯 숨기기" : "위젯 보이기", #selector(toggle))
        add("🔄 새로 고침", #selector(refresh))
        add("🌐 시그널에서 전체 보기", #selector(openAll))
        add("⚙ 설정 (크기·롤링 속도)", #selector(settingsMenu))
        m.addItem(.separator())
        add("📱 시그널 앱 받기", #selector(getApp))
        add("종료", #selector(quit))
        return m
    }
    @objc func toggle() { if window.isVisible { window.orderOut(nil) } else { window.orderFront(nil); view.layoutWindow() } }
    @objc func refresh() { view.refetch() }
    @objc func openAll() { Api.open(nil) }
    @objc func settingsMenu() { openSettings() }
    @objc func getApp() { NSWorkspace.shared.open(URL(string: "https://app.signal.bz/link")!) }
    @objc func quit() { NSApp.terminate(nil) }

    // 새 버전이 있으면 받아서 바꾸고 다시 켠다
    func checkUpdate() {
        guard let u = URL(string: SITE + "mac/version.txt?t=\(Int(Date().timeIntervalSince1970))") else { return }
        URLSession.shared.dataTask(with: u) { d, _, _ in
            guard let d = d, let s = String(data: d, encoding: .utf8), let v = Int(s.trimmingCharacters(in: .whitespacesAndNewlines)), v > VERSION else { return }
            guard let zu = URL(string: SITE + "mac/SignalWidget-mac.zip?v=\(v)") else { return }
            URLSession.shared.downloadTask(with: zu) { tmp, resp, _ in
                guard let tmp = tmp, (resp as? HTTPURLResponse)?.statusCode == 200 else { return }
                let zip = NSTemporaryDirectory() + "SignalWidget-update.zip"
                try? FileManager.default.removeItem(atPath: zip)
                guard (try? FileManager.default.moveItem(atPath: tmp.path, toPath: zip)) != nil else { return }
                let appPath = Bundle.main.bundlePath
                let parent = (appPath as NSString).deletingLastPathComponent
                let stage = NSTemporaryDirectory() + "SignalWidget-update"
                let sh = "sleep 1; rm -rf '\(stage)'; mkdir -p '\(stage)' && ditto -xk '\(zip)' '\(stage)' && [ -d '\(stage)/SignalWidget.app' ] && rm -rf '\(appPath)' && mv '\(stage)/SignalWidget.app' '\(parent)/' && xattr -dr com.apple.quarantine '\(appPath)' 2>/dev/null; open '\(appPath)'"
                let p = Process(); p.launchPath = "/bin/sh"; p.arguments = ["-c", sh]
                try? p.run()
                DispatchQueue.main.async { NSApp.terminate(nil) }
            }.resume()
        }.resume()
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
