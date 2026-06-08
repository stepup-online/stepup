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
            Text("Native Apple wrapper for StepUp workspace.")
                .foregroundColor(.secondary)
        }
    }
}
