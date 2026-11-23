import Foundation

/// One person's day, as the widget sees it: totals only (no photos, places or notes).
struct Person: Codable, Hashable {
    let name: String
    let me: Bool
    let n: Int
    let mg: Int
    let kinds: [String]
}

enum WidgetState: Equatable { case ok, needsKey, notConfigured, offline }

struct Summary {
    var people: [Person]
    var state: WidgetState
    var you: Person? { people.first(where: \.me) }
    var friends: [Person] { people.filter { !$0.me } }

    static let guide = 400   // the usual daily caffeine guidance for adults

    static let demo = Summary(people: [
        Person(name: "You", me: true, n: 3, mg: 382, kinds: ["flatwhite", "cortado", "coldbrew"]),
        Person(name: "Jo", me: false, n: 5, mg: 587, kinds: ["espresso", "espresso", "drip", "togo", "americano"]),
        Person(name: "Mara", me: false, n: 3, mg: 456, kinds: ["flatwhite", "cortado", "coldbrew"]),
        Person(name: "Theo", me: false, n: 1, mg: 70, kinds: ["matcha"]),
    ], state: .ok)

    /// Calls the `widget_summary` function in Supabase (see supabase/schema.sql) with the widget key.
    static func load(key: String?) async -> Summary {
        let key = (key ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if key.lowercased() == "demo" { return demo }
        guard !CupsConfig.supabaseURL.isEmpty, !CupsConfig.anonKey.isEmpty else { return Summary(people: [], state: .notConfigured) }
        guard UUID(uuidString: key) != nil else { return Summary(people: [], state: .needsKey) }
        guard let url = URL(string: CupsConfig.supabaseURL + "/rest/v1/rpc/widget_summary") else { return Summary(people: [], state: .notConfigured) }
        var req = URLRequest(url: url, timeoutInterval: 15)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.setValue(CupsConfig.anonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(CupsConfig.anonKey)", forHTTPHeaderField: "Authorization")
        let since = ISO8601DateFormatter().string(from: Calendar.current.startOfDay(for: Date()))
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["key": key, "since": since])
        do {
            let (data, resp) = try await URLSession.shared.data(for: req)
            guard (resp as? HTTPURLResponse)?.statusCode == 200 else { return Summary(people: [], state: .offline) }
            let people = try JSONDecoder().decode([Person].self, from: data)
            return people.isEmpty ? Summary(people: [], state: .needsKey) : Summary(people: people, state: .ok)
        } catch {
            return Summary(people: [], state: .offline)
        }
    }
}
