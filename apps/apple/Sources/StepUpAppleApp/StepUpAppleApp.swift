import SwiftUI

#if os(iOS)
import WebKit
struct WebViewWrapper: UIViewRepresentable {
    func makeUIView(context: Context) -> WKWebView {
        return WKWebView()
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {
        if let url = URL(string: "https://stepup-online.net") {
            uiView.load(URLRequest(url: url))
        }
    }
}
#elseif os(macOS)
import WebKit
struct WebViewWrapper: NSViewRepresentable {
    func makeNSView(context: Context) -> WKWebView {
        return WKWebView()
    }
    func updateNSView(_ nsView: WKWebView, context: Context) {
        if let url = URL(string: "https://stepup-online.net") {
            nsView.load(URLRequest(url: url))
        }
    }
}
#endif

@main
struct StepUpAppleApp: App {
    var body: some Scene {
        WindowGroup {
            WebViewWrapper()
        }
    }
}