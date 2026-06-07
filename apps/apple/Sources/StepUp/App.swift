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
        VStack {
            Text("StepUp Platform")
                .font(.largeTitle)
                .padding()

            #if os(iOS)
            Text("iOS App Ready")
            #elseif os(macOS)
            Text("macOS App Ready")
            #endif

            Text("Welcome to the complete StepUp ecosystem.")
                .font(.subheadline)
                .foregroundColor(.gray)
                .padding()

            WebView(url: URL(string: "https://stepup-online.net")!)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}
