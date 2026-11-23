import SwiftUI

/// Debug only: draws the widget views at their real sizes so they can be checked in the Simulator without a home screen.
enum WidgetSnapshots {
    @MainActor static func write() {
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("widgets")
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let noFriends = Summary(people: [Summary.demo.people[0]], state: .ok)
        let shots: [(String, AnyView, CGSize)] = [
            ("small", AnyView(CupsSmall(s: .demo)), CGSize(width: 170, height: 170)),
            ("medium", AnyView(CupsMedium(s: .demo)), CGSize(width: 364, height: 170)),
            ("medium-nofriends", AnyView(CupsMedium(s: noFriends)), CGSize(width: 364, height: 170)),
            ("small-needskey", AnyView(CupsSmall(s: Summary(people: [], state: .needsKey))), CGSize(width: 170, height: 170)),
            ("small-zero", AnyView(CupsSmall(s: Summary(people: [Person(name: "You", me: true, n: 0, mg: 0, kinds: [])], state: .ok))), CGSize(width: 170, height: 170)),
        ]
        for (name, view, size) in shots {
            let framed = view.padding(16).frame(width: size.width, height: size.height).background(Color.tomato).clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
            let r = ImageRenderer(content: framed); r.scale = 3
            if let png = r.uiImage?.pngData() { try? png.write(to: dir.appendingPathComponent("\(name).png")) }
        }
        print("WIDGET_SNAPSHOTS_DONE \(dir.path)")
    }
}
