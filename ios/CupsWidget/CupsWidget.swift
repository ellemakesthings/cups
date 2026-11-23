import AppIntents
import SwiftUI
import WidgetKit

/// The widget asks for one thing: your widget key (Cups ▸ Friends ▸ Widget key). "demo" shows sample data.
struct CupsKeyIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Cups"
    static var description = IntentDescription("Paste your widget key from Cups ▸ Friends.")
    @Parameter(title: "Widget key") var key: String?
}

struct CupsEntry: TimelineEntry {
    let date: Date
    let summary: Summary
}

struct Provider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> CupsEntry { CupsEntry(date: .now, summary: .demo) }
    func snapshot(for config: CupsKeyIntent, in context: Context) async -> CupsEntry {
        context.isPreview ? CupsEntry(date: .now, summary: .demo) : CupsEntry(date: .now, summary: await Summary.load(key: config.key))
    }
    func timeline(for config: CupsKeyIntent, in context: Context) async -> Timeline<CupsEntry> {
        let entry = CupsEntry(date: .now, summary: await Summary.load(key: config.key))
        // refresh every half hour, and right after midnight so the day starts blank
        let half = Date().addingTimeInterval(30 * 60)
        let midnight = Calendar.current.nextDate(after: .now, matching: DateComponents(hour: 0, minute: 1), matchingPolicy: .nextTime) ?? half
        return Timeline(entries: [entry], policy: .after(min(half, midnight)))
    }
}

struct CupsWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: CupsEntry
    var body: some View {
        switch family {
        case .systemMedium: CupsMedium(s: entry.summary)
        default: CupsSmall(s: entry.summary)
        }
    }
}

struct CupsWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "CupsWidget", intent: CupsKeyIntent.self, provider: Provider()) { entry in
            CupsWidgetView(entry: entry).containerBackground(Color.tomato, for: .widget)
        }
        .configurationDisplayName("Cups")
        .description("Today's cups and caffeine, yours and your friends'.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct CupsWidgetBundle: WidgetBundle {
    var body: some Widget { CupsWidget() }
}
