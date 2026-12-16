import WidgetKit
import SwiftUI

// ─── 1-Minute Research widget ────────────────────────────────────────────────
// The app writes the next days' facts (each one a finding copied word for word
// from an article card) into the shared App Group as JSON. This widget only
// shows the fact for today's date and opens that article when tapped.

struct StoredFact: Codable {
  let date: String        // YYYY-MM-DD, device-local
  let articleId: String
  let peds: Bool
  let shortTitle: String
  let authorShort: String
  let year: Int
  let fact: String
}

struct FactEntry: TimelineEntry {
  let date: Date
  let fact: StoredFact?
  let scheme: String
}

private func appGroupId() -> String {
  // Widget bundle id is "<app bundle id>.widget"; the App Group is "group.<app bundle id>".
  let bundle = Bundle.main.bundleIdentifier ?? "com.abbeyrowe.ebpslp.widget"
  let app = bundle.hasSuffix(".widget") ? String(bundle.dropLast(".widget".count)) : bundle
  return "group.\(app)"
}

private func dayKey(_ d: Date) -> String {
  let f = DateFormatter()
  f.calendar = Calendar(identifier: .gregorian)
  f.locale = Locale(identifier: "en_US_POSIX")
  f.timeZone = .current
  f.dateFormat = "yyyy-MM-dd"
  return f.string(from: d)
}

private func loadFacts() -> (facts: [StoredFact], scheme: String) {
  let defaults = UserDefaults(suiteName: appGroupId())
  let scheme = defaults?.string(forKey: "scheme") ?? "ebpslp"
  guard let json = defaults?.string(forKey: "researchFacts"),
        let data = json.data(using: .utf8),
        let facts = try? JSONDecoder().decode([StoredFact].self, from: data) else {
    return ([], scheme)
  }
  return (facts, scheme)
}

private let sampleFact = StoredFact(
  date: "", articleId: "", peds: false,
  shortTitle: "Research summary", authorShort: "EBP-SLP", year: 2026,
  fact: "A new finding from the research library appears here every day."
)

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> FactEntry {
    FactEntry(date: Date(), fact: sampleFact, scheme: "ebpslp")
  }

  func getSnapshot(in context: Context, completion: @escaping (FactEntry) -> Void) {
    let (facts, scheme) = loadFacts()
    let today = facts.first { $0.date == dayKey(Date()) } ?? facts.last
    completion(FactEntry(date: Date(), fact: today ?? sampleFact, scheme: scheme))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<FactEntry>) -> Void) {
    let (facts, scheme) = loadFacts()
    let cal = Calendar.current
    let startOfToday = cal.startOfDay(for: Date())
    var entries: [FactEntry] = []
    // One entry per day at midnight, for as many days as the app has stored.
    for offset in 0..<14 {
      guard let day = cal.date(byAdding: .day, value: offset, to: startOfToday) else { continue }
      let key = dayKey(day)
      if let f = facts.first(where: { $0.date == key }) {
        entries.append(FactEntry(date: offset == 0 ? Date() : day, fact: f, scheme: scheme))
      } else if offset == 0 {
        entries.append(FactEntry(date: Date(), fact: nil, scheme: scheme))
      } else {
        // Out of stored facts: show the "open the app" state from this day on.
        entries.append(FactEntry(date: day, fact: nil, scheme: scheme))
        break
      }
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

struct FactWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: FactEntry

  private var url: URL? {
    guard let f = entry.fact, !f.articleId.isEmpty else { return URL(string: "\(entry.scheme)://") }
    let path = f.peds ? "peds/article/\(f.articleId)" : "article/\(f.articleId)"
    return URL(string: "\(entry.scheme)://\(path)")
  }

  var body: some View {
    Group {
      switch family {
      case .accessoryRectangular:
        VStack(alignment: .leading, spacing: 2) {
          Text("🧠 Research fact").font(.system(size: 12, weight: .bold, design: .rounded))
          Text(entry.fact?.fact ?? "Open EBP-SLP for today's fact.")
            .font(.system(size: 12, design: .rounded))
            .lineLimit(3)
            .minimumScaleFactor(0.8)
        }
      default:
        VStack(alignment: .leading, spacing: family == .systemSmall ? 5 : 7) {
          Text("🧠 1-MINUTE RESEARCH")
            .font(.system(size: 10, weight: .bold, design: .rounded))
            .tracking(0.6)
            .foregroundColor(Color("brandDeep"))
          if let f = entry.fact {
            Text(f.fact)
              .font(.system(size: family == .systemSmall ? 13 : 15, weight: .semibold, design: .rounded))
              .foregroundColor(Color("textMain"))
              .lineLimit(family == .systemSmall ? 7 : (family == .systemLarge ? 12 : 5))
              .minimumScaleFactor(0.7)
            Spacer(minLength: 0)
            Text(family == .systemSmall ? "\(f.authorShort), \(f.year)" : "\(f.shortTitle) · \(f.authorShort), \(f.year)")
              .font(.system(size: 10, weight: .medium, design: .rounded))
              .foregroundColor(Color("textMuted"))
              .lineLimit(1)
          } else {
            Text("Open EBP-SLP to load today's research fact.")
              .font(.system(size: 13, weight: .semibold, design: .rounded))
              .foregroundColor(Color("textMain"))
            Spacer(minLength: 0)
          }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    }
    .widgetURL(url)
    .containerBackground(for: .widget) { Color("$widgetBackground") }
  }
}

@main
struct ResearchFactWidget: Widget {
  let kind = "ResearchFactWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Provider()) { entry in
      FactWidgetView(entry: entry)
    }
    .configurationDisplayName("1-Minute Research")
    .description("A new finding from the research every day. Tap to read the study.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
  }
}
