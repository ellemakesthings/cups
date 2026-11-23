import SwiftUI
import WebKit
import WidgetKit

@main
struct CupsApp: App {
    init() {
        // debug: `-widgetSnapshots` renders the widget designs to PNGs (Documents/widgets) for checking without a home screen
        if ProcessInfo.processInfo.arguments.contains("-widgetSnapshots") { Task { @MainActor in WidgetSnapshots.write() } }
    }
    var body: some Scene {
        WindowGroup {
            CupsWeb().ignoresSafeArea().background(Color.tomato).preferredColorScheme(.light)
        }
    }
}

/// The Cups web app, served from the bundle over cups:// (a real origin, so IndexedDB, camera input and fetch behave).
struct CupsWeb: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(context.coordinator, name: "cups")   // "changed" → refresh the widget
        let web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = UIColor(Color.tomato)
        web.underPageBackgroundColor = UIColor(Color.tomato)
        web.allowsLinkPreview = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        web.load(URLRequest(url: BundleSchemeHandler.home))
        return web
    }
    func updateUIView(_ web: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKScriptMessageHandler {
        func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
            // give the upload a moment to land, then ask the widget to fetch again
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { WidgetCenter.shared.reloadAllTimelines() }
        }
    }
}
