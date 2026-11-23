import SwiftUI

// Tomato + cream, the Cups stamp-card look, drawn natively for the home screen.
extension Color {
    static let tomato = Color(red: 0xE2 / 255, green: 0x55 / 255, blue: 0x3A / 255)
    static let tomatoDeep = Color(red: 0xC4 / 255, green: 0x44 / 255, blue: 0x2B / 255)
    static let cream = Color(red: 0xF2 / 255, green: 0xEC / 255, blue: 0xDF / 255)
    static let card = Color(red: 0xF7 / 255, green: 0xF1 / 255, blue: 0xE6 / 255)
    static let ink = Color(red: 0x16 / 255, green: 0x16 / 255, blue: 0x16 / 255)
}

private func display(_ size: CGFloat) -> Font { .system(size: size, weight: .black).width(.compressed) }
private func label(_ size: CGFloat = 9) -> Font { .system(size: size, weight: .heavy) }
private func human(_ size: CGFloat) -> Font { .system(size: size, design: .serif).italic() }

/// A cup sticker: the cut-out photo with its white cut-paper edge.
struct CupSticker: View {
    let kind: String
    let height: CGFloat
    private static let scale: [String: CGFloat] = ["espresso": 0.5, "cortado": 0.58, "cappuccino": 0.7, "flatwhite": 0.62, "latte": 0.88, "americano": 0.66, "drip": 0.74, "pourover": 0.62, "coldbrew": 1, "icedlatte": 0.98, "togo": 1, "mocha": 0.92, "matcha": 0.7, "olla": 0.7]
    var body: some View {
        let k = Self.scale[kind] == nil ? "drip" : kind
        Image("cup-\(k)").resizable().scaledToFit()
            .frame(height: height * (Self.scale[k] ?? 0.74))
            .shadow(color: .white, radius: 0, x: 1, y: 0).shadow(color: .white, radius: 0, x: -1, y: 0)
            .shadow(color: .white, radius: 0, x: 0, y: 1).shadow(color: .white, radius: 0, x: 0, y: -1)
            .shadow(color: .black.opacity(0.16), radius: 0, x: 0.8, y: 1.6)
    }
}

/// Caffeine so far against the usual 400 mg.
struct Meter: View {
    let mg: Int
    var light = true
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(light ? Color.cream.opacity(0.3) : Color.ink.opacity(0.12))
                Capsule().fill(mg > Summary.guide ? Color.ink : (light ? Color.cream : Color.tomato))
                    .frame(width: max(4, g.size.width * min(1, CGFloat(mg) / CGFloat(Summary.guide))))
            }
        }.frame(height: 6)
    }
}

struct CupsSmall: View {
    let s: Summary
    var body: some View {
        if s.state != .ok || s.you == nil { NeedsSetup(state: s.state, compact: true) } else {
            let you = s.you!
            VStack(alignment: .leading, spacing: 0) {
                HStack { Text("CUPS").font(label()).tracking(1.2); Spacer(); Text("TODAY").font(label()).tracking(1.2) }
                    .foregroundStyle(Color.cream)
                Spacer(minLength: 2)
                HStack(alignment: .bottom, spacing: -6) {
                    ForEach(Array(you.kinds.suffix(4).enumerated()), id: \.offset) { i, k in
                        CupSticker(kind: k, height: 40).rotationEffect(.degrees(Double((i * 7) % 9) - 4))
                    }
                    if you.kinds.isEmpty { Text("no coffee yet").font(human(14)).foregroundStyle(Color.cream.opacity(0.85)) }
                }.frame(height: 40, alignment: .bottomLeading)
                Text("\(you.n) \(you.n == 1 ? "CUP" : "CUPS")").font(display(36)).foregroundStyle(Color.cream).padding(.top, 4)
                Meter(mg: you.mg).padding(.top, 4)
                Text(you.mg > Summary.guide ? "≈ \(you.mg) mg · past 400" : "≈ \(you.mg) mg caffeine").font(.system(size: 10, weight: .semibold))
                    .foregroundStyle(Color.cream).padding(.top, 4)
            }
        }
    }
}

struct CupsMedium: View {
    let s: Summary
    var body: some View {
        if s.state != .ok || s.you == nil { NeedsSetup(state: s.state, compact: false) } else {
            HStack(spacing: 12) {
                CupsSmall(s: s).frame(maxWidth: .infinity)
                VStack(alignment: .leading, spacing: 6) {
                    Text("FRIENDS").font(label(8)).tracking(1.2).foregroundStyle(Color.ink.opacity(0.55))
                    if s.friends.isEmpty {
                        Spacer()
                        Text("Add friends in Cups to see their cups here.").font(human(14)).foregroundStyle(Color.ink)
                        Spacer()
                    } else {
                        ForEach(Array(s.friends.sorted { $0.mg > $1.mg }.prefix(3).enumerated()), id: \.offset) { _, f in
                            VStack(alignment: .leading, spacing: 3) {
                                HStack(alignment: .bottom, spacing: 4) {
                                    Text(f.name.uppercased()).font(display(15)).foregroundStyle(Color.ink).lineLimit(1)
                                    HStack(alignment: .bottom, spacing: -4) { ForEach(Array(f.kinds.suffix(4).enumerated()), id: \.offset) { _, k in CupSticker(kind: k, height: 18) } }
                                    Spacer(minLength: 0)
                                    Text("\(f.mg) mg").font(.system(size: 9, weight: .bold)).foregroundStyle(Color.ink)
                                }
                                Meter(mg: f.mg, light: false)
                            }
                        }
                        Spacer(minLength: 0)
                    }
                }
                .padding(10)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(RoundedRectangle(cornerRadius: 12).fill(Color.card).shadow(color: .tomatoDeep, radius: 0, x: 0, y: 2))
            }
        }
    }
}

struct NeedsSetup: View {
    let state: WidgetState
    let compact: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("CUPS").font(label()).tracking(1.2).foregroundStyle(Color.cream)
            Spacer(minLength: 0)
            Text(title).font(display(compact ? 24 : 28)).foregroundStyle(Color.cream)
            Text(detail).font(human(compact ? 12 : 14)).foregroundStyle(Color.cream.opacity(0.9)).lineLimit(compact ? 4 : 3)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }
    private var title: String {
        switch state { case .needsKey: "ADD YOUR KEY"; case .notConfigured: "ALMOST READY"; case .offline: "NO SIGNAL"; case .ok: "" }
    }
    private var detail: String {
        switch state {
        case .needsKey: "Hold the widget ▸ Edit Widget, and paste your key from Cups ▸ Friends."
        case .notConfigured: "Friends aren't switched on in Cups yet."
        case .offline: "Couldn't reach Cups. Trying again soon."
        case .ok: ""
        }
    }
}
