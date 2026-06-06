import SwiftUI

@main
struct StepUpApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}

struct ContentView: View {
    var body: some View {
        #if os(iOS)
        WebView(url: URL(string: "https://stepup-online.net")!)
            .ignoresSafeArea()
        #elseif os(macOS)
        WebView(url: URL(string: "https://stepup-online.net")!)
            .frame(minWidth: 800, minHeight: 600)
        #endif
    }
}