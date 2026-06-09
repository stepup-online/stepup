import SwiftUI

struct ContentView: View {
    var body: some View {
        WebView(url: URL(string: "https://stepup-online.net")!)
            #if os(macOS)
            .frame(minWidth: 800, minHeight: 600)
            #else
            .edgesIgnoringSafeArea(.all)
            #endif
    }
}
