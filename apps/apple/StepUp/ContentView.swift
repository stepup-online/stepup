import SwiftUI
import WebKit

struct WebView: UIViewRepresentable {
    let url: URL

    func makeUIView(context: Context) -> WKWebView {
        let webView = WKWebView()
        let request = URLRequest(url: url)
        webView.load(request)
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        // Handle updates
    }
}

struct ContentView: View {
    var body: some View {
        WebView(url: URL(string: "https://staging.stepup-online.net")!)
            .edgesIgnoringSafeArea(.all)
    }
}
